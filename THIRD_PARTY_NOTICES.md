# Third-Party Notices & Open-Source Attribution

## 1. 3D Anatomical Models (`public/models/` & `src/data/raw/`)

- **Z-Anatomy — The Libre 3D Atlas of Anatomy** (Gauthier Kervyn et al.): **CC BY-SA 4.0**
  - Source: https://github.com/Z-Anatomy/Models-of-human-anatomy
  - Primary sculpted 3D anatomical meshes exported reproducibly via `scripts/export-zanatomy-glb.py`:
    - `public/models/anatomy.glb` (493 sculpted muscles, tendons & aponeuroses with baked `COLOR_0` tendon weights and 3D cavity AO)
    - `public/models/skeleton.glb` (275 sculpted bones & costal cartilages)
    - `public/models/sacrum_coccyx.glb` (`sacrum` FMA16202 + `coccyx` FMA20225)
- **BodyParts3D** (Database Center for Life Science, DBCLS, The University of Tokyo): **CC BY-SA 2.1 Japan**
  - Upstream anatomical dataset and FMA/BP3D ontology identifiers from which Z-Anatomy meshes are derived.
- **BodyExplorer** (`JohanBellander/BodyExplorer`): MIT (metadata/ontology mapping reference)
  - Source: https://github.com/JohanBellander/BodyExplorer
  - Files: `src/data/raw/mesh_mapping.json`, `src/data/raw/bone_mapping.json`, `src/data/raw/filtered_muscles.json`

Any redistribution of the 3D mesh assets under `public/models/` must preserve attribution and ShareAlike obligations under CC BY-SA.

## 2. Clean-Room Boundary Statement

- No proprietary 3D meshes, textures, studio photography, video clips, or audio assets from any commercial anatomy or fitness application are included in this repository.
- All UI styling, Three.js rendering shaders/lighting, procedural 3D vector arrows, kinesiology descriptions, posture/compensation datasets, and symptom locator logic are authored from scratch in clean-room TypeScript.
