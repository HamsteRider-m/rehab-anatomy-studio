import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Search, X } from 'lucide-react';
import {
  ANATOMY_CATALOG,
  AnatomyViewport,
  COMPENSATION_CASES,
  POSTURE_PATTERNS,
  REGION_META,
  createSymptomPin,
  getAttachmentBonesForMuscle,
  getCompensationById,
  getDisplayTitle,
  getMirrorMeshName,
  getMotionById,
  getPostureById,
  getStructure,
  matchMeshesByPatterns,
  searchAllAnatomy,
  type CameraTargetSpec,
  type ColorMode,
  type CompensationCase,
  type ConfidenceLevel,
  type HighlightSet,
  type LangCode,
  type LayerFilter,
  type LegendSpec,
  type MotionEntry,
  type PosturePattern,
  type SavedState,
  type SidebarTab,
  type StructureRecord,
  type SymptomPin,
  type SymptomType,
  type VectorArrowSpec,
} from './modules/anatomy-engine';
import { Sidebar } from './components/Sidebar';
import { InspectorPanel } from './components/InspectorPanel';
import {
  CompensationInspector,
  PostureInspector,
  SymptomLocatorInspector,
} from './components/KinesiologyPanels';
import { DictionaryOverlay, QuizFloatingCard } from './components/DictionaryAndQuiz';

const STORAGE_KEY = 'rehab_anatomy_studio_v2';
const PINS_STORAGE_KEY = 'rehab_anatomy_symptom_pins_v1';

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

