import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson53: LessonContent = {
  meta: getLessonMeta("5.3")!,
  sections: [
    {
      id: "field-to-product",
      heading: "1. The Rule of Three: From Field Workaround to Core Product",
      summary:
        "FDEs are the R&D sensors of an AI company—your job is to solve messy customer problems fast, then generalize repeated patterns into core product.",
      paragraphs: [
        "In the field, you will often write custom patches to unblock a customer: a NetSuite tax-ID invariant check for Customer A, a Salesforce custom-field mapper for Customer B, and a Zendesk confidence threshold override for Customer C. If every customer gets a forked repo or hardcoded `if (tenant === 'acme')` branch, engineering velocity collapses under maintenance debt.",
        "Apply the **Rule of Three**: (1) On Customer 1, ship the isolated workaround cleanly behind a tenant config; (2) On Customer 2, notice the structural similarity; (3) On Customer 3, extract a single **reusable core module** parameterized by declarative `TenantConfig` and `FeatureFlags`—and delete all three bespoke forks.",
      ],
      tradeoffs: [
        {
          option: "Per-Customer Bespoke Code / Forks",
          pros: "Fastest for Customer 1 today.",
          cons: "N forks = Nx security patches, broken upgrades, and FDE burnout.",
          whenToUse: "Only as a time-boxed discovery experiment before generalizing.",
        },
        {
          option: "Declarative Tenant Config + Core Module",
          pros: "Single tested codebase, instant onboarding for Customer 4+, zero fork drift.",
          cons: "Requires upfront interface design when extracting the shared abstraction.",
          whenToUse: "Any pattern observed across 2–3+ customer deployments.",
        },
      ],
    },
    {
      id: "pushing-back",
      heading: "2. Pushing Back on Unmaintainable Bespoke Requests",
      summary:
        "Saying 'no' to a one-off hack is easy when you offer a cleaner configurable alternative that ships faster and stays supported.",
      paragraphs: [
        "When a customer demands a one-off hardcoded rule ('Hardcode a special regex just for our Q4 promo SKU'), explain the operational trade-off: custom code forks miss core platform upgrades, security patches, and eval improvements. Instead, expose a **tenant-level configuration schema** (feature flags, confidence thresholds, custom field mappings, webhook transforms) validated by Zod—giving them the exact behavior they need without polluting core logic.",
      ],
      failureModes: [
        "Scattering `if (customerId === 'acme')` conditionals across 14 files.",
        "Building a 'generic' abstraction after seeing only 1 customer (premature generalization).",
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-tenant-module",
      title: "Unified Configurable Core Module (TypeScript)",
      language: "typescript",
      caption:
        "Replaces 3 bespoke customer patches with 1 schema-validated TenantModuleConfig and feature flags.",
      code: `import { z } from "zod";

export const TenantModuleConfigSchema = z.object({
  tenantId: z.string().min(1),
  features: z.object({
    requireTaxId: z.boolean(),
    enforceLineSumInvariant: z.boolean(),
    enableHitlApproval: z.boolean(),
  }),
  confidenceThreshold: z.number().min(0.5).max(0.99),
  fieldAliases: z.record(z.string(), z.string()), // e.g. { "vendor_code": "vendor_tax_id" }
});

export type TenantModuleConfig = z.infer<typeof TenantModuleConfigSchema>;

export function normalizeAndGatePayload(
  raw: Record<string, unknown>,
  config: TenantModuleConfig
) {
  const normalized: Record<string, unknown> = { ...raw };
  for (const [legacyKey, canonicalKey] of Object.entries(config.fieldAliases)) {
    if (legacyKey in normalized && !(canonicalKey in normalized)) {
      normalized[canonicalKey] = normalized[legacyKey];
    }
  }

  const conf = Number(normalized.confidence ?? 0);
  const needsReview =
    (config.features.requireTaxId && !normalized.vendor_tax_id) ||
    conf < config.confidenceThreshold;

  return {
    normalized,
    route: needsReview && config.features.enableHitlApproval ? "NEEDS_REVIEW" : "AUTO_APPROVE",
  };
}`,
    },
    {
      id: "py-feature-flag-registry",
      title: "Declarative Tenant Feature Flag Resolver (Python)",
      language: "python",
      caption:
        "Eliminates hardcoded tenant IDs in business logic.",
      code: `def should_require_hitl(tenant_config: dict, amount_cents: int) -> bool:
    if not tenant_config.get("enable_hitl", True):
        return False
    cap = tenant_config.get("auto_approve_cap_cents", 0)
    return amount_cents > cap`,
    },
  ],
  diagram: {
    title: "The Product Loop: Field Workarounds -> Core Reusable Module",
    subtitle: "Click any node to inspect how bespoke customer patches graduate into core platform capabilities.",
    viewBox: "0 0 880 230",
    nodes: [
      {
        id: "patch-1",
        label: "Patch A (Acme)",
        sublabel: "Tax-ID Gate",
        x: 20,
        y: 18,
        width: 145,
        height: 54,
        kind: "input",
        whatHappens:
          "Customer A needed `vendor_tax_id` required before ERP write.",
        failureModes: [
          "Hardcoding `if (tenant === 'acme')` inside core extraction.",
        ],
        latencyImpact: "N/A.",
        costImpact: "Adds 1st bespoke branch.",
      },
      {
        id: "patch-2",
        label: "Patch B (Globex)",
        sublabel: "Field Alias Map",
        x: 20,
        y: 88,
        width: 145,
        height: 54,
        kind: "input",
        whatHappens:
          "Customer B's legacy ERP sends `vendor_code` instead of `vendor_tax_id`.",
        failureModes: [
          "Maintaining a separate forked repo for Globex.",
        ],
        latencyImpact: "N/A.",
        costImpact: "Doubles CI/maintenance burden.",
      },
      {
        id: "patch-3",
        label: "Patch C (Initech)",
        sublabel: "Conf Threshold 0.92",
        x: 20,
        y: 158,
        width: 145,
        height: 54,
        kind: "input",
        whatHappens:
          "Customer C demands stricter 0.92 confidence threshold + HITL routing.",
        failureModes: [
          "Three divergent branches break platform upgrades.",
        ],
        latencyImpact: "N/A.",
        costImpact: "Triggers Rule-of-Three extraction.",
      },
      {
        id: "pattern-extract",
        label: "Rule of Three",
        sublabel: "Extract Interface",
        x: 225,
        y: 78,
        width: 145,
        height: 76,
        kind: "gate",
        whatHappens:
          "Identifies shared axes of variation: feature flags, confidence threshold, and field alias mapping.",
        failureModes: [
          "Over-engineering before seeing 2–3 real customer patterns.",
        ],
        latencyImpact: "Zero runtime overhead.",
        costImpact: "Consolidates 3 forks into 1 PR.",
      },
      {
        id: "core-module",
        label: "Core Module",
        sublabel: "Zod TenantConfig",
        x: 430,
        y: 78,
        width: 165,
        height: 76,
        kind: "model",
        whatHappens:
          "Ships 1 tested, schema-validated module driven by declarative `TenantModuleConfig`.",
        failureModes: [
          "Unvalidated JSON config causing runtime `undefined` bugs.",
        ],
        latencyImpact: "< 1ms config lookup.",
        costImpact: "1 codebase, 1 CI suite, 1 security patch.",
      },
      {
        id: "scale-onboard",
        label: "Customer 4+ Ready",
        sublabel: "Config, Not Code",
        x: 655,
        y: 78,
        width: 195,
        height: 76,
        kind: "output",
        whatHappens:
          "New customers onboard in 10 minutes via validated config—zero bespoke code required.",
        failureModes: [
          "Letting FDEs bypass config and add new hardcoded `if` branches.",
        ],
        latencyImpact: "Fast.",
        costImpact: "Compounds engineering leverage across all accounts.",
      },
    ],
    edges: [
      { from: "patch-1", to: "pattern-extract" },
      { from: "patch-2", to: "pattern-extract" },
      { from: "patch-3", to: "pattern-extract" },
      { from: "pattern-extract", to: "core-module" },
      { from: "core-module", to: "scale-onboard" },
    ],
  },
  fdeScenario: {
    id: "fde-5-3",
    title: "Pushing Back on One-Off Bespoke Code That Threatens Maintainability",
    clientContext:
      "A strategic customer asks your FDE team to fork the core extraction service and add 400 lines of custom regexes and hardcoded SKU overrides just for their account so they can go live Friday.",
    messyConstraint:
      "If you fork the repo, they won't receive next month's security patches or latency optimizations—and your team will be stuck maintaining a snowflake branch.",
    question:
      "How do you handle the customer's Friday deadline without creating a permanent code fork?",
    options: [
      {
        id: "opt-a",
        label: "Fork the repository silently to hit Friday's deadline and plan to merge it 'someday.'",
        rationale: "Creates permanent tech debt ('someday' never comes).",
        isRecommended: false,
        feedback:
          "Snowflake forks almost never get merged back and turn every platform upgrade into a painful manual port.",
      },
      {
        id: "opt-b",
        label:
          "Push back on the code fork, explain how forks block future upgrades, and instead expose a declarative TenantConfig (field aliases, feature flags, threshold overrides) in the core module so their rules live in validated config.",
        rationale: "Hits Friday's deadline cleanly on the single core codebase.",
        isRecommended: true,
        feedback:
          "Exact FDE product-loop leadership. You give the customer the exact behavior they need by Friday while keeping 100% of customers on one upgradeable core product.",
      },
      {
        id: "opt-c",
        label: "Refuse to support any customer-specific rules at all.",
        rationale: "Too rigid; loses the customer.",
        isRecommended: false,
        feedback:
          "Enterprise customers genuinely have unique field names and thresholds—the answer is declarative config, not saying no to customization.",
      },
    ],
    fieldChecklist: [
      "Track repeated field workarounds across accounts (Rule of Three).",
      "Replace `if (tenantId === ...)` branches with schema-validated `TenantConfig`.",
      "Keep all customers on a single deployable core codebase with feature flags.",
      "Delete temporary field shims as soon as the core module ships.",
    ],
  },
  quiz: [
    {
      id: "q5-3-1",
      scenario:
        "Three different customers each needed slightly different invoice field mappings and confidence thresholds.",
      prompt: "What is the FDE 'Rule of Three' action?",
      options: [
        "Maintain 3 separate Git branches forever.",
        "Extract the shared pattern into 1 core module parameterized by a schema-validated `TenantConfig` and feature flags, then retire the 3 patches.",
        "Charge 3x more without changing the code.",
        "Delete 2 of the customers.",
      ],
      correctIndex: 1,
      explanations: [
        "Maintaining N forks destroys engineering velocity.",
        "Correct! Generalizing after 3 real examples avoids premature abstraction while eliminating fork debt.",
        "Pricing doesn't fix maintainability.",
        "Retiring forks—not customers—is the goal.",
      ],
    },
    {
      id: "q5-3-2",
      scenario:
        "A developer adds `if (tenantId === 'acme') { threshold = 0.92; }` directly inside the core pipeline.",
      prompt: "Why is this an anti-pattern?",
      options: [
        "TypeScript cannot compare strings.",
        "Hardcoding tenant IDs in business logic couples core code to individual accounts, breaks multi-tenant testing, and leads to spaghetti conditionals.",
        "It makes `JSON.parse()` slower.",
        "It disables HTTPS.",
      ],
      correctIndex: 1,
      explanations: [
        "String comparison is fine; architectural coupling is the issue.",
        "Correct! Parameterize behavior via `TenantConfig` instead of hardcoding tenant IDs.",
        "No impact on `JSON.parse()`.",
        "No impact on HTTPS.",
      ],
    },
    {
      id: "q5-3-3",
      scenario:
        "Your core module loads per-tenant feature flags and field aliases from JSON.",
      prompt:
        "Why should `TenantConfig` objects be validated with Zod/Pydantic at load time?",
      options: [
        "To catch invalid thresholds, missing aliases, or malformed flags before they cause silent runtime bugs for a tenant.",
        "Because JSON files cannot hold booleans.",
        "To bypass Git.",
        "To increase LLM temperature.",
      ],
      correctIndex: 0,
      explanations: [
        "Correct! Treating configuration as typed, schema-validated code prevents misconfiguration outages.",
        "JSON natively supports booleans.",
        "Configs are still versioned in Git or a config DB.",
        "Unrelated to sampling temperature.",
      ],
    },
  ],
};
