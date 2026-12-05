# AquaMentor assessment — FINAL candidate

The inherited system retrieves evidence excerpts from a curated eel knowledge store, with optional LLM synthesis when a valid backend API credential and model are explicitly configured. By default the assistant returns evidence-only search results. This is **not equivalent to a trained aquaculture AI model**.

## Targeted correction

Earlier query `Lươn có những loài phổ biến nào tại Việt Nam?` yielded no retrieved passage (classified out-of-scope). A new narrowly scoped introductory taxonomy answer uses FishBase for *Monopterus albus* and WoRMS for *Anguilla marmorata*. It does not claim species prevalence, avoids transferring management guidance, and links its sources.

## Tests executed

Three targeted regression tests cover the beginner eel taxonomy response, non-eel isolation, and cross-species question rejection; all passed in the backend suite.

## Not verified

- No independently scored 30+ item expert-reviewed factual QA benchmark.
- No measured retrieval precision/recall against annotated reference results.
- No cross-species RAG knowledge base for fish or shrimp.
- No working external LLM request executed in this release.

**Result:** A genuinely source-linked reference lookup for a narrow case plus existing eel evidence retrieval. Do not market it as a fully trained or empirically validated RAG/LLM platform.
