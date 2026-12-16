# Changelog

All notable changes to **Rehab Anatomy Studio** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses Semantic Versioning.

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
