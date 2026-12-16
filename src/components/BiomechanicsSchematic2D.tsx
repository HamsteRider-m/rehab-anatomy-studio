import React, { useMemo, useState } from 'react';
import {
  resolveBundleMeshName,
  type BiomechanicsSchematicSpec,
  type SchematicRibbonBundle,
} from '../modules/anatomy-engine/data/schematics2d';
import type { SideCode } from '../modules/anatomy-engine/types';

export interface BiomechanicsSchematic2DProps {
  schematic: BiomechanicsSchematicSpec;
  side?: SideCode;
  selectedMeshName?: string | null;
  hoveredMeshName?: string | null;
  /** Optional 0..100 phase driven by Motion mode; >= 50 unfolds into elevated pose */
  motionPhase?: number;
  onPhaseChange?: (phase: number) => void;
  onSelectBundleMesh?: (meshName: string | null) => void;
  onHoverBundleMesh?: (meshName: string | null) => void;
  compact?: boolean;
  className?: string;
}

const ORIGIN_BONE_X = 74;
const ORIGIN_BONE_W = 5;
const INSERT_BONE_X = 272;
const INSERT_BONE_W = 6;
const TWIST_AXIS_X = 204;

const BONE_Y = 30;
const BONE_H = 148;

/**
 * Extracts the vertical span (yTop, yBot) at x = 204 from a ribbon path so we can draw
 * a crisp 1.2px #F8F3E8 dashed fold crease right along the twist seam on deep flipped tendons.
 */
function extractFoldCreaseSpan(tendonPath: string): { yTop: number; yBot: number } | null {
  const startMatch = tendonPath.match(/^M\s+204\s+([\d.]+)/);
  if (!startMatch) return null;
  const yTop = Number(startMatch[1]);
  const endMatch = tendonPath.match(/204\s+([\d.]+)\s+Z$/);
  if (!endMatch) return null;
  const yBot = Number(endMatch[1]);
  if (!Number.isFinite(yTop) || !Number.isFinite(yBot)) return null;
  return { yTop, yBot };
}

function normalizeMeshName(name: string | null | undefined): string {
  return (name ?? '').trim().toLowerCase();
}

