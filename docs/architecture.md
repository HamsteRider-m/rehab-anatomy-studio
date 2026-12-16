# System Architecture

## 1. Layered Overview

```mermaid
flowchart TD
    UI["Workbench Shell (src/App.tsx, Sidebar, Inspectors)"]
    Engine["Decoupled Anatomy Engine (src/modules/anatomy-engine)"]
    Three["Three.js WebGL Pipeline (AnatomyViewport + vectorArrows)"]
    Data["Structured Kinesiology & FMA Catalog (catalog / motions / posture / compensation / symptomLocator)"]
    GLB["Open-Source Dual GLB Assets (public/models/anatomy.glb + skeleton.glb)"]

    UI --> Engine
    Engine --> Three
    Engine --> Data
    Three --> GLB
```

## 2. Coordinate System & Normalization

- Raw BodyExplorer GLB assets (`anatomy.glb` + `skeleton.glb`) use Z-up millimeter coordinates.
- On load, `AnatomyViewport` rotates the shared root container by `-Math.PI / 2` around X, computes the combined bounding box, scales uniformly to normalized adult stature **`1.72 m`**, places plantar minimum at `y = 0`, and centers X/Z at `0` facing `+Z`.
- All camera presets, 3D procedural vector arrows (`vectorArrows.ts`), and 3D symptom surface pins (`symptomLocator.ts`) operate in this deterministic normalized meter space.

## 3. Canonical Mesh Name Resolution

- Three.js `GLTFLoader` sanitizes spaces in GLTF node names into underscores (e.g. `clavicular part of right pectoralis major` → `clavicular_part_of_right_pectoralis_major`).
- `resolveCanonicalMeshName()` maps every loaded Three.js mesh back to its canonical BodyExplorer `meshName` and FMA `conceptId` (`668/668` match verified by unit tests and E2 Chrome checks).

## 4. Visual Encoding Contract ("Color Is Information, Not Decoration")

| Visual Layer | Hex | Semantics by Mode |
| :--- | :--- | :--- |
| Neutral Gray Base | `#aba6a1` / `#ded9d2` | Unselected muscles/tendons and bones |
| Point Color (Crimson) | `#bb5d5d` | Selected muscle / Agonist / Tight-Shortened muscle / Ideal prime mover |
| Sub-Point Color (Slate Blue) | `#5d7dbb` | Origin & insertion bones / Synergist / Weak-Lengthened muscle / Stabilizer |
| Warning Accent (Amber) | `#c9a55d` | Antagonist / Stressed joint-bone / Hijacking compensator muscle |
