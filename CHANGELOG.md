# Changelog

All notable changes to **Rehab Anatomy Studio** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses Semantic Versioning.

## [0.3.0] - 2026-12-16

### Added
- **Japanese Anatomy Monograph Visual Overhaul (Warm Washi `#F8F3E8` NPR Pipeline)**: Replaced glossy PBR rendering with `NoToneMapping` Washi canvas, 2-step matte `MeshToonMaterial`, 3-layer warm ink (`#231F1B` / `#8A8074`) screen-space Sobel contour & inter-bundle seam pass, procedural 0-UV fiber-flow lines, flat-tendon `#F2ECE0` transitions, and an 8-pigment low-saturation mineral palette.
- **Editorial Book-Spread Layout (`1.52fr : 0.92fr`)**: Introduced zero-radius, zero-shadow hairline publication chrome (`Noto Serif SC` + `Noto Sans SC` + `Georgia italic`), underline bookmark bundle tabs, collapsible index drawer, and `390px` responsive stacking.
- **Open-Source Sacrum & Coccyx Supplement (`public/models/sacrum_coccyx.glb`)**: Added reproducible script `scripts/build-sacrum-coccyx-glb.py` extracting `sacrum` (`FMA16202`) and `coccyx` (`FMA20225`) from DBCLS BodyParts3D `FJ6484` (CC BY-SA 2.1 Japan) aligned to the sub-millimeter with `skeleton.glb`.
- **Functional Muscle Partitioning (`musclePartitioning.ts`)**: Physically split 4 core monolithic muscles (`gluteus medius` 3 bundles, `gluteus maximus` 2 bundles, `latissimus dorsi` 3 bundles, `serratus anterior` 3 bundles) into individually selectable 3D sub-meshes; added procedural per-vertex subregion coloring for the remaining 6 monolithic groups (`rectus abdominis` with tendinous intersections, obliques/transversus, `adductor magnus`, `vastus medialis` VML/VMO, `sternocleidomastoid`, etc.); enabled same-screen multi-bundle mineral coloring for all 7 already-split + 4 physically-split groups.
- **15 Tier-1 Linked 2D Woodblock Origami-Ribbon Schematics (`schematics2d.ts` + `BiomechanicsSchematic2D.tsx`)**: Built `360×210` interactive 2D schematics with `0° ↔ 180°` pose unfolding, overlap halos, medial-belly contraction pull arrows, keyboard accessibility, and live 3D ↔ 2D ↔ tab bidirectional synchronization.
- **GLB Handedness & Partition Invariant Test Suite (`tests/handednessAndPartitions.test.ts`)**: Automated verification parsing GLB centroids directly to guarantee 100% unilateral arrow/camera handedness, 0 duplicate meshes, sacrum/coccyx presence, 12 anatomical integrity rules, and 15-group 2D schematic bindings (24/24 Vitest tests).

### Fixed
- Corrected X-axis handedness inversion (`right = -X`, `left = +X`) across all unilateral motions in `motions.ts` and unilateral cases in `compensationCases.ts`, and removed protruding lateral axis rods from 3D arc arrows.
- Fixed attachment-bone sorting & primary-side filtering (`getPrimarySideAttachmentBones`) so right-sided muscles no longer display truncated left-sided bones.
- Fixed 12 anatomical catalog & binding errors (per-head origins/insertions for pec major, trapezius, deltoid, biceps/triceps brachii, biceps femoris; `vastus intermedius` set to `deep`; `semimembranosus` naming; `gracilis`-only tibia insertion; `fibularis tertius` dorsiflexion function; `semispinalis`/`interspinalis` separated from `erector spinae`; `tensor fasciae latae` `isTendon: false`; `gemellus superior/inferior` added to Deep Six; flat-foot arrow corrected to eversion/pronation; side-faithful `reverseLookup.ts`).
- Filtered out all 20 duplicate `(2)/(3)` source meshes from both catalog and 3D scene registration.

## [0.2.0] - 2026-12-16

### Added
- **Decoupled 3D Anatomy Engine (`src/modules/anatomy-engine/`)**: Extracted standalone Three.js viewport, FMA `conceptId` catalog contract, and kinesiology datasets ready for zero-refactor embedding into the Rehab Learning Station.
- **P0-1 Posture Anatomy Contrast (10 Patterns)**: Added Red (Tight/Shortened) vs Blue (Weak/Lengthened) vs Amber (Stressed Bones) 3D views including pelvic lateral tilt asymmetry, anterior/posterior pelvic tilt, upper-crossed syndrome, thoracic restriction, winged scapula, knee valgus/hyperextension, flat-foot pronation chain, and TMJ/masseter asymmetry.
- **P0-2 Procedural 3D Biomechanics Vector Arrows**: Built Three.js curved rotation arc arrows and linear force arrows rendered directly alongside active joints with toggle control.
- **P0-3 Expanded Full-Body Joint Kinesiology (47 Movements) & Bidirectional Reverse Lookup**: Covered 10 anatomical joint groups (head/jaw/neck, scapula, shoulder, elbow/forearm, wrist/hand, thoracolumbar spine, pelvis, hip, knee, ankle/foot) and added bidirectional muscle/bone/symptom-to-motion/posture/compensation reverse lookup.
- **P0-4 Compensation Anatomy Audit (8 Cases)**: Added 1-click **Ideal Recruitment ↔ Compensation Hijack** 3D comparison switcher (e.g., TFL hijacking gluteus medius, lumbar erectors hijacking gluteus maximus, deep-squat pelvic shift, upper-trap shrugging, popliteus unlocking failure).
- **Consolidated 3D Symptom Locator**: Unified 3D digital pain manikin and interactive anatomy locator capabilities — 3D surface raycast pinning (`pain | clicking | tightness | numbness`), NRS 0–10, felt-site vs suspected-structure separation, structured HPI translation, and PGHD Markdown export with non-diagnostic disclaimer.
- **Repository Governance & CI**: Added Vitest unit test suite (9 tests), ESLint flat config, GitHub Actions CI, Issue/PR templates, architecture/module/integration docs, and ADRs 001–003.

## [0.1.0] - 2026-12-16

### Added
- Initial clean-room local 3D AnatoBase studio powered by open-source BodyExplorer dual GLBs (467 muscles/tendons + 201 bones).
- Implemented AnatoBase 3-color visual system (Neutral Gray Base + Crimson Point Color `#bb5d5d` + Slate-Blue Sub-Point Color `#5d7dbb`), depth peeling, isolation, bilateral mirror sync, 19 initial motions, 668-structure dictionary, 3D visual quiz, and offline notes.
- Fixed Three.js `GLTFLoader` underscore node-name resolution and camera framing via E2 visual QA.