export const BiomechanicsSchematic2D: React.FC<BiomechanicsSchematic2DProps> = ({
  schematic,
  side = 'right',
  selectedMeshName = null,
  hoveredMeshName = null,
  motionPhase,
  onPhaseChange,
  onSelectBundleMesh,
  onHoverBundleMesh,
  compact = false,
  className,
}) => {
  const [internalPhase, setInternalPhase] = useState<number>(0);
  const [localHoverId, setLocalHoverId] = useState<string | null>(null);

  const isPhaseControlled = typeof motionPhase === 'number' && Number.isFinite(motionPhase);
  const effectivePhase = Math.max(0, Math.min(100, isPhaseControlled ? motionPhase : internalPhase));
  const isElevated = effectivePhase >= 50;
  const phaseNorm = effectivePhase / 100;

  // Render strictly deep (0) -> mid (1) -> superficial (2)
  const orderedBundles = useMemo(
    () => [...schematic.bundles].sort((a, b) => a.layerOrder - b.layerOrder),
    [schematic.bundles],
  );

  const normalizedSelected = normalizeMeshName(selectedMeshName);
  const normalizedHovered = normalizeMeshName(hoveredMeshName);

  const resolvedBundleEntries = useMemo(
    () =>
      orderedBundles.map((bundle) => {
        const meshName = resolveBundleMeshName(bundle.meshTemplate, side);
        const norm = normalizeMeshName(meshName);
        return {
          bundle,
          meshName,
          isSelected: Boolean(normalizedSelected) && norm === normalizedSelected,
          isHovered:
            localHoverId === bundle.id ||
            (Boolean(normalizedHovered) && norm === normalizedHovered),
        };
      }),
    [orderedBundles, side, normalizedSelected, normalizedHovered, localHoverId],
  );

  const hasSelectedBundle = resolvedBundleEntries.some((entry) => entry.isSelected);
  const activeBundleEntry =
    resolvedBundleEntries.find((entry) => entry.isSelected) ??
    resolvedBundleEntries.find((entry) => entry.isHovered) ??
    null;

  const setPosePhase = (nextPhase: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(nextPhase)));
    if (!isPhaseControlled) {
      setInternalPhase(clamped);
    }
    onPhaseChange?.(clamped);
  };

  const handleToggleBundle = (bundle: SchematicRibbonBundle, meshName: string, isSelected: boolean) => {
    if (!onSelectBundleMesh) return;
    // Clicking the already-selected bundle toggles back to all-bundles overview
    onSelectBundleMesh(isSelected ? null : meshName);
  };

  const handleBundleKeyDown = (
    event: React.KeyboardEvent<SVGGElement>,
    bundle: SchematicRibbonBundle,
    meshName: string,
    isSelected: boolean,
  ) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleToggleBundle(bundle, meshName, isSelected);
    }
  };

  // Pull arrow spans strictly inside x = 168 -> x = 96 (never crossing x = 204)
  const arrowTipX = +(102 - phaseNorm * 6).toFixed(1); // 102 -> 96
  const arrowTailX = +(168 - phaseNorm * 8).toFixed(1); // 168 -> 160
  const arrowHeadBaseX = +(arrowTipX + 7.5).toFixed(1);

  return (
    <section
      className={className}
      aria-label={`${schematic.titleZh} 2D 生物力学折纸示意图`}
      style={{
        background: 'var(--ras-surface-inset, #f8f3e8)',
        border: '1px solid var(--ras-rule-hairline, #d5cbb9)',
        borderRadius: 0,
        boxShadow: 'none',
        padding: compact ? '10px 12px 8px' : '12px 14px 10px',
        color: 'var(--ras-ink-body, #231f1b)',
        fontFamily: 'var(--ras-font-sans, "Noto Sans SC", sans-serif)',
      }}
    >
      {/* Header Row: Monograph Title + Restrained Inline Underline Pose Toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
          paddingBottom: 6,
          borderBottom: '1px solid var(--ras-rule-subtle, #e2dacb)',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontFamily: 'var(--ras-font-serif, "Noto Serif SC", Georgia, serif)',
              fontSize: compact ? 13.5 : 14.5,
              fontWeight: 600,
              color: 'var(--ras-ink-primary, #1f1c19)',
              letterSpacing: '0.02em',
              lineHeight: 1.3,
            }}
          >
            {schematic.titleZh}
          </div>
          {!compact && (
            <div
              style={{
                fontSize: 12.5,
                color: 'var(--ras-ink-muted, #766d62)',
                marginTop: 2,
                lineHeight: 1.4,
              }}
            >
              {schematic.subtitleZh}
            </div>
          )}
        </div>

        {/* Inline Underline Pose Toggle */}
        <div
          role="tablist"
          aria-label="生物力学姿态切换"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isElevated}
            onClick={() => setPosePhase(0)}
            style={{
              appearance: 'none',
              background: 'transparent',
              border: 'none',
              borderBottom: !isElevated
                ? '1.5px solid var(--ras-ink-primary, #1f1c19)'
                : '1.5px solid transparent',
              borderRadius: 0,
              padding: '2px 0 3px',
              cursor: 'pointer',
              fontSize: 12.5,
              fontWeight: !isElevated ? 600 : 400,
              color: !isElevated
                ? 'var(--ras-ink-primary, #1f1c19)'
                : 'var(--ras-ink-muted, #766d62)',
              transition: 'var(--ras-transition-fast, 160ms cubic-bezier(0.22, 1, 0.36, 1))',
            }}
          >
            {schematic.restPoseLabelZh}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isElevated}
            onClick={() => setPosePhase(100)}
            style={{
              appearance: 'none',
              background: 'transparent',
              border: 'none',
              borderBottom: isElevated
                ? '1.5px solid var(--ras-ink-primary, #1f1c19)'
                : '1.5px solid transparent',
              borderRadius: 0,
              padding: '2px 0 3px',
              cursor: 'pointer',
              fontSize: 12.5,
              fontWeight: isElevated ? 600 : 400,
              color: isElevated
                ? 'var(--ras-ink-primary, #1f1c19)'
                : 'var(--ras-ink-muted, #766d62)',
              transition: 'var(--ras-transition-fast, 160ms cubic-bezier(0.22, 1, 0.36, 1))',
            }}
          >
            {schematic.elevatedPoseLabelZh}
          </button>
        </div>
      </div>

      {/* Compact Monograph Phase Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          marginTop: 7,
          marginBottom: 4,
        }}
      >
        <span
          style={{
            fontSize: 10.5,
            color: 'var(--ras-ink-muted, #766d62)',
            fontFamily: 'var(--ras-font-mono, monospace)',
            minWidth: 34,
          }}
        >
          {Math.round(effectivePhase)}%
        </span>
        <div
          style={{
            position: 'relative',
            flex: 1,
            height: 12,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              height: 2,
              background: 'var(--ras-rule-hairline, #d5cbb9)',
            }}
          >
            <div
              style={{
                width: `${effectivePhase}%`,
                height: '100%',
                background: 'var(--ras-ink-primary, #1f1c19)',
                transition: 'width var(--ras-duration-fast, 160ms) var(--ras-ease, cubic-bezier(0.22, 1, 0.36, 1))',
              }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(effectivePhase)}
            aria-label="动作展开相位"
            onChange={(e) => setPosePhase(Number(e.target.value))}
            style={{
              position: 'relative',
              width: '100%',
              margin: 0,
              opacity: 0,
              height: 12,
              cursor: 'pointer',
            }}
          />
        </div>
        <span
          style={{
            fontSize: 10.5,
            color: 'var(--ras-ink-secondary, #5c554c)',
            flexShrink: 0,
          }}
        >
          {isElevated ? '展开位' : '静息位'}
        </span>
      </div>

      {/* 12:7 Woodblock Origami-Ribbon SVG */}
      <svg
        viewBox={schematic.viewBox}
        role="img"
        aria-label={`${schematic.titleZh}：${isElevated ? schematic.elevatedPoseLabelZh : schematic.restPoseLabelZh}`}
        style={{
          display: 'block',
          width: '100%',
          height: 'auto',
          aspectRatio: '12 / 7',
          overflow: 'visible',
          userSelect: 'none',
        }}
      >
        {/* Origin Bone Axis (x = 74, w = 5) */}
        <g aria-hidden="true">
          <text
            x={ORIGIN_BONE_X + ORIGIN_BONE_W / 2}
            y={19}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={600}
            fill="#5C554C"
          >
            {schematic.originAxisLabelZh}
          </text>
          <rect
            x={ORIGIN_BONE_X}
            y={BONE_Y}
            width={ORIGIN_BONE_W}
            height={BONE_H}
            fill="#E3DDD1"
            stroke="#231F1B"
            strokeWidth={0.85}
          />
        </g>

        {/* Insertion Bone Axis (x = 272, w = 6) */}
        <g aria-hidden="true">
          <text
            x={INSERT_BONE_X + INSERT_BONE_W / 2}
            y={19}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={600}
            fill="#5C554C"
          >
            {isElevated
              ? schematic.insertionAxisLabelElevatedZh
              : schematic.insertionAxisLabelRestZh}
          </text>
          <rect
            x={INSERT_BONE_X}
            y={BONE_Y}
            width={INSERT_BONE_W}
            height={BONE_H}
            fill="#E3DDD1"
            stroke="#231F1B"
            strokeWidth={0.85}
          />
        </g>

        {/* Twist / Fold Reference Axis at x = 204 (disappears when unfolded in elevated pose) */}
        {!isElevated && (
          <g aria-hidden="true">
            <line
              x1={TWIST_AXIS_X}
              y1={28}
              x2={TWIST_AXIS_X}
              y2={182}
              stroke="#9B8C78"
              strokeWidth={0.75}
              strokeDasharray="3 3"
            />
            <text
              x={TWIST_AXIS_X}
              y={197}
              textAnchor="middle"
              fontSize={9}
              fill="#766D62"
            >
              {schematic.twistAxisLabelZh}
            </text>
          </g>
        )}

        {/* Origami Ribbon Bundles — strictly ordered deep (0) -> mid (1) -> superficial (2) */}
        {resolvedBundleEntries.map(({ bundle, meshName, isSelected, isHovered }) => {
          const bellyPath = isElevated ? bundle.elevatedBellyPath : bundle.restBellyPath;
          const tendonPath = isElevated ? bundle.elevatedTendonPath : bundle.restTendonPath;
          const tendonMode = isElevated ? bundle.elevatedTendonMode : bundle.restTendonMode;
          const tendonFill = tendonMode === 'back' ? bundle.backHex : bundle.lightHex;
          const arrowY =
            isElevated && typeof bundle.elevatedPullArrowY === 'number'
              ? bundle.elevatedPullArrowY
              : bundle.pullArrowY;
          const insertionLabel = isElevated
            ? bundle.insertionLabelElevatedZh
            : bundle.insertionLabelRestZh;
          const insertionLabelY = isElevated
            ? bundle.insertionLabelElevatedY
            : bundle.insertionLabelRestY;

          const isDimmed = hasSelectedBundle && !isSelected && !isHovered;
          const groupOpacity = isDimmed ? 0.32 : 1;
          const strokeWidth = isSelected ? 1.3 : isHovered ? 1.15 : 0.95;
          const foldSpan = tendonMode === 'back' ? extractFoldCreaseSpan(tendonPath) : null;

          return (
            <g
              key={bundle.id}
              data-bundle={bundle.id}
              data-mesh={meshName}
              tabIndex={0}
              role="button"
              aria-pressed={isSelected}
              aria-label={`${bundle.labelZh}：${bundle.originLabelZh}至${insertionLabel}。${bundle.actionZh}`}
              onClick={() => handleToggleBundle(bundle, meshName, isSelected)}
              onKeyDown={(e) => handleBundleKeyDown(e, bundle, meshName, isSelected)}
              onMouseEnter={() => {
                setLocalHoverId(bundle.id);
                onHoverBundleMesh?.(meshName);
              }}
              onMouseLeave={() => {
                setLocalHoverId(null);
                onHoverBundleMesh?.(null);
              }}
              onFocus={() => {
                setLocalHoverId(bundle.id);
                onHoverBundleMesh?.(meshName);
              }}
              onBlur={() => {
                setLocalHoverId(null);
                onHoverBundleMesh?.(null);
              }}
              style={{
                cursor: 'pointer',
                opacity: groupOpacity,
                outline: 'none',
                transition: 'opacity var(--ras-duration-fast, 160ms) var(--ras-ease, cubic-bezier(0.22, 1, 0.36, 1))',
              }}
            >
              {/* Superficial Overlap Halo (2.6px #F8F3E8) behind layerOrder === 2 ribbons */}
              {bundle.layerOrder === 2 && (
                <>
                  <path
                    d={bellyPath}
                    fill="none"
                    stroke="#F8F3E8"
                    strokeWidth={2.6}
                    strokeLinejoin="round"
                  />
                  <path
                    d={tendonPath}
                    fill="none"
                    stroke="#F8F3E8"
                    strokeWidth={2.6}
                    strokeLinejoin="round"
                  />
                </>
              )}

              {/* Tendon Segment (x = 204 -> 272) */}
              <path
                d={tendonPath}
                fill={tendonFill}
                stroke="#231F1B"
                strokeWidth={strokeWidth}
                strokeLinejoin="round"
              />

              {/* Belly Segment (x = 79 -> 204) */}
              <path
                d={bellyPath}
                fill={bundle.fillHex}
                stroke="#231F1B"
                strokeWidth={strokeWidth}
                strokeLinejoin="round"
              />

              {/* Deep Flipped Tendon Fold Dashed Crease (1.2px #F8F3E8, 2.5 2) */}
              {foldSpan && (
                <line
                  x1={TWIST_AXIS_X}
                  y1={foldSpan.yTop + 1}
                  x2={TWIST_AXIS_X}
                  y2={foldSpan.yBot - 1}
                  stroke="#F8F3E8"
                  strokeWidth={1.2}
                  strokeDasharray="2.5 2"
                  pointerEvents="none"
                />
              )}

              {/* Woodblock White Pull Arrow strictly inside x = 168 -> x = 96 */}
              <g pointerEvents="none" aria-hidden="true">
                <line
                  x1={arrowTailX}
                  y1={arrowY}
                  x2={arrowHeadBaseX}
                  y2={arrowY}
                  stroke="#F8F3E8"
                  strokeWidth={1.4}
                  strokeLinecap="square"
                />
                <polygon
                  points={`${arrowTipX},${arrowY} ${arrowHeadBaseX},${arrowY - 3.1} ${arrowHeadBaseX},${arrowY + 3.1}`}
                  fill="#F8F3E8"
                />
              </g>

              {/* Right-Aligned Origin Label (left of x = 74) */}
              <text
                x={ORIGIN_BONE_X - 6}
                y={bundle.originLabelY}
                textAnchor="end"
                dominantBaseline="middle"
                fontSize={9.2}
                fontWeight={isSelected || isHovered ? 600 : 400}
                fill={isSelected || isHovered ? '#1F1C19' : '#5C554C'}
              >
                {bundle.originLabelZh}
              </text>

              {/* Left-Aligned Insertion Order Label (right of x = 272) */}
              <text
                x={INSERT_BONE_X + INSERT_BONE_W + 6}
                y={insertionLabelY}
                textAnchor="start"
                dominantBaseline="middle"
                fontSize={9.2}
                fontWeight={isSelected || isHovered ? 600 : 400}
                fill={isSelected || isHovered ? '#1F1C19' : '#5C554C'}
              >
                {insertionLabel}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Active / Hovered Bundle Micro-Note */}
      {activeBundleEntry && (
        <div
          style={{
            marginTop: 4,
            padding: '5px 8px',
            borderLeft: `2.5px solid ${activeBundleEntry.bundle.fillHex}`,
            background: 'var(--ras-surface-tendon, #f2ece0)',
            fontSize: 12.5,
            lineHeight: 1.45,
            color: 'var(--ras-ink-body, #231f1b)',
          }}
        >
          <strong style={{ color: 'var(--ras-ink-primary, #1f1c19)', fontWeight: 600 }}>
            {activeBundleEntry.bundle.labelZh}
          </strong>
          <span style={{ color: 'var(--ras-ink-muted, #766d62)', margin: '0 6px' }}>·</span>
          <span>{activeBundleEntry.bundle.actionZh}</span>
        </div>
      )}

      {/* Footer Caption */}
      <div
        style={{
          marginTop: 6,
          paddingTop: 5,
          borderTop: '1px solid var(--ras-rule-subtle, #e2dacb)',
          fontSize: 12.5,
          lineHeight: 1.45,
          color: 'var(--ras-ink-muted, #766d62)',
        }}
      >
        {isElevated ? schematic.elevatedCaptionZh : schematic.restCaptionZh}
      </div>
    </section>
  );
};

export default BiomechanicsSchematic2D;
