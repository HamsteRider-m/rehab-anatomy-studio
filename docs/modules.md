# Module Guide

All reusable domain logic and 3D rendering live under `src/modules/anatomy-engine/` and are re-exported from `src/modules/anatomy-engine/index.ts`.

| File | Responsibility |
| :--- | :--- |
| `types.ts` | Canonical TypeScript interfaces (`StructureRecord` with FMA `conceptId`, `MotionEntry`, `PosturePattern`, `CompensationCase`, `VectorArrowSpec`, `HighlightSet`, `LegendSpec`) |
| `catalog.ts` | Loads 467 muscles/tendons + 201 bones, provides curated CN/EN/JA metadata, origin/insertion bone matching, bilateral mirroring, and Three.js name normalization |
| `vectorArrows.ts` | Procedural Three.js 3D curved rotation arc arrows (`TubeGeometry` + `ConeGeometry` + axis pin) and linear force vector arrows |
| `data/motions.ts` | 47 full-body joint movements across 10 joint groups, each with verified GLB mesh patterns, optimal camera, and 3D vector arrows |
| `data/posturePatterns.ts` | 10 posture imbalance patterns mapping Tight/Shortened vs Weak/Lengthened muscles and Stressed bones |
| `data/compensationCases.ts` | 8 compensation audit cases supporting 1-click Ideal Recruitment ↔ Compensation Hijack switching |
| `reverseLookup.ts` | Bidirectional reverse lookup (Muscle/Bone → Motions/Postures/Compensations; Symptom Keyword → All 4 domains) plus coverage auditor |
| `symptomLocator.ts` | 3D surface raycast pin creation, HPI clinical phrasing translator, Markdown PGHD export with non-diagnostic disclaimer, and JSON backup validator |
| `AnatomyViewport.tsx` | Standalone Three.js React component accepting declarative `highlights`, `vectorArrows`, `symptomPins`, `layerFilter`, `colorMode`, and `modelsBaseUrl` |
