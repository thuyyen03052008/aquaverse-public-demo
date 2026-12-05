# AquaMentor evidence and boundaries

AquaMentor uses the curated reference/retrieval implementation in `backend/app/mentor_routes.py`. The source catalog, snippets, scoring, and response assembly should be treated as evidence lookup with constrained answers, not as a model trained on a complete aquaculture corpus. Species identifiers are checked; unsupported or mismatched species questions are rejected instead of borrowing eel guidance for another species.

The interface returns source information with the answer when matching evidence is available. An empty or weakly relevant retrieval should be reported as insufficient evidence. Do not use retrieved general material as a farm-specific diagnosis, water-safety threshold, veterinary instruction, or certification.

The current release adds no paid external model integration and packages no API key. Targeted evaluation should still grow to measure retrieval precision, citation correctness, unsupported-question handling, and cross-species leakage, including the previously noted common-eel question that incorrectly surfaced oxygen-management material. The release report does not claim those wider metrics passed.
