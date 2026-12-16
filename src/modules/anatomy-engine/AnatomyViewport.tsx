import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  Compass,
  Eye,
  Focus,
  Layers,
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
  VectorArrowSpec,
} from './types';
import {
  CATALOG_BY_MESH,
  getDisplayTitle,
  getStructure,
  resolveCanonicalMeshName,
} from './catalog';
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
}

const CAMERA_PRESETS: Record<string, { labelZh: string; labelEn: string; spec: CameraTargetSpec }> = {
  front: { labelZh: '正面', labelEn: 'Front', spec: { position: [0, 0.94, 2.95], target: [0, 0.88, 0] } },
  back: { labelZh: '背面', labelEn: 'Back', spec: { position: [0, 0.94, -2.95], target: [0, 0.88, 0] } },
  left: { labelZh: '左侧', labelEn: 'Left', spec: { position: [-2.95, 0.94, 0], target: [0, 0.88, 0] } },
  right: { labelZh: '右侧', labelEn: 'Right', spec: { position: [2.95, 0.94, 0], target: [0, 0.88, 0] } },
  top: { labelZh: '俯视', labelEn: 'Top', spec: { position: [0, 2.75, 0.55], target: [0, 0.92, 0] } },
};

const COLOR_ANATOBASE_MUSCLE_BASE = new THREE.Color('#aba6a1');
const COLOR_ANATOBASE_TENDON_BASE = new THREE.Color('#ccc7c0');
const COLOR_ANATOBASE_BONE_BASE = new THREE.Color('#ded9d2');

const COLOR_NATURAL_MUSCLE_BASE = new THREE.Color('#b67874');
const COLOR_NATURAL_TENDON_BASE = new THREE.Color('#dfd7cc');
const COLOR_NATURAL_BONE_BASE = new THREE.Color('#eae2d6');

const COLOR_POINT_CRIMSON = new THREE.Color('#bb5d5d');
const COLOR_POINT_CRIMSON_PEAK = new THREE.Color('#d24e4e');
const COLOR_SUB_SLATE_BLUE = new THREE.Color('#5d7dbb');
const COLOR_WARNING_AMBER = new THREE.Color('#c9a55d');
const COLOR_HOVER_TINT = new THREE.Color('#3b3735');

interface MeshEntry {
  mesh: THREE.Mesh;
  kind: 'muscle' | 'bone';
  name: string;
  material: THREE.MeshStandardMaterial;
}

