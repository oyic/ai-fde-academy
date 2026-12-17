import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson51: LessonContent = {
  meta: getLessonMeta("5.1")!,
  sections: [
    {
      id: "model-tiering",
      heading: "1. Complexity Routing & Model Tiering",
      summary:
        "Running a frontier reasoning model on 100% of requests wastes 60%–80% of inference budget on trivial classification and extraction.",
      paragraphs: [
        "Not every query needs a frontier reasoning model. In production, 70%–85% of traffic consists of straightforward classification, entity extraction, or FAQ lookups that a fast/cheap mini model solves at >=97% parity with 5x–15x lower unit cost and 3x faster TTFT. Reserve balanced models for multi-document synthesis, and route only the hardest 5%–10% (complex legal/financial reconciliation, low-confidence escalations) to a reasoning tier.",
        "Implement routing with a deterministic pre-classifier or **cascade pattern**: try the fast/cheap tier first with strict schema + confidence scoring; if confidence < 0.85 or an invariant check fails, escalate only that single request to the reasoning tier.",
      ],
      tradeoffs: [
        {
          option: "All-Frontier Single Model",
          pros: "Zero routing logic; highest single-step capability.",
          cons: "3x–10x higher COGS, slower p95 latency, hits RPM limits faster.",
          whenToUse: "Low-volume internal tools (< 1,000 req/day) or early discovery.",
        },
        {
          option: "Tiered Router + Confidence Cascade",
          pros: "Cuts monthly inference bill by 60%–80% while holding accuracy steady.",
          cons: "Requires Golden Dataset validation across all tiers.",
          whenToUse: "Production workloads > 10k req/day.",
        },
      ],
    },
    {
      id: "caching-batching",
      heading: "2. Prompt Prefix Caching, Exact/Semantic Caching & Batch APIs",
      summary:
        "Stacking prefix KV-caching, response caching, and async 50%-off Batch APIs compounds savings without touching model quality.",
      paragraphs: [
        "Three caching layers apply at scale: (1) **Prompt Prefix Caching**: keep system instructions, tool schemas, and few-shot examples static at the top of the prompt so provider KV-caches give 50%–90% discounts on repeated input tokens; (2) **Exact/Semantic Response Cache** (Redis): deduplicate identical high-frequency queries (e.g., 'What is your return policy?') for $0 inference; (3) **Batch APIs**: for non-real-time nightly enrichment or backfills, submit JSONL batches at 50% lower token pricing with higher rate limits.",
      ],
      failureModes: [
        "Putting dynamic timestamps or user IDs at the start of the system prompt, invalidating prefix cache on every call.",
        "Caching responses without tenant_id or role in the Redis cache key (cross-tenant data leak!).",
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-model-router",
      title: "Confidence-Gated Model Tier Router (TypeScript)",
      language: "typescript",
      caption:
        "Routes traffic across fast/cheap, balanced, and reasoning tiers and computes monthly cost at scale.",
      code: `export type ModelTier = "fast" | "balanced" | "reasoning";

export interface TierPricing {
  inputPer1M: number;
  outputPer1M: number;
}

const PRICING: Record<ModelTier, TierPricing> = {
  fast: { inputPer1M: 0.15, outputPer1M: 0.6 },
  balanced: { inputPer1M: 2.5, outputPer1M: 10.0 },
  reasoning: { inputPer1M: 15.0, outputPer1M: 60.0 },
};

export function routeRequest(complexity: "simple" | "standard" | "complex"): ModelTier {
  if (complexity === "simple") return "fast";
  if (complexity === "standard") return "balanced";
  return "reasoning";
}

export function estimateMonthlyCost(
  dailyRequests: number,
  shares: Record<ModelTier, number>,
  avgInputTokens = 2000,
  avgOutputTokens = 300,
  cacheHitRate = 0.25
) {
  const effectiveDaily = dailyRequests * (1 - cacheHitRate);
  let dailyUsd = 0;

  for (const tier of ["fast", "balanced", "reasoning"] as const) {
    const reqs = effectiveDaily * shares[tier];
    const p = PRICING[tier];
    dailyUsd +=
      reqs * ((avgInputTokens * p.inputPer1M + avgOutputTokens * p.outputPer1M) / 1_000_000);
  }

  return { dailyUsd: Math.round(dailyUsd), monthlyUsd: Math.round(dailyUsd * 30) };
}`,
    },
    {
      id: "py-tenant-cache-key",
      title: "Tenant-Safe Response Cache Key (Python)",
      language: "python",
      caption:
        "Includes tenant_id, role, prompt_version, and normalized query hash so cached answers never leak across tenants.",
      code: `import hashlib

def build_cache_key(tenant_id: str, role: str, prompt_version: str, query: str) -> str:
    normalized = " ".join(query.lower().strip().split())
    digest = hashlib.sha256(normalized.encode("utf-8")).hexdigest()[:16]
    return f"rag_cache:{tenant_id}:{role}:{prompt_version}:{digest}"`,
    },
  ],
  diagram: {
    title: "Caching, Batching & Model Tiering Architecture",
    subtitle: "Click any node to inspect cache-key isolation, tier routing, and cost impact.",
    viewBox: "0 0 880 245",
    nodes: [
      {
        id: "req-in",
        label: "100k Req / Day",
        sublabel: "Sync + Async Jobs",
        x: 20,
        y: 75,
        width: 118,
        height: 76,
        kind: "input",
        whatHappens:
          "Separates real-time interactive traffic from async nightly batch jobs.",
        failureModes: [
          "Sending nightly 50k-doc backfills through real-time sync endpoints.",
        ],
        latencyImpact: "Batch queue keeps sync p95 clean.",
        costImpact: "Async Batch API immediately cuts token cost by 50%.",
      },
      {
        id: "resp-cache",
        label: "Response Cache",
        sublabel: "Tenant+Role Key",
        x: 168,
        y: 75,
        width: 128,
        height: 76,
        kind: "gate",
        whatHappens:
          "Checks Redis for exact/semantic match keyed by `(tenantId, role, promptVersion, queryHash)`.",
        failureModes: [
          "Omitting `tenantId` or `role` in cache key leaks private answers across users.",
        ],
        latencyImpact: "2–5ms on cache hit (skips LLM entirely).",
        costImpact: "20%–35% cache hit rate cuts total bill proportionally.",
      },
      {
        id: "tier-router",
        label: "Tier Router",
        sublabel: "Complexity Split",
        x: 326,
        y: 75,
        width: 125,
        height: 76,
        kind: "process",
        whatHappens:
          "Routes 70% simple tasks to Fast tier, 20% to Balanced, and 10% complex/escalated to Reasoning.",
        failureModes: [
          "Using an expensive LLM to decide which LLM to call without net savings.",
        ],
        latencyImpact: "< 2ms heuristic/classifier routing.",
        costImpact: "Primary driver of 60%+ COGS reduction.",
      },
      {
        id: "fast-tier",
        label: "Fast / Cheap",
        sublabel: "$0.15 / 1M in",
        x: 492,
        y: 20,
        width: 155,
        height: 62,
        kind: "output",
        whatHappens:
          "Handles extraction, tagging, and clean lookups with static prefix KV-caching.",
        failureModes: [
          "Low-confidence outputs not escalated to higher tier.",
        ],
        latencyImpact: "200–450ms TTFT.",
        costImpact: "10x–15x cheaper than balanced/frontier.",
      },
      {
        id: "balanced-tier",
        label: "Balanced Tier",
        sublabel: "$2.50 / 1M in",
        x: 492,
        y: 92,
        width: 155,
        height: 62,
        kind: "model",
        whatHappens:
          "Handles multi-doc RAG synthesis and nuanced customer drafts.",
        failureModes: [
          "Over-routing simple classification here.",
        ],
        latencyImpact: "450–900ms TTFT.",
        costImpact: "Moderate unit cost.",
      },
      {
        id: "reasoning-tier",
        label: "Reasoning Tier",
        sublabel: "$15.00 / 1M in",
        x: 492,
        y: 164,
        width: 155,
        height: 62,
        kind: "fallback",
        whatHappens:
          "Handles multi-constraint reconciliation and low-confidence cascade escalations.",
        failureModes: [
          "Running 100% of traffic on reasoning models blows budget.",
        ],
        latencyImpact: "1.5–6.0s.",
        costImpact: "Use strictly on hardest 5%–10%.",
      },
      {
        id: "cost-telemetry",
        label: "Unit Cost Ledger",
        sublabel: "60%+ Savings",
        x: 685,
        y: 75,
        width: 165,
        height: 76,
        kind: "output",
        whatHappens:
          "Tracks cost per request, cache hit rate, and cascade escalation rate per tenant.",
        failureModes: [
          "No per-tenant cost attribution hides unprofitable customer tiers.",
        ],
        latencyImpact: "Async.",
        costImpact: "Protects gross margin at scale.",
      },
    ],
    edges: [
      { from: "req-in", to: "resp-cache" },
      { from: "resp-cache", to: "tier-router", label: "Miss" },
      { from: "tier-router", to: "fast-tier", label: "70%" },
      { from: "tier-router", to: "balanced-tier", label: "20%" },
      { from: "tier-router", to: "reasoning-tier", label: "10%" },
      { from: "fast-tier", to: "cost-telemetry" },
      { from: "balanced-tier", to: "cost-telemetry" },
      { from: "reasoning-tier", to: "cost-telemetry" },
    ],
  },
  fdeScenario: {
    id: "fde-5-1",
    title: "Cutting a Client's AI Inference Bill by 60% While Holding Accuracy Steady",
    clientContext:
      "A SaaS client processes 100,000 support & extraction requests/day, all routed to a single frontier reasoning model. Their monthly AI bill just hit $48,000/month and CFO is threatening to pause expansion.",
    messyConstraint:
      "The VP of Engineering is afraid that switching everything to a tiny model will tank accuracy on their 12% complex multi-invoice disputes.",
    question:
      "How do you cut the bill by >= 60% without hurting accuracy on complex disputes?",
    options: [
      {
        id: "opt-a",
        label: "Swap 100% of traffic to the cheapest model with no fallback.",
        rationale: "Drops accuracy on the 12% complex disputes.",
        isRecommended: false,
        feedback:
          "Blindly downgrading complex disputes will fail your Golden Dataset checks and hurt customer trust.",
      },
      {
        id: "opt-b",
        label:
          "Enable tenant-scoped response caching, stabilize static prompt prefixes for KV-cache hits, and deploy a confidence-gated tier router (75% fast, 15% balanced, 10% reasoning) validated on their Golden Dataset.",
        rationale: "Targets 65–75% cost reduction with parity on hard cases.",
        isRecommended: true,
        feedback:
          "Exact FDE scaling playbook. Simple queries run 10x cheaper, repeated queries hit cache for $0, and hard disputes still get the reasoning tier.",
      },
      {
        id: "opt-c",
        label: "Truncate all customer inputs to 100 characters.",
        rationale: "Destroys context and accuracy.",
        isRecommended: false,
        feedback:
          "Blind truncation drops critical invoice details and breaks extraction.",
      },
    ],
    fieldChecklist: [
      "Audit traffic distribution across simple, standard, and complex queries.",
      "Include `tenantId`, `role`, and `promptVersion` in every Redis cache key.",
      "Keep system prompt + schema static at index 0 for prefix KV-cache discounts.",
      "Validate tiered router against the Golden Dataset before production cutover.",
    ],
  },
  quiz: [
    {
      id: "q5-1-1",
      scenario:
        "You add a Redis response cache in front of a multi-tenant RAG endpoint, keyed only by `sha256(userQuery)`.",
      prompt: "What critical security bug did you just introduce?",
      options: [
        "Redis cannot hash UTF-8 strings.",
        "Cross-tenant / cross-role data leakage: an intern in Tenant B asking the same question receives an answer cached from Tenant A's admin.",
        "Cache hits will increase LLM token spend.",
        "Prefix caching stops working.",
      ],
      correctIndex: 1,
      explanations: [
        "SHA-256 hashes any UTF-8 string cleanly.",
        "Correct! Every response cache key in a multi-tenant/RBAC system MUST include `tenantId`, `role`, and `promptVersion`.",
        "Cache hits reduce token spend.",
        "Response cache sits in front of the LLM call.",
      ],
    },
    {
      id: "q5-1-2",
      scenario:
        "75% of your 100k daily requests are simple intent classification; 25% require multi-step reasoning.",
      prompt: "Which architecture optimizes unit cost without sacrificing accuracy on hard cases?",
      options: [
        "Route all 100k requests to the reasoning tier.",
        "Confidence-gated model tiering: route simple/standard requests to fast/balanced models and escalate only low-confidence or complex cases to reasoning.",
        "Disable JSON Schema validation.",
        "Run 3 parallel reasoning calls per request.",
      ],
      correctIndex: 1,
      explanations: [
        "Overpays by 5x–10x on 75% of traffic.",
        "Correct! Tiering + confidence cascades preserve accuracy while cutting COGS by 60%+.",
        "Disabling validation breaks downstream parsers.",
        "Parallel reasoning triples cost.",
      ],
    },
    {
      id: "q5-1-3",
      scenario:
        "You need to enrich 200,000 historical CRM records overnight with no interactive user waiting.",
      prompt: "Which API pattern cuts token cost by ~50% while avoiding sync rate limits?",
      options: [
        "Batch API (async JSONL submission).",
        "Calling the real-time endpoint from a browser tab.",
        "Setting `temperature: 1.5`.",
        "Disabling `max_tokens`.",
      ],
      correctIndex: 0,
      explanations: [
        "Correct! Async Batch APIs offer ~50% lower token pricing and dedicated high-throughput quotas for non-interactive backfills.",
        "Browser tabs cannot reliably orchestrate 200k jobs.",
        "Temperature doesn't affect pricing.",
        "Unbounded `max_tokens` risks runaway output costs.",
      ],
    },
  ],
};
