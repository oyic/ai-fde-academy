import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson23: LessonContent = {
  meta: getLessonMeta("2.3")!,
  sections: [
    {
      id: "sql-guardrails",
      heading: "1. Text-to-SQL Safety: AST Allowlists & Read-Only Isolation",
      summary:
        "Never execute LLM-generated SQL directly against a production database—enforce AST-level SELECT-only allowlists, table/column scopes, and row limits.",
      paragraphs: [
        "LLMs are fluent at writing SQL, which makes Text-to-SQL deceptively easy to demo and dangerous to ship. Without deterministic guardrails, a prompt injection or model mistake can emit `DROP TABLE`, `UPDATE`, `DELETE`, `UNION SELECT` against `pg_catalog` / `information_schema`, or an unbounded cross-join that locks production tables.",
        "Defense-in-depth for SQL grounding requires four layers: (1) Execute using a dedicated **read-only DB role** with a strict `statement_timeout` (e.g., 3,000ms); (2) Parse/validate the SQL string before execution—reject multiple statements (`;`), block DDL/DML keywords (`INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `TRUNCATE`, `GRANT`, `EXEC`), and verify every referenced table/column against an explicit **schema allowlist**; (3) Inject or require a `LIMIT` clause (e.g., `<= 200`); (4) Bind tenant isolation predicates (`WHERE tenant_id = $1`) outside the LLM's control.",
      ],
      failureModes: [
        "Using regex `!/drop/i` alone (bypassed by comments `DR/**/OP` or stacked statements).",
        "Exposing sensitive tables (`users_pii`, `api_keys`) in the schema prompt or DB role.",
        "Unbounded `SELECT *` queries exhausting Node/Python memory.",
      ],
    },
    {
      id: "freshness-data-drift",
      heading: "2. Data Freshness, Schema Drift & Semantic Layer Contracts",
      summary:
        "Most Text-to-SQL production failures come from stale syncs and silent column renames—not LLM syntax errors.",
      paragraphs: [
        "In customer environments, upstream data teams rename columns (`arr_usd` -> `net_arr_cents`), deprecate tables, or change enum values (`'closed_won'` -> `'won'`) without notifying the AI team. Your semantic schema prompt goes stale overnight, causing the bot to either throw SQL errors or—worse—silently return `0` because `WHERE status = 'closed_won'` matches zero rows.",
        "Mitigate drift with three FDE patterns: (1) **Schema Introspection CI / Health Check** that diffs live `information_schema` against your allowlist on a schedule and alerts on drift; (2) **Freshness Watermarks** (`MAX(updated_at)`) displayed alongside every executive answer ('Data as of 14m ago'); (3) **Verified Semantic Views**—expose clean, versioned SQL views (`v_executive_revenue`) to the LLM rather than raw normalized ERP tables.",
      ],
      tradeoffs: [
        {
          option: "Query Raw Normalized Tables",
          pros: "Zero ETL/view maintenance.",
          cons: "Complex 6-table joins, cryptic column names (`fld_09a`), high drift risk.",
          whenToUse: "Simple 1–3 table prototypes with clean naming.",
        },
        {
          option: "Curated Read-Only Semantic Views",
          pros: "Pre-joined, human-readable columns, shields LLM from upstream schema churn.",
          cons: "Requires maintaining view definitions when business logic changes.",
          whenToUse: "Executive Q&A bots and customer-facing analytics.",
        },
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-sql-allowlist",
      title: "Read-Only SQL Allowlist Validator (TypeScript)",
      language: "typescript",
      caption:
        "Blocks multi-statement injection, DDL/DML verbs, system catalogs, and enforces table allowlists + LIMIT.",
      code: `const FORBIDDEN_VERBS =
  /\\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|REPLACE|GRANT|REVOKE|COPY|EXEC|CALL|MERGE)\\b/i;

const ALLOWED_TABLES = new Set(["v_orders_summary", "v_customers_safe", "v_invoices_monthly"]);

export function validateReadOnlySql(rawSql: string): { ok: true; sql: string } | { ok: false; reason: string } {
  const cleaned = rawSql.replace(/--.*$/gm, "").replace(/\\/\\*[\\s\\S]*?\\*\\//g, "").trim();

  if (!cleaned) return { ok: false, reason: "Empty SQL query" };
  if (cleaned.includes(";")) return { ok: false, reason: "Multiple statements (;) are forbidden" };
  if (!/^SELECT\\b/i.test(cleaned)) return { ok: false, reason: "Only SELECT queries are permitted" };
  if (FORBIDDEN_VERBS.test(cleaned)) return { ok: false, reason: "Destructive or write SQL keyword detected" };
  if (/\\b(pg_catalog|information_schema|pg_shadow|sqlite_master)\\b/i.test(cleaned)) {
    return { ok: false, reason: "System catalog access is forbidden" };
  }

  // Extract FROM / JOIN table identifiers
  const tableMatches = Array.from(cleaned.matchAll(/\\b(?:FROM|JOIN)\\s+([a-zA-Z_][a-zA-Z0-9_]*)/gi));
  for (const match of tableMatches) {
    const table = match[1].toLowerCase();
    if (!ALLOWED_TABLES.has(table)) {
      return { ok: false, reason: \`Table '\${table}' is not in the read-only allowlist\` };
    }
  }

  const withLimit = /\\bLIMIT\\s+\\d+\\b/i.test(cleaned) ? cleaned : \`\${cleaned} LIMIT 100\`;
  return { ok: true, sql: withLimit };
}`,
    },
    {
      id: "py-drift-check",
      title: "Schema Drift & Freshness Watermark Check (Python)",
      language: "python",
      caption:
        "Detects missing/renamed columns and stale ETL syncs before serving executive Q&A.",
      code: `from datetime import datetime, timezone

def check_schema_and_freshness(
    live_columns: set[str],
    expected_columns: set[str],
    last_sync_utc: datetime,
    max_staleness_minutes: int = 60,
) -> dict:
    missing = sorted(expected_columns - live_columns)
    age_minutes = (datetime.now(timezone.utc) - last_sync_utc).total_seconds() / 60.0

    return {
        "schema_ok": len(missing) == 0,
        "missing_columns": missing,
        "freshness_ok": age_minutes <= max_staleness_minutes,
        "staleness_minutes": round(age_minutes, 1),
    }`,
    },
  ],
  diagram: {
    title: "SQL Grounding, Allowlist Gate & Freshness Pipeline",
    subtitle: "Click any node to inspect read-only enforcement, schema drift detection, and timeout bounds.",
    viewBox: "0 0 880 240",
    nodes: [
      {
        id: "nl-question",
        label: "User Question",
        sublabel: "NL Analytics Query",
        x: 20,
        y: 75,
        width: 118,
        height: 76,
        kind: "input",
        whatHappens:
          "Executive or analyst asks a natural-language question ('What was Q4 net revenue by region?').",
        failureModes: [
          "Ambiguous terms ('revenue' vs 'bookings') without semantic definitions.",
        ],
        latencyImpact: "Negligible.",
        costImpact: "Zero.",
      },
      {
        id: "schema-prompt",
        label: "Semantic Schema",
        sublabel: "Curated Views Only",
        x: 165,
        y: 75,
        width: 128,
        height: 76,
        kind: "process",
        whatHappens:
          "Injects only allowlisted SQL views, column types, and enum values into the LLM prompt.",
        failureModes: [
          "Stale schema prompt after upstream column renames causes silent zero-row results.",
        ],
        latencyImpact: "Schema metadata cached in memory (< 1ms).",
        costImpact: "Compact view DDL saves 50%+ prompt tokens vs raw 80-table schemas.",
      },
      {
        id: "sql-gen",
        label: "SQL Generator",
        sublabel: "Temp=0 + Strict",
        x: 320,
        y: 75,
        width: 122,
        height: 76,
        kind: "model",
        whatHappens:
          "Generates a single read-only `SELECT` query against the curated views.",
        failureModes: [
          "Model invents non-existent columns or omits `LIMIT`.",
        ],
        latencyImpact: "300–900ms LLM generation.",
        costImpact: "Small output token count (50–150 tokens).",
      },
      {
        id: "sql-gate",
        label: "Allowlist Gate",
        sublabel: "SELECT + Table Check",
        x: 470,
        y: 25,
        width: 138,
        height: 72,
        kind: "gate",
        whatHappens:
          "Strips comments, blocks `;` and DDL/DML verbs, validates tables against allowlist, and enforces `LIMIT`.",
        failureModes: [
          "Naive string checks bypassed by SQL comments or stacked queries.",
        ],
        latencyImpact: "< 1ms deterministic check.",
        costImpact: "Prevents destructive queries and DB lockouts.",
      },
      {
        id: "readonly-db",
        label: "Read-Only DB",
        sublabel: "3s Timeout + Watermark",
        x: 640,
        y: 25,
        width: 145,
        height: 72,
        kind: "output",
        whatHappens:
          "Executes against a read replica with `statement_timeout = 3000ms` and attaches `MAX(updated_at)` freshness stamp.",
        failureModes: [
          "Running on primary OLTP DB risks starving customer-facing transactions.",
        ],
        latencyImpact: "20–500ms query execution (bounded at 3s).",
        costImpact: "Read replica isolation protects production uptime.",
      },
      {
        id: "blocked-sql",
        label: "Block & Alert",
        sublabel: "Reject / Drift Log",
        x: 555,
        y: 140,
        width: 170,
        height: 70,
        kind: "fallback",
        whatHappens:
          "Rejects unsafe or invalid SQL with a clear diagnostic message and logs potential drift or injection attempts.",
        failureModes: [
          "Returning raw DB stack traces to end users leaks internal schema details.",
        ],
        latencyImpact: "Immediate fail-fast (< 2ms).",
        costImpact: "Zero DB execution cost.",
      },
    ],
    edges: [
      { from: "nl-question", to: "schema-prompt" },
      { from: "schema-prompt", to: "sql-gen" },
      { from: "sql-gen", to: "sql-gate" },
      { from: "sql-gate", to: "readonly-db", label: "Valid" },
      { from: "sql-gate", to: "blocked-sql", label: "Blocked", dashed: true },
    ],
  },
  fdeScenario: {
    id: "fde-2-3",
    title: "Stale Records & Renamed Columns Breaking an Executive Q&A Bot",
    clientContext:
      "You shipped an executive Text-to-SQL bot on top of a client's Snowflake warehouse. Every Monday morning, the CFO asks for 'Weekly ARR by Region'.",
    messyConstraint:
      "Over the weekend, the data engineering team renamed `arr_usd` to `net_arr_cents` and paused the Fivetran sync for 18 hours. On Monday, the bot either crashes with `invalid identifier 'ARR_USD'` or reports yesterday's numbers without warning.",
    question:
      "What architecture upgrades prevent silent stale data and column-rename surprises?",
    options: [
      {
        id: "opt-a",
        label: "Ask the data team to never rename columns in Snowflake.",
        rationale: "Unrealistic organizational dependency.",
        isRecommended: false,
        feedback:
          "Upstream schemas always evolve. Relying on verbal promises guarantees recurring Monday-morning outages.",
      },
      {
        id: "opt-b",
        label:
          "Bind the bot to curated read-only Semantic Views, run scheduled schema-drift checks against live metadata, and display a mandatory freshness watermark (`Data as of X ago`) on every answer.",
        rationale: "Decouples the bot from raw table churn and surfaces staleness.",
        isRecommended: true,
        feedback:
          "Exact FDE production pattern. Views absorb column renames, drift checks alert before the CFO logs in, and freshness watermarks build executive trust.",
      },
      {
        id: "opt-c",
        label: "Tell the LLM to guess the new column name if a SQL query fails.",
        rationale: "Silent wrong-metric hazard.",
        isRecommended: false,
        feedback:
          "Guessing `gross_arr` or `mrr_usd` when `net_arr_cents` changed units (USD vs cents!) can report numbers off by 100x.",
      },
    ],
    fieldChecklist: [
      "Create versioned read-only SQL views (`v_executive_arr`) as the LLM's contract.",
      "Run a nightly `information_schema` diff check and alert Slack on missing columns.",
      "Query `MAX(updated_at)` and render a freshness badge on every executive response.",
      "Enforce read-only DB credentials, `statement_timeout`, and AST/allowlist SQL validation.",
    ],
  },
  quiz: [
    {
      id: "q2-3-1",
      scenario:
        "An analyst types: 'Show top customers; DROP TABLE orders;--' into a Text-to-SQL assistant.",
      prompt: "Which combination of defenses reliably neutralizes this attack?",
      options: [
        "Asking the LLM politely in the system prompt not to drop tables.",
        "Read-only DB role + rejecting multi-statement `;` and non-SELECT verbs + table allowlist validation before execution.",
        "Hiding the SQL query in the frontend UI.",
        "Setting temperature to 0.0.",
      ],
      correctIndex: 1,
      explanations: [
        "Prompt instructions can be bypassed by user input.",
        "Correct! Defense-in-depth combines deterministic pre-execution validation with least-privilege read-only database permissions.",
        "UI hiding does not prevent backend SQL execution.",
        "Temperature=0.0 does not prevent prompt injection from influencing generated SQL.",
      ],
    },
    {
      id: "q2-3-2",
      scenario:
        "An upstream ETL pipeline renames `status = 'closed_won'` to `'won'`. Your Text-to-SQL bot still generates `WHERE status = 'closed_won'`.",
      prompt: "Why is this failure mode especially dangerous for executive Q&A?",
      options: [
        "The database throws a syntax error immediately.",
        "The query succeeds with HTTP 200 and returns `$0` revenue without raising an error—a silent semantic failure.",
        "It deletes the `orders` table.",
        "It doubles the token cost.",
      ],
      correctIndex: 1,
      explanations: [
        "A changed enum value is still valid SQL syntax, so no syntax error is thrown.",
        "Correct! Silent zero-row results mislead executives unless you monitor enum drift and row-count anomalies.",
        "A SELECT query cannot delete tables.",
        "Token cost is unchanged.",
      ],
    },
    {
      id: "q2-3-3",
      scenario:
        "Your Text-to-SQL bot queries a 50M-row table without a `LIMIT` clause or `statement_timeout`.",
      prompt: "What happens in production when a user asks an open-ended question?",
      options: [
        "The LLM automatically paginates the database.",
        "Full table scans can spike DB CPU/IOPS, time out the API, and crash the app server trying to serialize millions of rows into JSON.",
        "PostgreSQL refuses to run queries without `LIMIT`.",
        "The response becomes more accurate.",
      ],
      correctIndex: 1,
      explanations: [
        "LLMs do not paginate DB cursors automatically.",
        "Correct! Always inject a hard `LIMIT` (e.g., 100–200) and a DB `statement_timeout` (e.g., 3s).",
        "PostgreSQL happily executes unbounded `SELECT` queries unless capped.",
        "Returning millions of rows overflows the LLM context window.",
      ],
    },
  ],
};
