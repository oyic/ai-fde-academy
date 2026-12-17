import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson11: LessonContent = {
  meta: getLessonMeta("1.1")!,
  sections: [
    {
      id: "bpe-tokenization",
      heading: "1. Byte-Pair Encoding (BPE) & Token Inflation",
      summary:
        "LLMs never read characters or words directly—they process integer token IDs produced by a subword vocabulary.",
      paragraphs: [
        "Modern frontier models use Byte-Pair Encoding (BPE) vocabularies (e.g., cl100k_base with ~100k tokens, o200k_base with ~200k tokens). Common English words with a leading space (like ' invoice') map to a single token, while rare identifiers, UUIDs, stacked punctuation, and non-Latin scripts fragment into many small subwords or raw UTF-8 byte fallbacks.",
        "In Forward Deployed Engineering, token inflation silently blows up both latency and cost. Pretty-printed JSON with 4-space indentation, repeated keys across 500 array items, or unformatted SQL dumps can consume 2x–3x more tokens than compact JSON or CSV. Worse, numeric IDs like '84920193' are not tokenized as one number—they split into arbitrary 2–3 digit chunks ('849', '201', '93'), which also degrades arithmetic reliability.",
      ],
      failureModes: [
        "Passing raw HTML/XML or base64-encoded attachments into the prompt, exhausting a 128k context window on boilerplate tags.",
        "Assuming 1 token ≈ 4 characters for Japanese, Korean, or minified UUIDs (actual ratio often drops to 1.2–1.8 chars/token).",
        "Trailing whitespace in few-shot prompts shifting BPE merge boundaries and altering next-token probabilities.",
      ],
    },
    {
      id: "context-budgeting",
      heading: "2. Context Window Anatomy & Attention Decay",
      summary:
        "A 128k context window is a shared memory pool—not free infinite RAM. Input + output share the same ceiling.",
      paragraphs: [
        "Every inference call budgets tokens across five competing buckets: System Instructions, Tool/Schema Definitions, Few-Shot Examples, Retrieved Context (RAG/History), and Reserved Output (max_tokens). If your input consumes 126,000 tokens of a 128,000-token window and you request max_tokens: 4096, the API will either reject the request (HTTP 400) or silently truncate.",
        "Even when inputs fit, transformer self-attention exhibits 'Lost in the Middle' U-shaped recall: tokens at the very beginning (system prompt) and very end (latest user turn) receive stronger attention weight than facts buried at 40%–70% depth. Additionally, KV-cache memory scales linearly with sequence length, meaning Time-To-First-Token (TTFT) degrades noticeably as prompts grow from 2k to 60k tokens.",
      ],
      tradeoffs: [
        {
          option: "Stuff entire customer PDF into context",
          pros: "Zero chunking pipeline required; preserves cross-page references.",
          cons: "High TTFT (2–6s), linear cost per query, attention dilution on needle facts.",
          whenToUse: "Single-document deep analysis < 30k tokens with prompt caching.",
        },
        {
          option: "Strict token-budgeted assembler",
          pros: "Predictable p95 latency, bounded COGS, protects system prompt priority.",
          cons: "Requires priority-ordered truncation and tiktoken pre-flight counting.",
          whenToUse: "All production multi-turn, RAG, and high-throughput customer workflows.",
        },
      ],
    },
    {
      id: "sampling-mechanics",
      heading: "3. Logits, Softmax Temperature & Nucleus (Top-P) Sampling",
      summary:
        "Sampling parameters control how a probability distribution over 100k+ vocabulary tokens collapses into a single emitted token.",
      paragraphs: [
        "At each decoding step, the model outputs raw unnormalized scores (logits z_i) for every token in the vocabulary. Temperature T scales those logits before softmax: P_i = exp(z_i / T) / sum(exp(z_j / T)). At T -> 0 (greedy decoding), the highest-logit token wins deterministically. At T > 0.7, the distribution flattens, allowing lower-probability tokens—including conversational filler, markdown fences, or invalid JSON keys—to win.",
        "Top-P (nucleus sampling) truncates the sorted probability mass to the smallest set of tokens whose cumulative probability exceeds P (e.g., 0.90). Production rule of thumb: tune temperature OR top_p, never both aggressively. For extraction, routing, and SQL/tool calling, pin temperature = 0 (or <= 0.1). Even at temperature = 0, note that Mixture-of-Experts (MoE) routing and floating-point batching on GPU clusters can still introduce rare tie-breaking non-determinism—so never rely on sampling settings alone for syntactic safety.",
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-context-budget",
      title: "Production Context Budget Guard (TypeScript)",
      language: "typescript",
      caption:
        "Pre-flight token budgeting with reserved output headroom and priority-ordered history trimming.",
      code: `interface PromptBuckets {
  system: string;
  schemaContext: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  userQuery: string;
}

const CHARS_PER_TOKEN_CONSERVATIVE = 3.2;

export function estimateTokens(text: string): number {
  // Use js-tiktoken in Node for exact counts; 3.2 chars/token is a safe upper bound for English + JSON
  return Math.ceil(text.length / CHARS_PER_TOKEN_CONSERVATIVE);
}

export function assembleBudgetedPrompt(
  buckets: PromptBuckets,
  modelLimit = 128_000,
  reservedOutputTokens = 2_048
) {
  const maxInputTokens = modelLimit - reservedOutputTokens;
  const fixedCost =
    estimateTokens(buckets.system) +
    estimateTokens(buckets.schemaContext) +
    estimateTokens(buckets.userQuery) +
    64; // message framing overhead

  if (fixedCost > maxInputTokens) {
    throw new Error(\`Fixed prompt (\${fixedCost} tokens) exceeds input budget (\${maxInputTokens})\`);
  }

  let remaining = maxInputTokens - fixedCost;
  const keptHistory: PromptBuckets["history"] = [];

  // Keep most recent turns first to preserve recency attention
  for (let i = buckets.history.length - 1; i >= 0; i--) {
    const turn = buckets.history[i];
    const cost = estimateTokens(turn.content) + 8;
    if (cost <= remaining) {
      keptHistory.unshift(turn);
      remaining -= cost;
    } else {
      break;
    }
  }

  return { keptHistory, usedInputTokens: maxInputTokens - remaining };
}`,
    },
    {
      id: "py-sampling-client",
      title: "Deterministic Extraction Call (Python)",
      language: "python",
      caption:
        "Pinning temperature=0, top_p=1.0, and explicit max_tokens for deterministic downstream parsing.",
      code: `import tiktoken
from openai import OpenAI

client = OpenAI()
enc = tiktoken.encoding_for_model("gpt-4o-mini")

def extract_ticket_fields(raw_email: str) -> str:
    system_prompt = "Extract support ticket fields as compact JSON. Output JSON only."
    input_tokens = len(enc.encode(system_prompt + raw_email))

    if input_tokens > 12_000:
        raise ValueError(f"Email payload too large ({input_tokens} tokens); route to chunker.")

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        temperature=0.0,   # Greedy decoding for structural consistency
        top_p=1.0,         # Do not double-truncate when temperature=0
        max_tokens=400,    # Bound worst-case output latency & cost
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": raw_email},
        ],
    )
    return response.choices[0].message.content or ""`,
    },
  ],
  diagram: {
    title: "Tokenization, Context Assembly & Sampling Pipeline",
    subtitle: "Click any node to inspect runtime mechanics, failure modes, and latency/cost impact.",
    viewBox: "0 0 880 220",
    nodes: [
      {
        id: "raw-input",
        label: "Raw Prompt",
        sublabel: "System + RAG + User",
        x: 20,
        y: 65,
        width: 120,
        height: 76,
        kind: "input",
        whatHappens:
          "Application concatenates system instructions, JSON schemas, retrieved chunks, and user text into message turns.",
        failureModes: [
          "Unbounded RAG chunks or HTML emails silently push total length near context limit.",
          "Untrusted user text placed before system rules weakens instruction hierarchy.",
        ],
        latencyImpact: "Negligible (< 1ms string assembly).",
        costImpact: "Determines total billable input token volume.",
      },
      {
        id: "bpe-tokenizer",
        label: "BPE Tokenizer",
        sublabel: "UTF-8 -> Token IDs",
        x: 168,
        y: 65,
        width: 125,
        height: 76,
        kind: "process",
        whatHappens:
          "Text is split into UTF-8 bytes and merged greedily via BPE vocabulary rules into integer token IDs.",
        failureModes: [
          "UUIDs, numbers, and whitespace-heavy JSON fragment into 2x–3x more tokens than expected.",
          "Splitting mid-word on trailing spaces alters token IDs and shifts model priors.",
        ],
        latencyImpact: "1–5ms CPU overhead if pre-counted with tiktoken.",
        costImpact: "Direct multiplier on input token pricing; compact JSON saves 25–40%.",
      },
      {
        id: "context-assembler",
        label: "Context Budgeter",
        sublabel: "KV-Cache & Fit Check",
        x: 321,
        y: 65,
        width: 130,
        height: 76,
        kind: "gate",
        whatHappens:
          "Enforces input_tokens + max_tokens <= model_limit, trims stale history, and aligns static prefix for prompt caching.",
        failureModes: [
          "Dynamic timestamps at the top of the system prompt bust prefix KV-cache on every request.",
          "Silent truncation drops critical negative constraints at the end of the prompt.",
        ],
        latencyImpact: "Prefix cache hits reduce TTFT by 40%–75% on long prompts.",
        costImpact: "Cached input tokens typically cost 50%–90% less than uncached tokens.",
      },
      {
        id: "transformer",
        label: "Forward Pass",
        sublabel: "Logits Over Vocab",
        x: 479,
        y: 65,
        width: 125,
        height: 76,
        kind: "model",
        whatHappens:
          "Prefill processes all input tokens in parallel; decode generates 1 token per step using cached K/V tensors, outputting raw logits.",
        failureModes: [
          "'Lost in the Middle': facts at 50% context depth are missed under heavy distractors.",
          "Long outputs dominate total request latency because decode is memory-bandwidth bound.",
        ],
        latencyImpact: "Prefill drives TTFT; decode drives inter-token latency (20–80 tok/s).",
        costImpact: "Output tokens cost 3x–5x more per token than input tokens.",
      },
      {
        id: "sampler",
        label: "Temp / Top-P",
        sublabel: "Softmax Selection",
        x: 632,
        y: 65,
        width: 120,
        height: 76,
        kind: "process",
        whatHappens:
          "Divides logits by temperature T, applies softmax, optionally truncates tail at cumulative probability P, and samples next token.",
        failureModes: [
          "High temperature (>0.6) injects markdown fences, prose preambles, or trailing commas into JSON.",
          "Assuming T=0 is 100% deterministic across distributed MoE GPU batches.",
        ],
        latencyImpact: "< 0.2ms per token on GPU.",
        costImpact: "High temperature increases output verbosity and retry rates.",
      },
      {
        id: "output-stream",
        label: "Token Stream",
        sublabel: "JSON / Text Emit",
        x: 778,
        y: 65,
        width: 86,
        height: 76,
        kind: "output",
        whatHappens:
          "Emits token IDs until an EOS stop token, stop sequence, or max_tokens limit is reached.",
        failureModes: [
          "Hitting max_tokens mid-JSON produces truncated, unparseable payloads (finish_reason='length').",
        ],
        latencyImpact: "Streaming improves perceived UX; JSON parsers still wait for final closing brace.",
        costImpact: "Truncated outputs waste 100% of the call's token spend.",
      },
    ],
    edges: [
      { from: "raw-input", to: "bpe-tokenizer" },
      { from: "bpe-tokenizer", to: "context-assembler" },
      { from: "context-assembler", to: "transformer" },
      { from: "transformer", to: "sampler" },
      { from: "sampler", to: "output-stream" },
    ],
  },
  fdeScenario: {
    id: "fde-1-1",
    title: "Client's Creative Prompt Breaks Downstream JSON Parsers",
    clientContext:
      "A legal-tech customer built a contract-clause tagger in a notebook using temperature: 0.9 and a system prompt: 'You are a thoughtful legal analyst. Explain your reasoning clearly and then return JSON.'",
    messyConstraint:
      "In staging, 18% of requests crash their Node.js worker with SyntaxError: Unexpected token in JSON.parse(). The VP of Product insists they 'need the model to be smart and explain its work' and doesn't want to lose reasoning quality.",
    question:
      "As the Forward Deployed Engineer on site, what is the cleanest production fix?",
    options: [
      {
        id: "opt-a",
        label: "Keep temperature: 0.9 and add a regex that strips ```json fences before JSON.parse().",
        rationale: "Quick patch on symptoms only.",
        isRecommended: false,
        feedback:
          "Fragile band-aid. At temperature 0.9, the model still emits trailing commentary, unescaped quotes, or trailing commas outside code fences, leaving a ~5–8% failure rate in production.",
      },
      {
        id: "opt-b",
        label:
          "Set temperature: 0, enforce strict JSON schema output with a dedicated 'reasoning' field inside the JSON object, and wrap parsing in a deterministic validator.",
        rationale: "Separates reasoning from syntax while pinning sampling.",
        isRecommended: true,
        feedback:
          "Correct FDE architecture. Putting 'reasoning' as the first JSON property preserves chain-of-thought quality for the legal analyst, while temperature=0 + schema constraints eliminate prose wrappers and syntax crashes.",
      },
      {
        id: "opt-c",
        label: "Switch to a larger reasoning model at temperature: 1.0 and retry 5 times on parse error.",
        rationale: "Brute-force retries with higher cost.",
        isRecommended: false,
        feedback:
          "Multiplies p95 latency and inference cost by up to 5x while still failing whenever high temperature produces malformed JSON.",
      },
    ],
    fieldChecklist: [
      "Audit current temperature, top_p, and finish_reason logs across failed payloads.",
      "Move free-form explanation into an explicit JSON schema field ('reasoning') before 'tags'.",
      "Pin temperature=0.0 and set max_tokens high enough to prevent mid-JSON truncation.",
      "Log raw vs parsed failure rate in telemetry before signing off.",
    ],
  },
  quiz: [
    {
      id: "q1-1-1",
      scenario:
        "A customer complains their 10,000-row CSV of 12-digit transaction IDs is hitting token limits 2.5x faster than their English prose estimate predicted.",
      prompt: "What is the primary technical cause of this token inflation?",
      options: [
        "CSV commas are treated as special multi-token control sequences.",
        "Long numeric strings and delimiters do not map to whole-word BPE tokens and fragment into 2–3 digit subword chunks.",
        "The model's context window shrinks by 50% when numeric data is detected.",
        "UTF-8 encoding doubles the byte length of ASCII digits.",
      ],
      correctIndex: 1,
      explanations: [
        "Commas are single tokens, not multi-token control sequences.",
        "Correct! BPE vocabularies merge common English words, whereas arbitrary 12-digit IDs fragment into multiple short digit tokens (often 4–6 tokens per ID).",
        "Context window size is fixed by model architecture and does not shrink dynamically based on content.",
        "ASCII digits are 1 byte each in UTF-8; the inflation happens at the BPE subword merge layer, not byte encoding.",
      ],
    },
    {
      id: "q1-1-2",
      scenario:
        "Your RAG pipeline injects 14,000 tokens of retrieved policy documents into a 16k-context model and sets max_tokens=2048. Occasionally, the model ignores the system prompt's output format rules.",
      prompt: "Which two failure modes explain this behavior?",
      options: [
        "Prompt injection from the system prompt and top_p=1.0.",
        "Input + reserved output tokens exceeding the 16k window (causing truncation) and 'Lost in the Middle' attention decay.",
        "BPE byte fallback and GPU floating-point rounding.",
        "Using temperature=0.0 instead of temperature=0.7.",
      ],
      correctIndex: 1,
      explanations: [
        "The system prompt is trusted developer instruction, not prompt injection, and top_p=1.0 disables nucleus truncation.",
        "Correct! 14k+ tokens plus system prompt + 2048 output budget exceeds 16,384 tokens, and dense middle context dilutes attention on constraints.",
        "Byte fallback handles rare Unicode characters, not instruction forgetting.",
        "Lowering temperature to 0.0 improves instruction adherence; raising it to 0.7 worsens format drift.",
      ],
    },
    {
      id: "q1-1-3",
      scenario:
        "You set temperature=0.0 on a hosted frontier API for an invoice classifier, yet 1 out of 500 identical requests returns a slightly different category label.",
      prompt: "Why can temperature=0.0 still exhibit rare non-determinism in production?",
      options: [
        "The API ignores temperature=0.0 unless top_p is also set to 0.0.",
        "Sparse Mixture-of-Experts (MoE) routing and dynamic GPU batching introduce tiny floating-point differences that flip near-tied logits.",
        "BPE tokenizers randomize subword splits on every request.",
        "JSON mode automatically overrides temperature to 0.5.",
      ],
      correctIndex: 1,
      explanations: [
        "Setting top_p=0.0 is unnecessary (and invalid on some APIs); temperature=0.0 already selects argmax.",
        "Correct! Distributed MoE expert capacity limits and non-associative FP16/BF16 batch reductions can break near-ties differently across requests.",
        "BPE tokenization is completely deterministic for a given string and vocabulary.",
        "JSON mode constrains syntax; it does not raise temperature.",
      ],
    },
  ],
};
