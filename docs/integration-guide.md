# Prototype Consolidation & Rehab Learning Station Integration Guide

## 1. Consolidated Prototypes

This repository is the single source of truth replacing four previously scattered local prototypes:

1. **3D Anatomy Atlas Core** — 3-color anatomy atlas, 668-structure catalog, layer peeling, dictionary, quiz, offline notes.
2. **Kinesiology & Biomechanics Module** — 47 full-body joint motions, procedural 3D biomechanics vector arrows, 10 posture imbalance maps, 8 compensation audit comparisons, bidirectional reverse lookup.
3. **3D Digital Pain Manikin Module** — 3D surface raycast pinning, FMA `conceptId` spatial contract, felt-site vs suspected-structure separation, HPI translation, PGHD Markdown export & non-diagnostic disclaimer.
4. **Interactive Anatomy Locator Module** — Quick surface tagging of pain, clicking, tightness, and numbness locations with trigger directions.

## 2. Embedding into a Host Rehab Learning Web App

Because `src/modules/anatomy-engine/` has zero dependency on global router state or host-specific styling, embedding requires only 3 steps:

### Step 1: Copy or Link Assets & Engine Module
- Serve `public/models/anatomy.glb` and `public/models/skeleton.glb` from the host app's static directory (e.g. `/static/anatomy-models/`).
- Import the engine folder `src/modules/anatomy-engine/` (or publish as a workspace package).

### Step 2: Mount `<AnatomyViewport />` inside a Reader / Detail View
```tsx
import {
  AnatomyViewport,
  getStructure,
  getReverseLinksForStructure,
  matchMeshesByPatterns,
} from './modules/anatomy-engine';

// Inside any Rehab Learning Station article or entry modal:
<AnatomyViewport
  modelsBaseUrl="/static/anatomy-models"
  lang="zh"
  colorMode="anatobase"
  layerFilter="all"
  // Pass declarative highlights, vectorArrows, symptomPins & callbacks
/>
```

### Step 3: Cross-Link Knowledge Entries via FMA `conceptId`
- Bind rehab knowledge articles and clinical notes to `StructureRecord.conceptId` (e.g., `FMA22315` for gluteus medius, `FMA22593` for popliteus) rather than raw mesh strings so future female/male CCF atlas upgrades never break links.
