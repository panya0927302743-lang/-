import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  buildTracksFromScenes,
  createOceanDocumentaryProject,
  DEFAULT_BRAND_KIT,
} from '../data/presets';
import {
  auth,
  ensureUserProfile,
  listUserBrandKits,
  listUserProjects,
  saveBrandKit,
  saveStudioProject,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase';
import {
  DEFAULT_LEARNING_PROFILE,
  runQualityGateInspection,
} from '../engine/AgentOrchestrator';
import type {
  AgentTaskStep,
  AspectRatio,
  BrandKit,
  LearningHistoryEntry,
  LearningProfile,
  ProjectFeedbackEntry,
  ProjectVersionSnapshot,
  QualityGateReport,
  RenderVerificationReport,
  SceneSchema,
  StudioProject,
  StudioRoute,
  TemplateDefinition,
} from '../types/studio';

export interface MediaAssetItem {
  id: string;
  name: string;
  type: 'audio' | 'sfx' | 'image';
  url: string;
  durationSec?: number;
  provider?: string;
  createdAt: string;
}

export interface SystemHealth {
  geminiConnected: boolean;
  ttsConnected: boolean;
  ffmpegAvailable: boolean;
  ffprobeAvailable?: boolean;
  ffmpegVersion: string;
  thaiFontsAvailable: boolean;
  storageReady: boolean;
  mode?: 'gemini-connected' | 'nova-local';
}

interface StudioContextValue {
  route: StudioRoute;
  setRoute: (r: StudioRoute) => void;
  user: User | null;
  authReady: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  projects: StudioProject[];
  activeProject: StudioProject;
  setActiveProjectId: (id: string) => void;
  updateActiveProject: (updater: (prev: StudioProject) => StudioProject) => void;
  createProjectFromTemplate: (tpl: TemplateDefinition) => void;
  createNewProject: (title: string, aspectRatio: AspectRatio, category?: string) => void;
  activeSceneId: string;
  setActiveSceneId: (id: string) => void;
  updateScene: (sceneId: string, updater: (prev: SceneSchema) => SceneSchema) => void;
  addScene: (scene?: Partial<SceneSchema>) => void;
  deleteScene: (sceneId: string) => void;
  reorderScenes: (fromIdx: number, toIdx: number) => void;
  currentTime: number;
  setCurrentTime: (t: number) => void;
  isPlaying: boolean;
  setIsPlaying: (p: boolean) => void;
  brandKits: BrandKit[];
  activeBrandKit: BrandKit;
  upsertBrandKit: (kit: BrandKit) => Promise<void>;
  mediaLibrary: MediaAssetItem[];
  addMediaAsset: (item: MediaAssetItem) => void;
  renderHistory: RenderVerificationReport[];
  addRenderReport: (report: RenderVerificationReport) => void;
  systemHealth: SystemHealth | null;
  refreshHealth: () => Promise<void>;
  sharedBoardIdFromUrl: string | null;
  saveStatus: 'saved' | 'saving' | 'local';
  lang: 'th' | 'en';
  setLang: (l: 'th' | 'en') => void;
  // Autonomous Creative Agent, Undo/Redo, Quality Gate & Learning Loop
  agentSteps: AgentTaskStep[];
  setAgentSteps: React.Dispatch<React.SetStateAction<AgentTaskStep[]>>;
  addAutonomousProject: (proj: StudioProject, summary?: string) => void;
  versionHistory: ProjectVersionSnapshot[];
  canUndo: boolean;
  canRedo: boolean;
  undoProject: () => void;
  redoProject: () => void;
  commitProjectVersion: (nextProject: StudioProject, summary: string, command?: string) => void;
  restoreSnapshot: (snapshotId: string) => void;
  qualityReport: QualityGateReport;
  learningProfile: LearningProfile;
  updateLearningProfile: (updater: (prev: LearningProfile) => LearningProfile) => void;
  recordLearningEvent: (level: 1 | 2 | 3, event: string, detail: string) => void;
  submitProjectFeedback: (rating: 'good' | 'needs_work', note: string) => void;
  resetLearningData: () => void;
}

const LOCAL_PROJECTS_KEY = 'nova_studio_projects_v1';
const LOCAL_ACTIVE_ID_KEY = 'nova_studio_active_project_v1';
const LOCAL_KITS_KEY = 'nova_studio_brand_kits_v1';
const LOCAL_MEDIA_KEY = 'nova_studio_media_v1';
const LOCAL_RENDERS_KEY = 'nova_studio_renders_v1';
const LOCAL_LEARNING_KEY = 'nova_studio_learning_profile_v1';
const LOCAL_HISTORY_KEY = 'nova_studio_version_history_v1';

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const urlBoardId = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const b = params.get('board');
    return b && /^[a-zA-Z0-9_-]{3,80}$/.test(b) ? b : null;
  }, []);

  const [route, setRoute] = useState<StudioRoute>(urlBoardId ? 'projects' : 'home');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [lang, setLang] = useState<'th' | 'en'>('th');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'local'>('local');

  const [projects, setProjects] = useState<StudioProject[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_PROJECTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [createOceanDocumentaryProject('local')];
  });

  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    return localStorage.getItem(LOCAL_ACTIVE_ID_KEY) || 'proj_ocean_blue_doc';
  });

  const activeProject = useMemo(() => {
    return projects.find((p) => p.id === activeProjectId) || projects[0];
  }, [projects, activeProjectId]);

  const [activeSceneId, setActiveSceneId] = useState<string>(() => {
    return activeProject?.scenes?.[0]?.id || 'scene_ocean_1';
  });

  useEffect(() => {
    if (activeProject?.scenes?.length && !activeProject.scenes.some((s) => s.id === activeSceneId)) {
      setActiveSceneId(activeProject.scenes[0].id);
    }
  }, [activeProject, activeSceneId]);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [brandKits, setBrandKits] = useState<BrandKit[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_KITS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [DEFAULT_BRAND_KIT];
  });

  const activeBrandKit = useMemo(() => {
    return brandKits.find((k) => k.id === activeProject?.brandKitId) || brandKits[0] || DEFAULT_BRAND_KIT;
  }, [brandKits, activeProject?.brandKitId]);

  const [mediaLibrary, setMediaLibrary] = useState<MediaAssetItem[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_MEDIA_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  const [renderHistory, setRenderHistory] = useState<RenderVerificationReport[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_RENDERS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  const [learningProfile, setLearningProfile] = useState<LearningProfile>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_LEARNING_KEY);
      if (raw) return { ...DEFAULT_LEARNING_PROFILE, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_LEARNING_PROFILE;
  });

  const [versionHistory, setVersionHistory] = useState<ProjectVersionSnapshot[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  const [redoStack, setRedoStack] = useState<StudioProject[]>([]);
  const [agentSteps, setAgentSteps] = useState<AgentTaskStep[]>([]);
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);

  const refreshHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      if (res.ok && data.ok) {
        setSystemHealth(data);
      }
    } catch {
      // ignore network error
    }
  }, []);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  // Persist locally on every project change
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(projects));
      localStorage.setItem(LOCAL_ACTIVE_ID_KEY, activeProjectId);
    } catch {
      // ignore quota error
    }
  }, [projects, activeProjectId]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_KITS_KEY, JSON.stringify(brandKits));
    } catch {
      // ignore
    }
  }, [brandKits]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_MEDIA_KEY, JSON.stringify(mediaLibrary));
    } catch {
      // ignore
    }
  }, [mediaLibrary]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_RENDERS_KEY, JSON.stringify(renderHistory));
    } catch {
      // ignore
    }
  }, [renderHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_LEARNING_KEY, JSON.stringify(learningProfile));
    } catch {
      // ignore
    }
  }, [learningProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(versionHistory.slice(0, 15)));
    } catch {
      // ignore
    }
  }, [versionHistory]);

  // Auth listener & Firestore hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        try {
          await ensureUserProfile(u);
          const [remoteProjects, remoteKits] = await Promise.all([
            listUserProjects(u.uid),
            listUserBrandKits(u.uid),
          ]);
          if (remoteProjects.length > 0) {
            setProjects((prev) => {
              const merged = new Map<string, StudioProject>();
              for (const p of prev) merged.set(p.id, { ...p, ownerId: u.uid });
              for (const rp of remoteProjects) merged.set(rp.id, rp);
              return Array.from(merged.values());
            });
          } else {
            // Seed initial ocean project once for newly authenticated user
            const seed = createOceanDocumentaryProject(u.uid);
            await saveStudioProject(seed, u.uid);
          }
          if (remoteKits.length > 0) {
            setBrandKits(remoteKits);
          } else {
            await saveBrandKit({ ...DEFAULT_BRAND_KIT, ownerId: u.uid }, u.uid);
          }
          setSaveStatus('saved');
        } catch (err) {
          console.error('Failed loading Firestore workspace:', err);
        }
      } else {
        setSaveStatus('local');
      }
    });
    return () => unsub();
  }, []);

  // Debounced auto-save active project to Firestore when signed in
  const saveTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!user || !activeProject) return;
    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await saveStudioProject({ ...activeProject, ownerId: user.uid }, user.uid);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('local');
      }
    }, 1500);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [user, activeProject]);

  const loginWithGoogle = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const logout = useCallback(async () => {
    await signOutUser();
  }, []);

  const updateActiveProject = useCallback(
    (updater: (prev: StudioProject) => StudioProject) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== activeProject.id) return p;
          const updated = updater(p);
          return {
            ...updated,
            version: (updated.version || 1) + 1,
            updatedAt: new Date().toISOString(),
          };
        })
      );
    },
    [activeProject.id]
  );

  const updateScene = useCallback(
    (sceneId: string, updater: (prev: SceneSchema) => SceneSchema) => {
      updateActiveProject((prev) => {
        const nextScenes = prev.scenes.map((s) => (s.id === sceneId ? updater(s) : s));
        return {
          ...prev,
          scenes: nextScenes,
          tracks: buildTracksFromScenes(nextScenes),
        };
      });
    },
    [updateActiveProject]
  );

  const addScene = useCallback(
    (partial?: Partial<SceneSchema>) => {
      updateActiveProject((prev) => {
        const idx = prev.scenes.length + 1;
        const newId = `scene_${Date.now()}_${idx}`;
        const newScene: SceneSchema = {
          id: newId,
          order: idx,
          title: partial?.title || `ฉากที่ ${idx}: เนื้อหาใหม่`,
          duration: partial?.duration || 5,
          background: partial?.background || {
            type: 'deep_gradient',
            primaryColor: '#071324',
            secondaryColor: '#0E4C8A',
          },
          camera: partial?.camera || {
            startZoom: 1,
            endZoom: 1.08,
            startX: 0,
            endX: 0,
            startY: 0,
            endY: 0,
            easing: 'power2.out',
          },
          transition: partial?.transition || { type: 'crossfade', duration: 0.5 },
          audio: partial?.audio || {
            voiceText: 'เพิ่มคำบรรยายเสียงพากย์ภาษาไทยสำหรับฉากนี้',
            voiceName: activeBrandKit.voicePreset || 'Kore',
            voiceStyle: 'Clear Thai documentary narrator',
            voiceSpeed: 1,
            voiceVolume: 1,
            voiceSource: 'none',
            sfxType: 'none',
            sfxVolume: 0.25,
          },
          subtitle: partial?.subtitle || {
            enabled: true,
            text: 'ข้อความคำบรรยายฉากใหม่',
            position: 'bottom',
          },
          effects: partial?.effects || {
            vignette: 0.35,
            filmGrain: 0.08,
            particles: 0.5,
            colorGrade: 'natural',
          },
          elements: partial?.elements || [
            {
              id: `el_${newId}_txt`,
              name: 'หัวข้อฉาก',
              type: 'kinetic_text',
              layerOrder: 1,
              visible: true,
              x: 50,
              y: 46,
              width: 80,
              height: 20,
              rotation: 0,
              scale: 1,
              opacity: 1,
              color: '#F8FAFC',
              text: partial?.title || `ฉากที่ ${idx}`,
              fontSize: 44,
              animationPreset: 'kinetic_pop',
              keyframes: [
                { timeOffset: 0, x: 50, y: 54, scale: 0.9, rotation: 0, opacity: 0, easing: 'power2.out' },
                { timeOffset: 0.25, x: 50, y: 46, scale: 1, rotation: 0, opacity: 1, easing: 'power2.out' },
                { timeOffset: 1, x: 50, y: 46, scale: 1.02, rotation: 0, opacity: 1, easing: 'linear' },
              ],
            },
          ],
        };
        const nextScenes = [...prev.scenes, newScene];
        setActiveSceneId(newId);
        return {
          ...prev,
          scenes: nextScenes,
          tracks: buildTracksFromScenes(nextScenes),
        };
      });
    },
    [activeBrandKit.voicePreset, updateActiveProject]
  );

  const deleteScene = useCallback(
    (sceneId: string) => {
      updateActiveProject((prev) => {
        if (prev.scenes.length <= 1) return prev;
        const nextScenes = prev.scenes
          .filter((s) => s.id !== sceneId)
          .map((s, i) => ({ ...s, order: i + 1 }));
        return {
          ...prev,
          scenes: nextScenes,
          tracks: buildTracksFromScenes(nextScenes),
        };
      });
    },
    [updateActiveProject]
  );

  const reorderScenes = useCallback(
    (fromIdx: number, toIdx: number) => {
      updateActiveProject((prev) => {
        const copy = [...prev.scenes];
        const [moved] = copy.splice(fromIdx, 1);
        if (!moved) return prev;
        copy.splice(toIdx, 0, moved);
        const reindexed = copy.map((s, i) => ({ ...s, order: i + 1 }));
        return {
          ...prev,
          scenes: reindexed,
          tracks: buildTracksFromScenes(reindexed),
        };
      });
    },
    [updateActiveProject]
  );

  const createProjectFromTemplate = useCallback(
    (tpl: TemplateDefinition) => {
      const id = `proj_${Date.now()}`;
      const clonedScenes = structuredClone(tpl.scenes);
      const newProj: StudioProject = {
        id,
        ownerId: user?.uid || 'local',
        title: tpl.title,
        topic: tpl.description,
        category: tpl.category,
        aspectRatio: tpl.aspectRatio,
        fps: 30,
        version: 1,
        brandKitId: activeBrandKit.id,
        renderStatus: 'draft',
        scenes: clonedScenes,
        tracks: buildTracksFromScenes(clonedScenes),
      };
      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(id);
      setActiveSceneId(clonedScenes[0]?.id || '');
      setCurrentTime(0);
      setIsPlaying(false);
      setRoute('preview');
    },
    [activeBrandKit.id, user?.uid]
  );

  const createNewProject = useCallback(
    (title: string, aspectRatio: AspectRatio, category = 'Custom') => {
      const id = `proj_${Date.now()}`;
      const base = createOceanDocumentaryProject(user?.uid || 'local');
      const firstScene: SceneSchema = {
        ...base.scenes[0],
        id: `scene_${Date.now()}_1`,
        title: `ฉากที่ 1: ${title}`,
        elements: [
          {
            ...base.scenes[0].elements[1],
            id: `el_${Date.now()}_title`,
            text: title,
          },
        ],
        audio: {
          ...base.scenes[0].audio,
          voiceText: title,
          voiceUrl: undefined,
          voiceSource: 'none',
        },
        subtitle: {
          enabled: true,
          text: title,
          position: 'bottom',
        },
      };
      const newProj: StudioProject = {
        id,
        ownerId: user?.uid || 'local',
        title,
        topic: title,
        category,
        aspectRatio,
        fps: 30,
        version: 1,
        brandKitId: activeBrandKit.id,
        renderStatus: 'draft',
        scenes: [firstScene],
        tracks: buildTracksFromScenes([firstScene]),
      };
      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(id);
      setActiveSceneId(firstScene.id);
      setCurrentTime(0);
      setRoute('animation_studio');
    },
    [activeBrandKit.id, user?.uid]
  );

  const upsertBrandKit = useCallback(
    async (kit: BrandKit) => {
      setBrandKits((prev) => {
        const exists = prev.some((k) => k.id === kit.id);
        return exists ? prev.map((k) => (k.id === kit.id ? kit : k)) : [kit, ...prev];
      });
      if (user) {
        await saveBrandKit({ ...kit, ownerId: user.uid }, user.uid);
      }
    },
    [user]
  );

  const addMediaAsset = useCallback((item: MediaAssetItem) => {
    setMediaLibrary((prev) => [item, ...prev]);
  }, []);

  const addRenderReport = useCallback((report: RenderVerificationReport) => {
    setRenderHistory((prev) => [report, ...prev]);
  }, []);

  const updateLearningProfile = useCallback((updater: (prev: LearningProfile) => LearningProfile) => {
    setLearningProfile((prev) => updater(prev));
  }, []);

  const recordLearningEvent = useCallback((level: 1 | 2 | 3, event: string, detail: string) => {
    const entry: LearningHistoryEntry = {
      id: `lrn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      level,
      event,
      detail,
    };
    setLearningProfile((prev) => ({
      ...prev,
      history: [entry, ...prev.history].slice(0, 50),
    }));
  }, []);

  const submitProjectFeedback = useCallback(
    (rating: 'good' | 'needs_work', note: string) => {
      const entry: ProjectFeedbackEntry = {
        id: `fb_${Date.now()}`,
        projectId: activeProject.id,
        projectTitle: activeProject.title,
        rating,
        note,
        timestamp: new Date().toISOString(),
      };
      setLearningProfile((prev) => ({
        ...prev,
        feedbackLog: [entry, ...prev.feedbackLog].slice(0, 30),
        history: [
          {
            id: `lrn_${Date.now()}`,
            timestamp: new Date().toISOString(),
            level: 1 as const,
            event: rating === 'good' ? 'ผู้ใช้ยืนยันคุณภาพผลงาน' : 'ผู้ใช้ระบุจุดควรปรับปรุง',
            detail: `${activeProject.title}: ${note || rating}`,
          },
          ...prev.history,
        ].slice(0, 50),
      }));
    },
    [activeProject.id, activeProject.title]
  );

  const resetLearningData = useCallback(() => {
    setLearningProfile(DEFAULT_LEARNING_PROFILE);
  }, []);

  const commitProjectVersion = useCallback(
    (nextProject: StudioProject, summary: string, command?: string) => {
      const snap: ProjectVersionSnapshot = {
        id: `ver_${Date.now()}`,
        version: activeProject.version || 1,
        timestamp: new Date().toISOString(),
        summary,
        command,
        project: structuredClone(activeProject),
      };
      setVersionHistory((prev) => [snap, ...prev].slice(0, 15));
      setRedoStack([]);
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? { ...nextProject, version: (activeProject.version || 1) + 1, updatedAt: new Date().toISOString() }
            : p
        )
      );
    },
    [activeProject]
  );

  const undoProject = useCallback(() => {
    const projectSnaps = versionHistory.filter((s) => s.project.id === activeProject.id);
    if (projectSnaps.length === 0) return;
    const latest = projectSnaps[0];
    setRedoStack((prev) => [structuredClone(activeProject), ...prev].slice(0, 10));
    setVersionHistory((prev) => prev.filter((s) => s.id !== latest.id));
    setProjects((prev) => prev.map((p) => (p.id === activeProject.id ? latest.project : p)));
  }, [activeProject, versionHistory]);

  const redoProject = useCallback(() => {
    if (redoStack.length === 0) return;
    const [nextProj, ...rest] = redoStack;
    if (nextProj.id !== activeProject.id) return;
    const snap: ProjectVersionSnapshot = {
      id: `ver_${Date.now()}`,
      version: activeProject.version || 1,
      timestamp: new Date().toISOString(),
      summary: 'Before Redo',
      project: structuredClone(activeProject),
    };
    setVersionHistory((prev) => [snap, ...prev].slice(0, 15));
    setRedoStack(rest);
    setProjects((prev) => prev.map((p) => (p.id === activeProject.id ? nextProj : p)));
  }, [activeProject, redoStack]);

  const restoreSnapshot = useCallback(
    (snapshotId: string) => {
      const target = versionHistory.find((s) => s.id === snapshotId);
      if (!target) return;
      commitProjectVersion(target.project, `ย้อนกลับเป็นเวอร์ชัน v${target.version}`);
    },
    [commitProjectVersion, versionHistory]
  );

  const addAutonomousProject = useCallback((proj: StudioProject, summary = 'สร้างโดย Autonomous Director Agent') => {
    setProjects((prev) => [proj, ...prev]);
    setActiveProjectId(proj.id);
    setActiveSceneId(proj.scenes[0]?.id || '');
    setCurrentTime(0);
    setIsPlaying(false);
    setVersionHistory((prev) => [
      {
        id: `ver_${Date.now()}`,
        version: 1,
        timestamp: new Date().toISOString(),
        summary,
        project: structuredClone(proj),
      },
      ...prev,
    ].slice(0, 15));
  }, []);

  const qualityReport = useMemo(() => {
    const latestRender = renderHistory[0] || null;
    return runQualityGateInspection(activeProject, latestRender);
  }, [activeProject, renderHistory]);

  const canUndo = useMemo(
    () => versionHistory.some((s) => s.project.id === activeProject.id),
    [activeProject.id, versionHistory]
  );
  const canRedo = useMemo(
    () => redoStack.length > 0 && redoStack[0]?.id === activeProject.id,
    [activeProject.id, redoStack]
  );

  return (
    <StudioContext.Provider
      value={{
        route,
        setRoute,
        user,
        authReady,
        loginWithGoogle,
        logout,
        projects,
        activeProject,
        setActiveProjectId,
        updateActiveProject,
        createProjectFromTemplate,
        createNewProject,
        activeSceneId,
        setActiveSceneId,
        updateScene,
        addScene,
        deleteScene,
        reorderScenes,
        currentTime,
        setCurrentTime,
        isPlaying,
        setIsPlaying,
        brandKits,
        activeBrandKit,
        upsertBrandKit,
        mediaLibrary,
        addMediaAsset,
        renderHistory,
        addRenderReport,
        systemHealth,
        refreshHealth,
        sharedBoardIdFromUrl: urlBoardId,
        saveStatus,
        lang,
        setLang,
        agentSteps,
        setAgentSteps,
        addAutonomousProject,
        versionHistory,
        canUndo,
        canRedo,
        undoProject,
        redoProject,
        commitProjectVersion,
        restoreSnapshot,
        qualityReport,
        learningProfile,
        updateLearningProfile,
        recordLearningEvent,
        submitProjectFeedback,
        resetLearningData,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
