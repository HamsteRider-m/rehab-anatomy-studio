import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  Compass,
  Eye,
  Focus,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  CameraTargetSpec,
  ColorMode,
  HighlightSet,
  LangCode,
  LayerFilter,
  LegendSpec,
  MotionEntry,
  PoseMode,
  VectorArrowSpec,
} from './types';
import {
  CATALOG_BY_MESH,
  getDisplayTitle,
  getStructure,
  resolveCanonicalMeshName,
} from './catalog';
import {
  applyProceduralSubregionColors,
  isDuplicateMeshName,
  splitMonolithicMuscleGeometry,
} from './musclePartitioning';
import { buildVectorArrowsGroup } from './vectorArrows';
import { SYMPTOM_TYPE_META, type SymptomPin } from './symptomLocator';

export interface AnatomyViewportProps {
  lang: LangCode;
  colorMode: ColorMode;
  onColorModeChange: (mode: ColorMode) => void;
  layerFilter: LayerFilter;
  onLayerFilterChange: (layer: LayerFilter) => void;
  muscleOpacity: number;
  onMuscleOpacityChange: (v: number) => void;
  skeletonOpacity: number;
  onSkeletonOpacityChange: (v: number) => void;
  isolateSelected: boolean;
  onToggleIsolate: () => void;
  bilateralSync: boolean;
  onToggleBilateral: () => void;
  showVectorArrows: boolean;
  onToggleVectorArrows: () => void;
  vectorArrows: VectorArrowSpec[];
  hiddenMeshes: Set<string>;
  onUnhideAll: () => void;
  selectedMeshName: string | null;
  onSelectMesh: (meshName: string | null) => void;
  highlights: HighlightSet;
  legend: LegendSpec;
  activeMotion: MotionEntry | null;
  motionPhase: number;
  onMotionPhaseChange: (v: number) => void;
  motionPlaying: boolean;
  onToggleMotionPlaying: () => void;
  showAntagonists: boolean;
  cameraRequest: { spec: CameraTargetSpec; seq: number } | null;
  quizMode: boolean;
  symptomPins: SymptomPin[];
  activePinId: string | null;
  pinDropMode: boolean;
  onTogglePinDropMode: () => void;
  onDropSymptomPin: (meshName: string, worldPos: [number, number, number]) => void;
  modelsBaseUrl?: string;
  hoveredMeshName?: string | null;
  onHoverMesh?: (meshName: string | null) => void;
  poseMode?: PoseMode;
  showFibers?: boolean;
  multiBundleMode?: boolean;
}

const CAMERA_PRESETS: Record<string, { labelZh: string; labelEn: string; spec: CameraTargetSpec }> = {
  front: { labelZh: '正面', labelEn: 'Front', spec: { position: [0, 0.94, 2.95], target: [0, 0.88, 0] } },
  back: { labelZh: '背面', labelEn: 'Back', spec: { position: [0, 0.94, -2.95], target: [0, 0.88, 0] } },
  left: { labelZh: '左侧', labelEn: 'Left', spec: { position: [2.95, 0.94, 0], target: [0, 0.88, 0] } },
  right: { labelZh: '右侧', labelEn: 'Right', spec: { position: [-2.95, 0.94, 0], target: [0, 0.88, 0] } },
  top: { labelZh: '俯视', labelEn: 'Top', spec: { position: [0, 2.75, 0.55], target: [0, 0.92, 0] } },
};

// Plan A · Japanese Anatomy Monograph Mineral Palette
const WASHI_HEX = 0xf8f3e8;
const WASHI_COLOR = new THREE.Color('#F8F3E8');
const COLOR_WHITE = new THREE.Color('#FFFFFF');

const COLOR_BENGARA = new THREE.Color('#C26F61');      // Primary muscle
const COLOR_BENGARA_PEAK = new THREE.Color('#CE6454'); // Subtle motion contraction lift
const COLOR_AINEZUMI = new THREE.Color('#6B849E');     // Sub / synergist muscle
const COLOR_KARECHA = new THREE.Color('#B89362');      // Antagonist / warning muscle & bone

const COLOR_BONE_BASE = new THREE.Color('#E3DDD1');    // Lit #E3DDD1, shade #D4CCC0
const COLOR_BONE_PRIMARY = new THREE.Color('#C26F61'); // Distinct terracotta highlight when bone is directly selected
const COLOR_BONE_SUB = new THREE.Color('#C9BEAD');     // Subtle warm attachment bone highlight

const COLOR_MUSCLE_REST = new THREE.Color('#D7CEC2');    // Resting monograph muscle
const COLOR_MUSCLE_NATURAL = new THREE.Color('#C7978D'); // Natural mineral rose-clay
const COLOR_MUSCLE_TENDON = new THREE.Color('#F2ECE0');  // Flat tendon
const COLOR_MUSCLE_DIMMED = new THREE.Color('#ECE6DA');  // Opaque Washi-tinted context muscle

const ID_PASS_VERTEX_SHADER = /* glsl */ `
  varying vec3 vViewN;
  void main() {
    vViewN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ID_PASS_FRAGMENT_SHADER = /* glsl */ `
  uniform vec2 uIdRG;
  uniform float uKindFlag;
  varying vec3 vViewN;
  void main() {
    vec3 n = normalize(vViewN);
    float nPack = clamp(n.x * 0.5 + 0.5, 0.0, 1.0);
    gl_FragColor = vec4(uIdRG.x, uIdRG.y, nPack, uKindFlag);
  }
