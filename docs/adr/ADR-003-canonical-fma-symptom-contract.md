# ADR-003: Canonical FMA ConceptId & Clinical Boundary Contract

- **Status**: Accepted (2026-12-16)

## Context
Consolidating the Digital Pain Manikin and Interactive Anatomy Locator modules requires durable anchors that survive model updates (e.g., adding a female reference atlas in v0.3.0) and uphold clinical safety boundaries.

## Decision
1. Every `StructureRecord` and `SymptomPin` stores `conceptId` (derived from FMA ID) alongside `atlasVersion`, `meshName`, `laterality`, and normalized 3D `anchorPosition`.
2. Symptom UI and PGHD exports strictly separate **felt location ("我感觉在哪")** from **suspected anatomical structure + confidence level**, and include an explicit non-diagnostic disclaimer.
