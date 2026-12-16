import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import {
  ANATOMY_CATALOG,
  AnatomyViewport,
  COMPENSATION_CASES,
  MOTION_LIBRARY,
  POSTURE_PATTERNS,
  REGION_META,
  createSymptomPin,
  getAttachmentBonesForMuscle,
  getCompensationById,
  getDisplayTitle,
  getMirrorMeshName,
  getMotionById,
  getMultiBundleHighlightMap,
  getPostureById,
  getStructure,
  matchMeshesByPatterns,
  searchAllAnatomy,
  type AnatomyViewportProps,
  type CameraTargetSpec,
  type ColorMode,
  type CompensationCase,
  type ConfidenceLevel,
  type HighlightSet,
  type LangCode,
  type LayerFilter,
  type LegendSpec,
  type MotionEntry,
  type PoseMode,
  type PosturePattern,
  type SavedState,
  type SidebarTab,
  type StructureRecord,
  type SymptomPin,
  type SymptomType,
  type VectorArrowSpec,
} from './modules/anatomy-engine';
import {
  resolveBundleMeshName,
  resolveSchematicForStructure,
} from './modules/anatomy-engine/data/schematics2d';
import { Sidebar } from './components/Sidebar';
import { InspectorPanel } from './components/InspectorPanel';
import {
  CompensationInspector,
  PostureInspector,
  SymptomLocatorInspector,
} from './components/KinesiologyPanels';
import { DictionaryOverlay, QuizFloatingCard } from './components/DictionaryAndQuiz';

type ExtendedAnatomyViewportProps = AnatomyViewportProps & {
  hoveredMeshName?: string | null;
  onHoverMesh?: (meshName: string | null) => void;
  poseMode?: PoseMode;
  showFibers?: boolean;
  multiBundleMode?: boolean;
};

const ExtendedViewport = AnatomyViewport as React.FC<ExtendedAnatomyViewportProps>;

const STORAGE_KEY = 'rehab_anatomy_studio_v2';
const PINS_STORAGE_KEY = 'rehab_anatomy_symptom_pins_v1';

const GROUP_HEADING_META: Record<string, { zh: string; latin: string }> = {
  pectoralis_major: { zh: '胸大肌', latin: 'Musculus pectoralis major' },
  trapezius: { zh: '斜方肌', latin: 'Musculus trapezius' },
  deltoid: { zh: '三角肌', latin: 'Musculus deltoideus' },
  latissimus_dorsi: { zh: '背阔肌', latin: 'Musculus latissimus dorsi' },
  serratus_anterior: { zh: '前锯肌', latin: 'Musculus serratus anterior' },
  triceps_brachii: { zh: '肱三头肌', latin: 'Musculus triceps brachii' },
  biceps_brachii: { zh: '肱二头肌', latin: 'Musculus biceps brachii' },
  gluteus_medius: { zh: '臀中肌', latin: 'Musculus gluteus medius' },
  gluteus_maximus: { zh: '臀大肌', latin: 'Musculus gluteus maximus' },
  quadriceps: { zh: '股四头肌', latin: 'Musculus quadriceps femoris' },
  hamstrings: { zh: '腘绳肌', latin: 'Musculi ischiocrurales' },
};

function loadSavedState(): SavedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
        notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
        quizCorrect: typeof parsed.quizCorrect === 'number' ? parsed.quizCorrect : 0,
        quizTotal: typeof parsed.quizTotal === 'number' ? parsed.quizTotal : 0,
      };
    }
  } catch {
    // ignore storage read errors
  }
  return { bookmarks: [], notes: {}, quizCorrect: 0, quizTotal: 0 };
}

