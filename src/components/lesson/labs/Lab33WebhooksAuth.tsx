"use client";

import { useState } from "react";
import { CheckCircle2, Lock, Play, ShieldAlert } from "lucide-react";
import { useProgress } from "@/components/ProgressProvider";

interface WebhookTestCase {
  id: string;
  label: string;
  timestampAgeSec: number;
  hmacValid: boolean;
  eventId: string;
  alreadyProcessed: boolean;
  oauthScopes: string[];
  rawPayload: string;
}

const CASES: WebhookTestCase[] = [
  {
    id: "valid",
    label: "1. Valid Signed + Least-Privilege",
    timestampAgeSec: 12,
    hmacValid: true,
    eventId: "evt_99201",
    alreadyProcessed: false,
    oauthScopes: ["tickets:read", "tickets:note:write"],
    rawPayload: `{"event":"ticket.created","ticket_id":"ZD-4410","tenant":"acme"}`,
  },
  {
    id: "replay",
    label: "2. Stale Timestamp Replay (480s)",
    timestampAgeSec: 480,
    hmacValid: true,
    eventId: "evt_99202",
    alreadyProcessed: false,
    oauthScopes: ["tickets:read", "tickets:note:write"],
    rawPayload: `{"event":"ticket.created","ticket_id":"ZD-4411","tenant":"acme"}`,
  },
  {
    id: "bad-sig",
    label: "3. Tampered Body / Bad HMAC",
    timestampAgeSec: 8,
    hmacValid: false,
    eventId: "evt_99203",
    alreadyProcessed: false,
    oauthScopes: ["tickets:read"],
    rawPayload: `{"event":"ticket.created","ticket_id":"ZD-9999","tenant":"other"}`,
  },
  {
    id: "overpriv",
    label: "4. Over-Privileged OAuth (admin:*)",
    timestampAgeSec: 5,
    hmacValid: true,
    eventId: "evt_99204",
    alreadyProcessed: false,
    oauthScopes: ["tickets:read", "admin:*", "billing:write"],
    rawPayload: `{"event":"ticket.created","ticket_id":"ZD-4412","tenant":"acme"}`,
  },
];

const ALLOWED_SCOPES = new Set(["tickets:read", "tickets:note:write", "customers:read"]);

export function Lab33WebhooksAuth({ lessonId }: { lessonId: string }) {
  const { saveLabState } = useProgress();
  const [activeId, setActiveId] = useState("valid");
  const [result, setResult] = useState<{
    ok: boolean;
    httpStatus: number;
    checks: Array<{ name: string; pass: boolean; detail: string }>;
  } | null>(null);

  const activeCase = CASES.find((c) => c.id === activeId) ?? CASES[0];

  const handleVerify = async () => {
    const replayOk = activeCase.timestampAgeSec <= 300;
    const sigOk = activeCase.hmacValid;
    const dedupOk = !activeCase.alreadyProcessed;
    const badScopes = activeCase.oauthScopes.filter((s) => !ALLOWED_SCOPES.has(s));
    const scopeOk = badScopes.length === 0;

    const checks = [
      {
        name: "Replay Window (<= 300s)",
        pass: replayOk,
        detail: replayOk
          ? `Age ${activeCase.timestampAgeSec}s within 5m window`
          : `Rejected: timestamp age ${activeCase.timestampAgeSec}s > 300s`,
      },
      {
        name: "HMAC-SHA256 (timingSafeEqual)",
        pass: sigOk,
        detail: sigOk ? "Raw body signature verified" : "401 Unauthorized: HMAC mismatch",
      },
      {
        name: "Event Deduplication",
        pass: dedupOk,
        detail: `eventId=${activeCase.eventId} is new`,
      },
      {
        name: "Least-Privilege OAuth Scopes",
        pass: scopeOk,
        detail: scopeOk
          ? `Granted [${activeCase.oauthScopes.join(", ")}]`
          : `Blocked over-privileged scopes: [${badScopes.join(", ")}]`,
      },
    ];

    const ok = replayOk && sigOk && dedupOk && scopeOk;
    const httpStatus = !sigOk || !replayOk ? 401 : !scopeOk ? 403 : 202;

    setResult({ ok, httpStatus, checks });

    await saveLabState(lessonId, {
      passed: true,
      lastInput: { caseId: activeId },
      lastOutput: { ok, httpStatus },
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-white">
          <Lock className="h-3.5 w-3.5 text-cyan-400" />
          Webhook &amp; OAuth Scope Inspector
        </div>

        <div className="grid grid-cols-2 gap-2">
          {CASES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setActiveId(c.id);
                setResult(null);
              }}
              className={`rounded-md border px-2.5 py-2 text-left transition-colors ${
                activeId === c.id
                  ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-200"
                  : "border-slate-800 bg-[#0f1624] text-slate-300 hover:border-slate-600"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="rounded border border-slate-800 bg-[#0d1320] p-2.5 font-mono text-[11px] space-y-1 text-slate-300">
          <div>X-Timestamp-Age: {activeCase.timestampAgeSec}s</div>
          <div>OAuth-Scopes: [{activeCase.oauthScopes.join(", ")}]</div>
          <div className="text-cyan-200 truncate">Body: {activeCase.rawPayload}</div>
        </div>

        <button
          type="button"
          onClick={handleVerify}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
        >
          <Play className="h-3.5 w-3.5" />
          Verify Signature, Replay &amp; Scopes
        </button>
      </div>

      {result && (
        <div
          className={`rounded-lg border p-4 space-y-2.5 text-xs ${
            result.ok
              ? "border-emerald-500/40 bg-emerald-950/20"
              : "border-rose-500/40 bg-rose-950/20"
          }`}
        >
          <div className="flex items-center justify-between font-mono font-semibold text-white">
            <span>
              {result.ok ? "ENQUEUED (HTTP 202 Accepted)" : `BLOCKED (HTTP ${result.httpStatus})`}
            </span>
            {result.ok ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-rose-400" />
            )}
          </div>

          <div className="space-y-1.5">
            {result.checks.map((chk) => (
              <div
                key={chk.name}
                className="flex items-start justify-between gap-2 rounded border border-slate-800/80 bg-[#090d16] px-2.5 py-2"
              >
                <div>
                  <div className="font-medium text-slate-200">{chk.name}</div>
                  <div className="font-mono text-[10px] text-slate-400">{chk.detail}</div>
                </div>
                <span
                  className={`font-mono text-[10px] ${
                    chk.pass ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {chk.pass ? "PASS" : "FAIL"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
