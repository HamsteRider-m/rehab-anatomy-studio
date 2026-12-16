# Module Guide

All reusable domain logic and 3D rendering live under `src/modules/anatomy-engine/` and are re-exported from `src/modules/anatomy-engine/index.ts`.

| File | Responsibility |
| :--- | :--- |
| `types.ts` | Canonical TypeScript interfaces (`StructureRecord` with FMA `conceptId`, `MotionEntry`, `PosturePattern`, `CompensationCase`, `VectorArrowSpec`, `HighlightSet`, `LegendSpec`) |
| `catalog.ts` | Loads clean deduplicated muscles/tendons + 200 bones (including BodyParts3D `sacrum` & `coccyx`), provides per-bundle curated CN/EN/JA metadata, primary-side attachment bone filtering, bilateral mirroring, and Three.js name normalization |
| `musclePartitioning.ts` | Physical geometry splitting for 4 core monolithic muscles (gluteus medius/maximus, latissimus dorsi, serratus anterior), procedural per-vertex subregion coloring for 6 remaining monolithic groups, and Plan A 8-pigment multi-bundle color mapping |
| `vectorArrows.ts` | Procedural Three.js matte mineral-pigment 3D curved rotation arc arrows (`TubeGeometry` + `ConeGeometry`) and linear force vector arrows |
| `data/motions.ts` | 47 full-body joint movements across 10 joint groups with verified anatomical handedness (`right = -X`, `left = +X`), GLB mesh patterns, optimal cameras, and 3D vector arrows |
| `data/posturePatterns.ts` | 10 posture imbalance patterns mapping Tight/Shortened vs Weak/Lengthened muscles and Stressed bones (including `sacrum` & `coccyx`) |
| `data/compensationCases.ts` | 8 compensation audit cases supporting 1-click Ideal Recruitment ↔ Compensation Hijack switching with verified handedness |
| `data/schematics2d.ts` | 15 Tier-1 core muscle group 360×210 woodblock origami-ribbon 2D biomechanics schematics with `0° ↔ 180°` pose semantics and canonical `{side}` 3D bindings |
| `reverseLookup.ts` | Side-faithful bidirectional reverse lookup (Muscle/Bone → Motions/Postures/Compensations; Symptom Keyword → All 4 domains) plus coverage auditor |
| `symptomLocator.ts` | 3D surface raycast pin creation, HPI clinical phrasing translator, Markdown PGHD export with non-diagnostic disclaimer, and JSON backup validator |
| `AnatomyViewport.tsx` | Standalone Warm Washi (`#F8F3E8`) NPR Three.js viewport with `NoToneMapping`, 2-step matte `MeshToonMaterial`, 3-layer warm ink screen-space contour & seam composite, procedural 0-UV fiber-flow lines, and declarative 3D ↔ 2D state props |
