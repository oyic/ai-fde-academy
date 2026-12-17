import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson33: LessonContent = {
  meta: getLessonMeta("3.3")!,
  sections: [
    {
      id: "webhook-verification",
      heading: "1. Webhook Signature Verification & Replay Prevention",
      summary:
        "Every inbound webhook endpoint is public on the internet—verify HMAC signatures over the raw body and reject stale timestamps.",
      paragraphs: [
        "Legacy CRMs, ticketing systems, and ERPs trigger AI workflows via HTTP webhooks. Never trust an unverified `POST /api/webhooks/crm` payload: an attacker can forge fake ticket events to trigger expensive LLM runs or exfiltrate data. Always compute an HMAC-SHA256 signature over the **raw unparsed request bytes** using `crypto.timingSafeEqual`, and reject timestamps older than 5 minutes to block replay attacks.",
        "Normalize messy vendor payloads at the ingress boundary into a canonical internal event (`{ eventId, source, tenantId, entityId, occurredAt }`) using Zod, and deduplicate on `eventId` because webhooks guarantee *at-least-once* delivery—not *exactly-once*.",
      ],
      failureModes: [
        "Parsing JSON first (`await req.json()`) and re-stringifying it before HMAC verification—key order/whitespace differences break signature checks.",
        "Using `===` instead of `crypto.timingSafeEqual` for HMAC comparison.",
        "Doing slow LLM work synchronously inside the webhook handler, causing the vendor to time out after 3s and retry 5 times.",
      ],
    },
    {
      id: "legacy-auth-scopes",
      heading: "2. Least-Privilege OAuth Scopes & No-Sandbox Legacy APIs",
      summary:
        "Enterprise clients frequently have legacy APIs with strict rate limits, shared admin keys, and zero staging sandboxes.",
      paragraphs: [
        "When integrating with a customer's OAuth/REST API, request only the minimal scopes needed (`tickets:read`, `notes:write`—never `admin:*` or `billing:write` if you only draft notes). Store tokens encrypted per-tenant and handle OAuth refresh-token rotation atomically so concurrent workers don't invalidate each other's refresh token.",
        "When a client has **no sandbox environment** and strict rate limits (e.g., 30 req/min), never develop directly against production. Record real anonymized HTTP fixtures into a **local mock/replay adapter** (VCR pattern) for development and CI, use a token-bucket rate limiter on outbound calls, and run Day-1 production tests in **read-only / shadow mode**.",
      ],
      tradeoffs: [
        {
          option: "Synchronous Webhook Processing",
          pros: "Simple architecture; no queue infra.",
          cons: "Fails vendor 3–5s webhook timeouts; causes duplicate retries.",
          whenToUse: "Never for LLM-backed webhooks.",
        },
        {
          option: "Verify + Enqueue + 202 Accepted",
          pros: "Responds in <50ms, deduplicates by `eventId`, absorbs traffic spikes.",
          cons: "Requires background worker / queue.",
          whenToUse: "All production webhook integrations.",
        },
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-webhook-hmac",
      title: "HMAC-SHA256 Webhook Verifier & Replay Guard (TypeScript)",
      language: "typescript",
      caption:
        "Verifies signature against raw request bytes with timingSafeEqual and enforces a 5-minute replay window.",
      code: `import crypto from "node:crypto";

export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  timestampHeader: string,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000)
): { ok: true } | { ok: false; reason: string } {
  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > 300) {
    return { ok: false, reason: "Timestamp outside 5-minute replay window" };
  }

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(\`\${ts}.\${rawBody}\`)
    .digest("hex");

  const provided = Buffer.from(signatureHeader.replace(/^v1=/, ""), "utf8");
  const expected = Buffer.from(expectedHex, "utf8");

  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return { ok: false, reason: "HMAC signature mismatch" };
  }

  return { ok: true };
}`,
    },
    {
      id: "py-oauth-token-bucket",
      title: "Least-Privilege Scope Audit & Rate-Limit Guard (Python)",
      language: "python",
      caption:
        "Validates OAuth scopes against an explicit allowlist before storing tenant credentials.",
      code: `ALLOWED_SCOPES = {"tickets:read", "tickets:note:write", "customers:read"}
FORBIDDEN_SCOPES = {"admin:*", "billing:write", "users:delete"}

def validate_oauth_scopes(granted_scopes: list[str]) -> dict:
    granted = set(granted_scopes)
    overprivileged = sorted(granted & FORBIDDEN_SCOPES)
    unknown = sorted(granted - ALLOWED_SCOPES - FORBIDDEN_SCOPES)

    return {
        "least_privilege_ok": len(overprivileged) == 0 and len(unknown) == 0,
        "overprivileged_scopes": overprivileged,
        "unknown_scopes": unknown,
    }`,
    },
  ],
  diagram: {
    title: "Legacy API, Webhook Ingress & Least-Privilege Auth Pipeline",
    subtitle: "Click any node to inspect HMAC verification, event deduplication, and rate-limited egress.",
    viewBox: "0 0 880 230",
    nodes: [
      {
        id: "webhook-in",
        label: "Webhook Ingress",
        sublabel: "Raw Bytes + Sig",
        x: 20,
        y: 70,
        width: 122,
        height: 76,
        kind: "input",
        whatHappens:
          "Receives raw HTTP POST bytes, `X-Signature`, and `X-Timestamp` headers from legacy CRM/ERP.",
        failureModes: [
          "Auto-parsing JSON before verifying HMAC breaks signature validation.",
        ],
        latencyImpact: "< 2ms.",
        costImpact: "Zero.",
      },
      {
        id: "hmac-gate",
        label: "HMAC + Replay",
        sublabel: "timingSafeEqual",
        x: 170,
        y: 70,
        width: 128,
        height: 76,
        kind: "gate",
        whatHappens:
          "Checks timestamp freshness (<= 300s) and verifies HMAC-SHA256 using constant-time comparison.",
        failureModes: [
          "Unverified webhook lets attackers trigger arbitrary AI workflows.",
        ],
        latencyImpact: "< 1ms.",
        costImpact: "Blocks forged traffic before queueing.",
      },
      {
        id: "dedup-queue",
        label: "Dedup & Ack 202",
        sublabel: "eventId Idempotent",
        x: 326,
        y: 70,
        width: 132,
        height: 76,
        kind: "process",
        whatHappens:
          "Normalizes payload with Zod, checks `eventId` dedup store, enqueues async job, and returns HTTP 202 in < 50ms.",
        failureModes: [
          "Running LLM synchronously causes 5s vendor timeout and duplicate retries.",
        ],
        latencyImpact: "10–40ms HTTP response.",
        costImpact: "Eliminates duplicate LLM runs on webhook retries.",
      },
      {
        id: "oauth-vault",
        label: "Scoped OAuth",
        sublabel: "Least-Privilege",
        x: 486,
        y: 70,
        width: 128,
        height: 76,
        kind: "model",
        whatHappens:
          "Fetches encrypted per-tenant OAuth token with minimal scopes (`tickets:read`, `notes:write`) and atomic refresh lock.",
        failureModes: [
          "Shared `admin:*` API key violates enterprise security review.",
        ],
        latencyImpact: "2–10ms token cache lookup.",
        costImpact: "Minimizes credential breach blast radius.",
      },
      {
        id: "egress-limiter",
        label: "Rate-Limited Egress",
        sublabel: "Token Bucket / Mock",
        x: 642,
        y: 70,
        width: 210,
        height: 76,
        kind: "output",
        whatHappens:
          "Executes outbound legacy API calls through a per-tenant rate limiter (or local VCR mock in dev/CI).",
        failureModes: [
          "Testing against a no-sandbox prod API exhausts customer rate limits.",
        ],
        latencyImpact: "Smooths bursts within vendor RPM limits.",
        costImpact: "Protects customer's production API quota.",
      },
    ],
    edges: [
      { from: "webhook-in", to: "hmac-gate" },
      { from: "hmac-gate", to: "dedup-queue", label: "Verified" },
      { from: "dedup-queue", to: "oauth-vault" },
      { from: "oauth-vault", to: "egress-limiter" },
    ],
  },
  fdeScenario: {
    id: "fde-3-3",
    title: "Working Around a Client API With No Sandbox & Strict Rate Limits",
    clientContext:
      "You need to integrate with a healthcare logistics client's legacy SOAP/REST API. They have no staging/sandbox environment—only production—and a strict 30 requests/minute global limit shared with their live ops dashboard.",
    messyConstraint:
      "Your team needs to run 50 integration tests and a 100-case eval suite before launch, but hitting production directly risks throttling their live warehouse operators.",
    question:
      "What is the right FDE engineering strategy to build and test safely?",
    options: [
      {
        id: "opt-a",
        label: "Run all 100 eval cases directly against production at 2:00 AM.",
        rationale: "Risky, non-reproducible, and still mutates live state.",
        isRecommended: false,
        feedback:
          "24/7 logistics warehouses still operate overnight, and running mutating tests against live production data is unacceptable.",
      },
      {
        id: "opt-b",
        label:
          "Capture 10–15 anonymized read-only fixture responses into a local VCR/mock adapter for dev & CI evals, enforce a strict token-bucket rate limiter on egress, and validate production in read-only shadow mode.",
        rationale: "Zero prod blast radius + deterministic CI testing.",
        isRecommended: true,
        feedback:
          "Classic FDE craft. Recording anonymized fixtures decouples your eval loop from production quotas, while a token-bucket limiter protects live ops on Day 1.",
      },
      {
        id: "opt-c",
        label: "Ask the client to disable rate limiting on their production API for 2 weeks.",
        rationale: "Risks taking down their live ops dashboard.",
        isRecommended: false,
        feedback:
          "Rate limits exist to protect their legacy DB from crashing. Never ask a customer to weaken production stability for your dev tests.",
      },
    ],
    fieldChecklist: [
      "Verify HMAC signatures on raw request bytes with `timingSafeEqual` + 5-min timestamp check.",
      "Acknowledge webhooks with HTTP 202 in < 50ms and deduplicate on `eventId`.",
      "Audit OAuth scopes and strip any `admin:*` or unneeded write permissions.",
      "Build a fixture-backed mock adapter for dev/CI when no customer sandbox exists.",
    ],
  },
  quiz: [
    {
      id: "q3-3-1",
      scenario:
        "Your Next.js webhook route parses `const body = await req.json()`, then computes `HMAC(JSON.stringify(body))` to verify the signature, and every request fails verification.",
      prompt: "Why is signature verification failing?",
      options: [
        "SHA-256 only works in Python.",
        "`JSON.stringify(body)` changes whitespace/key ordering compared to the exact raw bytes the sender signed.",
        "Webhooks must use `GET` instead of `POST`.",
        "You forgot to set `temperature: 0`.",
      ],
      correctIndex: 1,
      explanations: [
        "SHA-256 works identically in Node.js and Python.",
        "Correct! Always read `await req.text()` (raw bytes) and compute the HMAC before JSON parsing.",
        "Webhooks are delivered via POST.",
        "Webhooks are deterministic HTTP payloads, not LLM calls.",
      ],
    },
    {
      id: "q3-3-2",
      scenario:
        "A CRM webhook retries 4 times because your handler takes 12 seconds to call an LLM before returning HTTP 200.",
      prompt: "How should you architect the webhook handler?",
      options: [
        "Verify signature, deduplicate by `eventId`, enqueue the job for async processing, and return HTTP 202 within < 50ms.",
        "Increase the LLM temperature so it finishes faster.",
        "Return HTTP 500 so the CRM stops retrying.",
        "Disable signature verification to save time.",
      ],
      correctIndex: 0,
      explanations: [
        "Correct! Fast 202 acknowledgment + `eventId` deduplication prevents timeout-driven retry storms.",
        "Temperature doesn't meaningfully reduce latency.",
        "HTTP 500 triggers *more* retries from webhook senders.",
        "Signature verification takes < 1ms and is critical for security.",
      ],
    },
    {
      id: "q3-3-3",
      scenario:
        "A customer grants your integration an OAuth token with `admin:*` scope even though your workflow only reads tickets and posts internal notes.",
      prompt: "What should the FDE do?",
      options: [
        "Keep `admin:*` in case you need it later.",
        "Restrict the OAuth app to least-privilege scopes (`tickets:read`, `notes:write`) and enforce scope checks before storing tokens.",
        "Commit the OAuth token to GitHub for backup.",
        "Share the token across all customer tenants.",
      ],
      correctIndex: 1,
      explanations: [
        "Over-privileged tokens fail enterprise security audits and maximize breach blast radius.",
        "Correct! Least-privilege scopes protect both the customer and your platform.",
        "Never commit credentials to version control.",
        "Tokens must be strictly tenant-isolated.",
      ],
    },
  ],
};