export default function App() {
  const [lang, setLang] = useState<LangCode>('zh');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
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

  // Active Mode Entities
  const [selectedMeshName, setSelectedMeshName] = useState<string | null>(
    'clavicular part of right pectoralis major',
  );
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

  const handleSelectStructure = (meshName: string | null) => {
    clearSpecialModes();
    setSelectedMeshName(meshName);
    if (activeTab !== 'anatomy' && activeTab !== 'saved') {
      setActiveTab('anatomy');
    }
    if (meshName) {
      const rec = getStructure(meshName);
      if (rec) {
        if (rec.kind === 'muscle' && layerFilter === 'bones_only') {
          setLayerFilter('all');
        }
        requestCamera(rec.camera ?? REGION_META[rec.region].camera);
      }
    }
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
    if (tab === 'posture' && !activePostureId) {
      handleSelectPosture(POSTURE_PATTERNS[0]);
      return;
    }
    if (tab === 'compensation' && !activeCompId) {
      handleSelectComp(COMPENSATION_CASES[0]);
      return;
    }
    if (tab === 'quiz') {
      clearSpecialModes();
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

    let arrows: VectorArrowSpec[] = [];
    let leg: LegendSpec = {
      primaryLabel: '当前结构 · 重点色',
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
        primaryLabel: '过紧缩短肌（需降张）',
        subLabel: '拉长薄弱肌（需强化）',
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
        // Compensation现场：抢工代偿肌亮琥珀 + 受压骨亮琥珀，原主导肌略显蓝灰对比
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
          subLabel: '掉线/薄弱原主导肌',
          warningLabel: '抢工代偿肌 & 受压骨',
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
        primaryLabel: '主动肌 · 重点色',
        subLabel: '协同肌 / 骨骼 · 关联色',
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
        primaryMuscles.add(selectedStructure.meshName);
        if (bilateralSync) {
          const mirror = getMirrorMeshName(selectedStructure.meshName);
          if (mirror) primaryMuscles.add(mirror);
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
  ]);

  const searchResults = useMemo(() => searchAllAnatomy(searchQuery), [searchQuery]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-left">
          <button
            className="icon-btn"
            onClick={() => setSidebarCollapsed((c) => !c)}
            title="折叠/展开侧边目录"
          >
            <Menu size={17} />
          </button>
          <div className="brand-mark">
            <span className="brand-dot" />
            <span className="brand-title">Rehab Anatomy Studio</span>
            <span className="brand-badge">v0.2 统一引擎</span>
          </div>
        </div>

        <div className="header-search" ref={searchWrapRef}>
          <div className="search-input-wrap">
            <Search size={15} style={{ color: 'var(--ab-ink-muted)' }} />
            <input
              type="text"
              className="search-input"
              placeholder="搜肌肉/骨骼/关节动作/体态或症状（如 骨盆前倾 / TFL代偿 / 胸椎旋转 / 肩外展 / 三角肌）…"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                className="search-clear-btn"
                onClick={() => setSearchQuery('')}
                aria-label="清空搜索"
              >
                <X size={14} />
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
                      <div className="search-group-label">体态解剖对照 · Posture</div>
                      {searchResults.postures.map((p) => (
                        <button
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
                          <span className="tag-pill muscle">体态</span>
                        </button>
                      ))}
                    </>
                  )}
                  {searchResults.compensations.length > 0 && (
                    <>
                      <div className="search-group-label">代偿解剖专题 · Compensation</div>
                      {searchResults.compensations.map((c) => (
                        <button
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
                          <span className="tag-pill motion">代偿</span>
                        </button>
                      ))}
                    </>
                  )}
                  {searchResults.motions.length > 0 && (
                    <>
                      <div className="search-group-label">动作解剖 · Joint Motions</div>
                      {searchResults.motions.map((m) => (
                        <button
                          key={m.id}
                          className="search-item"
                          onClick={() => {
                            handleSelectMotion(m);
                            setSearchFocused(false);
                          }}
                        >
                          <div className="search-item-main">
                            <span className="search-item-title">{m.titleZh}</span>
                            <span className="search-item-sub">{m.titleEn} · {m.planeText}</span>
                          </div>
                          <span className="tag-pill bone">动作</span>
                        </button>
                      ))}
                    </>
                  )}
                  {searchResults.structures.length > 0 && (
                    <>
                      <div className="search-group-label">解剖结构 · 668 Structures</div>
                      {searchResults.structures.map((s) => (
                        <button
                          key={s.meshName}
                          className="search-item"
                          onClick={() => {
                            handleSelectStructure(s.meshName);
                            setSearchFocused(false);
                          }}
                        >
                          <div className="search-item-main">
                            <span className="search-item-title">{getDisplayTitle(s, lang)}</span>
                            <span className="search-item-sub">{s.nameEn} · {s.fmaId}</span>
                          </div>
                          <span className={`tag-pill ${s.kind}`}>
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
          <div className="segmented" role="group" aria-label="Language">
            {(['zh', 'en', 'ja'] as LangCode[]).map((code) => (
              <button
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
          collapsed={sidebarCollapsed}
          lang={lang}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          selectedMeshName={selectedMeshName}
          onSelectStructure={handleSelectStructure}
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
          <AnatomyViewport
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
            onSelectMesh={handleSelectStructure}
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
            <DictionaryOverlay lang={lang} onJumpTo3D={handleSelectStructure} />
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
            onSelectStructure={handleSelectStructure}
          />
        ) : activePosture ? (
          <PostureInspector
            lang={lang}
            pattern={activePosture}
            isolateSelected={isolateSelected}
            onToggleIsolate={() => setIsolateSelected((v) => !v)}
            onSelectStructure={handleSelectStructure}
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
            onSelectStructure={handleSelectStructure}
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
            bilateralSync={bilateralSync}
            isolateSelected={isolateSelected}
            onToggleIsolate={() => setIsolateSelected((v) => !v)}
            onHideMesh={handleHideMesh}
            onSelectStructure={handleSelectStructure}
            onSelectMotion={handleSelectMotion}
            onSelectPosture={handleSelectPosture}
            onSelectComp={handleSelectComp}
            onClearMotion={() => {
              setActiveMotionId(null);
              setMotionPlaying(false);
            }}
            showAntagonists={showAntagonists}
            onToggleAntagonists={() => setShowAntagonists((v) => !v)}
            isBookmarked={
              selectedMeshName ? savedState.bookmarks.includes(selectedMeshName) : false
            }
            onToggleBookmark={handleToggleBookmark}
            noteText={selectedMeshName ? savedState.notes[selectedMeshName] ?? '' : ''}
            onNoteChange={handleNoteChange}
          />
        )}
      </div>
    </div>
  );
}
