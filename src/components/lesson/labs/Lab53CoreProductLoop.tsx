"use client";

import { useState } from "react";
import { z } from "zod";
import { CheckCircle2, Layers, Play, XCircle } from "lucide-react";
import { useProgress } from "@/components/ProgressProvider";

const TenantConfigSchema = z.object({
  tenantId: z.string().min(1),
  features: z.object({
    requireTaxId: z.boolean(),
    enableHitl: z.boolean(),
  }),
  confidenceThreshold: z.number().min(0.5).max(0.99),
  fieldAliases: z.record(z.string(), z.string()),
});

const UNIFIED_CONFIGS = [
  {
    tenantId: "acme",
    features: { requireTaxId: true, enableHitl: true },
    confidenceThreshold: 0.85,
    fieldAliases: {},
  },
  {
    tenantId: "globex",
    features: { requireTaxId: true, enableHitl: true },
    confidenceThreshold: 0.85,
    fieldAliases: { vendor_code: "vendor_tax_id" },
  },
  {
    tenantId: "initech",
    features: { requireTaxId: false, enableHitl: true },
    confidenceThreshold: 0.92,
    fieldAliases: {},
  },
];

export function Lab53CoreProductLoop({ lessonId }: { lessonId: string }) {
  const { saveLabState } = useProgress();
  const [configJson, setConfigJson] = useState(
    JSON.stringify(UNIFIED_CONFIGS, null, 2)
  );
  const [results, setResults] = useState<
    Array<{ tenantId: string; pass: boolean; route: string; detail: string }> | null
  >(null);
  const [schemaError, setSchemaError] = useState<string | null>(null);

  const handleRunUnifiedModule = async () => {
    setSchemaError(null);
    let parsedRaw: unknown;
    try {
      parsedRaw = JSON.parse(configJson);
    } catch (err) {
      setSchemaError(err instanceof Error ? err.message : "Invalid JSON");
      return;
    }

    const arrayCheck = z.array(TenantConfigSchema).min(3).safeParse(parsedRaw);
    if (!arrayCheck.success) {
      setSchemaError(
        arrayCheck.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")
      );
      return;
    }

    const samplePayloads: Record<string, Record<string, unknown>> = {
      acme: { vendor_tax_id: null, confidence: 0.91 },
      globex: { vendor_code: "DE-8821", confidence: 0.91 },
      initech: { confidence: 0.88 },
    };

    const evaluated = arrayCheck.data.map((cfg) => {
      const raw = samplePayloads[cfg.tenantId] ?? { confidence: 0.9 };
      const normalized = { ...raw };
      for (const [legacy, canonical] of Object.entries(cfg.fieldAliases)) {
        if (legacy in normalized && !(canonical in normalized)) {
          normalized[canonical] = normalized[legacy];
        }
      }
      const conf = Number(normalized.confidence ?? 0);
      const missingTax = cfg.features.requireTaxId && !normalized.vendor_tax_id;
      const lowConf = conf < cfg.confidenceThreshold;
      const route =
        (missingTax || lowConf) && cfg.features.enableHitl
          ? "NEEDS_REVIEW"
          : "AUTO_APPROVE";

      const expectedRoute =
        cfg.tenantId === "acme"
          ? "NEEDS_REVIEW"
          : cfg.tenantId === "globex"
            ? "AUTO_APPROVE"
            : "NEEDS_REVIEW";

      return {
        tenantId: cfg.tenantId,
        pass: route === expectedRoute,
        route,
        detail: `taxId=${String(normalized.vendor_tax_id ?? "none")}, conf=${conf} vs ${cfg.confidenceThreshold}`,
      };
    });

    setResults(evaluated);
    const allPass = evaluated.every((e) => e.pass);
    await saveLabState(lessonId, {
      passed: allPass,
      lastInput: { tenantCount: arrayCheck.data.length },
      lastOutput: { allPass, evaluated },
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-white">
          <Layers className="h-3.5 w-3.5 text-cyan-400" />
          3 Customer Patches -&gt; 1 Reusable TenantConfig Spec
        </div>

        <p className="text-[11px] text-slate-400">
          Validate that one core module handles Acme (missing tax ID -&gt; review),
          Globex (alias <code>vendor_code</code> -&gt; auto-approve), and Initech (0.92
          threshold -&gt; review) via declarative config.
        </p>

        <textarea
          rows={11}
          value={configJson}
          onChange={(e) => setConfigJson(e.target.value)}
          aria-label="Tenant module config JSON"
          className="w-full rounded-md border border-slate-700 bg-[#0f1624] p-2.5 font-mono text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
        />

        <button
          type="button"
          onClick={handleRunUnifiedModule}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
        >
          <Play className="h-3.5 w-3.5" />
          Validate Config &amp; Run 3-Tenant Suite
        </button>
      </div>

      {schemaError && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/20 p-3 text-xs text-rose-200 font-mono">
          Config Schema Error: {schemaError}
        </div>
      )}

      {results && (
        <div className="space-y-2">
          {results.map((r) => (
            <div
              key={r.tenantId}
              className={`rounded-lg border p-3 text-xs flex items-center justify-between ${
                r.pass
                  ? "border-emerald-500/40 bg-emerald-950/20"
                  : "border-rose-500/40 bg-rose-950/20"
              }`}
            >
              <div>
                <div className="font-mono font-semibold text-white">
                  tenant={r.tenantId} -&gt; {r.route}
                </div>
                <div className="font-mono text-[10px] text-slate-400">{r.detail}</div>
              </div>
              {r.pass ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
