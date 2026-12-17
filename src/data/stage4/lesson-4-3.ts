import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson43: LessonContent = {
  meta: getLessonMeta("4.3")!,
  sections: [
    {
      id: "trace-waterfalls",
      heading: "1. Execution Trace Waterfalls & Latency Attribution",
      summary:
        "You cannot fix a 3x latency spike by guessing—instrument every span from embedding to retrieval, TTFT, decode, and downstream writes.",
      paragraphs: [
        "An AI request is a distributed pipeline, not a single `fetch()`. Every production request must emit a structured trace with a `traceId` and per-span timings: `embed_ms`, `vector_search_ms`, `rerank_ms`, `llm_ttft_ms` (Time-To-First-Token), `llm_decode_ms`, and `downstream_api_ms`, plus `prompt_tokens`, `completion_tokens`, `cache_hit`, and `unit_cost_usd`.",
        "When p95 latency jumps from 1.8s to 5.4s, the waterfall immediately tells you *where* the time went: if `llm_ttft_ms` jumped, your prompt prefix cache busted or context length grew; if `llm_decode_ms` jumped, `completion_tokens` exploded (e.g., verbose reasoning); if `vector_search_ms` jumped, your HNSW index hit a cold disk page or missing filter index.",
      ],
      failureModes: [
        "Logging only total request duration (`200 OK in 6200ms`) without span breakdown.",
        "Forgetting to track `finish_reason` and `retry_count`—hidden retries double p95 latency silently.",
      ],
    },
    {
      id: "incident-runbooks",
      heading: "2. Cost/Latency Budgets & Incident Runbooks",
      summary:
        "Every production AI service needs automated circuit breakers, fallback model routing, and a 5-minute incident runbook.",
      paragraphs: [
        "Set explicit SLO alerts on **p95 E2E latency**, **daily token spend**, and **schema/fallback rate**. When an upstream model provider degrades or spikes 3x in latency, your runbook should give on-call engineers immediate, safe levers: (1) shed non-critical reranking/verbose reasoning (`max_tokens` cap); (2) flip a feature flag to a faster fallback model/region; (3) enable semantic/exact response caching; or (4) degrade gracefully to human queue rather than timing out.",
      ],
      tradeoffs: [
        {
          option: "Single-Provider Hardcoded Endpoint",
          pros: "Simplest client code.",
          cons: "Provider outage or latency spike breaks your SLA 100%.",
          whenToUse: "Internal prototypes only.",
        },
        {
          option: "Timeout + Feature-Flagged Fallback Tier",
          pros: "Protects SLA during provider degradation; reversible in < 30s.",
          cons: "Requires testing fallback model against your Golden Dataset.",
          whenToUse: "All customer-facing production SLAs.",
        },
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-trace-span",
      title: "Structured AI Trace & Cost/Latency Logger (TypeScript)",
      language: "typescript",
      caption:
        "Captures per-span latency, token usage, unit cost, and SLA breach flags on every request.",
      code: `export interface TraceSpan {
  name: "embed" | "retrieve" | "rerank" | "llm_ttft" | "llm_decode" | "erp_write";
  durationMs: number;
}

export function analyzeTraceWaterfall(
  spans: TraceSpan[],
  slaBudgetMs = 2500,
  inputTokens = 2400,
  outputTokens = 320
) {
  const totalMs = spans.reduce((s, sp) => s + sp.durationMs, 0);
  const bottleneck = [...spans].sort((a, b) => b.durationMs - a.durationMs)[0];
  const unitCostUsd = (inputTokens * 0.15 + outputTokens * 0.6) / 1_000_000;

  return {
    totalMs,
    slaBreached: totalMs > slaBudgetMs,
    bottleneckSpan: bottleneck?.name,
    bottleneckPct: totalMs > 0 ? Math.round((bottleneck.durationMs / totalMs) * 100) : 0,
    unitCostUsd: Number(unitCostUsd.toFixed(6)),
  };
}`,
    },
    {
      id: "py-slo-alert",
      title: "Latency & Cost Anomaly Detector (Python)",
      language: "python",
      caption:
        "Triggers incident runbook when p95 latency or unit cost exceeds baseline thresholds.",
      code: `def evaluate_slo_health(p95_ms: float, sla_ms: float, cost_per_req: float, max_cost: float) -> dict:
    alerts = []
    if p95_ms > sla_ms:
        alerts.append(f"SLA_BREACH: p95 {p95_ms}ms > {sla_ms}ms")
    if cost_per_req > max_cost:
        alerts.append(f"COST_SPIKE: \${cost_per_req:.4f} > \${max_cost:.4f}")
    return {"healthy": len(alerts) == 0, "alerts": alerts}`,
    },
  ],
  diagram: {
    title: "Execution Trace Waterfall & Incident Runbook Routing",
    subtitle: "Click any span to inspect normal latency targets, bottleneck symptoms, and runbook actions.",
    viewBox: "0 0 880 230",
    nodes: [
      {
        id: "span-embed",
        label: "1. Embed Query",
        sublabel: "~35ms | $0.00001",
        x: 20,
        y: 70,
        width: 122,
        height: 76,
        kind: "input",
        whatHappens:
          "Converts user query into a dense vector via embedding API.",
        failureModes: [
          "Cold TLS connections or missing HTTP keep-alive add +150ms per request.",
        ],
        latencyImpact: "Target: 20–50ms.",
        costImpact: "Negligible (~$0.02 / 1M tokens).",
      },
      {
        id: "span-retrieve",
        label: "2. Hybrid Search",
        sublabel: "~40ms | BM25+Vec",
        x: 170,
        y: 70,
        width: 126,
        height: 76,
        kind: "process",
        whatHappens:
          "Runs parallel HNSW vector + BM25 search with pre-filtered tenant metadata.",
        failureModes: [
          "Unindexed metadata filter forces linear scan (spikes from 40ms to 1,200ms).",
        ],
        latencyImpact: "Target: 20–80ms.",
        costImpact: "Fixed DB/index infra.",
      },
      {
        id: "span-ttft",
        label: "3. LLM TTFT",
        sublabel: "~380ms | Prefill",
        x: 324,
        y: 70,
        width: 126,
        height: 76,
        kind: "model",
        whatHappens:
          "Model prefills system + RAG context and emits the very first output token.",
        failureModes: [
          "Dynamic timestamps in system prompt bust KV-cache, tripling TTFT.",
        ],
        latencyImpact: "Target: 250–600ms.",
        costImpact: "Drives input token cost (cache hits save 50–90%).",
      },
      {
        id: "span-decode",
        label: "4. LLM Decode",
        sublabel: "~650ms | Output",
        x: 478,
        y: 70,
        width: 128,
        height: 76,
        kind: "model",
        whatHappens:
          "Generates output tokens sequentially until EOS or `max_tokens`.",
        failureModes: [
          "Unbounded `max_tokens` or verbose chain-of-thought spikes decode to 4,000ms+.",
        ],
        latencyImpact: "Often 45–65% of total E2E latency.",
        costImpact: "Output tokens cost 3x–5x more than input tokens.",
      },
      {
        id: "slo-monitor",
        label: "5. SLO & Runbook",
        sublabel: "p95 < 2.5s Gate",
        x: 634,
        y: 70,
        width: 216,
        height: 76,
        kind: "gate",
        whatHappens:
          "Aggregates span waterfall, flags >50% bottleneck spans, and triggers fallback model / cache if SLA breaches.",
        failureModes: [
          "No automated fallback lever forces manual code deploys during incidents.",
        ],
        latencyImpact: "Async telemetry (< 1ms).",
        costImpact: "Prevents runaway spend during retry storms.",
      },
    ],
    edges: [
      { from: "span-embed", to: "span-retrieve" },
      { from: "span-retrieve", to: "span-ttft" },
      { from: "span-ttft", to: "span-decode" },
      { from: "span-decode", to: "slo-monitor" },
    ],
  },
  fdeScenario: {
    id: "fde-4-3",
    title: "Debugging a Sudden 3x Latency Spike in Production Without Breaking the SLA",
    clientContext:
      "Your customer's support assistant normally runs at 1.9s p95 (SLA limit: 2.5s). At 10:15 AM, p95 spikes to 5.8s and support agents start seeing timeouts.",
    messyConstraint:
      "Nothing was deployed by your team this morning. You have 10 minutes to diagnose the bottleneck and restore the 2.5s SLA.",
    question:
      "What is the fastest FDE incident-response sequence?",
    options: [
      {
        id: "opt-a",
        label: "Restart all web servers and hope the latency drops.",
        rationale: "Blind action without trace diagnosis.",
        isRecommended: false,
        feedback:
          "If the spike is caused by upstream LLM decode slowness or uncached 30k-token RAG payloads, restarting your stateless web servers changes nothing.",
      },
      {
        id: "opt-b",
        label:
          "Inspect the trace waterfall to isolate the spiking span (e.g., TTFT vs Decode vs Retrieval), then flip the runtime feature flag to the pre-validated fast fallback model / disable optional reranker to restore < 2.5s SLA while investigating root cause.",
        rationale: "Measure first, mitigate via pre-tested runbook lever.",
        isRecommended: true,
        feedback:
          "Exact production ops discipline. Trace waterfalls pinpoint whether it's provider degradation, cache busting, or DB slowness, while feature-flagged fallback restores the SLA in seconds.",
      },
      {
        id: "opt-c",
        label: "Raise the client timeout to 30 seconds and tell support agents to wait.",
        rationale: "Violates the agreed SLA.",
        isRecommended: false,
        feedback:
          "Hiding a 3x latency regression behind a longer timeout breaks operator UX and violates your SLA.",
      },
    ],
    fieldChecklist: [
      "Emit `traceId`, per-span `durationMs`, `promptTokens`, `completionTokens`, and `cacheHit` on every call.",
      "Alert when p95 exceeds 80% of SLA budget or retry rate > 2%.",
      "Maintain a feature-flagged fallback model pre-validated on your Golden Dataset.",
      "Keep a 1-page Incident Runbook mapping each span spike to its exact mitigation.",
    ],
  },
  quiz: [
    {
      id: "q4-3-1",
      scenario:
        "Your trace waterfall shows `embed: 30ms`, `retrieve: 45ms`, `llm_ttft: 400ms`, `llm_decode: 4,200ms` (total 4,675ms, SLA 2,500ms).",
      prompt: "Which optimization will cut total latency the most?",
      options: [
        "Caching embeddings in Redis (saves 30ms).",
        "Reducing output verbosity / `max_tokens` or switching to a faster-decoding model tier (targets the 4,200ms decode bottleneck).",
        "Switching from HNSW to brute-force vector search.",
        "Adding more few-shot examples to the prompt.",
      ],
      correctIndex: 1,
      explanations: [
        "Saving 30ms on a 4,675ms request is negligible.",
        "Correct! `llm_decode` accounts for 90% of E2E latency—shortening output tokens or tiering the model attacks the true bottleneck.",
        "Brute-force search makes retrieval slower.",
        "More input tokens increase TTFT without fixing decode speed.",
      ],
    },
    {
      id: "q4-3-2",
      scenario:
        "After a small prompt change, `llm_ttft` tripled from 350ms to 1,100ms even though total input tokens stayed at 12,000.",
      prompt: "What is a common cause of sudden TTFT tripling at constant prompt length?",
      options: [
        "Inserting a dynamic `current_timestamp` at the very top of the system prompt, busting prefix KV-caching on every request.",
        "Using `JSON.parse()` on the output.",
        "Setting `temperature: 0`.",
        "Using `const` instead of `let` in TypeScript.",
      ],
      correctIndex: 0,
      explanations: [
        "Correct! Prefix caching requires an identical static prefix; putting dynamic values at index 0 invalidates the cache on every call.",
        "`JSON.parse()` runs after the LLM finishes.",
        "Temperature doesn't affect prefill TTFT.",
        "Variable declarations have zero effect on LLM prefill.",
      ],
    },
    {
      id: "q4-3-3",
      scenario:
        "A model provider experiences a regional slowdown, pushing your p95 latency past SLA.",
      prompt: "Why should your fallback model already be pre-validated on your Golden Dataset?",
      options: [
        "So you know flipping the fallback feature flag restores latency *without* silently breaking JSON schemas or accuracy.",
        "Because fallback models don't support HTTP.",
        "To avoid writing TypeScript types.",
        "Because Golden Datasets automatically fix network outages.",
      ],
      correctIndex: 0,
      explanations: [
        "Correct! An untested fallback can trade a latency incident for an accuracy/schema incident.",
        "All model APIs use HTTP.",
        "TypeScript types are still required.",
        "Golden Datasets validate quality offline; feature flags handle runtime failover.",
      ],
    },
  ],
};
