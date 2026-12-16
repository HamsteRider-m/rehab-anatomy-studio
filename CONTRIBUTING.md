# Contributing Guide

## Branching & Commit Convention

1. **Never push experimental work directly to `main`.** Create a dedicated feature/fix branch per logical scope:
   - `feat/<short-topic>`
   - `fix/<short-topic>`
   - `docs/<short-topic>`
   - `chore/<short-topic>`
2. Follow **Conventional Commits** (`feat(engine): ...`, `fix(ui): ...`, `docs(adr): ...`, `test(ci): ...`) with small, single-responsibility commits.
3. Link every PR to its corresponding GitHub Issue and Milestone.

## Pre-Merge Quality Gates (All 4 Required)

Before merging any branch into `main`, run and confirm all checks pass locally (mirrored in `.github/workflows/ci.yml`):

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

For any UI or 3D viewport changes, perform headless or live browser verification (confirming 467 muscle + 201 bone meshes load, zero console/WebGL errors, and clean visual framing).

## Licensing & Clean-Room Compliance Rules

- **Open-Source 3D Assets Only**: Only CC0 / CC BY / CC BY-SA / MIT anatomical meshes with explicit attribution in `THIRD_PARTY_NOTICES.md` may be added.
- **Zero Commercial Asset Copying**: Never commit proprietary models, textures, images, videos, or verbatim commercial text from paid apps.
- **No Secrets or Personal PHI**: Never commit real `.env` files, API tokens, or personal medical records/imaging files to this repository.
