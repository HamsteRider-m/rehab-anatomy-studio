# Third-Party Notices & Open-Source Attribution

## 1. 3D Anatomical Models (`public/models/` & `src/data/raw/`)

- **BodyExplorer** (`JohanBellander/BodyExplorer`): MIT (code/packaging pipeline)
  - Source: https://github.com/JohanBellander/BodyExplorer
  - Files: `public/models/anatomy.glb` (467 muscles/tendons), `public/models/skeleton.glb` (201 bones), `src/data/raw/mesh_mapping.json`, `src/data/raw/bone_mapping.json`, `src/data/raw/filtered_muscles.json`
- **BodyParts3D** (Database Center for Life Science, DBCLS, The University of Tokyo): **CC BY-SA 2.1 Japan**
  - Upstream anatomical mesh geometry and FMA/BP3D ontology identifiers.
- **Z-Anatomy**: **CC BY-SA 4.0**
  - Upstream anatomical mesh refinements and labeling.

Any redistribution of the 3D mesh assets under `public/models/` must preserve attribution and ShareAlike obligations under CC BY-SA.

## 2. Clean-Room Boundary Statement

- No proprietary 3D meshes, textures, studio photography, video clips, or audio assets from any commercial anatomy or fitness application are included in this repository.
- All UI styling, Three.js rendering shaders/lighting, procedural 3D vector arrows, kinesiology descriptions, posture/compensation datasets, and symptom locator logic are authored from scratch in clean-room TypeScript.
