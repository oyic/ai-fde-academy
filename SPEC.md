# Project: AI Engineering & Forward Deployed Engineering (FDE) Interactive Academy

Build a local, interactive web-based learning workbench using Next.js (App Router), TypeScript, Tailwind CSS, and SQLite/JSON local persistence (). No external paid services required—include mock LLM/API adapters with optional real OpenAI/Anthropic API key support via .

## Design & UX Requirements
- Dark, technical, high-contrast UI inspired by engineering documentation + interactive sandboxes.
- Left sidebar: Curriculum navigation (5 Stages, 15 Lessons) with completion badges, overall progress bar, and estimated time per lesson.
- Main pane: Split view on desktop (Detailed lesson + interactive diagram on the left; runnable lab / exercise / quiz / FDE field checklist on the right).
- Persist all progress, quiz scores, lab outputs, and FDE field notes locally in  so state survives refreshes and restarts.

## Detailed Curriculum (Every Lesson Must Include):
1. **Deep Technical Explanation** (architecture decisions, failure modes, exact trade-offs, production code snippets in TypeScript/Python).
2. **Interactive SVG/Mermaid Architecture Diagram** (clickable nodes that reveal what happens at that step, common failure modes, and latency/cost impact).
3. **Hands-On Lab / Code Exercise** (editable code or JSON config with instant validation and expected output comparison).
4. **FDE Field Scenario** (realistic messy customer constraint—e.g., RBAC leak, stale CRM webhook, hallucinated SQL—where the learner picks or writes the mitigation).
5. **Mastery Check** (3 scenario-based questions per lesson with detailed explanations for right and wrong answers).

### Stage 1: Foundations & Customer Discovery
- **1.1 Tokenization, Context Windows & Sampling Mechanics**
  - Interactive lab: Live token estimator + temperature/top-p response variance simulator.
  - FDE scenario: Why a client's creative prompt breaks downstream JSON parsers.
- **1.2 Structured Outputs & Deterministic Fallbacks**
  - Interactive lab: Write a Zod/JSON Schema for invoice/ticket extraction and test against malformed inputs.
  - FDE scenario: Handling partial fields and confidence scoring before writing to a client's ERP.
- **1.3 Customer Workflow Audits & Baseline Metrics**
  - Interactive lab: Build a 1-page Workflow Dossier (actor, trigger, data source, failure cost, SLA, latency budget).
  - FDE scenario: Scoping a pilot where the stakeholder asks to automate everything with an agent.

### Stage 2: Grounding, Retrieval (RAG) & Messy Data
- **2.1 Chunking Strategies & Hybrid Search (BM25 + Vector)**
  - Interactive lab: Compare fixed-size, semantic, and markdown-header chunking on a messy technical doc; inspect retrieval recall.
  - FDE scenario: Why pure vector search misses exact SKU codes, error codes, and policy IDs.
- **2.2 Permission-Aware RAG (RBAC / Multi-Tenant Isolation)**
  - Interactive lab: Simulate query-time metadata filtering across roles (, , ) to prove zero cross-tenant leakage.
  - FDE scenario: Auditing a customer's SharePoint/Drive folder before indexing.
- **2.3 SQL Grounding, Freshness & Data Drift**
  - Interactive lab: Validate LLM-generated SQL against a read-only schema allowlist and block destructive statements.
  - FDE scenario: Stale records and renamed columns breaking an executive Q&A bot.

### Stage 3: Workflows, Tool Calling & Bounded Agents
- **3.1 Typed Tool Calling & Execution Loops**
  - Interactive lab: Step through a bounded tool-calling state machine (max iterations, timeout, structured error return).
  - FDE scenario: Preventing infinite retry loops when a third-party webhook returns HTTP 429.
- **3.2 Read vs. Write Actions & Human-in-the-Loop (HITL)**
  - Interactive lab: Build an approval queue for high-impact write actions (refund, email send, DB update) with idempotency keys.
  - FDE scenario: Designing safe blast-radius limits for a customer support triage agent.
- **3.3 Integrating Legacy APIs, Webhooks & Auth**
  - Interactive lab: Map webhook payloads, signature verification, and least-privilege OAuth scopes.
  - FDE scenario: Working around a client API with no sandbox environment and strict rate limits.

### Stage 4: Evals, Guardrails & Production Ops
- **4.1 Building Golden Datasets & Automated Graders**
  - Interactive lab: Author a 10-case eval suite (happy path, edge case, refusal, adversarial) and run pass/fail diffing between Prompt v1 and Prompt v2.
  - FDE scenario: Proving to a skeptical VP that a model upgrade didn't regress accuracy.
- **4.2 Prompt Injection, PII Redaction & Refusal Testing**
  - Interactive lab: Test red-team payloads against a defense pipeline (input classifier, XML delimiter isolation, output PII scrubber).
  - FDE scenario: Untrusted user email content attempting to trigger an internal tool call.
- **4.3 Observability, Cost/Latency Budgets & Incident Runbooks**
  - Interactive lab: Inspect a mock execution trace waterfall (embedding latency, retrieval time, TTFT, token cost per request) and flag bottlenecks.
  - FDE scenario: Debugging a sudden 3x latency spike in production without breaking the SLA.

### Stage 5: Scale, Handoff & The Product Loop
- **5.1 Caching, Batching & Model Tiering**
  - Interactive lab: Route requests between fast/cheap, balanced, and reasoning models; calculate monthly cost savings at 100k requests/day.
  - FDE scenario: Cutting a client's AI inference bill by 60% while holding accuracy steady.
- **5.2 Executive Value Readouts & Pilot-to-Production Handoff**
  - Interactive lab: Generate a pilot readout report (baseline vs. current accuracy, time saved, error rate, open risks, rollback plan).
  - FDE scenario: Navigating a customer handover when their internal team lacks AI engineering experience.
- **5.3 Turning Field Workarounds into Core Product**
  - Interactive lab: Convert 3 custom customer patches into a single reusable module spec with feature flags and tenant config.
  - FDE scenario: Pushing back on one-off bespoke code that threatens long-term maintainability.

## Seed Content & Deliverables
- Pre-populate all 15 lessons with real, technically accurate copy, code examples, interactive diagrams, labs, and quizzes—no TODO or placeholder text.
- Include a top-level **Dashboard** showing: % completed, Stage breakdown, Quiz accuracy, and Saved FDE Artifacts (Workflow Dossiers, Eval Suites, Readouts).
- Add a clean  with setup instructions () and how to plug in a real API key later.
