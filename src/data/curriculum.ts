import type { LessonMeta, StageMeta } from "@/types/curriculum";

export const STAGES: StageMeta[] = [
  {
    id: 1,
    title: "Foundations & Customer Discovery",
    subtitle: "Token mechanics, deterministic schemas, and FDE workflow scoping",
  },
  {
    id: 2,
    title: "Grounding, Retrieval (RAG) & Messy Data",
    subtitle: "Hybrid search, RBAC isolation, and SQL freshness guarantees",
  },
  {
    id: 3,
    title: "Workflows, Tool Calling & Bounded Agents",
    subtitle: "Typed execution loops, HITL approval queues, and legacy auth",
  },
  {
    id: 4,
    title: "Evals, Guardrails & Production Ops",
    subtitle: "Golden datasets, injection defense, and trace observability",
  },
  {
    id: 5,
    title: "Scale, Handoff & The Product Loop",
    subtitle: "Model tiering, executive readouts, and core productization",
  },
];

export const LESSONS: LessonMeta[] = [
  {
    id: "1.1",
    stageId: 1,
    number: "1.1",
    title: "Tokenization, Context Windows & Sampling Mechanics",
    estimatedMinutes: 25,
    labSummary: "Live token estimator + temperature/top-p response variance simulator",
    fdeSummary: "Why a client's creative prompt breaks downstream JSON parsers",
    isImplemented: true,
  },
  {
    id: "1.2",
    stageId: 1,
    number: "1.2",
    title: "Structured Outputs & Deterministic Fallbacks",
    estimatedMinutes: 30,
    labSummary: "Write a Zod/JSON Schema for invoice/ticket extraction and test malformed inputs",
    fdeSummary: "Handling partial fields and confidence scoring before writing to a client's ERP",
    isImplemented: true,
  },
  {
    id: "1.3",
    stageId: 1,
    number: "1.3",
    title: "Customer Workflow Audits & Baseline Metrics",
    estimatedMinutes: 25,
    labSummary: "Build a 1-page Workflow Dossier (actor, trigger, data source, failure cost, SLA, latency budget)",
    fdeSummary: "Scoping a pilot where the stakeholder asks to automate everything with an agent",
    isImplemented: true,
  },
  {
    id: "2.1",
    stageId: 2,
    number: "2.1",
    title: "Chunking Strategies & Hybrid Search (BM25 + Vector)",
    estimatedMinutes: 30,
    labSummary: "Compare fixed-size, semantic, and markdown-header chunking on technical docs",
    fdeSummary: "Why pure vector search misses exact SKU codes, error codes, and policy IDs",
    isImplemented: false,
  },
  {
    id: "2.2",
    stageId: 2,
    number: "2.2",
    title: "Permission-Aware RAG (RBAC / Multi-Tenant Isolation)",
    estimatedMinutes: 30,
    labSummary: "Simulate query-time metadata filtering across roles to prove zero cross-tenant leakage",
    fdeSummary: "Auditing a customer's SharePoint/Drive folder before indexing",
    isImplemented: false,
  },
  {
    id: "2.3",
    stageId: 2,
    number: "2.3",
    title: "SQL Grounding, Freshness & Data Drift",
    estimatedMinutes: 25,
    labSummary: "Validate LLM-generated SQL against a read-only schema allowlist",
    fdeSummary: "Stale records and renamed columns breaking an executive Q&A bot",
    isImplemented: false,
  },
  {
    id: "3.1",
    stageId: 3,
    number: "3.1",
    title: "Typed Tool Calling & Execution Loops",
    estimatedMinutes: 30,
    labSummary: "Step through a bounded tool-calling state machine with max iterations and timeouts",
    fdeSummary: "Preventing infinite retry loops when a third-party webhook returns HTTP 429",
    isImplemented: false,
  },
  {
    id: "3.2",
    stageId: 3,
    number: "3.2",
    title: "Read vs. Write Actions & Human-in-the-Loop (HITL)",
    estimatedMinutes: 30,
    labSummary: "Build an approval queue for high-impact write actions with idempotency keys",
    fdeSummary: "Designing safe blast-radius limits for a customer support triage agent",
    isImplemented: false,
  },
  {
    id: "3.3",
    stageId: 3,
    number: "3.3",
    title: "Integrating Legacy APIs, Webhooks & Auth",
    estimatedMinutes: 25,
    labSummary: "Map webhook payloads, signature verification, and least-privilege OAuth scopes",
    fdeSummary: "Working around a client API with no sandbox environment and strict rate limits",
    isImplemented: false,
  },
  {
    id: "4.1",
    stageId: 4,
    number: "4.1",
    title: "Building Golden Datasets & Automated Graders",
    estimatedMinutes: 35,
    labSummary: "Author a 10-case eval suite and run pass/fail diffing between Prompt v1 and v2",
    fdeSummary: "Proving to a skeptical VP that a model upgrade didn't regress accuracy",
    isImplemented: false,
  },
  {
    id: "4.2",
    stageId: 4,
    number: "4.2",
    title: "Prompt Injection, PII Redaction & Refusal Testing",
    estimatedMinutes: 30,
    labSummary: "Test red-team payloads against a defense pipeline with XML delimiters and scrubbers",
    fdeSummary: "Untrusted user email content attempting to trigger an internal tool call",
    isImplemented: false,
  },
  {
    id: "4.3",
    stageId: 4,
    number: "4.3",
    title: "Observability, Cost/Latency Budgets & Incident Runbooks",
    estimatedMinutes: 25,
    labSummary: "Inspect a mock execution trace waterfall and flag bottlenecks",
    fdeSummary: "Debugging a sudden 3x latency spike in production without breaking the SLA",
    isImplemented: false,
  },
  {
    id: "5.1",
    stageId: 5,
    number: "5.1",
    title: "Caching, Batching & Model Tiering",
    estimatedMinutes: 25,
    labSummary: "Route requests across model tiers and calculate monthly savings at 100k req/day",
    fdeSummary: "Cutting a client's AI inference bill by 60% while holding accuracy steady",
    isImplemented: false,
  },
  {
    id: "5.2",
    stageId: 5,
    number: "5.2",
    title: "Executive Value Readouts & Pilot-to-Production Handoff",
    estimatedMinutes: 30,
    labSummary: "Generate a pilot readout report with baseline vs current accuracy and rollback plan",
    fdeSummary: "Navigating a customer handover when their internal team lacks AI engineering experience",
    isImplemented: false,
  },
  {
    id: "5.3",
    stageId: 5,
    number: "5.3",
    title: "Turning Field Workarounds into Core Product",
    estimatedMinutes: 25,
    labSummary: "Convert 3 custom customer patches into a reusable module spec with feature flags",
    fdeSummary: "Pushing back on one-off bespoke code that threatens long-term maintainability",
    isImplemented: false,
  },
];

export function getLessonMeta(id: string): LessonMeta | undefined {
  return LESSONS.find((lesson) => lesson.id === id);
}

export function getLessonsForStage(stageId: number): LessonMeta[] {
  return LESSONS.filter((lesson) => lesson.stageId === stageId);
}

export function getNextRecommendedLesson(completedLessons: string[]): LessonMeta {
  const completed = new Set(completedLessons);
  const nextImplemented = LESSONS.find((l) => l.isImplemented && !completed.has(l.id));
  return nextImplemented ?? LESSONS[0];
}
