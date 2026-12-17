import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SimulateSchema = z.object({
  prompt: z.string().min(1).max(8000),
  systemPrompt: z.string().max(4000).optional().default(""),
  temperature: z.number().min(0).max(1.5).default(0.2),
  topP: z.number().min(0.05).max(1).default(1),
  samples: z.number().int().min(1).max(5).default(5),
  useLiveApi: z.boolean().optional().default(false),
});

interface SimulatedSample {
  index: number;
  text: string;
  validJson: boolean;
  parseError?: string;
  finishReason: "stop" | "length";
  entropyScore: number;
}

function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 3.7));
}

function buildDeterministicMockSamples(
  prompt: string,
  temperature: number,
  topP: number,
  samples: number
): SimulatedSample[] {
  const wantsJson = /json|schema|extract|invoice|ticket|classification/i.test(prompt);
  const spread = temperature * (0.4 + 0.6 * topP);

  const cleanJson = JSON.stringify(
    {
      intent: "billing_dispute",
      priority: "high",
      requires_human_review: true,
      confidence: 0.94,
    },
    null,
    2
  );

  const variantPool: Array<{ text: string; validJson: boolean; parseError?: string }> = [
    {
      text: cleanJson,
      validJson: true,
    },
    {
      text: `{\n  "intent": "invoice_inquiry",\n  "priority": "high",\n  "requires_human_review": true,\n  "confidence": 0.91\n}`,
      validJson: true,
    },
    {
      text: `Sure! Here is the extracted JSON payload:\n\`\`\`json\n${cleanJson}\n\`\`\``,
      validJson: false,
      parseError: "Unexpected token 'S' at position 0 (markdown prose wrapper)",
    },
    {
      text: `{\n  "intent": "billing_dispute",\n  "priority": "urgent",\n  "requires_human_review": "yes",\n  "confidence": 0.87,\n}`,
      validJson: false,
      parseError: "Trailing comma after property value in JSON at position 104",
    },
    {
      text: `{\n  "intent": "refund_request",\n  "priority": "high",\n  "requires_human_review": true,\n  "confidence": 0.78\n} // Note: customer mentioned duplicate charge`,
      validJson: false,
      parseError: "Unexpected non-whitespace character '//' after JSON",
    },
  ];

  const prosePool = [
    "Route to Tier-2 Billing Ops with invoice #INV-4092 attached for manual ledger check.",
    "Escalate to Billing Operations: duplicate charge detected on INV-4092; verify Stripe settlement first.",
    "Recommended action: pause automated dunning, tag ticket as billing_dispute, and notify account owner.",
    "Let's carefully review this! First, check the ERP ledger for INV-4092, then reach out to the client.",
    "Ticket appears urgent—suggesting immediate manual review by Finance before issuing any credit memo.",
  ];

  const results: SimulatedSample[] = [];
  for (let i = 0; i < samples; i++) {
    if (wantsJson) {
      let chosen = variantPool[0];
      if (spread >= 0.85) {
        chosen = variantPool[i % variantPool.length];
      } else if (spread >= 0.45) {
        chosen = i % 3 === 2 ? variantPool[2] : i % 2 === 1 ? variantPool[1] : variantPool[0];
      } else if (spread >= 0.2) {
        chosen = i === 3 ? variantPool[1] : variantPool[0];
      }

      results.push({
        index: i + 1,
        text: chosen.text,
        validJson: chosen.validJson,
        parseError: chosen.parseError,
        finishReason: "stop",
        entropyScore: Number(Math.min(1, spread * (0.75 + i * 0.06)).toFixed(2)),
      });
    } else {
      const idx = spread < 0.15 ? 0 : i % Math.max(1, Math.min(prosePool.length, Math.ceil(spread * 4)));
      results.push({
        index: i + 1,
        text: prosePool[idx],
        validJson: false,
        finishReason: "stop",
        entropyScore: Number(Math.min(1, spread * (0.65 + i * 0.08)).toFixed(2)),
      });
    }
  }

  return results;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = SimulateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid simulation request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { prompt, systemPrompt, temperature, topP, samples, useLiveApi } = parsed.data;
    const openAiKey = process.env.OPENAI_API_KEY;

    if (useLiveApi && openAiKey) {
      const liveOutputs: SimulatedSample[] = [];
      for (let i = 0; i < Math.min(samples, 3); i++) {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            temperature: Math.min(temperature, 1.4),
            top_p: topP,
            max_tokens: 220,
            messages: [
              ...(systemPrompt ? [{ role: "system", content: systemPrompt }] : []),
              { role: "user", content: prompt },
            ],
          }),
        });

        if (!res.ok) {
          throw new Error(`OpenAI API returned ${res.status}`);
        }

        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
        };
        const text = data.choices?.[0]?.message?.content ?? "";
        let validJson = false;
        let parseError: string | undefined;
        try {
          JSON.parse(text);
          validJson = true;
        } catch (err) {
          parseError = err instanceof Error ? err.message : "Invalid JSON";
        }

        liveOutputs.push({
          index: i + 1,
          text,
          validJson,
          parseError,
          finishReason: "stop",
          entropyScore: Number(Math.min(1, temperature * topP).toFixed(2)),
        });
      }

      return NextResponse.json({
        provider: "openai-live",
        model: "gpt-4o-mini",
        liveAvailable: true,
        outputs: liveOutputs,
        usage: {
          inputTokens: estimateTokens(systemPrompt) + estimateTokens(prompt),
          estimatedOutputTokens: liveOutputs.reduce((acc, s) => acc + estimateTokens(s.text), 0),
        },
      });
    }

    const mockOutputs = buildDeterministicMockSamples(prompt, temperature, topP, samples);

    return NextResponse.json({
      provider: "mock-deterministic",
      model: "fde-sim-4o-mini",
      liveAvailable: Boolean(openAiKey || process.env.ANTHROPIC_API_KEY),
      outputs: mockOutputs,
      usage: {
        inputTokens: estimateTokens(systemPrompt) + estimateTokens(prompt),
        estimatedOutputTokens: mockOutputs.reduce((acc, s) => acc + estimateTokens(s.text), 0),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Simulation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
