import type { LessonContent } from "@/types/curriculum";
import { getLessonMeta } from "@/data/curriculum";

export const lesson21: LessonContent = {
  meta: getLessonMeta("2.1")!,
  sections: [
    {
      id: "chunking-mechanics",
      heading: "1. Chunking Strategies & Boundary Preservation",
      summary:
        "Retrieval quality is bounded by what enters the index—bad chunk boundaries sever headings, tables, and SKU context before an embedding is ever computed.",
      paragraphs: [
        "Fixed-size character/token chunking (e.g., 500 tokens with 50-token overlap) is fast and predictable, but blindly slices through Markdown tables, code blocks, and policy clauses. When an error code like `ERR-4092` is separated from its resolution steps across a chunk boundary, top-k retrieval returns half the answer and the LLM hallucinates the rest.",
        "Markdown-header and structure-aware chunking split documents on semantic headings (`#`, `##`, `###`) and prepend the parent heading hierarchy (`Policy > Refunds > Enterprise SLA`) to every chunk. Semantic chunking groups adjacent sentences whose embedding cosine similarity stays above a threshold, which works well on narrative prose but is slower at ingest time and can still merge unrelated tabular rows.",
      ],
      tradeoffs: [
        {
          option: "Fixed-Size + Overlap",
          pros: "O(N) ingest speed, uniform token budgets, zero parser dependencies.",
          cons: "Splits tables, code snippets, and parent headings mid-thought.",
          whenToUse: "Homogeneous plain-text logs or transcripts with no structural markup.",
        },
        {
          option: "Markdown-Header / Structure-Aware",
          pros: "Preserves section boundaries, injects parent breadcrumb context, high precision.",
          cons: "Requires clean HTML/PDF-to-Markdown conversion upstream.",
          whenToUse: "Runbooks, SOPs, API docs, contracts, and enterprise knowledge bases.",
        },
        {
          option: "Semantic Similarity Chunking",
          pros: "Adapts chunk size to topic shifts in long unstructured prose.",
          cons: "Requires embedding every sentence at ingest; sensitive to threshold tuning.",
          whenToUse: "Long interview transcripts or unformatted narratives without headings.",
        },
      ],
    },
    {
      id: "hybrid-search-rrf",
      heading: "2. Hybrid Search: Dense Vectors + BM25 + Reciprocal Rank Fusion",
      summary:
        "Dense embeddings capture semantic paraphrases; BM25 sparse lexical search captures exact SKUs, error codes, and policy IDs.",
      paragraphs: [
        "Bi-encoder embedding models compress a 300-token chunk into a single dense vector (e.g., 1536 floats). That compression excels at semantic similarity ('how do I reset my password' ≈ 'account credential recovery'), but it blurs exact alphanumeric identifiers like `SKU-8841-B`, `HTTP 429`, or `SEC-17a-4`. In cosine space, `SKU-8841-B` and `SKU-8842-A` look nearly identical.",
        "Production RAG pairs dense vector search with BM25 (exact inverted-index keyword scoring with TF-IDF saturation and length normalization) and merges both ranked lists using Reciprocal Rank Fusion (RRF): `score(d) = sum(1 / (k + rank_i(d)))` with `k = 60`. Optionally, a cross-encoder reranker scores the top 25 fused candidates down to the final top 5 sent to the LLM.",
      ],
      failureModes: [
        "Relying on pure cosine similarity for support runbooks filled with error codes (`E_CONN_RESET_44`) and SKUs.",
        "Normalizing raw BM25 and cosine scores linearly instead of rank-based RRF (BM25 is unbounded; cosine is [-1, 1]).",
        "Using huge chunks (2,000+ tokens) that dilute dense embeddings across 5 unrelated topics.",
      ],
    },
    {
      id: "recall-diagnostics",
      heading: "3. Measuring Retrieval Recall@K Before Tuning Prompts",
      summary:
        "If the right chunk isn't in top-K retrieved results, no prompt engineering can save the generation step.",
      paragraphs: [
        "Always instrument Retrieval Recall@K (`did the ground-truth chunk appear in top K?`) separately from answer faithfulness. In FDE engagements, 70% of 'hallucination' complaints turn out to be retrieval misses caused by missing BM25 lexical matching or chunks that lost their parent section title.",
      ],
    },
  ],
  codeSnippets: [
    {
      id: "ts-hybrid-rrf",
      title: "Reciprocal Rank Fusion (RRF) Combiner (TypeScript)",
      language: "typescript",
      caption:
        "Fuses dense vector rankings and BM25 lexical rankings without fragile score normalization.",
      code: `export interface RankedHit {
  chunkId: string;
  text: string;
  rank: number; // 1-indexed position in source list
}

export function reciprocalRankFusion(
  vectorHits: RankedHit[],
  bm25Hits: RankedHit[],
  k = 60,
  topN = 5
) {
  const scores = new Map<string, { text: string; rrfScore: number; sources: string[] }>();

  const accumulate = (hits: RankedHit[], source: string) => {
    for (const hit of hits) {
      const prev = scores.get(hit.chunkId) ?? { text: hit.text, rrfScore: 0, sources: [] };
      prev.rrfScore += 1 / (k + hit.rank);
      prev.sources.push(\`\${source}#\${hit.rank}\`);
      scores.set(hit.chunkId, prev);
    }
  };

  accumulate(vectorHits, "vector");
  accumulate(bm25Hits, "bm25");

  return Array.from(scores.entries())
    .map(([chunkId, val]) => ({ chunkId, ...val }))
    .sort((a, b) => b.rrfScore - a.rrfScore)
    .slice(0, topN);
}`,
    },
    {
      id: "py-header-chunker",
      title: "Markdown Header Chunker with Breadcrumb Injection (Python)",
      language: "python",
      caption:
        "Preserves section hierarchy so every chunk retains its parent heading context.",
      code: `import re

def chunk_markdown_by_headers(md_text: str, max_chars: int = 900) -> list[dict]:
    lines = md_text.splitlines()
    chunks: list[dict] = []
    h1, h2 = "", ""
    buffer: list[str] = []

    def flush():
        if not buffer:
            return
        breadcrumb = " > ".join(p for p in [h1, h2] if p)
        body = "\\n".join(buffer).strip()
        if body:
            chunks.append({
                "breadcrumb": breadcrumb,
                "content": f"[{breadcrumb}]\\n{body}" if breadcrumb else body,
            })
        buffer.clear()

    for line in lines:
        if line.startswith("# "):
            flush()
            h1 = line[2:].strip()
            h2 = ""
        elif line.startswith("## "):
            flush()
            h2 = line[3:].strip()
        else:
            buffer.append(line)
            if sum(len(l) for l in buffer) >= max_chars:
                flush()
    flush()
    return chunks`,
    },
  ],
  diagram: {
    title: "Structure-Aware Chunking & Hybrid Search (BM25 + Vector + RRF)",
    subtitle: "Click any node to inspect ingestion boundaries, dual-index retrieval, and RRF fusion.",
    viewBox: "0 0 880 250",
    nodes: [
      {
        id: "raw-doc",
        label: "Messy Docs",
        sublabel: "PDF / MD / Runbooks",
        x: 20,
        y: 80,
        width: 115,
        height: 76,
        kind: "input",
        whatHappens:
          "Customer SOPs, SKU catalogs, and support runbooks are parsed into clean Markdown with tables and headers intact.",
        failureModes: [
          "Naive PDF text extraction scrambles multi-column tables and drops section headers.",
        ],
        latencyImpact: "Offline ingestion step; zero query-time latency.",
        costImpact: "Clean Markdown reduces junk token indexing by 25–40%.",
      },
      {
        id: "chunker",
        label: "Header Chunker",
        sublabel: "Breadcrumbs + Size",
        x: 162,
        y: 80,
        width: 125,
        height: 76,
        kind: "process",
        whatHappens:
          "Splits on Markdown headers (`#`, `##`) with max token bounds and prepends parent breadcrumbs to every chunk.",
        failureModes: [
          "Fixed-size slicing cuts `ERR-4092` off from its remediation steps.",
        ],
        latencyImpact: "< 5ms per document at ingest.",
        costImpact: "Right-sized chunks (300–500 tok) improve recall and cut LLM context cost.",
      },
      {
        id: "vector-idx",
        label: "Vector Index",
        sublabel: "Dense Cosine Top-20",
        x: 325,
        y: 25,
        width: 145,
        height: 68,
        kind: "model",
        whatHappens:
          "Embeds query and retrieves top-20 semantically similar chunks via HNSW approximate nearest neighbors.",
        failureModes: [
          "Misses exact SKU codes (`SKU-8841-B`), error codes, and policy IDs.",
        ],
        latencyImpact: "15–45ms query embedding + 10–30ms HNSW search.",
        costImpact: "Embedding API + vector RAM footprint.",
      },
      {
        id: "bm25-idx",
        label: "BM25 Index",
        sublabel: "Exact Lexical Top-20",
        x: 325,
        y: 142,
        width: 145,
        height: 68,
        kind: "process",
        whatHappens:
          "Tokenizes exact terms and scores rare identifiers (SKUs, error codes, clause IDs) via inverted index.",
        failureModes: [
          "Fails on synonyms/paraphrases when users don't know the exact terminology.",
        ],
        latencyImpact: "5–15ms inverted index lookup.",
        costImpact: "Minimal CPU/disk overhead; zero embedding API cost.",
      },
      {
        id: "rrf-fusion",
        label: "RRF + Rerank",
        sublabel: "Rank Fusion Top-5",
        x: 515,
        y: 80,
        width: 140,
        height: 76,
        kind: "gate",
        whatHappens:
          "Combines Vector and BM25 rankings using `1 / (60 + rank)` and optionally reranks top candidates with a cross-encoder.",
        failureModes: [
          "Adding raw BM25 + cosine scores directly lets unbounded BM25 dominate.",
        ],
        latencyImpact: "RRF < 1ms; optional cross-encoder rerank adds 80–180ms.",
        costImpact: "Sending top-5 high-recall chunks cuts LLM input tokens by 60% vs top-20.",
      },
      {
        id: "llm-answer",
        label: "Grounded LLM",
        sublabel: "Cited Context",
        x: 695,
        y: 80,
        width: 155,
        height: 76,
        kind: "output",
        whatHappens:
          "Generates answer strictly from the fused top-5 chunks with chunk IDs cited.",
        failureModes: [
          "If Recall@5 < 90%, LLM either refuses or hallucinates from pretraining.",
        ],
        latencyImpact: "Dominates total E2E latency (400–1500ms).",
        costImpact: "Bounded by top-K * chunk_size.",
      },
    ],
    edges: [
      { from: "raw-doc", to: "chunker" },
      { from: "chunker", to: "vector-idx" },
      { from: "chunker", to: "bm25-idx" },
      { from: "vector-idx", to: "rrf-fusion", label: "Dense" },
      { from: "bm25-idx", to: "rrf-fusion", label: "Lexical" },
      { from: "rrf-fusion", to: "llm-answer" },
    ],
  },
  fdeScenario: {
    id: "fde-2-1",
    title: "Why Pure Vector Search Misses Exact SKU Codes, Error Codes & Policy IDs",
    clientContext:
      "A hardware manufacturing client deployed a pure vector RAG bot over 12,000 support runbooks. Engineers report it works great on general 'how-to' questions, but fails on specific lookups like 'What is the voltage limit for SKU-4490-X2?' or 'Fix for ERR_BUS_904'.",
    messyConstraint:
      "When queried for `SKU-4490-X2`, dense cosine search returns `SKU-4490-X1` and `SKU-4488-Z9` with 0.89 similarity, causing the bot to cite the wrong hardware spec.",
    question:
      "What is the highest-leverage FDE fix to solve exact identifier misses without breaking semantic search?",
    options: [
      {
        id: "opt-a",
        label: "Increase top_k from 5 to 40 in vector search so the right SKU eventually appears.",
        rationale: "Floods context window and worsens Lost-in-the-Middle.",
        isRecommended: false,
        feedback:
          "Stuffing 40 near-duplicate SKU chunks into the prompt spikes cost/latency and increases the chance the LLM cites the wrong sibling SKU.",
      },
      {
        id: "opt-b",
        label:
          "Implement Hybrid Search (Dense Vector + BM25 lexical index) merged via Reciprocal Rank Fusion (RRF), plus structure-aware chunking that keeps SKU headers intact.",
        rationale: "Pairs semantic recall with exact alphanumeric precision.",
        isRecommended: true,
        feedback:
          "Exact FDE solution. BM25 treats `SKU-4490-X2` and `ERR_BUS_904` as high-IDF exact tokens and rockets the exact match to rank #1 in RRF.",
      },
      {
        id: "opt-c",
        label: "Fine-tune the embedding model on every new SKU added to the catalog.",
        rationale: "Expensive, slow operational loop.",
        isRecommended: false,
        feedback:
          "Unsustainable in production—new SKUs and error codes ship weekly. Hybrid BM25 + vector handles unseen identifiers on Day 0.",
      },
    ],
    fieldChecklist: [
      "Build a 30-query diagnostic set mixing semantic questions and exact SKU/error-code lookups.",
      "Verify BM25 tokenizer preserves hyphens/underscores (or indexes `SKU-4490-X2` as an exact keyword token).",
      "Switch chunking from fixed-char to Markdown-header + parent breadcrumb injection.",
      "Measure Recall@5 before and after enabling RRF fusion.",
    ],
  },
  quiz: [
    {
      id: "q2-1-1",
      scenario:
        "A customer's support bot uses pure dense vector search (cosine similarity) over 5,000 policy documents. Users searching for `Policy ID: POL-2026-88` get `POL-2025-14` instead.",
      prompt: "Why does dense vector search struggle with exact policy IDs and SKUs?",
      options: [
        "Vector databases delete numbers during indexing.",
        "Dense embeddings compress text into semantic neighborhoods where similar-looking alphanumeric IDs cluster together rather than matching exact characters.",
        "Cosine similarity only works on documents under 100 tokens.",
        "BM25 is required for the LLM to read JSON.",
      ],
      correctIndex: 1,
      explanations: [
        "Vector DBs store vectors, not raw strings; the issue is the embedding representation itself.",
        "Correct! Bi-encoder embeddings optimize for semantic meaning, so `POL-2026-88` and `POL-2025-14` have nearly identical vectors.",
        "Cosine similarity works regardless of chunk length (within the embedder's token limit).",
        "BM25 is a retrieval ranking algorithm, unrelated to LLM JSON parsing.",
      ],
    },
    {
      id: "q2-1-2",
      scenario:
        "You are combining a vector search list (cosine scores 0.72–0.91) and a BM25 list (unbounded scores 4.2–28.7).",
      prompt: "Why is Reciprocal Rank Fusion (RRF) preferred over adding raw scores?",
      options: [
        "RRF uses rank positions (`1 / (k + rank)`), making it immune to incompatible score scales between cosine and BM25.",
        "RRF eliminates the need to store text chunks.",
        "RRF automatically translates queries into SQL.",
        "RRF guarantees 100% Recall@1 without tuning chunking.",
      ],
      correctIndex: 0,
      explanations: [
        "Correct! Rank-based fusion avoids arbitrary min-max scaling and handles score distribution shifts cleanly.",
        "Chunks are still needed to pass context to the LLM.",
        "RRF fuses ranked retrieval lists; it does not generate SQL.",
        "Chunking quality still bounds whether the target passage exists as a retrievable unit.",
      ],
    },
    {
      id: "q2-1-3",
      scenario:
        "A 10-page Markdown runbook has a `## Troubleshooting ERR_502` section followed by a 12-row table. Fixed 500-character chunking splits the table in half without repeating the heading.",
      prompt: "What happens at query time, and how does structure-aware chunking fix it?",
      options: [
        "The second half of the table loses its `ERR_502` context and won't match queries; header-based chunking with breadcrumb injection keeps the section context attached.",
        "Fixed chunking automatically duplicates Markdown headers into every chunk.",
        "The LLM will infer the missing heading from the table's column widths.",
        "Increasing temperature to 1.0 fixes the missing table context.",
      ],
      correctIndex: 0,
      explanations: [
        "Correct! Injecting `[H1 > H2]` breadcrumbs into each chunk preserves section identity even when large sections split.",
        "Standard fixed-size splitters do not inject parent headings.",
        "Models cannot reliably guess which error code an orphaned table belongs to.",
        "Higher temperature increases hallucination when context is missing.",
      ],
    },
  ],
};