`;

const CONTOUR_POST_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const CONTOUR_POST_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tColor;
  uniform sampler2D tIdNormal;
  uniform vec2 uTexelSize;
  uniform float uDpr;
  varying vec2 vUv;

  bool idDiffers(vec4 a, vec4 b) {
    return (abs(a.r - b.r) + abs(a.g - b.g)) > 0.002;
  }

  vec3 linearToSRGB(vec3 c) {
    vec3 clamped = max(c, vec3(0.0));
    vec3 lo = clamped * 12.92;
    vec3 hi = 1.055 * pow(clamped, vec3(1.0 / 2.4)) - 0.055;
    return clamp(mix(lo, hi, step(vec3(0.0031308), clamped)), 0.0, 1.0);
  }

  void main() {
    vec3 col = linearToSRGB(texture2D(tColor, vUv).rgb);
    vec4 c = texture2D(tIdNormal, vUv);

    // Inspect 1px neighborhood first to determine max emphasis flag on silhouettes
    vec2 px1 = uTexelSize * clamp(uDpr, 1.0, 2.0);
    float maxFlag = c.a;
    maxFlag = max(maxFlag, texture2D(tIdNormal, vUv + vec2( px1.x,  0.0)).a);
    maxFlag = max(maxFlag, texture2D(tIdNormal, vUv + vec2(-px1.x,  0.0)).a);
    maxFlag = max(maxFlag, texture2D(tIdNormal, vUv + vec2( 0.0,  px1.y)).a);
    maxFlag = max(maxFlag, texture2D(tIdNormal, vUv + vec2( 0.0, -px1.y)).a);

    if (maxFlag < 0.10) {
      gl_FragColor = vec4(col, 1.0);
      return;
    }

    // 3-Layer Warm Ink Outlines:
    // 1.0  = selected/hovered muscle (1.80px, #231F1B)
    // 0.80 = active muscle           (1.35px, #231F1B)
    // 0.55 = dimmed muscle           (0.90px, #8A8074)
    // 0.25 = bone                    (0.85px, #8A8074)
    float linePx = 0.85;
    vec3 inkColor = vec3(0.541, 0.502, 0.455); // #8A8074
    float inkAlpha = 0.72;

    if (maxFlag > 0.90) {
      linePx = 1.80;
      inkColor = vec3(0.137, 0.122, 0.106); // #231F1B
      inkAlpha = 0.94;
    } else if (maxFlag > 0.68) {
      linePx = 1.35;
      inkColor = vec3(0.137, 0.122, 0.106); // #231F1B
      inkAlpha = 0.88;
    } else if (maxFlag > 0.40) {
      linePx = 0.90;
      inkColor = vec3(0.541, 0.502, 0.455); // #8A8074
      inkAlpha = 0.78;
    }

    vec2 stepUv = uTexelSize * (linePx * clamp(uDpr, 1.0, 2.0) * 0.72);

    vec4 nTL = texture2D(tIdNormal, vUv + vec2(-stepUv.x,  stepUv.y));
    vec4 nT  = texture2D(tIdNormal, vUv + vec2( 0.0,       stepUv.y));
    vec4 nTR = texture2D(tIdNormal, vUv + vec2( stepUv.x,  stepUv.y));
    vec4 nL  = texture2D(tIdNormal, vUv + vec2(-stepUv.x,  0.0));
    vec4 nR  = texture2D(tIdNormal, vUv + vec2( stepUv.x,  0.0));
    vec4 nBL = texture2D(tIdNormal, vUv + vec2(-stepUv.x, -stepUv.y));
    vec4 nB  = texture2D(tIdNormal, vUv + vec2( 0.0,      -stepUv.y));
    vec4 nBR = texture2D(tIdNormal, vUv + vec2( stepUv.x, -stepUv.y));

    // Sobel-weighted object ID boundary detection (silhouettes + inter-bundle seams)
    float idHits =
      (idDiffers(c, nT) ? 2.0 : 0.0) +
      (idDiffers(c, nB) ? 2.0 : 0.0) +
      (idDiffers(c, nL) ? 2.0 : 0.0) +
      (idDiffers(c, nR) ? 2.0 : 0.0) +
      (idDiffers(c, nTL) ? 1.0 : 0.0) +
      (idDiffers(c, nTR) ? 1.0 : 0.0) +
      (idDiffers(c, nBL) ? 1.0 : 0.0) +
      (idDiffers(c, nBR) ? 1.0 : 0.0);
    float idEdge = smoothstep(0.8, 3.2, idHits);

    // Subtle interior view-normal crease (> ~32 deg) on muscles only (zero bone wireframe leaks)
    float normalEdge = 0.0;
    if (c.a > 0.40 && idHits < 0.5) {
      float gx = -nTL.b - 2.0 * nL.b - nBL.b + nTR.b + 2.0 * nR.b + nBR.b;
      float gy = -nTL.b - 2.0 * nT.b - nTR.b + nBL.b + 2.0 * nB.b + nBR.b;
      float grad = sqrt(gx * gx + gy * gy);
      normalEdge = smoothstep(0.28, 0.56, grad) * 0.42;
    }

    // Subtle warm contact AO halo (#3A3128 @ 0.16) at foreground-to-foreground ID jumps
    float aoMask = 0.0;
    if (c.a > 0.10) {
      vec2 aoStep = stepUv * 2.1;
      vec4 aL = texture2D(tIdNormal, vUv + vec2(-aoStep.x, 0.0));
      vec4 aR = texture2D(tIdNormal, vUv + vec2( aoStep.x, 0.0));
      vec4 aT = texture2D(tIdNormal, vUv + vec2( 0.0,  aoStep.y));
      vec4 aB = texture2D(tIdNormal, vUv + vec2( 0.0, -aoStep.y));
      float contactHits =
        ((aL.a > 0.10 && idDiffers(c, aL)) ? 1.0 : 0.0) +
        ((aR.a > 0.10 && idDiffers(c, aR)) ? 1.0 : 0.0) +
        ((aT.a > 0.10 && idDiffers(c, aT)) ? 1.0 : 0.0) +
        ((aB.a > 0.10 && idDiffers(c, aB)) ? 1.0 : 0.0);
      aoMask = smoothstep(0.0, 2.5, contactHits);
    }

    col = mix(col, vec3(0.227, 0.192, 0.157), aoMask * 0.16);
    float edgeStrength = max(idEdge, normalEdge);
    col = mix(col, inkColor, clamp(edgeStrength, 0.0, 1.0) * inkAlpha);

    gl_FragColor = vec4(col, 1.0);
  }
`;

interface MuscleNprUniforms {
  uFiberOpacity: { value: number };
  uTendonMix: { value: number };
  uCavityStrength: { value: number };
  uBoxMin: { value: THREE.Vector3 };
  uBoxMax: { value: THREE.Vector3 };
  uFiberAxis: { value: THREE.Vector3 };
  uFiberScale: { value: number };
}

interface MeshEntry {
  mesh: THREE.Mesh;
  kind: 'muscle' | 'bone';
  name: string;
  material: THREE.MeshToonMaterial;
  idNormalMat: THREE.ShaderMaterial;
  hasVertexSubregions: boolean;
  nprUniforms: MuscleNprUniforms | null;
}

declare global {
  interface Window {
    __ANATOBASE_DEBUG__?: {
      loaded: boolean;
      muscleMeshCount: number;
      boneMeshCount: number;
      hasSacrum: boolean;
      hasCoccyx: boolean;
      arrowCount: number;
      pinCount: number;
      bounds: { min: number[]; max: number[]; size: number[] } | null;
      selectMesh: (name: string | null) => void;
    };
  }
}