function loadSymptomPins(): SymptomPin[] {
  try {
    const raw = localStorage.getItem(PINS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

const QUIZ_POOL: StructureRecord[] = (() => {
  const seen = new Set<string>();
  const list: StructureRecord[] = [];
  for (const item of ANATOMY_CATALOG) {
    if (item.kind === 'muscle' && item.curated && item.side !== 'left') {
      if (!seen.has(item.groupKey)) {
        seen.add(item.groupKey);
        list.push(item);
      }
    }
  }
  return list;
})();

function makeQuizQuestion(excludeMesh?: string): {
  target: StructureRecord;
  options: StructureRecord[];
} {
  const pool = QUIZ_POOL.filter((x) => x.meshName !== excludeMesh);
  const target = pool[Math.floor(Math.random() * pool.length)] ?? QUIZ_POOL[0];
  const distractors = QUIZ_POOL.filter((x) => x.meshName !== target.meshName)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  const options = [target, ...distractors].sort(() => Math.random() - 0.5);
  return { target, options };
}

interface StageBundleTab {
  meshName: string;
  labelZh: string;
  colorHex: string;
}

export default function App() {
  const [lang, setLang] = useState<LangCode>('zh');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<SidebarTab>('anatomy');

  // 3D Viewport controls
  const [colorMode, setColorMode] = useState<ColorMode>('anatobase');
  const [layerFilter, setLayerFilter] = useState<LayerFilter>('all');
  const [muscleOpacity, setMuscleOpacity] = useState<number>(0.92);
  const [skeletonOpacity, setSkeletonOpacity] = useState<number>(0.96);
  const [isolateSelected, setIsolateSelected] = useState<boolean>(false);
  const [bilateralSync, setBilateralSync] = useState<boolean>(true);
  const [showVectorArrows, setShowVectorArrows] = useState<boolean>(true);
  const [hiddenMeshes, setHiddenMeshes] = useState<Set<string>>(() => new Set());

  // Monograph bidirectional 3D <-> 2D <-> Tabs sync state
  const [selectedMeshName, setSelectedMeshName] = useState<string | null>(
    'clavicular part of right pectoralis major',
  );
  const [bundleFocusMode, setBundleFocusMode] = useState<'all' | 'single'>('all');
  const [hoveredMeshName, setHoveredMeshName] = useState<string | null>(null);
  const [poseMode, setPoseMode] = useState<PoseMode>('rest');
  const [showFibers] = useState<boolean>(true);

  const [activeMotionId, setActiveMotionId] = useState<string | null>(null);
  const [motionPhase, setMotionPhase] = useState<number>(65);
  const [motionPlaying, setMotionPlaying] = useState<boolean>(false);
  const [showAntagonists, setShowAntagonists] = useState<boolean>(false);

  const [activePostureId, setActivePostureId] = useState<string | null>(null);
  const [activeCompId, setActiveCompId] = useState<string | null>(null);
  const [compViewMode, setCompViewMode] = useState<'ideal' | 'compensation'>('compensation');

  // Consolidated 3D Symptom Locator state
  const [symptomLocatorOpen, setSymptomLocatorOpen] = useState<boolean>(false);
  const [pinDropMode, setPinDropMode] = useState<boolean>(false);
  const [symptomPins, setSymptomPins] = useState<SymptomPin[]>(() => loadSymptomPins());
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [draftType, setDraftType] = useState<SymptomType>('tightness');
  const [draftIntensity, setDraftIntensity] = useState<number>(4);
  const [draftTrigger, setDraftTrigger] = useState<string>('上举过顶 / 久坐起身');
  const [draftConfidence, setDraftConfidence] = useState<ConfidenceLevel>('likely_structure');

  const [cameraRequest, setCameraRequest] = useState<{
    spec: CameraTargetSpec;
    seq: number;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  const [savedState, setSavedState] = useState<SavedState>(() => loadSavedState());
  const [quizQuestion, setQuizQuestion] = useState(() => makeQuizQuestion());
  const [quizPicked, setQuizPicked] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedState));
    } catch {
      // ignore
    }
  }, [savedState]);

  useEffect(() => {
    try {
      localStorage.setItem(PINS_STORAGE_KEY, JSON.stringify(symptomPins));
    } catch {
      // ignore
    }
  }, [symptomPins]);

  useEffect(() => {
    if (!motionPlaying || !activeMotionId) return;
    let dir = 1;
    const timer = window.setInterval(() => {
      setMotionPhase((prev) => {
        const next = prev + dir * 2;
        if (next >= 100) {
          dir = -1;
          return 100;
        }
        if (next <= 0) {
          dir = 1;
          return 0;
        }
        return next;
      });
    }, 45);
    return () => window.clearInterval(timer);
  }, [motionPlaying, activeMotionId]);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, []);

  const activeMotion = useMemo(() => getMotionById(activeMotionId), [activeMotionId]);
  const activePosture = useMemo(() => getPostureById(activePostureId), [activePostureId]);
  const activeComp = useMemo(() => getCompensationById(activeCompId), [activeCompId]);
  const selectedStructure = useMemo(() => getStructure(selectedMeshName), [selectedMeshName]);

  const activeSchematic = useMemo(
    () => (selectedStructure ? resolveSchematicForStructure(selectedStructure) : null),
    [selectedStructure],
  );

  // Build underline bookmark tabs for multi-bundle muscles or Tier-1 schematic groups
  const stageBundleTabs = useMemo<StageBundleTab[]>(() => {
    if (!selectedStructure || selectedStructure.kind !== 'muscle') return [];
    const targetSide = selectedStructure.side === 'left' ? 'left' : 'right';

    const sameGroupBundles = ANATOMY_CATALOG.filter(
      (item) =>
        item.kind === 'muscle' &&
        item.groupKey === selectedStructure.groupKey &&
        item.bundleColorHex &&
        (item.side === targetSide || item.side === 'midline'),
    ).sort((a, b) => (a.bundleOrder ?? 0) - (b.bundleOrder ?? 0));

    if (sameGroupBundles.length > 1) {
      return sameGroupBundles.map((item) => ({
        meshName: item.meshName,
        labelZh: item.bundleLabelZh ?? item.nameZh,
        colorHex: item.bundleColorHex ?? '#C26F61',
      }));
    }

    if (activeSchematic && activeSchematic.bundles.length > 1) {
      return activeSchematic.bundles.map((bundle) => ({
        meshName: resolveBundleMeshName(bundle.meshTemplate, targetSide),
        labelZh: bundle.labelZh,
        colorHex: bundle.fillHex,
      }));
    }

    return [];
  }, [selectedStructure, activeSchematic]);

  const requestCamera = (spec: CameraTargetSpec) => {
    setCameraRequest((prev) => ({ spec, seq: (prev?.seq ?? 0) + 1 }));
  };

  const clearSpecialModes = () => {
    setActiveMotionId(null);
    setMotionPlaying(false);
    setActivePostureId(null);
    setActiveCompId(null);
    setSymptomLocatorOpen(false);
    setPinDropMode(false);
  };

  const handleSelectStructure = (
    meshName: string | null,
    options?: { focusMode?: 'all' | 'single'; toggleSame?: boolean },
  ) => {
    clearSpecialModes();
    if (!meshName) {
      setSelectedMeshName(null);
      setBundleFocusMode('all');
      return;
    }

    const prevGroup = selectedStructure?.groupKey;
    const nextRec = getStructure(meshName);

    if (
      options?.toggleSame &&
      selectedMeshName === meshName &&
      bundleFocusMode === 'single'
    ) {
      setBundleFocusMode('all');
      return;
    }

    setSelectedMeshName(meshName);

    if (options?.focusMode) {
      setBundleFocusMode(options.focusMode);
    } else if (nextRec && prevGroup === nextRec.groupKey) {
      setBundleFocusMode('single');
    } else {
      const hasMulti =
        nextRec &&
        getMultiBundleHighlightMap(ANATOMY_CATALOG, nextRec, bilateralSync).size > 1;
      setBundleFocusMode(hasMulti ? 'all' : 'single');
    }

    if (activeTab !== 'anatomy' && activeTab !== 'saved') {
      setActiveTab('anatomy');
    }

    if (nextRec) {
      if (nextRec.kind === 'muscle' && layerFilter === 'bones_only') {
        setLayerFilter('all');
      }
      if (nextRec.meshName === 'sacrum' || nextRec.meshName === 'coccyx') {
        requestCamera({ position: [0.0, 0.9, -0.78], target: [0, 0.85, -0.02] });
      } else if (nextRec.groupKey === 'gluteus_medius' || nextRec.groupKey === 'gluteus_maximus') {
        const xSign = nextRec.side === 'right' ? -1 : 1;
        requestCamera({ position: [xSign * 0.68, 0.96, -0.56], target: [xSign * 0.06, 0.88, -0.02] });
      } else {
        const baseCam = nextRec.camera ?? REGION_META[nextRec.region].camera;
        const mirroredPos: [number, number, number] =
          nextRec.side === 'right' && baseCam.position[0] > 0.15
            ? [-baseCam.position[0], baseCam.position[1], baseCam.position[2]]
            : nextRec.side === 'left' && baseCam.position[0] < -0.15
              ? [-baseCam.position[0], baseCam.position[1], baseCam.position[2]]
              : baseCam.position;
        requestCamera({ position: mirroredPos, target: baseCam.target });
      }
    }
  };

  const handleSelectBundleTab = (meshName: string | null) => {
    if (!meshName) {
      setBundleFocusMode('all');
      return;
    }
    if (selectedMeshName === meshName && bundleFocusMode === 'single') {
      setBundleFocusMode('all');
      return;
    }
    handleSelectStructure(meshName, { focusMode: 'single' });
  };

  const handleSelectMotion = (motion: MotionEntry) => {
    clearSpecialModes();
    setActiveTab('motions');
    setActiveMotionId(motion.id);
    setSelectedMeshName(null);
    setMotionPhase(68);
    setMotionPlaying(true);
    setLayerFilter(motion.recommendedLayer ?? 'all');
    requestCamera(motion.camera);
  };

  const handleSelectPosture = (pattern: PosturePattern) => {
    clearSpecialModes();
    setActiveTab('posture');
    setActivePostureId(pattern.id);
    setSelectedMeshName(null);
    setLayerFilter(pattern.recommendedLayer ?? 'all');
    requestCamera(pattern.camera);
  };

  const handleSelectComp = (comp: CompensationCase) => {
    clearSpecialModes();
    setActiveTab('compensation');
    setActiveCompId(comp.id);
    setCompViewMode('compensation');
    setSelectedMeshName(null);
    setLayerFilter(comp.recommendedLayer ?? 'all');
    requestCamera(comp.camera);
  };

  const handleOpenSymptomLocator = () => {
    clearSpecialModes();
    setSymptomLocatorOpen(true);
    setPinDropMode(true);
    setSelectedMeshName(null);
    setSidebarOpen(false);
  };

  const handleDropSymptomPin = (meshName: string, worldPos: [number, number, number]) => {
    const pin = createSymptomPin({
      meshName,
      anchorPosition: worldPos,
      symptomType: draftType,
      intensity: draftIntensity,
      triggerDirection: draftTrigger,
      confidence: draftConfidence,
    });
    setSymptomPins((prev) => [pin, ...prev]);
    setActivePinId(pin.id);
    setSymptomLocatorOpen(true);
  };

  const handleSelectPin = (pin: SymptomPin) => {
    setActivePinId(pin.id);
    setSymptomLocatorOpen(true);
    const [x, y, z] = pin.anchorPosition;
    requestCamera({
      position: [x + 0.36, y + 0.14, z + (z < 0 ? -0.68 : 0.68)],
      target: [x, y, z],
    });
  };

  const handleTabChange = (tab: SidebarTab) => {
    setActiveTab(tab);
    if (tab === 'anatomy') {
      setSymptomLocatorOpen(false);
      setPinDropMode(false);
      setSidebarOpen(false);
      if (!selectedMeshName) {
        setSelectedMeshName('clavicular part of right pectoralis major');
        setBundleFocusMode('all');
      }
      return;
    }
    if (tab === 'motions') {
      setSidebarOpen(true);
      if (!activeMotionId) {
        handleSelectMotion(MOTION_LIBRARY[0]);
      }
      return;
    }
    if (tab === 'posture') {
      setSidebarOpen(true);
      if (!activePostureId) {
        handleSelectPosture(POSTURE_PATTERNS[0]);
      }
      return;
    }
    if (tab === 'compensation') {
      setSidebarOpen(true);
      if (!activeCompId) {
        handleSelectComp(COMPENSATION_CASES[0]);
      }
      return;
    }
    if (tab === 'saved') {
      setSidebarOpen(true);
      return;
    }
    if (tab === 'dictionary') {
      clearSpecialModes();
      setSidebarOpen(false);
      return;
    }
    if (tab === 'quiz') {
      clearSpecialModes();
      setSidebarOpen(false);
      const q = makeQuizQuestion();
      setQuizQuestion(q);
      setQuizPicked(null);
      setLayerFilter(q.target.layer === 'deep' ? 'deep' : 'all');
      requestCamera(q.target.camera ?? REGION_META[q.target.region].camera);
    }
  };

  const handleQuizPick = (meshName: string) => {
    if (quizPicked !== null) return;
    setQuizPicked(meshName);
    const correct = meshName === quizQuestion.target.meshName;
    setSavedState((prev) => ({
      ...prev,
      quizCorrect: prev.quizCorrect + (correct ? 1 : 0),
      quizTotal: prev.quizTotal + 1,
    }));
  };

  const handleQuizNext = () => {
    const q = makeQuizQuestion(quizQuestion.target.meshName);
    setQuizQuestion(q);
    setQuizPicked(null);
    setLayerFilter(q.target.layer === 'deep' ? 'deep' : 'all');
    requestCamera(q.target.camera ?? REGION_META[q.target.region].camera);
  };

  const handleHideMesh = (meshName: string) => {
    setHiddenMeshes((prev) => {
      const next = new Set(prev);
      next.add(meshName);
      if (bilateralSync) {
        const mirror = getMirrorMeshName(meshName);
        if (mirror) next.add(mirror);
      }
      return next;
    });
  };

  const handleToggleBookmark = (meshName: string) => {
    setSavedState((prev) => {
      const exists = prev.bookmarks.includes(meshName);
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((x) => x !== meshName)
          : [meshName, ...prev.bookmarks],
      };
    });
  };

  const handleNoteChange = (meshName: string, text: string) => {
    setSavedState((prev) => ({
      ...prev,
      notes: { ...prev.notes, [meshName]: text },
    }));
  };

  // Compute Highlights + 3D Vector Arrows + Legend dynamically by active mode
  const { highlights, vectorArrows, legend, effectiveShowWarning } = useMemo(() => {
    const primaryMuscles = new Set<string>();
    const subMuscles = new Set<string>();
    const antagonistMuscles = new Set<string>();
    const primaryBones = new Set<string>();
    const subBones = new Set<string>();
    const warningBones = new Set<string>();
    let bundleColors: Map<string, string> | undefined;
    let selectedBundleMesh: string | null | undefined;

    let arrows: VectorArrowSpec[] = [];
    let leg: LegendSpec = {
      primaryLabel: '当前结构 · 矿物色',
      subLabel: '起止骨骼 · 关联色',
    };
    let showWarn = showAntagonists;

    if (activeTab === 'quiz') {
      primaryMuscles.add(quizQuestion.target.meshName);
      if (bilateralSync) {
        const m = getMirrorMeshName(quizQuestion.target.meshName);
        if (m) primaryMuscles.add(m);
      }
      leg = { primaryLabel: '待识别考题肌', subLabel: '骨骼参考' };
    } else if (activePosture) {
      for (const n of matchMeshesByPatterns(activePosture.tightPatterns, 'muscle')) {
        primaryMuscles.add(n);
      }
      for (const n of matchMeshesByPatterns(activePosture.weakPatterns, 'muscle')) {
        if (!primaryMuscles.has(n)) subMuscles.add(n);
      }
      for (const n of matchMeshesByPatterns(activePosture.stressedBonePatterns, 'bone')) {
        warningBones.add(n);
      }
      arrows = activePosture.arrows;
      leg = {
        primaryLabel: '过紧缩短肌',
        subLabel: '拉长薄弱肌',
        warningLabel: '受压偏移骨骼',
      };
    } else if (activeComp) {
      if (compViewMode === 'ideal') {
        for (const n of matchMeshesByPatterns(activeComp.intendedPatterns, 'muscle')) {
          primaryMuscles.add(n);
        }
        for (const n of matchMeshesByPatterns(activeComp.stabilizerPatterns, 'muscle')) {
          if (!primaryMuscles.has(n)) subMuscles.add(n);
        }
        arrows = activeComp.idealArrows;
        leg = {
          primaryLabel: '理想主导肌',
          subLabel: '协同稳定肌',
        };
      } else {
        for (const n of matchMeshesByPatterns(activeComp.hijackerPatterns, 'muscle')) {
          antagonistMuscles.add(n);
        }
        for (const n of matchMeshesByPatterns(activeComp.intendedPatterns, 'muscle')) {
          if (!antagonistMuscles.has(n)) subMuscles.add(n);
        }
        for (const n of matchMeshesByPatterns(activeComp.overloadedBonePatterns, 'bone')) {
          warningBones.add(n);
        }
        showWarn = true;
        arrows = activeComp.compensationArrows;
        leg = {
          primaryLabel: '—',
          subLabel: '掉线原主导肌',
          warningLabel: '抢工代偿肌与受压骨',
        };
      }
    } else if (activeMotion) {
      for (const n of matchMeshesByPatterns(activeMotion.agonistPatterns, 'muscle')) {
        primaryMuscles.add(n);
      }
      for (const n of matchMeshesByPatterns(activeMotion.synergistPatterns, 'muscle')) {
        if (!primaryMuscles.has(n)) subMuscles.add(n);
      }
      for (const n of matchMeshesByPatterns(activeMotion.antagonistPatterns, 'muscle')) {
        if (!primaryMuscles.has(n) && !subMuscles.has(n)) antagonistMuscles.add(n);
      }
      for (const n of matchMeshesByPatterns(activeMotion.bonePatterns, 'bone')) {
        subBones.add(n);
      }
      arrows = activeMotion.arrows ?? [];
      leg = {
        primaryLabel: '主动肌',
        subLabel: '协同肌与骨骼',
        warningLabel: showAntagonists ? '拮抗肌' : undefined,
      };
    } else if (symptomLocatorOpen && activePinId) {
      const activePin = symptomPins.find((p) => p.id === activePinId);
      if (activePin) {
        const rec = getStructure(activePin.meshName);
        if (rec?.kind === 'bone') primaryBones.add(activePin.meshName);
        else primaryMuscles.add(activePin.meshName);
      }
      leg = { primaryLabel: '标点邻近结构', subLabel: '参考骨骼', warningLabel: '3D 表面症状标点' };
    } else if (selectedStructure) {
      if (selectedStructure.kind === 'muscle') {
        const multiMap = getMultiBundleHighlightMap(
          ANATOMY_CATALOG,
          selectedStructure,
          bilateralSync,
        );
        if (multiMap.size > 0) {
          bundleColors = multiMap;
          selectedBundleMesh = bundleFocusMode === 'single' ? selectedStructure.meshName : null;
          for (const meshName of multiMap.keys()) {
            primaryMuscles.add(meshName);
          }
        } else {
          primaryMuscles.add(selectedStructure.meshName);
          if (bilateralSync) {
            const mirror = getMirrorMeshName(selectedStructure.meshName);
            if (mirror) primaryMuscles.add(mirror);
          }
        }
        const { originBones, insertionBones } = getAttachmentBonesForMuscle(
          selectedStructure,
          bilateralSync,
        );
        for (const b of [...originBones, ...insertionBones]) subBones.add(b);
      } else {
        primaryBones.add(selectedStructure.meshName);
        if (bilateralSync) {
          const mirror = getMirrorMeshName(selectedStructure.meshName);
          if (mirror) primaryBones.add(mirror);
        }
      }
    }

    return {
      highlights: {
        primaryMuscles,
        subMuscles,
        antagonistMuscles,
        primaryBones,
        subBones,
        warningBones,
        bundleColors,
        selectedBundleMesh,
      } as HighlightSet,
      vectorArrows: arrows,
      legend: leg,
      effectiveShowWarning: showWarn,
    };
  }, [
    activeTab,
    quizQuestion,
    activePosture,
    activeComp,
    compViewMode,
    activeMotion,
    showAntagonists,
    symptomLocatorOpen,
    activePinId,
    symptomPins,
    selectedStructure,
    bilateralSync,
    bundleFocusMode,
  ]);

  const searchResults = useMemo(() => searchAllAnatomy(searchQuery), [searchQuery]);

  // Stage Header title & Latin subtitle
  const stageHeading = useMemo(() => {
    if (symptomLocatorOpen) {
      return { title: '3D 症状定位板', latin: 'Surface Symptom Locator' };
    }
    if (activePosture) {
      return { title: activePosture.titleZh, latin: activePosture.titleEn };
    }
    if (activeComp) {
      return { title: activeComp.titleZh, latin: activeComp.titleEn };
    }
    if (activeMotion) {
      return {
        title:
          lang === 'ja'
            ? activeMotion.titleJa
            : lang === 'en'
              ? activeMotion.titleEn
              : activeMotion.titleZh,
        latin: activeMotion.titleEn,
      };
    }
    if (selectedStructure) {
      const groupHeading = GROUP_HEADING_META[selectedStructure.groupKey];
      if (groupHeading && stageBundleTabs.length > 1) {
        return { title: groupHeading.zh, latin: groupHeading.latin };
      }
      return {
        title: getDisplayTitle(selectedStructure, lang),
        latin: selectedStructure.nameEn,
      };
    }
    return { title: '日本解剖图鉴工作台', latin: 'Rehab Anatomy Studio · Monograph Edition' };
  }, [
    symptomLocatorOpen,
    activePosture,
    activeComp,
    activeMotion,
    selectedStructure,
    stageBundleTabs.length,
    lang,
  ]);

  const showPoseButton =
    !activeMotion && !activePosture && !activeComp && !symptomLocatorOpen && Boolean(activeSchematic);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-left">
          <button
            type="button"
            className={`index-toggle-btn ${sidebarOpen ? 'active' : ''}`}
            onClick={() => setSidebarOpen((open) => !open)}
            aria-expanded={sidebarOpen}
            aria-label="打开或收起目录"
          >
            <BookOpen size={14} />
            <span>目录</span>
          </button>
          <div className="brand-mark">
            <span className="brand-title">Rehab Anatomy Studio</span>
            <span className="brand-edition">解剖图鉴</span>
          </div>
        </div>

        <nav className="header-mode-nav" aria-label="工作台模式">
          <button
            type="button"
            className={`mode-link-btn ${activeTab === 'anatomy' && !symptomLocatorOpen ? 'active' : ''}`}
            onClick={() => handleTabChange('anatomy')}
          >
            图谱
          </button>
          <button
            type="button"
            className={`mode-link-btn ${activeTab === 'motions' ? 'active' : ''}`}
            onClick={() => handleTabChange('motions')}
          >
            动作
          </button>
          <button
            type="button"
            className={`mode-link-btn ${activeTab === 'posture' ? 'active' : ''}`}
            onClick={() => handleTabChange('posture')}
          >
            体态
          </button>
          <button
            type="button"
            className={`mode-link-btn ${activeTab === 'compensation' ? 'active' : ''}`}
            onClick={() => handleTabChange('compensation')}
          >
            代偿
          </button>
          <button
            type="button"
            className={`mode-link-btn ${symptomLocatorOpen ? 'active' : ''}`}
            onClick={handleOpenSymptomLocator}
          >
            症状
          </button>
          <button
            type="button"
            className={`mode-link-btn ${activeTab === 'dictionary' ? 'active' : ''}`}
            onClick={() => handleTabChange('dictionary')}
          >
            词典
          </button>
          <button
            type="button"
            className={`mode-link-btn ${activeTab === 'quiz' ? 'active' : ''}`}
            onClick={() => handleTabChange('quiz')}
          >
            测验
          </button>
        </nav>

        <div className="header-search" ref={searchWrapRef}>
          <div className="search-input-wrap">
            <Search size={14} style={{ color: 'var(--ras-ink-muted)', flexShrink: 0 }} />
            <input
              type="text"
              className="search-input"
              placeholder="检索肌肉、骨骼、动作或体态…"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchQuery('')}
                aria-label="清空搜索"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="search-dropdown">
              {searchResults.postures.length === 0 &&
              searchResults.compensations.length === 0 &&
              searchResults.motions.length === 0 &&
              searchResults.structures.length === 0 ? (
                <div className="empty-state" style={{ padding: 14 }}>
                  未找到与「{searchQuery}」匹配的解剖结构、动作、体态或代偿专题。
                </div>
              ) : (
                <>
                  {searchResults.postures.length > 0 && (
                    <>
                      <div className="search-group-label">体态失衡</div>
                      {searchResults.postures.map((p) => (
                        <button
                          type="button"
                          key={p.id}
                          className="search-item"
                          onClick={() => {
                            handleSelectPosture(p);
                            setSearchFocused(false);
                          }}
                        >
                          <div className="search-item-main">
                            <span className="search-item-title">{p.titleZh}</span>
                            <span className="search-item-sub">{p.tags.join(' · ')}</span>
                          </div>
                          <span className="search-item-kind">体态</span>
                        </button>
                      ))}
                    </>
                  )}
                  {searchResults.compensations.length > 0 && (
                    <>
                      <div className="search-group-label">发力代偿</div>
                      {searchResults.compensations.map((c) => (
                        <button
                          type="button"
                          key={c.id}
                          className="search-item"
                          onClick={() => {
                            handleSelectComp(c);
                            setSearchFocused(false);
                          }}
                        >
                          <div className="search-item-main">
                            <span className="search-item-title">{c.titleZh}</span>
                            <span className="search-item-sub">{c.triggerAction}</span>
                          </div>
                          <span className="search-item-kind">代偿</span>
                        </button>
                      ))}
                    </>
                  )}
                  {searchResults.motions.length > 0 && (
                    <>
                      <div className="search-group-label">关节运动</div>
                      {searchResults.motions.map((m) => (
                        <button
                          type="button"
                          key={m.id}
                          className="search-item"
                          onClick={() => {
                            handleSelectMotion(m);
                            setSearchFocused(false);
                          }}
                        >
                          <div className="search-item-main">
                            <span className="search-item-title">{m.titleZh}</span>
                            <span className="search-item-sub">
                              {m.titleEn} · {m.planeText}
                            </span>
                          </div>
                          <span className="search-item-kind">动作</span>
                        </button>
                      ))}
                    </>
                  )}
                  {searchResults.structures.length > 0 && (
                    <>
                      <div className="search-group-label">
                        解剖结构 ({ANATOMY_CATALOG.length})
                      </div>
                      {searchResults.structures.map((s) => (
                        <button
                          type="button"
                          key={s.meshName}
                          className="search-item"
                          onClick={() => {
                            handleSelectStructure(s.meshName);
                            setSearchFocused(false);
                          }}
                        >
                          <div className="search-item-main">
                            <span className="search-item-title">{getDisplayTitle(s, lang)}</span>
                            <span className="search-item-sub">
                              {s.nameEn}
                              {s.fmaId ? ` · ${s.fmaId}` : ''}
                            </span>
                          </div>
                          <span className="search-item-kind">
                            {s.kind === 'bone' ? '骨骼' : '肌肉'}
                          </span>
                        </button>
                      ))}
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="header-right">
          <div className="lang-switch" role="group" aria-label="语言切换">
            {(['zh', 'en', 'ja'] as LangCode[]).map((code) => (
              <button
                type="button"
                key={code}
                className={lang === code ? 'active' : ''}
                onClick={() => setLang(code)}
              >
                {code === 'zh' ? '中文' : code === 'en' ? 'EN' : '日本語'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="workspace-body">
        <Sidebar
          collapsed={!sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          lang={lang}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          selectedMeshName={selectedMeshName}
          onSelectStructure={(mesh) => handleSelectStructure(mesh)}
          activeMotionId={activeMotionId}
          onSelectMotion={handleSelectMotion}
          activePostureId={activePostureId}
          onSelectPosture={handleSelectPosture}
          activeCompId={activeCompId}
          onSelectComp={handleSelectComp}
          pinCount={symptomPins.length}
          pinDropMode={symptomLocatorOpen}
          onOpenSymptomLocator={handleOpenSymptomLocator}
          bookmarks={savedState.bookmarks}
          notes={savedState.notes}
        />

        <main className="center-stage">
          <div className="stage-header">
            <div className="stage-title-block">
              <h1 className="stage-h1">{stageHeading.title}</h1>
              <div className="stage-latin">{stageHeading.latin}</div>
            </div>

            <div className="stage-controls-right">
              {stageBundleTabs.length > 1 &&
                !activeMotion &&
                !activePosture &&
                !activeComp &&
                !symptomLocatorOpen && (
                  <div className="bundle-tabs" role="tablist" aria-label="肌束分部">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={bundleFocusMode === 'all'}
                      className={`bundle-tab-btn ${bundleFocusMode === 'all' ? 'active' : ''}`}
                      onClick={() => handleSelectBundleTab(null)}
                      onMouseEnter={() => setHoveredMeshName(null)}
                    >
                      总览全部
                    </button>
                    {stageBundleTabs.map((tab) => {
                      const isActive =
                        bundleFocusMode === 'single' && selectedMeshName === tab.meshName;
                      return (
                        <button
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          key={tab.meshName}
                          className={`bundle-tab-btn ${isActive ? 'active' : ''}`}
                          onClick={() => handleSelectBundleTab(tab.meshName)}
                          onMouseEnter={() => setHoveredMeshName(tab.meshName)}
                          onMouseLeave={() => setHoveredMeshName(null)}
                        >
                          <span
                            className="mineral-swatch-sm"
                            style={{ background: tab.colorHex }}
                            aria-hidden="true"
                          />
                          <span>{tab.labelZh}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

              {showPoseButton && activeSchematic && (
                <button
                  type="button"
                  className={`pose-toggle-btn ${poseMode === 'elevated' ? 'elevated' : ''}`}
                  onClick={() =>
                    setPoseMode((prev) => (prev === 'rest' ? 'elevated' : 'rest'))
                  }
                >
                  {poseMode === 'elevated'
                    ? `复位 ${activeSchematic.restPoseLabelZh}`
                    : `演示 ${activeSchematic.elevatedPoseLabelZh}`}
                </button>
              )}
            </div>
          </div>

          <div className="stage-viewport-wrap">
            <ExtendedViewport
              lang={lang}
              colorMode={colorMode}
              onColorModeChange={setColorMode}
              layerFilter={layerFilter}
              onLayerFilterChange={setLayerFilter}
              muscleOpacity={muscleOpacity}
              onMuscleOpacityChange={setMuscleOpacity}
              skeletonOpacity={skeletonOpacity}
              onSkeletonOpacityChange={setSkeletonOpacity}
              isolateSelected={isolateSelected}
              onToggleIsolate={() => setIsolateSelected((v) => !v)}
              bilateralSync={bilateralSync}
              onToggleBilateral={() => setBilateralSync((v) => !v)}
              showVectorArrows={showVectorArrows}
              onToggleVectorArrows={() => setShowVectorArrows((v) => !v)}
              vectorArrows={vectorArrows}
              hiddenMeshes={hiddenMeshes}
              onUnhideAll={() => setHiddenMeshes(new Set())}
              selectedMeshName={selectedMeshName}
              onSelectMesh={(mesh) => handleSelectStructure(mesh, { toggleSame: true })}
              hoveredMeshName={hoveredMeshName}
              onHoverMesh={setHoveredMeshName}
              poseMode={poseMode}
              showFibers={showFibers}
              multiBundleMode={bundleFocusMode === 'all'}
              highlights={highlights}
              legend={legend}
              activeMotion={activeMotion}
              motionPhase={motionPhase}
              onMotionPhaseChange={(v) => {
                setMotionPlaying(false);
                setMotionPhase(v);
              }}
              motionPlaying={motionPlaying}
              onToggleMotionPlaying={() => setMotionPlaying((p) => !p)}
              showAntagonists={effectiveShowWarning}
              cameraRequest={cameraRequest}
              quizMode={activeTab === 'quiz'}
              symptomPins={symptomPins}
              activePinId={activePinId}
              pinDropMode={pinDropMode}
              onTogglePinDropMode={() => {
                const next = !pinDropMode;
                setPinDropMode(next);
                if (next) setSymptomLocatorOpen(true);
              }}
              onDropSymptomPin={handleDropSymptomPin}
            />

            {activeTab === 'dictionary' && (
              <DictionaryOverlay
                lang={lang}
                onJumpTo3D={(mesh) => handleSelectStructure(mesh)}
              />
            )}

            {activeTab === 'quiz' && (
              <QuizFloatingCard
                lang={lang}
                target={quizQuestion.target}
                options={quizQuestion.options}
                pickedMesh={quizPicked}
                onPick={handleQuizPick}
                onNext={handleQuizNext}
                correctCount={savedState.quizCorrect}
                totalCount={savedState.quizTotal}
              />
            )}
          </div>
        </main>

        {symptomLocatorOpen ? (
          <SymptomLocatorInspector
            pins={symptomPins}
            activePinId={activePinId}
            pinDropMode={pinDropMode}
            onTogglePinDropMode={() => setPinDropMode((v) => !v)}
            draftType={draftType}
            onDraftTypeChange={setDraftType}
            draftIntensity={draftIntensity}
            onDraftIntensityChange={setDraftIntensity}
            draftTrigger={draftTrigger}
            onDraftTriggerChange={setDraftTrigger}
            draftConfidence={draftConfidence}
            onDraftConfidenceChange={setDraftConfidence}
            onSelectPin={handleSelectPin}
            onDeletePin={(id) => {
              setSymptomPins((prev) => prev.filter((p) => p.id !== id));
              if (activePinId === id) setActivePinId(null);
            }}
            onUpdatePinNote={(id, note) =>
              setSymptomPins((prev) => prev.map((p) => (p.id === id ? { ...p, note } : p)))
            }
            onSelectStructure={(mesh) => handleSelectStructure(mesh)}
          />
        ) : activePosture ? (
          <PostureInspector
            lang={lang}
            pattern={activePosture}
            isolateSelected={isolateSelected}
            onToggleIsolate={() => setIsolateSelected((v) => !v)}
            onSelectStructure={(mesh) => handleSelectStructure(mesh)}
            onClose={() => {
              setActivePostureId(null);
              setActiveTab('anatomy');
            }}
          />
        ) : activeComp ? (
          <CompensationInspector
            lang={lang}
            compCase={activeComp}
            viewMode={compViewMode}
            onViewModeChange={setCompViewMode}
            isolateSelected={isolateSelected}
            onToggleIsolate={() => setIsolateSelected((v) => !v)}
            onSelectStructure={(mesh) => handleSelectStructure(mesh)}
            onClose={() => {
              setActiveCompId(null);
              setActiveTab('anatomy');
            }}
          />
        ) : (
          <InspectorPanel
            lang={lang}
            selectedStructure={selectedStructure}
            activeMotion={activeMotion}
            motionPhase={motionPhase}
            onMotionPhaseChange={(v) => {
              setMotionPlaying(false);
              setMotionPhase(v);
            }}
            poseMode={poseMode}
            onPoseModeChange={setPoseMode}
            hoveredMeshName={hoveredMeshName}
            onHoverMesh={setHoveredMeshName}
            bundleFocusMode={bundleFocusMode}
            onSelectBundleFromSchematic={handleSelectBundleTab}
            isolateSelected={isolateSelected}
            onToggleIsolate={() => setIsolateSelected((v) => !v)}
            onHideMesh={handleHideMesh}
            onSelectStructure={(mesh) => handleSelectStructure(mesh)}
            onSelectMotion={handleSelectMotion}
            onSelectPosture={handleSelectPosture}
            onSelectComp={handleSelectComp}
            onClearMotion={() => {
              setActiveMotionId(null);
              setMotionPlaying(false);
              setActiveTab('anatomy');
              if (!selectedMeshName) {
                setSelectedMeshName('clavicular part of right pectoralis major');
                setBundleFocusMode('all');
              }
            }}
            showAntagonists={showAntagonists}
            onToggleAntagonists={() => setShowAntagonists((v) => !v)}
            isBookmarked={
              selectedStructure ? savedState.bookmarks.includes(selectedStructure.meshName) : false
            }
            onToggleBookmark={handleToggleBookmark}
            noteText={selectedStructure ? (savedState.notes[selectedStructure.meshName] ?? '') : ''}
            onNoteChange={handleNoteChange}
          />
        )}
      </div>
    </div>
  );
}