declare global {
  interface Window {
    __ANATOBASE_DEBUG__?: {
      loaded: boolean;
      muscleMeshCount: number;
      boneMeshCount: number;
      arrowCount: number;
      pinCount: number;
      bounds: { min: number[]; max: number[]; size: number[] } | null;
      selectMesh: (name: string | null) => void;
    };
  }
}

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
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [loadProgress, setLoadProgress] = useState<number>(8);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showSliders, setShowSliders] = useState<boolean>(false);
  const [hoverInfo, setHoverInfo] = useState<{
    meshName: string;
    x: number;
    y: number;
  } | null>(null);

  const meshEntriesRef = useRef<MeshEntry[]>([]);
  const hoveredNameRef = useRef<string | null>(null);
  const arrowContainerRef = useRef<THREE.Group | null>(null);
  const pinContainerRef = useRef<THREE.Group | null>(null);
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

  const pinDropRef = useRef({ pinDropMode, onDropSymptomPin });
  pinDropRef.current = { pinDropMode, onDropSymptomPin };

  const latestVisualRef = useRef({
    colorMode,
    layerFilter,
    muscleOpacity,
    skeletonOpacity,
    isolateSelected,
    hiddenMeshes,
    highlights,
    activeMotion,
    motionPhase,
    showAntagonists,
    quizMode,
  });
  latestVisualRef.current = {
    colorMode,
    layerFilter,
    muscleOpacity,
    skeletonOpacity,
    isolateSelected,
    hiddenMeshes,
    highlights,
    activeMotion,
    motionPhase,
    showAntagonists,
    quizMode,
  };

  const applyMaterials = () => {
    const entries = meshEntriesRef.current;
    if (!entries.length) return;
    const {
      colorMode: cm,
      layerFilter: lf,
      muscleOpacity: mOp,
      skeletonOpacity: sOp,
      isolateSelected: iso,
      hiddenMeshes: hidden,
      highlights: hl,
      activeMotion: motion,
      motionPhase: phase,
      showAntagonists: showAnt,
    } = latestVisualRef.current;

    const hovered = hoveredNameRef.current;
    const hasAnyHighlight =
      hl.primaryMuscles.size > 0 ||
      hl.subMuscles.size > 0 ||
      hl.antagonistMuscles.size > 0 ||
      hl.primaryBones.size > 0 ||
      hl.subBones.size > 0 ||
      hl.warningBones.size > 0;

    const phaseRatio = motion ? phase / 100 : 0.5;
    const activePointColor = COLOR_POINT_CRIMSON.clone().lerp(
      COLOR_POINT_CRIMSON_PEAK,
      phaseRatio * 0.7,
    );

    for (const entry of entries) {
      const { mesh, kind, name, material } = entry;
      const rec = CATALOG_BY_MESH.get(name);
      const isPrimaryMuscle = hl.primaryMuscles.has(name);
      const isSubMuscle = hl.subMuscles.has(name);
      const isWarningMuscle = showAnt && hl.antagonistMuscles.has(name);
      const isPrimaryBone = hl.primaryBones.has(name);
      const isSubBone = hl.subBones.has(name);
      const isWarningBone = hl.warningBones.has(name);
      const isHighlighted =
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
        if (lf === 'bones_only' && !isPrimaryMuscle) {
          mesh.visible = false;
          continue;
        }
        if (
          lf === 'deep' &&
          rec &&
          rec.layer === 'superficial' &&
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

      let targetColor: THREE.Color;
      let targetOpacity = kind === 'muscle' ? mOp : sOp;
      let emissiveIntensity = 0;
      let emissiveColor = 0x000000;
      let roughness = kind === 'muscle' ? 0.66 : 0.56;

      if (isPrimaryMuscle) {
        targetColor = activePointColor;
        targetOpacity = 1;
        emissiveColor = 0x5c1919;
        emissiveIntensity = motion ? 0.14 + phaseRatio * 0.28 : 0.2;
        roughness = 0.45;
      } else if (isSubMuscle) {
        targetColor = COLOR_SUB_SLATE_BLUE;
        targetOpacity = 0.96;
        emissiveColor = 0x1c3157;
        emissiveIntensity = motion ? 0.08 + phaseRatio * 0.16 : 0.14;
        roughness = 0.52;
      } else if (isWarningMuscle) {
        targetColor = COLOR_WARNING_AMBER;
        targetOpacity = 0.95;
        emissiveColor = 0x5c4311;
        emissiveIntensity = 0.16;
        roughness = 0.52;
      } else if (isWarningBone) {
        targetColor = COLOR_WARNING_AMBER;
        targetOpacity = 0.98;
        emissiveColor = 0x5c4311;
        emissiveIntensity = 0.16;
        roughness = 0.46;
      } else if (isPrimaryBone) {
        targetColor = COLOR_SUB_SLATE_BLUE;
        targetOpacity = 1;
        emissiveColor = 0x1b335c;
        emissiveIntensity = 0.2;
        roughness = 0.44;
      } else if (isSubBone) {
        targetColor = COLOR_SUB_SLATE_BLUE;
        targetOpacity = Math.max(sOp, 0.94);
        emissiveColor = 0x1d3561;
        emissiveIntensity = 0.12;
        roughness = 0.48;
      } else {
        if (kind === 'muscle') {
          const isTendon = rec?.isTendon ?? false;
          if (cm === 'natural') {
            targetColor = isTendon ? COLOR_NATURAL_TENDON_BASE : COLOR_NATURAL_MUSCLE_BASE;
          } else {
            targetColor = isTendon ? COLOR_ANATOBASE_TENDON_BASE : COLOR_ANATOBASE_MUSCLE_BASE;
          }
          if (cm === 'xray') {
            targetOpacity = Math.min(targetOpacity, 0.15);
          } else if (hasAnyHighlight && cm === 'anatobase') {
            targetOpacity = Math.min(targetOpacity, Math.max(0.42, mOp * 0.62));
          }
        } else {
          targetColor = cm === 'natural' ? COLOR_NATURAL_BONE_BASE : COLOR_ANATOBASE_BONE_BASE;
          if (iso && hasAnyHighlight) {
            targetOpacity = Math.min(targetOpacity, 0.28);
          }
        }
      }

      if (hovered === name && !isHighlighted) {
        material.color.copy(targetColor).lerp(COLOR_HOVER_TINT, 0.18);
      } else {
        material.color.copy(targetColor);
      }

      material.emissive.setHex(emissiveColor);
      material.emissiveIntensity = emissiveIntensity;
      material.roughness = roughness;
      material.metalness = 0.04;

      const transparent = targetOpacity < 0.99;
      if (material.transparent !== transparent) {
        material.transparent = transparent;
        material.needsUpdate = true;
      }
      material.opacity = targetOpacity;
      material.depthWrite = !transparent || targetOpacity > 0.6;
    }
  };

  useEffect(() => {
    applyMaterials();
  }, [
    loaded,
    colorMode,
    layerFilter,
    muscleOpacity,
    skeletonOpacity,
    isolateSelected,
    hiddenMeshes,
    highlights,
    activeMotion,
    motionPhase,
    showAntagonists,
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
    for (const pin of symptomPins) {
      const isSelected = pin.id === activePinId;
      const hex = new THREE.Color(SYMPTOM_TYPE_META[pin.symptomType].colorHex);
      const radius = isSelected ? 0.017 : 0.0125;
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: isSelected ? 0.55 : 0.25,
        roughness: 0.25,
        metalness: 0.1,
      });
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 18), mat);
      sphere.position.set(...pin.anchorPosition);
      container.add(sphere);

      if (isSelected) {
        const haloMat = new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.35,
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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f4f1ee');

    const width = host.clientWidth || 900;
    const height = host.clientHeight || 680;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 40);
    camera.position.set(0, 0.94, 2.95);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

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

    scene.add(new THREE.HemisphereLight(0xfffcf8, 0xd4cec8, 1.05));
    const keyLight = new THREE.DirectionalLight(0xfffaf4, 1.35);
    keyLight.position.set(2.4, 3.6, 2.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe6eefc, 0.72);
    fillLight.position.set(-2.6, 2.0, 1.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfff4eb, 0.85);
    rimLight.position.set(0.2, 2.6, -2.8);
    scene.add(rimLight);

    const plinth = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.56, 64),
      new THREE.MeshBasicMaterial({
        color: 0xe2dbd5,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      }),
    );
    plinth.rotation.x = -Math.PI / 2;
    plinth.position.y = 0.002;
    scene.add(plinth);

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
        let anatPct = 0;
        const syncPct = () => {
          if (!disposed) {
            setLoadProgress(Math.min(96, Math.round(10 + (skelPct * 0.3 + anatPct * 0.7) * 0.86)));
          }
        };

        const [skeletonGltf, anatomyGltf] = await Promise.all([
          new Promise<{ scene: THREE.Group }>((resolve, reject) => {
            loader.load(
              `${modelsBaseUrl}/skeleton.glb`,
              resolve,
              (ev) => {
                if (ev.total > 0) skelPct = (ev.loaded / ev.total) * 100;
                syncPct();
              },
              reject,
            );
          }),
          new Promise<{ scene: THREE.Group }>((resolve, reject) => {
            loader.load(
              `${modelsBaseUrl}/anatomy.glb`,
              resolve,
              (ev) => {
                if (ev.total > 0) anatPct = (ev.loaded / ev.total) * 100;
                syncPct();
              },
              reject,
            );
          }),
        ]);

        if (disposed) return;

        const rawContainer = new THREE.Group();
        rawContainer.rotation.x = -Math.PI / 2;

        const entries: MeshEntry[] = [];
        const registerGroup = (root: THREE.Object3D, kind: 'muscle' | 'bone') => {
          root.traverse((obj: THREE.Object3D) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              const rawName = mesh.name || mesh.parent?.name || '';
              const name = resolveCanonicalMeshName(rawName);
              if (mesh.geometry && !mesh.geometry.attributes.normal) {
                mesh.geometry.computeVertexNormals();
              }
              const mat = new THREE.MeshStandardMaterial({
                color: kind === 'muscle' ? COLOR_ANATOBASE_MUSCLE_BASE : COLOR_ANATOBASE_BONE_BASE,
                roughness: kind === 'muscle' ? 0.66 : 0.56,
                metalness: 0.04,
                side: THREE.DoubleSide,
              });
              mesh.material = mat;
              mesh.userData = { meshName: name, rawName, kind };
              entries.push({ mesh, kind, name, material: mat });
            }
          });
          rawContainer.add(root);
        };

        registerGroup(skeletonGltf.scene, 'bone');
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
      camera.aspect = (host.clientWidth || 1) / (host.clientHeight || 1);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth || 1, host.clientHeight || 1);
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
      renderer.render(scene, camera);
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
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [modelsBaseUrl]);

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
    <div className="viewport-canvas-host" ref={hostRef}>
      <div className="vp-toolbar-top">
        <div className="vp-pill-group" role="group" aria-label="Color System">
          <button
            className={`vp-btn ${colorMode === 'anatobase' ? 'active-crimson' : ''}`}
            onClick={() => onColorModeChange('anatobase')}
          >
            {lang === 'en' ? 'AnatoBase 3-Color' : 'AnatoBase 三色'}
          </button>
          <button
            className={`vp-btn ${colorMode === 'natural' ? 'active' : ''}`}
            onClick={() => onColorModeChange('natural')}
          >
            {lang === 'en' ? 'Natural' : '自然解剖色'}
          </button>
          <button
            className={`vp-btn ${colorMode === 'xray' ? 'active' : ''}`}
            onClick={() => onColorModeChange('xray')}
          >
            {lang === 'en' ? 'X-Ray' : 'X 光透视'}
          </button>
        </div>

        <div className="vp-pill-group" role="group" aria-label="Depth Layers">
          <Layers size={14} style={{ marginLeft: 6, color: 'var(--ab-ink-muted)' }} />
          <button
            className={`vp-btn ${layerFilter === 'all' ? 'active' : ''}`}
            onClick={() => onLayerFilterChange('all')}
          >
            全部肌肉
          </button>
          <button
            className={`vp-btn ${layerFilter === 'deep' ? 'active' : ''}`}
            onClick={() => onLayerFilterChange('deep')}
          >
            剥离浅层
          </button>
          <button
            className={`vp-btn ${layerFilter === 'bones_only' ? 'active' : ''}`}
            onClick={() => onLayerFilterChange('bones_only')}
          >
            仅骨骼
          </button>
        </div>

        <div className="vp-pill-group">
          <button
            className={`vp-btn ${showVectorArrows ? 'active' : ''}`}
            onClick={onToggleVectorArrows}
            title="开关 3D 关节力矩与旋转矢量箭头"
          >
            <Compass size={13} />
            3D 箭头
          </button>
          <button
            className={`vp-btn ${pinDropMode ? 'active-crimson' : ''}`}
            onClick={onTogglePinDropMode}
            title="开启后点击 3D 人体表面即可标记弹响/紧绷/发麻/痛点"
          >
            <MapPin size={13} />
            {pinDropMode ? '标点中…' : '表面标点'}
          </button>
          <button
            className={`vp-btn ${isolateSelected ? 'active-crimson' : ''}`}
            onClick={onToggleIsolate}
          >
            <Focus size={13} />
            隔离
          </button>
          <button
            className={`vp-btn ${bilateralSync ? 'active' : ''}`}
            onClick={onToggleBilateral}
          >
            双侧
          </button>
          {selectedMeshName && (
            <button className="vp-btn" onClick={focusSelectedMesh}>
              聚焦
            </button>
          )}
          {hiddenMeshes.size > 0 && (
            <button className="vp-btn active-crimson" onClick={onUnhideAll}>
              <Eye size={13} />
              恢复 ({hiddenMeshes.size})
            </button>
          )}
          <button
            className={`vp-btn ${showSliders ? 'active' : ''}`}
            onClick={() => setShowSliders((s) => !s)}
            title="透明度调节"
          >
            <SlidersHorizontal size={13} />
          </button>
        </div>
      </div>

      {showSliders && (
        <div className="vp-sliders-popover">
          <div className="slider-row">
            <div className="slider-label-row">
              <span>肌肉不透明度</span>
              <span>{Math.round(muscleOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.08}
              max={1}
              step={0.02}
              value={muscleOpacity}
              onChange={(e) => onMuscleOpacityChange(Number(e.target.value))}
            />
          </div>
          <div className="slider-row">
            <div className="slider-label-row">
              <span>骨骼不透明度</span>
              <span>{Math.round(skeletonOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.02}
              value={skeletonOpacity}
              onChange={(e) => onSkeletonOpacityChange(Number(e.target.value))}
            />
          </div>
        </div>
      )}

      {hoverInfo && hoveredRec && !quizMode && (
        <div
          className="vp-hover-tooltip"
          style={{
            left: Math.min(hoverInfo.x, (hostRef.current?.clientWidth ?? 800) - 270),
            top: Math.max(58, hoverInfo.y),
          }}
        >
          <div style={{ fontWeight: 600 }}>
            {pinDropMode ? '点击此处打点：' : ''}
            {getDisplayTitle(hoveredRec, lang)}
          </div>
          <div className="vp-hover-sub">
            {hoveredRec.nameEn} · {hoveredRec.fmaId || hoveredRec.kind}
          </div>
        </div>
      )}

      <div className="vp-bottom-bar">
        <div className="color-legend-card">
          <div className="legend-row">
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: '#aba6a1' }} />
              灰色基底
            </span>
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: '#bb5d5d' }} />
              {legend.primaryLabel}
            </span>
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: '#5d7dbb' }} />
              {legend.subLabel}
            </span>
            {legend.warningLabel && (
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: '#c9a55d' }} />
                {legend.warningLabel}
              </span>
            )}
          </div>
          <div className="attribution-line">
            开源 3D 底座：BodyExplorer (467 肌肉 + 201 骨骼) · BodyParts3D & Z-Anatomy (CC BY-SA)
          </div>
        </div>

        {activeMotion && (
          <div className="motion-scrubber-dock">
            <button
              className="play-circle-btn"
              onClick={onToggleMotionPlaying}
              title={motionPlaying ? '暂停相位演示' : '播放收缩相位'}
            >
              {motionPlaying ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <div className="scrubber-meta">
              <div className="scrubber-top">
                <span style={{ fontWeight: 600 }}>
                  {lang === 'ja'
                    ? activeMotion.titleJa
                    : lang === 'en'
                      ? activeMotion.titleEn
                      : activeMotion.titleZh}
                </span>
                <span className="scrubber-frame">
                  frame 00{frameNumber} · 募集 {motionPhase}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={motionPhase}
                onChange={(e) => onMotionPhaseChange(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--ab-primary)' }}
              />
            </div>
          </div>
        )}

        <div className="vp-pill-group" role="group" aria-label="Camera Presets">
          {Object.entries(CAMERA_PRESETS).map(([key, item]) => (
            <button key={key} className="vp-btn" onClick={() => focusCamera(item.spec)}>
              {lang === 'en' ? item.labelEn : item.labelZh}
            </button>
          ))}
          <button
            className="vp-btn"
            onClick={() => focusCamera(CAMERA_PRESETS.front.spec)}
            title="复位视角"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </div>

      {!loaded && (
        <div className="vp-loading-overlay">
          <div style={{ fontWeight: 700, fontSize: 15 }}>
            {loadError ? '模型加载失败' : '正在加载 BodyExplorer 3D 解剖底座…'}
          </div>
          {loadError ? (
            <div style={{ color: 'var(--ab-primary)', fontSize: 12.5 }}>{loadError}</div>
          ) : (
            <>
              <div className="loading-bar-track">
                <div className="loading-bar-fill" style={{ width: `${loadProgress}%` }} />
              </div>
              <div style={{ fontSize: 12, color: 'var(--ab-ink-light)' }}>
                anatomy.glb (467 肌肉) + skeleton.glb (201 骨骼) · {loadProgress}%
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