function createTwoStepGradientMap(darkValue: number): THREE.DataTexture {
  const data = new Uint8Array([
    darkValue, darkValue, darkValue, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createMuscleToonMaterial(
  geometry: THREE.BufferGeometry,
  gradientMap: THREE.DataTexture,
): { material: THREE.MeshToonMaterial; uniforms: MuscleNprUniforms } {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox ?? new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
  const size = new THREE.Vector3();
  box.getSize(size);

  const fiberAxis = new THREE.Vector3(0, 0, 1);
  if (size.x >= size.y && size.x >= size.z) {
    fiberAxis.set(1, 0, 0);
  } else if (size.y >= size.x && size.y >= size.z) {
    fiberAxis.set(0, 1, 0);
  }
  const maxExtent = Math.max(size.x, size.y, size.z, 0.001);
  const perpExtent = Math.max(
    fiberAxis.x > 0.5 ? Math.max(size.y, size.z) : fiberAxis.y > 0.5 ? Math.max(size.x, size.z) : Math.max(size.x, size.y),
    maxExtent * 0.2,
    0.001,
  );
  const fiberScale = 14.0 / perpExtent;

  const nprUniforms: MuscleNprUniforms = {
    uFiberOpacity: { value: 0.28 },
    uTendonMix: { value: 0.22 },
    uCavityStrength: { value: 0.18 },
    uBoxMin: { value: box.min.clone() },
    uBoxMax: { value: box.max.clone() },
    uFiberAxis: { value: fiberAxis },
    uFiberScale: { value: fiberScale },
  };

  const material = new THREE.MeshToonMaterial({
    color: COLOR_MUSCLE_REST.clone(),
    gradientMap,
    side: THREE.DoubleSide,
  });

  material.customProgramCacheKey = () => 'plan-a-muscle-toon-npr-v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFiberOpacity = nprUniforms.uFiberOpacity;
    shader.uniforms.uTendonMix = nprUniforms.uTendonMix;
    shader.uniforms.uCavityStrength = nprUniforms.uCavityStrength;
    shader.uniforms.uBoxMin = nprUniforms.uBoxMin;
    shader.uniforms.uBoxMax = nprUniforms.uBoxMax;
    shader.uniforms.uFiberAxis = nprUniforms.uFiberAxis;
    shader.uniforms.uFiberScale = nprUniforms.uFiberScale;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vNprObjPos;
        varying vec3 vNprViewNormal;
        varying vec3 vNprViewDir;
        `,
      )
      .replace(
        '#include <project_vertex>',
        /* glsl */ `
        #include <project_vertex>
        vNprObjPos = position;
        vNprViewNormal = normalize(normalMatrix * objectNormal);
        vNprViewDir = normalize(-mvPosition.xyz);
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uFiberOpacity;
        uniform float uTendonMix;
        uniform float uCavityStrength;
        uniform vec3 uBoxMin;
        uniform vec3 uBoxMax;
        uniform vec3 uFiberAxis;
        uniform float uFiberScale;
        varying vec3 vNprObjPos;
        varying vec3 vNprViewNormal;
        varying vec3 vNprViewDir;
        `,
      )
      .replace(
        '#include <colorspace_fragment>',
        /* glsl */ `
        #include <colorspace_fragment>

        // 1. Subtle flat-tendon transition (#F2ECE0) near distal attachment extremes
        if (uTendonMix > 0.001) {
          float axisMin = dot(uBoxMin, uFiberAxis);
          float axisMax = dot(uBoxMax, uFiberAxis);
          float axisSpan = max(axisMax - axisMin, 0.0001);
          float tAxis = clamp((dot(vNprObjPos, uFiberAxis) - axisMin) / axisSpan, 0.0, 1.0);
          float tendonMask = smoothstep(0.14, 0.0, tAxis) + smoothstep(0.86, 1.0, tAxis);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.949, 0.925, 0.878), clamp(tendonMask, 0.0, 1.0) * uTendonMix);
        }

        // 2. Procedural 0-UV fiber-flow lines (#231F1B) with derivative anti-aliasing
        if (uFiberOpacity > 0.001) {
          vec3 upRef = abs(uFiberAxis.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 perpA = normalize(cross(uFiberAxis, upRef));
          vec3 perpB = cross(uFiberAxis, perpA);
          float fiberCoord = dot(vNprObjPos, perpA) + dot(vNprObjPos, perpB) * 0.62;
          float phase = fiberCoord * uFiberScale;
          #if defined(GL_OES_standard_derivatives) || __VERSION__ >= 300
            float fw = max(fwidth(phase), 0.001);
          #else
            float fw = 0.08;
          #endif
          float aaFade = 1.0 - smoothstep(0.45, 0.95, fw);
          float distToLine = abs(fract(phase + 0.5) - 0.5);
          float lineMask = (1.0 - smoothstep(0.038, 0.038 + fw * 1.15, distToLine)) * aaFade;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.137, 0.122, 0.106), lineMask * uFiberOpacity);
        }

        // 3. Subtle warm cavity/rim depth cue (#3A3128) for overlapping layers
        if (uCavityStrength > 0.001) {
          float ndotv = clamp(abs(dot(normalize(vNprViewNormal), normalize(vNprViewDir))), 0.0, 1.0);
          float rimCavity = pow(1.0 - ndotv, 2.2);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.227, 0.192, 0.157), rimCavity * uCavityStrength);
        }
        `,
      );
  };

  return { material, uniforms: nprUniforms };
}

function createIdNormalMaterial(meshId: number, initialFlag: number): THREE.ShaderMaterial {
  const idR = (meshId & 0xff) / 255;
  const idG = ((meshId >> 8) & 0xff) / 255;
  return new THREE.ShaderMaterial({
    uniforms: {
      uIdRG: { value: new THREE.Vector2(idR, idG) },
      uKindFlag: { value: initialFlag },
    },
    vertexShader: ID_PASS_VERTEX_SHADER,
    fragmentShader: ID_PASS_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
  });
}

// Monograph hairline UI style helpers (0px radius, 1px solid #D5CBB9, zero shadow)
const MONO_PANEL_STYLE: React.CSSProperties = {
  background: '#FAF9F6',
  border: '1px solid #D5CBB9',
  borderRadius: 0,
  boxShadow: 'none',
  color: '#231F1B',
};

const monoButtonStyle = (active: boolean, tone: 'default' | 'bengara' = 'default'): React.CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '5px 9px',
  fontSize: 12,
  lineHeight: 1.2,
  fontWeight: active ? 600 : 400,
  borderRadius: 0,
  border: 'none',
  borderRight: '1px solid #D5CBB9',
  boxShadow: 'none',
  cursor: 'pointer',
  background: active ? (tone === 'bengara' ? '#C26F61' : '#231F1B') : '#FAF9F6',
  color: active ? '#FAF9F6' : '#231F1B',
  transition: 'background-color 120ms ease, color 120ms ease',
});

export const AnatomyViewport: React.FC<AnatomyViewportProps> = ({
  lang,
  colorMode,
  onColorModeChange,
  layerFilter,
  onLayerFilterChange,
  muscleOpacity,
  onMuscleOpacityChange,
  skeletonOpacity,
  onSkeletonOpacityChange,
  isolateSelected,
  onToggleIsolate,
  bilateralSync,
  onToggleBilateral,
  showVectorArrows,
  onToggleVectorArrows,
  vectorArrows,
  hiddenMeshes,
  onUnhideAll,
  selectedMeshName,
  onSelectMesh,
  highlights,
  legend,
  activeMotion,
  motionPhase,
  onMotionPhaseChange,
  motionPlaying,
  onToggleMotionPlaying,
  showAntagonists,
  cameraRequest,
  quizMode,
  symptomPins,
  activePinId,
  pinDropMode,
  onTogglePinDropMode,
  onDropSymptomPin,
  modelsBaseUrl = '/models',
  hoveredMeshName,
  onHoverMesh,
  poseMode = 'rest',
  showFibers,
  multiBundleMode = true,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [loadProgress, setLoadProgress] = useState<number>(8);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showSliders, setShowSliders] = useState<boolean>(false);
  const [localShowFibers, setLocalShowFibers] = useState<boolean>(showFibers ?? true);
  const [hoverInfo, setHoverInfo] = useState<{
    meshName: string;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    if (typeof showFibers === 'boolean') {
      setLocalShowFibers(showFibers);
    }
  }, [showFibers]);

  const effectiveShowFibers = localShowFibers;

  const meshEntriesRef = useRef<MeshEntry[]>([]);
  const hoveredNameRef = useRef<string | null>(null);
  const arrowContainerRef = useRef<THREE.Group | null>(null);
  const pinContainerRef = useRef<THREE.Group | null>(null);
  const pinGradientRef = useRef<THREE.DataTexture | null>(null);
  const cameraLerpRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(0, 0.94, 2.95),
    target: new THREE.Vector3(0, 0.88, 0),
  });
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const onSelectMeshRef = useRef(onSelectMesh);
  onSelectMeshRef.current = onSelectMesh;

  const onHoverMeshRef = useRef(onHoverMesh);
  onHoverMeshRef.current = onHoverMesh;

  const pinDropRef = useRef({ pinDropMode, onDropSymptomPin });
  pinDropRef.current = { pinDropMode, onDropSymptomPin };

  const latestVisualRef = useRef({
    colorMode,
    layerFilter,
    muscleOpacity,
    skeletonOpacity,
    isolateSelected,
    hiddenMeshes,
    selectedMeshName,
    highlights,
    activeMotion,
    motionPhase,
    showAntagonists,
    quizMode,
    hoveredMeshName,
    effectiveShowFibers,
    multiBundleMode,
  });
  latestVisualRef.current = {
    colorMode,
    layerFilter,
    muscleOpacity,
    skeletonOpacity,
    isolateSelected,
    hiddenMeshes,
    selectedMeshName,
    highlights,
    activeMotion,
    motionPhase,
    showAntagonists,
    quizMode,
    hoveredMeshName,
    effectiveShowFibers,
    multiBundleMode,
  };

  const applyMaterials = useCallback(() => {
    const entries = meshEntriesRef.current;
    if (!entries.length) return;
    const {
      colorMode: cm,
      layerFilter: lf,
      muscleOpacity: mOp,
      skeletonOpacity: sOp,
      isolateSelected: iso,
      hiddenMeshes: hidden,
      selectedMeshName: selName,
      highlights: hl,
      activeMotion: motion,
      motionPhase: phase,
      showAntagonists: showAnt,
      hoveredMeshName: extHovered,
      effectiveShowFibers: showFiberLines,
      multiBundleMode: enableMultiBundle,
    } = latestVisualRef.current;

    const hovered = hoveredNameRef.current ?? extHovered ?? null;
    const hasBundleColors = enableMultiBundle !== false && Boolean(hl.bundleColors && hl.bundleColors.size > 0);
    const hasAnyHighlight =
      hl.primaryMuscles.size > 0 ||
      hl.subMuscles.size > 0 ||
      hl.antagonistMuscles.size > 0 ||
      hl.primaryBones.size > 0 ||
      hl.subBones.size > 0 ||
      hl.warningBones.size > 0 ||
      hasBundleColors;

    const phaseRatio = motion ? phase / 100 : 0.0;
    const activeBengara = COLOR_BENGARA.clone().lerp(COLOR_BENGARA_PEAK, phaseRatio * 0.45);
    const scratchColor = new THREE.Color();

    for (const entry of entries) {
      const { mesh, kind, name, material, idNormalMat, hasVertexSubregions, nprUniforms } = entry;
      const rec = CATALOG_BY_MESH.get(name);
      const isTendon = rec?.isTendon ?? false;
      const bundleHex = enableMultiBundle !== false ? hl.bundleColors?.get(name) : undefined;
      const isBundleMember = Boolean(bundleHex);
      const isPrimaryMuscle = hl.primaryMuscles.has(name);
      const isSubMuscle = hl.subMuscles.has(name);
      const isWarningMuscle = showAnt && hl.antagonistMuscles.has(name);
      const isPrimaryBone = hl.primaryBones.has(name);
      const isSubBone = hl.subBones.has(name);
      const isWarningBone = hl.warningBones.has(name);
      const isHighlighted =
        isBundleMember ||
        isPrimaryMuscle ||
        isSubMuscle ||
        isWarningMuscle ||
        isPrimaryBone ||
        isSubBone ||
        isWarningBone;

      if (hidden.has(name)) {
        mesh.visible = false;
        continue;
      }

      if (kind === 'muscle') {
        if (lf === 'bones_only' && !isPrimaryMuscle && !isBundleMember) {
          mesh.visible = false;
          continue;
        }
        if (
          lf === 'deep' &&
          rec &&
          rec.layer === 'superficial' &&
          !isBundleMember &&
          !isPrimaryMuscle &&
          !isSubMuscle &&
          !isWarningMuscle
        ) {
          mesh.visible = false;
          continue;
        }
      }

      if (iso && hasAnyHighlight && !isHighlighted && kind === 'muscle') {
        mesh.visible = false;
        continue;
      }

      mesh.visible = true;

      const isHovered = hovered === name;
      const isSelected = selName === name || hl.selectedBundleMesh === name;

      let useVertexColors = false;
      let targetOpacity = kind === 'muscle' ? mOp : sOp;
      let kindFlag: number;
      let isDimmedContext = false;

      if (isBundleMember && bundleHex) {
        scratchColor.set(bundleHex);
        targetOpacity = 1.0;
        if (hl.selectedBundleMesh && name !== hl.selectedBundleMesh) {
          // Single-bundle locked mode: dim sibling bundles cleanly via 74% opaque lerp toward Washi #F8F3E8
          scratchColor.lerp(WASHI_COLOR, 0.74);
          kindFlag = 0.55;
          isDimmedContext = true;
        } else {
          kindFlag = isSelected ? 1.0 : 0.80;
        }
      } else if (isPrimaryMuscle) {
        if (hasVertexSubregions && enableMultiBundle !== false) {
          useVertexColors = true;
          scratchColor.copy(COLOR_WHITE);
        } else {
          scratchColor.copy(activeBengara);
        }
        targetOpacity = 1.0;
        kindFlag = isSelected ? 1.0 : 0.80;
      } else if (isSubMuscle) {
        scratchColor.copy(COLOR_AINEZUMI);
        targetOpacity = 1.0;
        kindFlag = 0.80;
      } else if (isWarningMuscle) {
        scratchColor.copy(COLOR_KARECHA);
        targetOpacity = 1.0;
        kindFlag = 0.80;
      } else if (isWarningBone) {
        scratchColor.copy(COLOR_KARECHA);
        targetOpacity = 1.0;
        kindFlag = 0.80;
      } else if (isPrimaryBone) {
        scratchColor.copy(COLOR_BONE_PRIMARY);
        targetOpacity = 1.0;
        kindFlag = 0.85;
      } else if (isSubBone) {
        scratchColor.copy(COLOR_BONE_SUB);
        targetOpacity = Math.max(sOp, 0.96);
        kindFlag = 0.25;
      } else {
        if (kind === 'muscle') {
          if (cm === 'xray') {
            scratchColor.copy(COLOR_MUSCLE_DIMMED);
            targetOpacity = Math.min(targetOpacity, 0.16);
            kindFlag = 0.55;
            isDimmedContext = true;
          } else if (hasAnyHighlight) {
            // Opaque soft Washi-tinted parchment context (zero transparent depth-sorting flicker)
            scratchColor.copy(COLOR_MUSCLE_DIMMED);
            targetOpacity = mOp >= 0.99 ? 1.0 : mOp;
            kindFlag = 0.55;
            isDimmedContext = true;
          } else {
            if (isTendon) {
              scratchColor.copy(COLOR_MUSCLE_TENDON);
            } else {
              scratchColor.copy(cm === 'natural' ? COLOR_MUSCLE_NATURAL : COLOR_MUSCLE_REST);
            }
            kindFlag = 0.80;
          }
        } else {
          scratchColor.copy(COLOR_BONE_BASE);
          if (iso && hasAnyHighlight) {
            targetOpacity = Math.min(targetOpacity, 0.32);
          }
          kindFlag = 0.25;
        }
      }

      // Hover state: +4% gentle lightness lift + emphasized #231F1B ink outline
      if (isHovered) {
        if (!useVertexColors) {
          scratchColor.offsetHSL(0, 0, 0.04);
        }
        kindFlag = 1.0;
      }

      material.color.copy(scratchColor);

      if (material.vertexColors !== useVertexColors) {
        material.vertexColors = useVertexColors;
        material.needsUpdate = true;
      }

      const transparent = targetOpacity < 0.99;
      if (material.transparent !== transparent) {
        material.transparent = transparent;
        material.needsUpdate = true;
      }
      material.opacity = targetOpacity;
      material.depthWrite = !transparent || targetOpacity > 0.6;

      idNormalMat.uniforms.uKindFlag.value = kindFlag;

      if (nprUniforms) {
        nprUniforms.uFiberOpacity.value =
          !showFiberLines || isTendon || isDimmedContext ? 0.0 : isHighlighted ? 0.30 : 0.24;
        nprUniforms.uTendonMix.value =
          useVertexColors || isTendon || isDimmedContext ? 0.0 : 0.22;
        nprUniforms.uCavityStrength.value = isDimmedContext ? 0.08 : 0.18;
      }
    }
  }, []);

  useEffect(() => {
    applyMaterials();
  }, [
    applyMaterials,
    loaded,
    colorMode,
    layerFilter,
    muscleOpacity,
    skeletonOpacity,
    isolateSelected,
    hiddenMeshes,
    selectedMeshName,
    highlights,
    activeMotion,
    motionPhase,
    showAntagonists,
    hoveredMeshName,
    effectiveShowFibers,
    multiBundleMode,
  ]);

  useEffect(() => {
    const container = arrowContainerRef.current;
    if (!container) return;
    while (container.children.length > 0) {
      container.remove(container.children[0]);
    }
    if (showVectorArrows && vectorArrows.length > 0) {
      container.add(buildVectorArrowsGroup(vectorArrows));
    }
    if (window.__ANATOBASE_DEBUG__) {
      window.__ANATOBASE_DEBUG__.arrowCount = showVectorArrows ? vectorArrows.length : 0;
    }
  }, [loaded, showVectorArrows, vectorArrows]);

  useEffect(() => {
    const container = pinContainerRef.current;
    if (!container) return;
    while (container.children.length > 0) {
      container.remove(container.children[0]);
    }
    if (!pinGradientRef.current) {
      pinGradientRef.current = createTwoStepGradientMap(226);
    }
    for (const pin of symptomPins) {
      const isSelected = pin.id === activePinId;
      const hex = new THREE.Color(SYMPTOM_TYPE_META[pin.symptomType].colorHex);
      const radius = isSelected ? 0.017 : 0.0125;
      const mat = new THREE.MeshToonMaterial({
        color: hex,
        gradientMap: pinGradientRef.current,
      });
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 18), mat);
      sphere.position.set(...pin.anchorPosition);
      container.add(sphere);

      if (isSelected) {
        const haloMat = new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
        });
        const halo = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.65, 16, 16), haloMat);
        halo.position.set(...pin.anchorPosition);
        container.add(halo);
      }
    }
    if (window.__ANATOBASE_DEBUG__) {
      window.__ANATOBASE_DEBUG__.pinCount = symptomPins.length;
    }
  }, [loaded, symptomPins, activePinId]);

  useEffect(() => {
    if (!cameraRequest) return;
    cameraLerpRef.current.pos.set(...cameraRequest.spec.position);
    cameraLerpRef.current.target.set(...cameraRequest.spec.target);
    cameraLerpRef.current.active = true;
  }, [cameraRequest]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const washiBg = new THREE.Color(WASHI_HEX);
    const scene = new THREE.Scene();
    scene.background = washiBg;
    scene.environment = null;
    scene.fog = null;

    const width = host.clientWidth || 900;
    const height = host.clientHeight || 680;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 40);
    camera.position.set(0, 0.94, 2.95);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    renderer.setClearColor(WASHI_HEX, 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = false;
    host.appendChild(renderer.domElement);

    // 2-Pass Screen-Space Contour & Crease Composite targets
    const rtWidth = Math.max(1, Math.floor(width * dpr));
    const rtHeight = Math.max(1, Math.floor(height * dpr));

    const colorTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      colorSpace: THREE.NoColorSpace,
      samples: renderer.capabilities.isWebGL2 ? 4 : 0,
    });

    const idNormalTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      samples: 0,
    });

    const postScene = new THREE.Scene();
    const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const postQuadGeo = new THREE.PlaneGeometry(2, 2);
    const postQuadMat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: colorTarget.texture },
        tIdNormal: { value: idNormalTarget.texture },
        uTexelSize: { value: new THREE.Vector2(1 / rtWidth, 1 / rtHeight) },
        uDpr: { value: dpr },
      },
      vertexShader: CONTOUR_POST_VERTEX_SHADER,
      fragmentShader: CONTOUR_POST_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    });
    const postQuad = new THREE.Mesh(postQuadGeo, postQuadMat);
    postScene.add(postQuad);

    const muscleGradientMap = createTwoStepGradientMap(222);
    const boneGradientMap = createTwoStepGradientMap(235);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.88, 0);
    controls.minDistance = 0.28;
    controls.maxDistance = 5.5;
    controls.maxPolarAngle = Math.PI * 0.95;
    controlsRef.current = controls;

    const cancelGlide = () => {
      cameraLerpRef.current.active = false;
    };
    controls.addEventListener('start', cancelGlide);

    // Soft shadowless monograph lighting calibrated for Three.js r155+ PI diffuse normalization
    // Total irradiance ~PI so lit faces match Plan A hex albedos 1:1 with gentle 13% toon shade
    const hemi = new THREE.HemisphereLight(0xfffdf7, 0xe5ddd0, 2.38);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbf2, 1.05);
    key.position.set(2.2, 3.0, 4.0);
    key.castShadow = false;
    scene.add(key);

    const bodyRoot = new THREE.Group();
    scene.add(bodyRoot);

    const arrowContainer = new THREE.Group();
    scene.add(arrowContainer);
    arrowContainerRef.current = arrowContainer;

    const pinContainer = new THREE.Group();
    scene.add(pinContainer);
    pinContainerRef.current = pinContainer;

    const loader = new GLTFLoader();
    let disposed = false;

    const loadModels = async () => {
      try {
        let skelPct = 0;
        let sacrumPct = 0;
        let anatPct = 0;
        const syncPct = () => {
          if (!disposed) {
            setLoadProgress(
              Math.min(96, Math.round(10 + (skelPct * 0.25 + sacrumPct * 0.05 + anatPct * 0.7) * 0.86)),
            );
          }
        };

        const loadGlb = (url: string, onPct: (p: number) => void) =>
          new Promise<{ scene: THREE.Group }>((resolve, reject) => {
            loader.load(
              url,
              resolve,
              (ev) => {
                if (ev.total > 0) onPct((ev.loaded / ev.total) * 100);
                syncPct();
              },
              reject,
            );
          });

        const [skeletonGltf, sacrumCoccyxGltf, anatomyGltf] = await Promise.all([
          loadGlb(`${modelsBaseUrl}/skeleton.glb`, (p) => {
            skelPct = p;
          }),
          loadGlb(`${modelsBaseUrl}/sacrum_coccyx.glb`, (p) => {
            sacrumPct = p;
          }),
          loadGlb(`${modelsBaseUrl}/anatomy.glb`, (p) => {
            anatPct = p;
          }),
        ]);

        if (disposed) return;

        const rawContainer = new THREE.Group();
        rawContainer.rotation.x = -Math.PI / 2;

        const entries: MeshEntry[] = [];
        let nextMeshId = 1;

        const registerGroup = (root: THREE.Object3D, kind: 'muscle' | 'bone') => {
          // Collect source meshes first so replacing monolithic muscles never mutates active traversal
          const sourceMeshes: THREE.Mesh[] = [];
          root.traverse((obj: THREE.Object3D) => {
            if ((obj as THREE.Mesh).isMesh) {
              sourceMeshes.push(obj as THREE.Mesh);
            }
          });

          for (const mesh of sourceMeshes) {
            const rawName = mesh.name || mesh.parent?.name || '';
            const spacedName = rawName.trim().replace(/_/g, ' ');

            // Skip and hide all duplicate (2)/(3) meshes (zero Z-fighting)
            if (isDuplicateMeshName(rawName) || isDuplicateMeshName(spacedName)) {
              mesh.visible = false;
              mesh.parent?.remove(mesh);
              continue;
            }

            if (kind === 'muscle') {
              const splitParts = splitMonolithicMuscleGeometry(mesh.geometry, spacedName);
              if (splitParts.size > 0 && mesh.parent) {
                const parent = mesh.parent;
                for (const [partMeshName, partGeometry] of splitParts.entries()) {
                  const { material, uniforms } = createMuscleToonMaterial(partGeometry, muscleGradientMap);
                  const idNormalMat = createIdNormalMaterial(nextMeshId++, 0.80);
                  const childMesh = new THREE.Mesh(partGeometry, material);
                  childMesh.name = partMeshName;
                  childMesh.position.copy(mesh.position);
                  childMesh.quaternion.copy(mesh.quaternion);
                  childMesh.scale.copy(mesh.scale);
                  childMesh.userData = { meshName: partMeshName, rawName, kind: 'muscle' };
                  parent.add(childMesh);
                  entries.push({
                    mesh: childMesh,
                    kind: 'muscle',
                    name: partMeshName,
                    material,
                    idNormalMat,
                    hasVertexSubregions: false,
                    nprUniforms: uniforms,
                  });
                }
                mesh.visible = false;
                parent.remove(mesh);
                mesh.geometry.dispose();
                continue;
              }
            }

            const name = resolveCanonicalMeshName(rawName);
            if (isDuplicateMeshName(name)) {
              mesh.visible = false;
              mesh.parent?.remove(mesh);
              continue;
            }

            if (mesh.geometry && !mesh.geometry.attributes.normal) {
              mesh.geometry.computeVertexNormals();
            }

            if (kind === 'muscle') {
              const hasVertexSubregions = applyProceduralSubregionColors(mesh.geometry, name);
              const { material, uniforms } = createMuscleToonMaterial(mesh.geometry, muscleGradientMap);
              const idNormalMat = createIdNormalMaterial(nextMeshId++, 0.80);
              mesh.material = material;
              mesh.userData = { meshName: name, rawName, kind: 'muscle' };
              entries.push({
                mesh,
                kind: 'muscle',
                name,
                material,
                idNormalMat,
                hasVertexSubregions,
                nprUniforms: uniforms,
              });
            } else {
              const material = new THREE.MeshToonMaterial({
                color: COLOR_BONE_BASE.clone(),
                gradientMap: boneGradientMap,
                side: THREE.DoubleSide,
              });
              const idNormalMat = createIdNormalMaterial(nextMeshId++, 0.25);
              mesh.material = material;
              mesh.userData = { meshName: name, rawName, kind: 'bone' };
              entries.push({
                mesh,
                kind: 'bone',
                name,
                material,
                idNormalMat,
                hasVertexSubregions: false,
                nprUniforms: null,
              });
            }
          }

          rawContainer.add(root);
        };

        registerGroup(skeletonGltf.scene, 'bone');
        registerGroup(sacrumCoccyxGltf.scene, 'bone');
        registerGroup(anatomyGltf.scene, 'muscle');

        rawContainer.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(rawContainer);
        const size = new THREE.Vector3();
        box.getSize(size);
        const scaleFactor = size.y > 0.001 ? 1.72 / size.y : 0.001;
        rawContainer.scale.setScalar(scaleFactor);
        rawContainer.updateMatrixWorld(true);

        const scaledBox = new THREE.Box3().setFromObject(rawContainer);
        const scaledCenter = new THREE.Vector3();
        const scaledSize = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        scaledBox.getSize(scaledSize);

        rawContainer.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
        bodyRoot.add(rawContainer);

        meshEntriesRef.current = entries;
        setLoadProgress(100);
        setLoaded(true);

        window.__ANATOBASE_DEBUG__ = {
          loaded: true,
          muscleMeshCount: entries.filter((e) => e.kind === 'muscle').length,
          boneMeshCount: entries.filter((e) => e.kind === 'bone').length,
          hasSacrum: entries.some((e) => e.name === 'sacrum'),
          hasCoccyx: entries.some((e) => e.name === 'coccyx'),
          arrowCount: 0,
          pinCount: 0,
          bounds: {
            min: [
              Number((scaledBox.min.x - scaledCenter.x).toFixed(3)),
              0,
              Number((scaledBox.min.z - scaledCenter.z).toFixed(3)),
            ],
            max: [
              Number((scaledBox.max.x - scaledCenter.x).toFixed(3)),
              Number(scaledSize.y.toFixed(3)),
              Number((scaledBox.max.z - scaledCenter.z).toFixed(3)),
            ],
            size: [
              Number(scaledSize.x.toFixed(3)),
              Number(scaledSize.y.toFixed(3)),
              Number(scaledSize.z.toFixed(3)),
            ],
          },
          selectMesh: (name: string | null) => onSelectMeshRef.current(name),
        };

        applyMaterials();
      } catch (err) {
        if (!disposed) {
          setLoadError(err instanceof Error ? err.message : '加载 3D 解剖模型失败');
        }
      }
    };

    loadModels();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const raycastVisible = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const visibleMeshes = meshEntriesRef.current.filter((e) => e.mesh.visible).map((e) => e.mesh);
      const hits = raycaster.intersectObjects(visibleMeshes, false);
      if (!hits.length) return null;
      const hitMesh = hits[0].object as THREE.Mesh;
      const entry = meshEntriesRef.current.find((e) => e.mesh === hitMesh);
      if (!entry) return null;
      return { entry, point: hits[0].point };
    };

    const handlePointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const hit = raycastVisible(e.clientX, e.clientY);
      const nextName = hit?.entry.name ?? null;
      if (nextName !== hoveredNameRef.current) {
        hoveredNameRef.current = nextName;
        onHoverMeshRef.current?.(nextName);
        applyMaterials();
      }
      if (nextName) {
        const rect = host.getBoundingClientRect();
        renderer.domElement.style.cursor = pinDropRef.current.pinDropMode ? 'crosshair' : 'pointer';
        setHoverInfo({
          meshName: nextName,
          x: e.clientX - rect.left + 14,
          y: e.clientY - rect.top + 14,
        });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoverInfo(null);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
      const hit = raycastVisible(e.clientX, e.clientY);
      if (!hit) return;
      if (pinDropRef.current.pinDropMode) {
        pinDropRef.current.onDropSymptomPin(hit.entry.name, [
          hit.point.x,
          hit.point.y,
          hit.point.z,
        ]);
      } else {
        onSelectMeshRef.current(hit.entry.name);
      }
    };

    const handlePointerLeave = () => {
      if (hoveredNameRef.current) {
        hoveredNameRef.current = null;
        onHoverMeshRef.current?.(null);
        applyMaterials();
      }
      setHoverInfo(null);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);

    const resizeObserver = new ResizeObserver(() => {
      if (!host) return;
      const nextW = host.clientWidth || 1;
      const nextH = host.clientHeight || 1;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(nextW, nextH);

      const nextRtW = Math.max(1, Math.floor(nextW * nextDpr));
      const nextRtH = Math.max(1, Math.floor(nextH * nextDpr));
      colorTarget.setSize(nextRtW, nextRtH);
      idNormalTarget.setSize(nextRtW, nextRtH);
      postQuadMat.uniforms.uTexelSize.value.set(1 / nextRtW, 1 / nextRtH);
      postQuadMat.uniforms.uDpr.value = nextDpr;
    });
    resizeObserver.observe(host);

    let animFrame = 0;
    const animate = () => {
      animFrame = requestAnimationFrame(animate);
      if (cameraLerpRef.current.active) {
        camera.position.lerp(cameraLerpRef.current.pos, 0.1);
        controls.target.lerp(cameraLerpRef.current.target, 0.1);
        if (
          camera.position.distanceTo(cameraLerpRef.current.pos) < 0.008 &&
          controls.target.distanceTo(cameraLerpRef.current.target) < 0.008
        ) {
          cameraLerpRef.current.active = false;
        }
      }
      controls.update();

      // Pass 1: Render matte NPR color scene to colorTarget
      scene.background = washiBg;
      renderer.setClearColor(WASHI_HEX, 1);
      renderer.setRenderTarget(colorTarget);
      renderer.clear();
      renderer.render(scene, camera);

      // Pass 2: Render object ID + view normal + emphasis flag to idNormalTarget
      const entries = meshEntriesRef.current;
      const prevArrowsVisible = arrowContainer.visible;
      const prevPinsVisible = pinContainer.visible;
      arrowContainer.visible = false;
      pinContainer.visible = false;
      for (let i = 0; i < entries.length; i += 1) {
        entries[i].mesh.material = entries[i].idNormalMat;
      }
      scene.background = null;
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(idNormalTarget);
      renderer.clear();
      renderer.render(scene, camera);

      // Restore materials & overlays
      for (let i = 0; i < entries.length; i += 1) {
        entries[i].mesh.material = entries[i].material;
      }
      arrowContainer.visible = prevArrowsVisible;
      pinContainer.visible = prevPinsVisible;
      scene.background = washiBg;
      renderer.setClearColor(WASHI_HEX, 1);

      // Pass 3: Fullscreen warm ink contour & contact AO composite to screen
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCamera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(animFrame);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelGlide);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      for (const entry of meshEntriesRef.current) {
        entry.material.dispose();
        entry.idNormalMat.dispose();
      }
      colorTarget.dispose();
      idNormalTarget.dispose();
      postQuadGeo.dispose();
      postQuadMat.dispose();
      muscleGradientMap.dispose();
      boneGradientMap.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [modelsBaseUrl, applyMaterials]);

  const focusCamera = (spec: CameraTargetSpec) => {
    cameraLerpRef.current.pos.set(...spec.position);
    cameraLerpRef.current.target.set(...spec.target);
    cameraLerpRef.current.active = true;
  };

  const focusSelectedMesh = () => {
    if (!selectedMeshName) return;
    const entry = meshEntriesRef.current.find((e) => e.name === selectedMeshName);
    if (!entry) return;
    const box = new THREE.Box3().setFromObject(entry.mesh);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.16);
    const dist = Math.min(1.6, Math.max(0.45, maxDim * 2.8));
    const zSign = center.z < -0.02 ? -1 : 1;
    focusCamera({
      position: [center.x + dist * 0.35, center.y + dist * 0.18, center.z + zSign * dist],
      target: [center.x, center.y, center.z],
    });
  };

  const hoveredRec = hoverInfo ? getStructure(hoverInfo.meshName) : null;
  const frameNumber = Math.min(6, Math.max(1, Math.round((motionPhase / 100) * 5) + 1));

  return (
    <div
      className="viewport-canvas-host"
      ref={hostRef}
      data-pose-mode={poseMode}
      style={{ background: '#F8F3E8', position: 'relative' }}
    >
      {/* Quiet orientation landmarks inside the 12% breathing margin */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '5%',
          left: '6%',
          pointerEvents: 'none',
          fontSize: 12.5,
          letterSpacing: '0.04em',
          color: '#766D62',
          userSelect: 'none',
        }}
      >
        {lang === 'en' ? 'Medial' : '内侧 Medial'}
      </div>
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '5%',
          right: '6%',
          pointerEvents: 'none',
          fontSize: 12.5,
          letterSpacing: '0.04em',
          color: '#766D62',
          userSelect: 'none',
        }}
      >
        {lang === 'en' ? 'Lateral' : '外侧 Lateral'}
      </div>

      {/* Quiet hairline monograph options popover */}
      {showSliders && (
        <div
          style={{
            ...MONO_PANEL_STYLE,
            position: 'absolute',
            left: 16,
            bottom: 52,
            width: 248,
            padding: 12,
            zIndex: 20,
            fontSize: 12,
          }}
        >
          <div style={{ display: 'flex', gap: 0, border: '1px solid #D5CBB9', marginBottom: 10 }}>
            <button
              style={{ ...monoButtonStyle(colorMode === 'anatobase', 'bengara'), flex: 1, justifyContent: 'center' }}
              onClick={() => onColorModeChange('anatobase')}
            >
              {lang === 'en' ? 'Monograph' : '矿彩图谱'}
            </button>
            <button
              style={{ ...monoButtonStyle(colorMode === 'natural'), flex: 1, justifyContent: 'center' }}
              onClick={() => onColorModeChange('natural')}
            >
              {lang === 'en' ? 'Natural' : '自然色'}
            </button>
            <button
              style={{
                ...monoButtonStyle(colorMode === 'xray'),
                flex: 1,
                justifyContent: 'center',
                borderRight: 'none',
              }}
              onClick={() => onColorModeChange('xray')}
            >
              {lang === 'en' ? 'X-Ray' : '透视'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ color: '#766D62' }}>{lang === 'en' ? 'Bilateral Sync' : '双侧同步'}</span>
            <button
              style={{
                ...monoButtonStyle(bilateralSync),
                border: '1px solid #D5CBB9',
                padding: '2px 8px',
              }}
              onClick={onToggleBilateral}
            >
              {bilateralSync ? (lang === 'en' ? 'On' : '开') : (lang === 'en' ? 'Off' : '关')}
            </button>
          </div>

          <div style={{ marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#766D62', marginBottom: 2 }}>
              <span>{lang === 'en' ? 'Muscle Opacity' : '肌肉不透明度'}</span>
              <span>{Math.round(muscleOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.08}
              max={1}
              step={0.02}
              value={muscleOpacity}
              onChange={(e) => onMuscleOpacityChange(Number(e.target.value))}
              style={{ width: '100%', accentColor: '#C26F61' }}
            />
          </div>

          <div style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#766D62', marginBottom: 2 }}>
              <span>{lang === 'en' ? 'Skeleton Opacity' : '骨骼不透明度'}</span>
              <span>{Math.round(skeletonOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.02}
              value={skeletonOpacity}
              onChange={(e) => onSkeletonOpacityChange(Number(e.target.value))}
              style={{ width: '100%', accentColor: '#6B849E' }}
            />
          </div>

          <div
            style={{
              borderTop: '1px solid #D5CBB9',
              paddingTop: 8,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              fontSize: 11.5,
              color: '#766D62',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 8, height: 8, background: '#C26F61', display: 'inline-block' }} />
              {legend.primaryLabel}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 8, height: 8, background: '#6B849E', display: 'inline-block' }} />
              {legend.subLabel}
            </span>
            {legend.warningLabel && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 8, height: 8, background: '#B89362', display: 'inline-block' }} />
                {legend.warningLabel}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Quiet hairline hover tooltip */}
      {hoverInfo && hoveredRec && !quizMode && (
        <div
          style={{
            ...MONO_PANEL_STYLE,
            position: 'absolute',
            left: Math.min(hoverInfo.x, (hostRef.current?.clientWidth ?? 800) - 270),
            top: Math.max(44, hoverInfo.y),
            padding: '6px 10px',
            pointerEvents: 'none',
            zIndex: 25,
            maxWidth: 260,
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 12.5, color: '#231F1B' }}>
            {pinDropMode ? '点击此处打点：' : ''}
            {getDisplayTitle(hoveredRec, lang)}
          </div>
          <div style={{ fontSize: 11.5, color: '#766D62', marginTop: 2 }}>
            {hoveredRec.nameEn} · {hoveredRec.fmaId || hoveredRec.kind}
          </div>
        </div>
      )}

      {/* Quiet bottom-center motion phase scrubber when active */}
      {activeMotion && (
        <div
          style={{
            ...MONO_PANEL_STYLE,
            position: 'absolute',
            left: '50%',
            bottom: 52,
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '6px 10px',
            minWidth: 260,
            zIndex: 18,
          }}
        >
          <button
            style={{
              ...monoButtonStyle(motionPlaying, 'bengara'),
              border: '1px solid #D5CBB9',
              padding: '4px 6px',
            }}
            onClick={onToggleMotionPlaying}
            title={motionPlaying ? '暂停相位演示' : '播放收缩相位'}
          >
            {motionPlaying ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 2 }}>
              <span style={{ fontWeight: 600, color: '#231F1B' }}>
                {lang === 'ja'
                  ? activeMotion.titleJa
                  : lang === 'en'
                    ? activeMotion.titleEn
                    : activeMotion.titleZh}
              </span>
              <span style={{ color: '#766D62' }}>
                frame 00{frameNumber} · {motionPhase}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={motionPhase}
              onChange={(e) => onMotionPhaseChange(Number(e.target.value))}
              style={{ width: '100%', accentColor: '#C26F61' }}
            />
          </div>
        </div>
      )}

      {/* Responsive non-overlapping bottom monograph controls & camera presets */}
      <div
        style={{
          position: 'absolute',
          left: 12,
          right: 12,
          bottom: 12,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 6,
          pointerEvents: 'none',
          zIndex: 16,
        }}
      >
        <div
          role="group"
          aria-label="Stage Controls"
          style={{
            ...MONO_PANEL_STYLE,
            display: 'inline-flex',
            alignItems: 'stretch',
            maxWidth: '100%',
            overflowX: 'auto',
            pointerEvents: 'auto',
          }}
        >
          <button
            style={{ ...monoButtonStyle(layerFilter === 'deep'), whiteSpace: 'nowrap', fontSize: 12.5 }}
            onClick={() => onLayerFilterChange(layerFilter === 'deep' ? 'all' : 'deep')}
            title="切换剥离浅层肌肉"
          >
            {lang === 'en' ? 'Deep' : '剥离浅层'}
          </button>
          <button
            style={{ ...monoButtonStyle(layerFilter === 'bones_only'), whiteSpace: 'nowrap', fontSize: 12.5 }}
            onClick={() => onLayerFilterChange(layerFilter === 'bones_only' ? 'all' : 'bones_only')}
            title="切换仅骨骼视图"
          >
            {lang === 'en' ? 'Bones' : '仅骨骼'}
          </button>
          <button
            style={{ ...monoButtonStyle(isolateSelected, 'bengara'), whiteSpace: 'nowrap', fontSize: 12.5 }}
            onClick={onToggleIsolate}
            title="隔离当前选中结构"
          >
            <Focus size={12} />
            {lang === 'en' ? 'Isolate' : '隔离'}
          </button>
          <button
            style={{ ...monoButtonStyle(effectiveShowFibers), whiteSpace: 'nowrap', fontSize: 12.5 }}
            onClick={() => setLocalShowFibers((v) => !v)}
            title="显示/隐藏程序化肌纤维走向线"
          >
            {lang === 'en' ? 'Fibers' : '纤维线'}
          </button>
          <button
            style={{ ...monoButtonStyle(showVectorArrows), whiteSpace: 'nowrap', fontSize: 12.5 }}
            onClick={onToggleVectorArrows}
            title="开关 3D 关节力矩与旋转矢量箭头"
          >
            <Compass size={12} />
            {lang === 'en' ? 'Vectors' : '3D 箭头'}
          </button>
          <button
            style={{ ...monoButtonStyle(pinDropMode, 'bengara'), whiteSpace: 'nowrap', fontSize: 12.5 }}
            onClick={onTogglePinDropMode}
            title="开启后点击 3D 人体表面即可标记弹响/紧绷/发麻/痛点"
          >
            <MapPin size={12} />
            {pinDropMode ? (lang === 'en' ? 'Pinning…' : '标点中…') : (lang === 'en' ? 'Pin' : '表面标点')}
          </button>
          {selectedMeshName && (
            <button
              style={{ ...monoButtonStyle(false), whiteSpace: 'nowrap', fontSize: 12.5 }}
              onClick={focusSelectedMesh}
              title="聚焦选中结构"
            >
              {lang === 'en' ? 'Focus' : '聚焦'}
            </button>
          )}
          {hiddenMeshes.size > 0 && (
            <button
              style={{ ...monoButtonStyle(true, 'bengara'), whiteSpace: 'nowrap', fontSize: 12.5 }}
              onClick={onUnhideAll}
            >
              <Eye size={12} />
              {lang === 'en' ? `Show (${hiddenMeshes.size})` : `恢复 (${hiddenMeshes.size})`}
            </button>
          )}
          <button
            style={{ ...monoButtonStyle(showSliders), borderRight: 'none', whiteSpace: 'nowrap', fontSize: 12.5 }}
            onClick={() => setShowSliders((s) => !s)}
            title="色系与透明度调节"
          >
            <SlidersHorizontal size={12} />
          </button>
        </div>

        <div
          role="group"
          aria-label="Camera Presets"
          style={{
            ...MONO_PANEL_STYLE,
            display: 'inline-flex',
            alignItems: 'stretch',
            maxWidth: '100%',
            overflowX: 'auto',
            pointerEvents: 'auto',
          }}
        >
          {Object.entries(CAMERA_PRESETS).map(([key, item]) => (
            <button
              key={key}
              style={{ ...monoButtonStyle(false), whiteSpace: 'nowrap', fontSize: 12.5 }}
              onClick={() => focusCamera(item.spec)}
            >
              {lang === 'en' ? item.labelEn : item.labelZh}
            </button>
          ))}
          <button
            style={{ ...monoButtonStyle(false), borderRight: 'none', whiteSpace: 'nowrap', fontSize: 12.5 }}
            onClick={() => focusCamera(CAMERA_PRESETS.front.spec)}
            title="复位视角"
          >
            <RotateCcw size={12} />
            {lang === 'en' ? 'Reset' : '复位'}
          </button>
        </div>
      </div>

      {!loaded && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: '#F8F3E8',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            zIndex: 30,
            color: '#231F1B',
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 14.5, letterSpacing: '0.02em' }}>
            {loadError ? '模型加载失败' : '正在加载解剖专著 3D 图谱…'}
          </div>
          {loadError ? (
            <div style={{ color: '#C26F61', fontSize: 12.5 }}>{loadError}</div>
          ) : (
            <>
              <div
                style={{
                  width: 240,
                  height: 4,
                  background: '#ECE6DA',
                  border: '1px solid #D5CBB9',
                }}
              >
                <div
                  style={{
                    width: `${loadProgress}%`,
                    height: '100%',
                    background: '#C26F61',
                    transition: 'width 160ms ease',
                  }}
                />
              </div>
              <div style={{ fontSize: 12, color: '#766D62' }}>
                skeleton.glb + sacrum_coccyx.glb + anatomy.glb · {loadProgress}%
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
