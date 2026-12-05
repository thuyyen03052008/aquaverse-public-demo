# AquaMentor — Actual capability and unresolved validation

AquaMentor reuses the earlier backend source retrieval and optional LLM configuration. The redesigned UI preserves the existing status indicator and evidence citation cards. It adds private conversation history tables and endpoints, with user-level ownership and deletion.

What is verified: backend ownership tests for conversation create/list/messages/delete; existing Mentor tests remain in the 66 passing backend tests.

Not verified: fully grounded answer quality across eel, fish and shrimp; retrieval precision/recall benchmark; independent real-farm expert study; generative AI without credentials. When no configured LLM is available, frontend explicitly states evidence retrieval/fallback mode. Do not treat it as a trained private aquaculture LLM.

Recommended future acceptance before field use: a curated Vietnamese question set by species, independent source-citation audit, cross-species hallucination test, privacy check and agronomy expert review.
