import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson31: LessonContent = {
  meta: getLessonMeta("3.1")!,
  sections: [
    {
      id: "typed-tool-calling",
      heading: "1. Typed Tool Contracts & Bounded Execution Loops",
      summary:
        "An autonomous agent loop without hard iteration, wall-clock, and token budgets is a denial-of-wallet bug waiting to happen.",
      paragraphs: [
        "In production, 'tool calling' is just structured output where the model selects a function name and JSON arguments from a strict schema, and your runtime executes the tool and appends a `tool` result message back into the conversation. The model never executes code directly—your orchestrator owns the loop, permissions, timeouts, and error handling.",
        "Every tool-calling loop must enforce four hard bounds: (1) `maxIterations` (typically 4–8 steps); (2) `wallClockTimeoutMs` (e.g., 15,000ms); (3) `perToolTimeoutMs` (e.g., 3,000ms); and (4) `maxConsecutiveErrors` (break immediately on 2–3 repeated failures). When a bound is hit, exit gracefully with a deterministic fallback message or escalate to a human rather than letting the model spin.",
      ],
      tradeoffs: [
        {
          option: "Fixed DAG / State Machine Workflow",
          pros: "Deterministic transitions, easy to test, predictable latency/cost.",
          cons: "Less flexible when step order genuinely varies by input.",
          whenToUse: "90% of enterprise workflows (triage, extraction, enrichment, routing).",
        },
        {
          option: "Bounded ReAct Tool Loop",
          pros: "Adapts tool sequence dynamically to multi-step investigations.",
          cons: "Higher token cost per turn; requires strict step/timeout/retry guards.",
          whenToUse: "Open-ended diagnostics or multi-source research within strict bounds.",
        },
      ],
    },
    {
      id: "structured-tool-errors",
      heading: "2. Returning Structured Tool Errors (Not Raw Stack Traces)",
      summary:
        "How you format a tool failure determines whether the LLM recovers cleanly or enters an infinite retry loop.",
      paragraphs: [
        "Never throw an unhandled exception out of a tool handler, and never return a raw 80-line stack trace. Return a compact, machine-readable JSON error object to the model: `{ ok: false, error_code: 'RATE_LIMITED', retryable: false, retry_after_sec: 60, guidance: 'Do not retry; inform user or queue async.' }`.",
        "Crucially, distinguish **retryable transient errors** (short network blip with exponential backoff + jitter capped at 2 attempts) from **non-retryable or long-wait errors** (`HTTP 400 Bad Request`, `HTTP 403 Forbidden`, `HTTP 429 Retry-After: 60s`). If you tell an LLM '429 failed, try again', it will burn 10 iterations hammering the same endpoint.",
      ],
      failureModes: [
        "Unbounded `while (true)` agent loop burning $40 in tokens on a single stuck request.",
        "Returning `{ error: 'failed' }` without `retryable: false`, causing the model to re-call the exact same invalid arguments.",
        "Missing `AbortController` timeouts on external HTTP calls, hanging worker threads for 120+ seconds.",
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-bounded-loop",
      title: "Bounded Tool-Calling State Machine (TypeScript)",
      language: "typescript",
      caption:
        "Enforces maxIterations, wall-clock timeout, per-tool AbortController timeout, and structured error returns.",
      code: `export interface ToolResult {
  ok: boolean;
  data?: unknown;
  error?: { code: string; retryable: boolean; guidance: string };
}

export async function runBoundedAgentLoop(
  stepModel: (history: unknown[]) => Promise<{ done: boolean; tool?: string; args?: unknown; answer?: string }>,
  executeTool: (name: string, args: unknown, signal: AbortSignal) => Promise<ToolResult>,
  opts = { maxIterations: 5, wallClockMs: 12_000, perToolMs: 3_000 }
) {
  const startedAt = Date.now();
  const history: unknown[] = [];
  let consecutiveErrors = 0;

  for (let iter = 1; iter <= opts.maxIterations; iter++) {
    if (Date.now() - startedAt > opts.wallClockMs) {
      return { status: "TIMEOUT_ESCALATE", iter, history };
    }

    const decision = await stepModel(history);
    if (decision.done) {
      return { status: "COMPLETED", answer: decision.answer, iter };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.perToolMs);
    try {
      const result = await executeTool(decision.tool!, decision.args, controller.signal);
      consecutiveErrors = result.ok ? 0 : consecutiveErrors + 1;
      history.push({ iter, tool: decision.tool, result });

      if (consecutiveErrors >= 2 || (result.error && !result.error.retryable)) {
        return { status: "HALTED_ON_TOOL_ERROR", error: result.error, iter };
      }
    } finally {
      clearTimeout(timer);
    }
  }

  return { status: "MAX_ITERATIONS_REACHED", iter: opts.maxIterations };
}`,
    },
    {
      id: "py-tool-error",
      title: "Structured HTTP 429 Tool Adapter (Python)",
      language: "python",
      caption:
        "Converts HTTP 429 / timeouts into structured non-retryable tool payloads so the LLM halts instead of looping.",
      code: `import httpx

def call_crm_tool(customer_id: str) -> dict:
    try:
        resp = httpx.get(
            f"https://api.client-crm.internal/v1/customers/{customer_id}",
            timeout=3.0,
        )
        if resp.status_code == 429:
            retry_after = resp.headers.get("Retry-After", "60")
            return {
                "ok": False,
                "error_code": "HTTP_429_RATE_LIMITED",
                "retryable": False,
                "guidance": f"Rate limited for {retry_after}s. Stop calling CRM and queue async retry.",
            }
        resp.raise_for_status()
        return {"ok": True, "data": resp.json()}
    except httpx.TimeoutException:
        return {
            "ok": False,
            "error_code": "UPSTREAM_TIMEOUT",
            "retryable": False,
            "guidance": "CRM timed out after 3s. Escalate to async worker.",
        }`,
    },
  ],
  diagram: {
    title: "Bounded Tool-Calling State Machine",
    subtitle: "Click any state to inspect iteration guards, per-tool timeouts, and structured error exits.",
    viewBox: "0 0 880 245",
    nodes: [
      {
        id: "init-budget",
        label: "Init Budgets",
        sublabel: "maxIter=5, 12s",
        x: 20,
        y: 75,
        width: 118,
        height: 76,
        kind: "input",
        whatHappens:
          "Initializes `maxIterations`, `wallClockDeadline`, and `consecutiveErrors = 0` before the first model call.",
        failureModes: [
          "Omitting wall-clock deadline allows slow tool calls to hang workers indefinitely.",
        ],
        latencyImpact: "< 1ms.",
        costImpact: "Caps worst-case token spend per request.",
      },
      {
        id: "model-step",
        label: "Model Step",
        sublabel: "Select Tool / Answer",
        x: 168,
        y: 75,
        width: 126,
        height: 76,
        kind: "model",
        whatHappens:
          "LLM either emits a final answer (`done: true`) or selects a typed tool + schema-validated arguments.",
        failureModes: [
          "Calling a tool with hallucinated IDs when schema lacks enum/regex constraints.",
        ],
        latencyImpact: "300–900ms per iteration.",
        costImpact: "History grows on each iteration—watch cumulative input tokens.",
      },
      {
        id: "guard-check",
        label: "Bounds Gate",
        sublabel: "Iter & Deadline",
        x: 325,
        y: 75,
        width: 120,
        height: 76,
        kind: "gate",
        whatHappens:
          "Checks `iter <= maxIterations`, `now < wallClockDeadline`, and validates tool arguments with Zod.",
        failureModes: [
          "Executing unvalidated LLM arguments directly against SQL/HTTP APIs.",
        ],
        latencyImpact: "< 1ms.",
        costImpact: "Prevents runaway loops.",
      },
      {
        id: "tool-exec",
        label: "Tool Executor",
        sublabel: "3s AbortTimeout",
        x: 478,
        y: 75,
        width: 128,
        height: 76,
        kind: "process",
        whatHappens:
          "Runs the external API/DB call under an `AbortController` timeout and catches all network/HTTP errors.",
        failureModes: [
          "Uncaught exceptions crash the whole agent turn instead of returning structured feedback.",
        ],
        latencyImpact: "50–3000ms bounded.",
        costImpact: "Zero LLM cost during tool execution.",
      },
      {
        id: "final-exit",
        label: "Final Answer",
        sublabel: "COMPLETED",
        x: 645,
        y: 22,
        width: 205,
        height: 68,
        kind: "output",
        whatHappens:
          "Returns verified final output and telemetry trace (iterations used, total latency, tool calls).",
        failureModes: [
          "Missing trace logs makes debugging multi-step failures impossible.",
        ],
        latencyImpact: "Sum of iterations.",
        costImpact: "Tracked per-run in observability.",
      },
      {
        id: "error-halt",
        label: "Structured Halt",
        sublabel: "429 / Timeout / MaxIter",
        x: 645,
        y: 138,
        width: 205,
        height: 72,
        kind: "fallback",
        whatHappens:
          "Halts loop on non-retryable error (e.g., HTTP 429) or max iterations and routes to async retry / human fallback.",
        failureModes: [
          "Letting the model retry HTTP 429 inside the synchronous chat loop.",
        ],
        latencyImpact: "Fails fast instead of burning 15s.",
        costImpact: "Saves 3x–10x wasted retry tokens.",
      },
    ],
    edges: [
      { from: "init-budget", to: "model-step" },
      { from: "model-step", to: "guard-check" },
      { from: "guard-check", to: "tool-exec", label: "Tool Call" },
      { from: "model-step", to: "final-exit", label: "Done", dashed: false },
      { from: "tool-exec", to: "error-halt", label: "Non-Retryable / Limit", dashed: true },
    ],
  },
  fdeScenario: {
    id: "fde-3-1",
    title: "Preventing Infinite Retry Loops When a Third-Party Webhook Returns HTTP 429",
    clientContext:
      "A customer's order-enrichment agent calls a legacy shipping carrier API inside a tool-calling loop. During peak afternoon traffic, the carrier API returns `HTTP 429 Too Many Requests` with `Retry-After: 45`.",
    messyConstraint:
      "Currently, the tool throws an error string `'Carrier API failed: 429'`, and the LLM immediately responds 'Let me try calling the shipping tool again!'—burning all 15 allowed iterations in 4 seconds and hammering the carrier API even harder.",
    question:
      "How do you fix this in the tool runtime so the agent never loops on HTTP 429?",
    options: [
      {
        id: "opt-a",
        label: "Add 'Please do not retry 429 errors' to the system prompt.",
        rationale: "Soft prompt rule; unreliable under pressure.",
        isRecommended: false,
        feedback:
          "Prompts are probabilistic. If the model still emits a tool call, your runtime shouldn't allow it to hammer a rate-limited vendor.",
      },
      {
        id: "opt-b",
        label:
          "Return a structured error `{ ok: false, retryable: false, code: 'RATE_LIMITED' }`, enforce a deterministic circuit-breaker/halt in the loop state machine on non-retryable errors, and enqueue the job for async backoff.",
        rationale: "Deterministic runtime guard + async recovery.",
        isRecommended: true,
        feedback:
          "Exact FDE production pattern. The orchestrator—not the LLM—enforces retry policies, halts the synchronous loop immediately, and hands off to an async queue respecting `Retry-After`.",
      },
      {
        id: "opt-c",
        label: "Sleep for 45 seconds synchronously inside the tool call.",
        rationale: "Blocks HTTP worker and times out user request.",
        isRecommended: false,
        feedback:
          "Sleeping 45s inside a synchronous API request exhausts connection pools and triggers gateway 504 timeouts.",
      },
    ],
    fieldChecklist: [
      "Enforce `maxIterations <= 6` and `wallClockTimeoutMs <= 15000` in the loop orchestrator.",
      "Wrap every external tool call with `AbortController` per-call timeout.",
      "Return structured `{ ok, error_code, retryable, guidance }` objects—never raw stack traces.",
      "Halt synchronously on `retryable: false` (429/401/403) and push to an async backoff queue.",
    ],
  },
  quiz: [
    {
      id: "q3-1-1",
      scenario:
        "An agent loop has `maxIterations = 20` and no `wallClockTimeoutMs`. A CRM tool hangs for 60 seconds per call.",
      prompt: "What is the worst-case failure mode?",
      options: [
        "The model automatically switches to a faster CRM.",
        "A single stuck request can tie up a server worker for 20 minutes and hit upstream gateway timeouts.",
        "JSON Schema prevents the CRM from hanging.",
        "Temperature=0 cancels slow HTTP requests.",
      ],
      correctIndex: 1,
      explanations: [
        "Models have no control over network sockets.",
        "Correct! Both per-tool `AbortController` timeouts and an overall `wallClockTimeoutMs` are mandatory.",
        "Schemas only validate JSON shapes, not network latency.",
        "Temperature only affects token sampling.",
      ],
    },
    {
      id: "q3-1-2",
      scenario:
        "A tool receives `HTTP 429 Too Many Requests` from a vendor API.",
      prompt: "Who should own the retry/backoff decision—the LLM or the loop orchestrator?",
      options: [
        "The LLM, by asking it to count to 10 before calling the tool again.",
        "The deterministic loop orchestrator, which halts synchronous retries on `retryable: false` and schedules async backoff.",
        "The browser frontend.",
        "Neither—just ignore 429s and return `{ ok: true }`.",
      ],
      correctIndex: 1,
      explanations: [
        "LLMs cannot sleep or reliably manage rate-limit budgets.",
        "Correct! Rate limiting, circuit breaking, and backoff belong in deterministic runtime code.",
        "Clients cannot manage backend vendor rate limits.",
        "Returning fake success silently corrupts workflows.",
      ],
    },
    {
      id: "q3-1-3",
      scenario:
        "Your tool handler catches a `TypeError: Cannot read properties of undefined` and returns the full 40-line Node.js stack trace to the LLM.",
      prompt: "Why is this an anti-pattern?",
      options: [
        "It wastes input tokens, confuses the model into retrying bad inputs, and risks leaking internal file paths into user-facing answers.",
        "Node.js cannot serialize stack traces.",
        "Stack traces make the model faster.",
        "It automatically triggers `DROP TABLE`.",
      ],
      correctIndex: 0,
      explanations: [
        "Correct! Return a concise, structured `{ ok: false, error_code, retryable, guidance }` payload instead.",
        "Stack traces are plain strings, just noisy and unsafe.",
        "Extra tokens slow down prefill.",
        "Stack traces don't execute SQL.",
      ],
    },
  ],
};
