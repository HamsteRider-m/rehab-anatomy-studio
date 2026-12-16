# ADR-001: Tech Stack & Open-Source 3D Anatomy Base

- **Status**: Accepted (2026-12-16)
- **Decision Maker**: Project Maintainer (`HamsteRider-m`)

## Context
We need a unified, maintainable 3D anatomy and kinesiology studio that runs smoothly in any modern browser and can later be embedded directly into a TypeScript/React Rehab Learning Station web application.

## Decision
1. **Tech Stack**: Standardize on **TypeScript + React 19 + Vite + Three.js** (with Vitest + ESLint). Do **not** build the primary application in Rust; Rust is deferred exclusively to optional future needs (e.g., Tauri desktop wrapper or heavy native mesh decimation).
2. **3D Base Assets**: Use **JohanBellander/BodyExplorer** (`anatomy.glb` 467 muscles/tendons + `skeleton.glb` 201 bones, upstream DBCLS BodyParts3D + Z-Anatomy under CC BY-SA).

## Consequences
- Zero external runtime dependencies or native build friction on Windows/macOS.
- Higher structural granularity (467 muscles / 201 bones) than commercial reference benchmarks while staying 100% open-source.
- Static neutral-pose meshes do not perform skeletal skinning deformation; joint kinematics are communicated clearly via procedural 3D vector arrows and contraction-phase highlighting.
