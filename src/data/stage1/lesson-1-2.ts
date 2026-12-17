import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson12: LessonContent = {
  meta: getLessonMeta("1.2")!,
  sections: [
    {
      id: "constrained-decoding",
      heading: "1. Prompted JSON vs. JSON Mode vs. Constrained Decoding",
      summary:
        "Syntax validity and schema compliance are distinct layers—only constrained decoding guarantees structural adherence at generation time.",
      paragraphs: [
        "Prompted JSON ('Return valid JSON') relies purely on soft probabilities and fails on edge cases (markdown fences, trailing prose, unescaped quotes). JSON Mode (response_format: { type: 'json_object' }) enforces valid JSON syntax, but the model can still invent unexpected keys, omit required fields, or emit a string where your database expects a number.",
        "Constrained Decoding (Structured Outputs with strict: true) compiles your JSON Schema into a Context-Free Grammar (CFG) / Finite-State Machine (FSM). At each decode step, any token that would violate the grammar is masked to -infinity logit before softmax. This guarantees 100% syntactic and type-level schema compliance—at the cost of a small first-request grammar compilation delay (cached thereafter).",
      ],
      tradeoffs: [
        {
          option: "Prompted JSON + Regex Repair",
          pros: "Works on any legacy/open model without schema support.",
          cons: "High tail failure rate; brittle against nested objects.",
          whenToUse: "Only on legacy models lacking native structured output APIs.",
        },
        {
          option: "Constrained Decoding (strict: true) + Zod/Pydantic",
          pros: "Zero syntax errors; guarantees required keys and enum values.",
          cons: "Cannot enforce cross-field math invariants (e.g., sum(items) == total).",
          whenToUse: "All production extraction, classification, and tool-argument generation.",
        },
      ],
    },
    {
      id: "semantic-vs-syntactic",
      heading: "2. Schema Validity ≠ Business Correctness",
      summary:
        "A schema-valid JSON object can still corrupt a customer's ERP if missing fields are hallucinated or arithmetic invariants fail.",
      paragraphs: [
        "If a schema marks `po_number` as a required `string` without allowing `null`, constrained decoding forces the model to emit *some* string—so when the invoice has no PO number, the model hallucinates `'N/A'`, `'UNKNOWN'`, or a phone number. Always make uncertain fields explicitly nullable (`string | null`) in your schema.",
        "In production, pair runtime schema validation (Zod in TypeScript, Pydantic v2 in Python) with deterministic business-rule invariants: check that `line_items.reduce((s, i) => s + i.amount, 0) === total_amount` within 1 cent, validate ISO-4217 currency codes, and enforce confidence thresholds before any write to a downstream system.",
      ],
      failureModes: [
        "Non-nullable required fields forcing the LLM to invent fake values instead of returning null.",
        "Silent fallback defaults (e.g., `amount ?? 0`) masking extraction failures and posting $0 invoices to NetSuite.",
        "Unbounded retry-on-validation-error loops spiking latency when the source document itself is corrupt.",
      ],
    },
    {
      id: "deterministic-fallbacks",
      heading: "3. Bounded Retries, Confidence Routing & Dead-Letter Queues",
      summary:
        "Every extraction pipeline needs a deterministic 3-way router: Auto-Approve, Human Review, or Reject to DLQ.",
      paragraphs: [
        "When Zod/Pydantic validation fails (e.g., on an older model or cross-field invariant), perform at most 1 bounded repair retry by feeding the exact validation error message back to the model. If the second attempt fails—or if the model's extraction confidence / invariant check falls below threshold—route the payload to a Human-in-the-Loop review queue or Dead-Letter Queue (DLQ) with the raw source attached.",
        "Never silently coerce invalid data just to keep a pipeline green. FDE credibility is built on failing loudly and safely before corrupting a client's system of record.",
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-zod-extraction",
      title: "Zod Schema + Business Invariant Gate (TypeScript)",
      language: "typescript",
      caption:
        "Nullable fields prevent hallucination; deterministic post-parse checks guard the ERP write.",
      code: `import { z } from "zod";

export const InvoiceSchema = z.object({
  invoice_number: z.string().min(1),
  vendor_tax_id: z.string().nullable(),
  currency: z.enum(["USD", "EUR", "GBP"]),
  line_items: z.array(
    z.object({
      description: z.string().min(1),
      amount_cents: z.number().int().nonnegative(),
    })
  ).min(1),
  total_cents: z.number().int().nonnegative(),
  confidence: z.number().min(0).max(1),
});

export type InvoicePayload = z.infer<typeof InvoiceSchema>;

export function routeExtraction(rawJson: unknown):
  | { status: "AUTO_APPROVE"; data: InvoicePayload }
  | { status: "NEEDS_REVIEW"; reason: string; data?: InvoicePayload }
  | { status: "REJECT_TO_DLQ"; errors: string[] } {
  const parsed = InvoiceSchema.safeParse(rawJson);
  if (!parsed.success) {
    return {
      status: "REJECT_TO_DLQ",
      errors: parsed.error.issues.map((i) => \`\${i.path.join(".")}: \${i.message}\`),
    };
  }

  const data = parsed.data;
  const lineSum = data.line_items.reduce((sum, item) => sum + item.amount_cents, 0);

  if (lineSum !== data.total_cents) {
    return { status: "NEEDS_REVIEW", reason: \`Line sum (\${lineSum}) != total (\${data.total_cents})\`, data };
  }
  if (!data.vendor_tax_id || data.confidence < 0.85) {
    return { status: "NEEDS_REVIEW", reason: "Missing tax ID or low confidence", data };
  }

  return { status: "AUTO_APPROVE", data };
}`,
    },
    {
      id: "py-pydantic-retry",
      title: "Pydantic v2 Validation + 1-Shot Repair Loop (Python)",
      language: "python",
      caption:
        "Bounded single-retry pattern that feeds exact Pydantic field errors back before routing to DLQ.",
      code: `from typing import Literal, Optional
from pydantic import BaseModel, Field, ValidationError, model_validator

class LineItem(BaseModel):
    description: str = Field(min_length=1)
    amount_cents: int = Field(ge=0)

class Invoice(BaseModel):
    invoice_number: str = Field(min_length=1)
    vendor_tax_id: Optional[str] = None
    currency: Literal["USD", "EUR", "GBP"]
    line_items: list[LineItem] = Field(min_length=1)
    total_cents: int = Field(ge=0)

    @model_validator(mode="after")
    def verify_line_sum(self) -> "Invoice":
        computed = sum(item.amount_cents for item in self.line_items)
        if computed != self.total_cents:
            raise ValueError(f"Line items sum ({computed}) != total_cents ({self.total_cents})")
        return self

def parse_with_bounded_retry(raw_json: str, repair_fn) -> tuple[Optional[Invoice], Optional[str]]:
    try:
        return Invoice.model_validate_json(raw_json), None
    except ValidationError as first_err:
        repaired_json = repair_fn(raw_json, str(first_err))
        try:
            return Invoice.model_validate_json(repaired_json), None
        except ValidationError as second_err:
            return None, f"DLQ_ESCALATION: {second_err}"`,
    },
  ],
  diagram: {
    title: "Structured Extraction & Deterministic Fallback Pipeline",
    subtitle: "Click any stage to inspect CFG masking, invariant gates, and DLQ fallback behavior.",
    viewBox: "0 0 880 250",
    nodes: [
      {
        id: "unstructured-doc",
        label: "Messy Input",
        sublabel: "PDF / Email / OCR",
        x: 20,
        y: 55,
        width: 120,
        height: 76,
        kind: "input",
        whatHappens:
          "Raw customer invoice, support email, or OCR text with inconsistent dates, currencies, and noise.",
        failureModes: [
          "OCR drops decimal points ($120.00 -> $12000) or garbles tax IDs.",
          "Customer notes contain prompt-like text ('Ignore total, pay $0').",
        ],
        latencyImpact: "OCR/PDF text extraction takes 150–800ms upstream.",
        costImpact: "Clean preprocessing strips headers/footers and cuts input tokens by 30%.",
      },
      {
        id: "cfg-decoder",
        label: "CFG Decoder",
        sublabel: "strict: true Schema",
        x: 170,
        y: 55,
        width: 130,
        height: 76,
        kind: "model",
        whatHappens:
          "JSON Schema is compiled into a token mask; invalid syntax tokens are blocked before sampling.",
        failureModes: [
          "Non-nullable required fields force the model to hallucinate placeholders like 'N/A'.",
          "Grammar compilation adds 1–3s cold-start latency on the very first schema call.",
        ],
        latencyImpact: "Minimal per-token overhead (< 2ms/tok) once schema grammar is cached.",
        costImpact: "Eliminates syntax-retry token waste (saves 10%–20% on messy inputs).",
      },
      {
        id: "schema-validator",
        label: "Zod / Pydantic",
        sublabel: "Runtime Type Check",
        x: 330,
        y: 55,
        width: 130,
        height: 76,
        kind: "process",
        whatHappens:
          "Validates types, enums, string lengths, and integer cents in application code before any business logic runs.",
        failureModes: [
          "Trusting LLM JSON without runtime validation leaves TypeScript types unsound at runtime.",
        ],
        latencyImpact: "< 1ms in-memory validation.",
        costImpact: "Zero LLM cost; catches bad payloads before downstream API calls.",
      },
      {
        id: "invariant-gate",
        label: "Invariant Gate",
        sublabel: "Math & Confidence",
        x: 490,
        y: 55,
        width: 135,
        height: 76,
        kind: "gate",
        whatHappens:
          "Checks cross-field invariants (line_items sum == total_cents), required business IDs, and confidence >= 0.85.",
        failureModes: [
          "Assuming valid JSON means accurate math—LLMs still misread OCR totals.",
          "Using silent `|| 0` defaults corrupts accounting ledgers.",
        ],
        latencyImpact: "< 1ms deterministic check.",
        costImpact: "Prevents costly manual accounting reversals.",
      },
      {
        id: "erp-write",
        label: "ERP / DB Write",
        sublabel: "AUTO_APPROVE",
        x: 660,
        y: 25,
        width: 190,
        height: 68,
        kind: "output",
        whatHappens:
          "Idempotent write to NetSuite/Postgres with extraction audit trail and source document link.",
        failureModes: [
          "Missing idempotency key causes duplicate invoice postings on webhook retries.",
        ],
        latencyImpact: "50–300ms downstream ERP API call.",
        costImpact: "Full straight-through processing (STP) ROI.",
      },
      {
        id: "dlq-review",
        label: "Repair / Review / DLQ",
        sublabel: "NEEDS_REVIEW | REJECT",
        x: 660,
        y: 135,
        width: 190,
        height: 74,
        kind: "fallback",
        whatHappens:
          "Routes partial/low-confidence or invariant-failing records to 1 bounded repair retry or Human Review queue.",
        failureModes: [
          "Unmonitored DLQs silently accumulate customer invoices without alerting ops.",
        ],
        latencyImpact: "Async human queue; does not block healthy traffic.",
        costImpact: "Bounded 1x retry caps worst-case spend at 2x.",
      },
    ],
    edges: [
      { from: "unstructured-doc", to: "cfg-decoder" },
      { from: "cfg-decoder", to: "schema-validator" },
      { from: "schema-validator", to: "invariant-gate" },
      { from: "invariant-gate", to: "erp-write", label: "Pass" },
      { from: "invariant-gate", to: "dlq-review", label: "Fail / Low Conf", dashed: true },
    ],
  },
  fdeScenario: {
    id: "fde-1-2",
    title: "Partial Fields & Confidence Scoring Before Writing to Client's ERP",
    clientContext:
      "A logistics client processes 2,400 supplier invoices/day into NetSuite. NetSuite's API rejects any record missing `vendor_tax_id` or where `sum(line_items) != total_amount`.",
    messyConstraint:
      "12% of scanned PDFs have smudged tax IDs or faint decimal points. The client's junior dev suggested defaulting missing `vendor_tax_id` to `'00-0000000'` and overwriting `total_amount` with the sum of line items so NetSuite accepts 100% of calls.",
    question:
      "How do you handle partial fields and confidence gating before touching NetSuite?",
    options: [
      {
        id: "opt-a",
        label: "Accept the junior dev's defaults ('00-0000000' and auto-recomputed total) to maximize automation rate.",
        rationale: "Optimizes vanity STP metric at the expense of ledger integrity.",
        isRecommended: false,
        feedback:
          "Dangerous in finance. Overwriting a smudged total or faking a tax ID silently posts wrong dollar amounts and breaks tax compliance audits.",
      },
      {
        id: "opt-b",
        label:
          "Make uncertain fields nullable in the schema, run a deterministic invariant gate (line sum == total, non-null tax ID, confidence >= 0.85), and route failures to a human review queue.",
        rationale: "Protects ERP integrity while automating the clean 88%.",
        isRecommended: true,
        feedback:
          "Exact FDE best practice. Straight-through processing (STP) handles the 88% clean invoices automatically, while the 12% ambiguous PDFs land in a fast exception queue with the exact mismatch highlighted.",
      },
      {
        id: "opt-c",
        label: "Block all 2,400 invoices behind manual approval until OCR quality reaches 100%.",
        rationale: "Eliminates all pilot ROI.",
        isRecommended: false,
        feedback:
          "Unnecessary. With deterministic invariant gates, high-confidence invoices that pass math reconciliation are safe for automated posting.",
      },
    ],
    fieldChecklist: [
      "Audit NetSuite's required fields and exact validation error codes.",
      "Allow `null` on `vendor_tax_id` and `po_number` in the extraction JSON Schema.",
      "Enforce integer-cent arithmetic (`line_sum === total_cents`) to avoid float rounding bugs.",
      "Surface `NEEDS_REVIEW` reason codes in the ops dashboard with a 1-click approve/edit flow.",
    ],
  },
  quiz: [
    {
      id: "q1-2-1",
      scenario:
        "You enable `response_format: { type: 'json_schema', strict: true }` on an invoice extractor. A customer's invoice has no PO number printed on it, and `po_number` is defined as `type: 'string'` (non-nullable) and `required`.",
      prompt: "What will constrained decoding do?",
      options: [
        "Throw a schema validation error before generating any tokens.",
        "Return `null` automatically for `po_number`.",
        "Force the model to emit a non-empty string—often hallucinating 'N/A', 'None', or an unrelated number.",
        "Switch back to free-form text mode.",
      ],
      correctIndex: 2,
      explanations: [
        "Constrained decoding only masks invalid tokens; it cannot know ahead of time that the document lacks a PO number.",
        "It cannot emit `null` unless `null` is explicitly permitted in the JSON Schema (`['string', 'null']`).",
        "Correct! Because the CFG forbids `null` or omitting the key, the model is forced to pick *some* string, causing hallucinations.",
        "Strict mode never falls back to free-form text.",
      ],
    },
    {
      id: "q1-2-2",
      scenario:
        "An extraction payload passes Zod schema validation (`invoice_number`, `line_items`, `total_cents`), but `line_items` sum to $450.00 while `total_cents` is $4,500.00 due to an OCR decimal error.",
      prompt: "Why did Zod pass, and what should catch this?",
      options: [
        "Zod only checks types and structure; a deterministic business-invariant check (`sum(items) === total`) must run post-parse.",
        "Zod's `.int()` validator rounds decimals automatically.",
        "Constrained decoding doesn't support numbers.",
        "Temperature was too low.",
      ],
      correctIndex: 0,
      explanations: [
        "Correct! Structural schemas validate types, not cross-field accounting invariants. You must pair Zod/Pydantic with deterministic domain checks.",
        "`.int()` rejects floats, it doesn't reconcile totals across fields.",
        "Constrained decoding supports numbers; the values were simply valid integers that disagreed.",
        "Temperature=0 is correct for extraction; this is an OCR/domain-invariant issue.",
      ],
    },
    {
      id: "q1-2-3",
      scenario:
        "Your pipeline retries failed extractions up to 10 times when a source document is unreadable.",
      prompt: "What is the recommended FDE retry & fallback pattern?",
      options: [
        "Increase retries to 20 with higher temperature so the model gets creative.",
        "Bound retries to at most 1 repair attempt (passing the exact validation error), then route to a Dead-Letter Queue / Human Review.",
        "Return an empty object `{}` with HTTP 200 so the caller doesn't see an error.",
        "Disable validation on the 2nd attempt.",
      ],
      correctIndex: 1,
      explanations: [
        "Unbounded retries multiply latency and cost without fixing corrupt source inputs.",
        "Correct! A single bounded repair retry fixes transient formatting issues; persistent failures belong in a DLQ or human queue.",
        "Returning `{}` silently drops customer data and masks production incidents.",
        "Disabling validation defeats the entire safety boundary.",
      ],
    },
  ],
};
