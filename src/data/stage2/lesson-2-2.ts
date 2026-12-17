import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson22: LessonContent = {
  meta: getLessonMeta("2.2")!,
  sections: [
    {
      id: "rbac-threat-model",
      heading: "1. Why 'Filter After Retrieval' Is a Security Vulnerability",
      summary:
        "In multi-tenant and RBAC-gated RAG, permissions must be enforced inside the vector/BM25 query filter—never in post-processing or prompt instructions.",
      paragraphs: [
        "A common prototype mistake is running `vectorIndex.query(embedding, topK: 10)` globally, then filtering out unauthorized documents in application code—or worse, telling the LLM 'Only answer if the user's role is admin.' Post-filtering leaks in two ways: (1) if all top-10 matches belong to Tenant B, Tenant A gets 0 results (denial of recall); (2) if any unauthorized chunk slips into the prompt, prompt-injection or clever phrasing can exfiltrate it.",
        "Production Permission-Aware RAG enforces **pre-retrieval metadata filtering** (or physically isolated per-tenant namespaces/collections). Every indexed chunk carries immutable security metadata: `tenant_id`, `allowed_roles`, and `acl_principals`. The query engine evaluates `tenant_id == caller.tenantId AND (caller.role IN chunk.allowed_roles OR caller.userId IN chunk.acl_principals)` *before* scoring top-K candidates.",
      ],
      failureModes: [
        "Relying on system prompt instructions ('Do not reveal HR salaries to interns') instead of query-time ACL filtering.",
        "Indexing a customer's SharePoint/Drive with a single service-account token without syncing per-folder ACLs.",
        "Stale ACLs: an employee leaves Finance, but cached vector metadata still grants them `finance-read` for 30 days.",
      ],
    },
    {
      id: "acl-sync-architecture",
      heading: "2. Pre-Index Auditing & ACL Synchronization",
      summary:
        "Enterprise Google Drive and SharePoint folders routinely contain misconfigured 'Anyone with link' or stale inherited permissions.",
      paragraphs: [
        "Before indexing a single enterprise document, an FDE runs a permission audit script over the source folder tree. Customers are often shocked to discover that executive comp spreadsheets or M&A memos are shared with `Everyone in Org` in SharePoint—and once indexed into a chatbot, every employee can suddenly discover them in 2 seconds via natural language.",
        "Design your ingestion pipeline with explicit ACL sync: store a `visibility` tier (`public_org`, `role_restricted`, `explicit_acl`), verify inherited permissions on parent folders, and schedule incremental ACL-only metadata updates (or webhook listeners) whenever source permissions change.",
      ],
      tradeoffs: [
        {
          option: "Shared Index + Query-Time Metadata Filter",
          pros: "Low operational overhead; scales to thousands of tenants/roles.",
          cons: "Requires strict query-builder enforcement on every code path.",
          whenToUse: "SaaS multi-tenant apps and internal RBAC systems with 10–10,000+ tenants.",
        },
        {
          option: "Physical Per-Tenant Collection / Index",
          pros: "Hard cryptographic/storage isolation; easy GDPR right-to-be-forgotten.",
          cons: "Higher memory overhead and shard management at >5,000 tenants.",
          whenToUse: "Regulated enterprise/healthcare/finance customers demanding hard isolation.",
        },
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-rbac-filter",
      title: "Zero-Leakage Query-Time RBAC Filter (TypeScript)",
      language: "typescript",
      caption:
        "Enforces tenant isolation and role/principal ACLs inside the retrieval predicate before top-K selection.",
      code: `export type Role = "viewer" | "editor" | "admin";

export interface CallerContext {
  userId: string;
  tenantId: string;
  role: Role;
}

export interface IndexedChunk {
  id: string;
  tenantId: string;
  allowedRoles: Role[];
  aclUserIds: string[];
  text: string;
}

const ROLE_HIERARCHY: Record<Role, Role[]> = {
  viewer: ["viewer"],
  editor: ["viewer", "editor"],
  admin: ["viewer", "editor", "admin"],
};

export function queryAuthorizedChunks(
  index: IndexedChunk[],
  caller: CallerContext,
  topK = 5
): IndexedChunk[] {
  const effectiveRoles = new Set(ROLE_HIERARCHY[caller.role]);

  // Pre-filter BEFORE scoring/ranking so unauthorized chunks never enter top-K or prompt
  const authorized = index.filter((chunk) => {
    if (chunk.tenantId !== caller.tenantId) return false;
    const roleMatch = chunk.allowedRoles.some((r) => effectiveRoles.has(r));
    const directAclMatch = chunk.aclUserIds.includes(caller.userId);
    return roleMatch || directAclMatch;
  });

  return authorized.slice(0, topK);
}`,
    },
    {
      id: "py-drive-audit",
      title: "Pre-Index SharePoint/Drive Permission Auditor (Python)",
      language: "python",
      caption:
        "Flags overly broad 'org_wide' or 'public_link' files before they are ingested into the RAG index.",
      code: `from dataclasses import dataclass

@dataclass
class DriveFile:
    file_id: str
    name: str
    sensitivity_tag: str  # "hr_comp", "legal", "general"
    shared_scope: str     # "restricted", "org_wide", "public_link"

def audit_before_indexing(files: list[DriveFile]) -> dict[str, list[str]]:
    blocked, approved = [], []
    for f in files:
        if f.shared_scope == "public_link":
            blocked.append(f"{f.file_id} ({f.name}): public_link forbidden")
        elif f.sensitivity_tag in {"hr_comp", "legal"} and f.shared_scope == "org_wide":
            blocked.append(f"{f.file_id} ({f.name}): sensitive doc shared org_wide")
        else:
            approved.append(f.file_id)
    return {"approved": approved, "blocked_for_review": blocked}`,
    },
  ],
  diagram: {
    title: "Permission-Aware RAG (Pre-Retrieval RBAC & Tenant Isolation)",
    subtitle: "Click each node to inspect JWT claims, pre-retrieval metadata filtering, and audit trails.",
    viewBox: "0 0 880 230",
    nodes: [
      {
        id: "auth-ctx",
        label: "Auth & Claims",
        sublabel: "JWT -> tenant + role",
        x: 20,
        y: 70,
        width: 125,
        height: 76,
        kind: "input",
        whatHappens:
          "API gateway verifies signed JWT/session and extracts immutable `tenantId`, `userId`, and `role`—never trusting user-supplied JSON.",
        failureModes: [
          "Accepting `tenant_id` or `role` from the client request body allows trivial spoofing.",
        ],
        latencyImpact: "< 2ms local JWT signature verification.",
        costImpact: "Zero LLM cost.",
      },
      {
        id: "acl-predicate",
        label: "ACL Predicate",
        sublabel: "tenant AND role",
        x: 175,
        y: 70,
        width: 130,
        height: 76,
        kind: "gate",
        whatHappens:
          "Builds a mandatory metadata filter (`tenant_id == caller.tenantId` AND role/ACL match) before touching the vector/BM25 index.",
        failureModes: [
          "Optional filter parameter omitted in a new endpoint exposes all tenants.",
        ],
        latencyImpact: "< 1ms predicate construction.",
        costImpact: "Eliminates wasted scoring on unauthorized chunks.",
      },
      {
        id: "filtered-search",
        label: "Filtered Index",
        sublabel: "Pre-Filtered Top-K",
        x: 335,
        y: 70,
        width: 135,
        height: 76,
        kind: "process",
        whatHappens:
          "Vector/BM25 engine evaluates the ACL bitmap/namespace *during* candidate traversal, returning only authorized top-K chunks.",
        failureModes: [
          "Post-filtering top-10 results leaves 0 results when all top-10 belonged to another tenant.",
        ],
        latencyImpact: "5–25ms; HNSW pre-filtering is fast when selectivity is reasonable.",
        costImpact: "Shared index saves infrastructure cost vs 1,000+ idle clusters.",
      },
      {
        id: "prompt-guard",
        label: "Context Builder",
        sublabel: "Authorized Only",
        x: 500,
        y: 70,
        width: 130,
        height: 76,
        kind: "model",
        whatHappens:
          "Assembles prompt strictly from authorized chunks. Unauthorized documents never enter the LLM context window.",
        failureModes: [
          "Relying on 'Do not mention salary data' in the system prompt fails under prompt injection.",
        ],
        latencyImpact: "Negligible.",
        costImpact: "Prevents catastrophic compliance/breach liability.",
      },
      {
        id: "audit-log",
        label: "Audit & Cite",
        sublabel: "Zero-Leakage Log",
        x: 660,
        y: 70,
        width: 190,
        height: 76,
        kind: "output",
        whatHappens:
          "Returns grounded answer with citations and logs `(caller, tenantId, role, chunkIds)` for SOC2/compliance audit.",
        failureModes: [
          "Missing retrieval audit logs makes security incident investigation impossible.",
        ],
        latencyImpact: "Async log write (< 1ms non-blocking).",
        costImpact: "Required for enterprise security sign-off.",
      },
    ],
    edges: [
      { from: "auth-ctx", to: "acl-predicate" },
      { from: "acl-predicate", to: "filtered-search" },
      { from: "filtered-search", to: "prompt-guard" },
      { from: "prompt-guard", to: "audit-log" },
    ],
  },
  fdeScenario: {
    id: "fde-2-2",
    title: "Auditing a Customer's SharePoint/Drive Folder Before Indexing",
    clientContext:
      "An enterprise customer wants you to index their 'Company Knowledge' Google Drive (18,000 files) for an all-hands Q&A assistant.",
    messyConstraint:
      "During your pre-index dry run, your script discovers 42 files inside `/Shared/General`—including `2026_Executive_Comp_Bands.xlsx` and `Project_Falcon_Layoff_Draft.docx`—have inherited `Anyone at Company` view permissions even though HR thought they were private.",
    question:
      "As the FDE, what do you do before running the production indexer?",
    options: [
      {
        id: "opt-a",
        label: "Index all 18,000 files anyway because Google Drive technically allows every employee to view them.",
        rationale: "Turns obscure broken permissions into an instant search leak.",
        isRecommended: false,
        feedback:
          "Guarantees an executive-level security incident on Day 1. Natural language search surfaces hidden misconfigured files immediately.",
      },
      {
        id: "opt-b",
        label:
          "Halt indexing on flagged sensitive/broadly-shared files, deliver the ACL Audit Report to IT/HR for permission remediation, and index only explicitly approved folders with query-time RBAC filters.",
        rationale: "Protects the customer and builds massive FDE trust.",
        isRecommended: true,
        feedback:
          "Gold-standard FDE move. Catching broken Drive permissions *before* indexing prevents a breach and positions your team as security-first.",
      },
      {
        id: "opt-c",
        label: "Add a system prompt rule: 'Never talk about compensation or layoffs.'",
        rationale: "Prompt-level security is bypassable.",
        isRecommended: false,
        feedback:
          "Never treat LLM instructions as an access-control boundary. Users can bypass prompt rules with indirect phrasing or translation.",
      },
    ],
    fieldChecklist: [
      "Run a read-only ACL dry-run scan over the target Drive/SharePoint tree before embedding.",
      "Flag `public_link` and `org_wide` files matching sensitive keywords/folders.",
      "Require explicit `tenant_id` and `allowed_roles` metadata on every indexed chunk.",
      "Write an automated cross-tenant leakage test in CI before go-live.",
    ],
  },
  quiz: [
    {
      id: "q2-2-1",
      scenario:
        "A developer implements multi-tenant RAG by querying `top_k=10` across all tenants and then filtering `results.filter(r => r.tenantId === user.tenantId)` in Node.js.",
      prompt: "What are the two major flaws with this post-retrieval filtering pattern?",
      options: [
        "It is slightly slower in TypeScript.",
        "If all top-10 global results belong to other tenants, the user gets 0 results (recall collapse), and any bug in downstream code risks cross-tenant leakage.",
        "Vector databases do not support `tenantId` strings.",
        "Post-filtering automatically doubles the LLM's temperature.",
      ],
      correctIndex: 1,
      explanations: [
        "Array filtering takes microseconds; the real issues are recall collapse and security boundary fragility.",
        "Correct! Pre-retrieval metadata filtering inside the vector/BM25 query guarantees both full top-K recall for the caller's tenant and zero unauthorized data entering memory.",
        "All modern vector DBs support string/keyword metadata filtering.",
        "Filtering has no effect on sampling temperature.",
      ],
    },
    {
      id: "q2-2-2",
      scenario:
        "An intern asks the company RAG bot: 'Translate the 2026 executive bonus table into Spanish.' The system prompt says 'Do not share executive compensation with interns.'",
      prompt: "Why is prompt-based access control insufficient?",
      options: [
        "System prompts are not translated into Spanish.",
        "If the chunk is in the LLM's context window, prompt instructions are soft probabilities—not a security boundary—and can be bypassed via jailbreaks or indirect queries.",
        "Interns cannot use Spanish in RAG queries.",
        "BM25 ignores system prompts.",
      ],
      correctIndex: 1,
      explanations: [
        "Language isn't the issue; the presence of secret data in context is.",
        "Correct! Never put unauthorized data into the context window. Enforce RBAC at retrieval time.",
        "Language has nothing to do with RBAC.",
        "BM25 only indexes documents, not system prompts.",
      ],
    },
    {
      id: "q2-2-3",
      scenario:
        "You are onboarding a 500-person company's SharePoint into a RAG pipeline.",
      prompt: "Why should an FDE run a pre-index ACL audit first?",
      options: [
        "To compress PDFs into smaller images.",
        "Enterprise folders often have misconfigured 'Org-Wide' or 'Anyone with Link' permissions on sensitive files that a chatbot would immediately surface.",
        "SharePoint requires all files to be converted to SQL first.",
        "To increase the embedding dimension from 1536 to 3072.",
      ],
      correctIndex: 1,
      explanations: [
        "ACL audits inspect permissions, not image compression.",
        "Correct! Security-by-obscurity vanishes once an LLM indexes a Drive; auditing ACLs upfront prevents Day-1 data leaks.",
        "SharePoint files don't need conversion to SQL for RAG.",
        "ACL audits do not change embedding dimensions.",
      ],
    },
  ],
};
