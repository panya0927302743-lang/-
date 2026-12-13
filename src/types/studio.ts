export type AspectRatio = '16:9' | '9:16' | '1:1';

export type EasingType = 'power2.out' | 'power3.inOut' | 'linear' | 'back.out' | 'sine.inOut';

export type BackgroundType =
  | 'ocean_caustics'
  | 'prism_light'
  | 'deep_gradient'
  | 'starfield'
  | 'grid_tech'
  | 'sunset_cinema'
  | 'custom_image';

export type TransitionType = 'crossfade' | 'wipe_left' | 'zoom_cut' | 'slide_up' | 'none';

export type VisualElementType =
  | 'kinetic_text'
  | 'chart_bar'
  | 'chart_line'
  | 'shape_orb'
  | 'shape_ring'
  | 'light_ray'
  | 'water_molecule'
  | 'glass_vs_ocean'
  | 'character_presenter'
  | 'image_layer';

export type AnimationPreset =
  | 'fade_slide_up'
  | 'kinetic_pop'
  | 'float_wave'
  | 'chart_grow'
  | 'orbit'
  | 'ray_sweep'
  | 'pulse_glow';

export interface KeyframePoint {
  timeOffset: number; // 0 to 1 normalized within scene duration
  x: number; // percentage 0-100 of canvas width
  y: number; // percentage 0-100 of canvas height
  scale: number;
  rotation: number; // degrees
  opacity: number; // 0 to 1
  easing: EasingType;
}

export interface ChartDatum {
  label: string;
  value: number;
  color: string;
}

export interface VisualElement {
  id: string;
  name: string;
  type: VisualElementType;
  layerOrder: number;
  visible: boolean;
  x: number; // % 0-100
  y: number; // % 0-100
  width: number; // % of canvas
  height: number; // % of canvas
  rotation: number;
  scale: number;
  opacity: number;
  color: string;
  secondaryColor?: string;
  text?: string;
  fontSize?: number; // relative to 1080p height
  chartData?: ChartDatum[];
  imageUrl?: string;
  animationPreset: AnimationPreset;
  keyframes: KeyframePoint[];
}

export interface CameraMotion {
  startZoom: number;
  endZoom: number;
  startX: number; // % offset -20..20
  endX: number;
  startY: number; // % offset -20..20
  endY: number;
  easing: EasingType;
}

export interface SceneAudioRef {
  voiceText: string;
  voiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  voiceStyle: string;
  voiceSpeed: number; // 0.75 to 1.35
  voiceVolume: number; // 0 to 1
  voiceUrl?: string;
  voiceDuration?: number;
  voiceSource?: 'gemini_tts' | 'uploaded' | 'none';
  sfxType?: 'none' | 'ocean_ambience' | 'whoosh' | 'chime' | 'riser' | 'documentary_pad';
  sfxVolume?: number;
  sfxUrl?: string;
}

export interface SceneSubtitle {
  enabled: boolean;
  text: string;
  position: 'bottom' | 'center' | 'top';
}

export interface SceneEffects {
  vignette: number; // 0 to 1
  filmGrain: number; // 0 to 1
  particles: number; // 0 to 1
  colorGrade: 'natural' | 'cinematic_teal' | 'warm_doc' | 'high_contrast';
}

export interface CustomAnimationCode {
  code: string;
  version: number;
  description: string;
  validated: boolean;
  lastError?: string;
  updatedAt: string;
}

export interface SceneSchema {
  id: string;
  order: number;
  title: string;
  duration: number; // seconds
  background: {
    type: BackgroundType;
    primaryColor: string;
    secondaryColor: string;
    imageUrl?: string;
  };
  elements: VisualElement[];
  camera: CameraMotion;
  transition: {
    type: TransitionType;
    duration: number; // seconds (0.3 - 1.2)
  };
  audio: SceneAudioRef;
  subtitle: SceneSubtitle;
  effects: SceneEffects;
  customCode?: CustomAnimationCode;
  cameraNote?: string;
  visualHash?: string;
}

export type TrackType = 'video' | 'animation' | 'voice' | 'audio' | 'subtitle' | 'text' | 'effects';

export interface TimelineClip {
  id: string;
  sceneId?: string;
  label: string;
  startTime: number; // seconds on timeline
  duration: number; // seconds
  volume?: number; // 0..1
  color?: string;
  audioUrl?: string;
  muted?: boolean;
}

export interface TimelineTrack {
  id: string;
  name: string;
  type: TrackType;
  muted: boolean;
  locked: boolean;
  volume: number; // 0..1
  clips: TimelineClip[];
}

export interface CharacterProfile {
  name: string;
  role: string;
  primaryColor: string;
  secondaryColor: string;
  traits: string;
}

export interface ResearchFact {
  claim: string;
  source: string;
  confidence: 'verified' | 'general_knowledge';
}

export interface CreativeIntelligenceMeta {
  styleGuide: string;
  storyArc: {
    hook: string;
    turningPoint: string;
    climax: string;
    conclusion: string;
  };
  pacingNote: string;
  characters: CharacterProfile[];
  researchFacts: ResearchFact[];
}

export interface StudioProject {
  id: string;
  ownerId: string;
  title: string;
  topic: string;
  category: string;
  aspectRatio: AspectRatio;
  fps: number;
  version: number;
  brandKitId?: string;
  renderStatus: 'draft' | 'rendering' | 'completed' | 'error';
  lastRenderUrl?: string;
  scenes: SceneSchema[];
  tracks: TimelineTrack[];
  creativeMeta?: CreativeIntelligenceMeta;
  createdAt?: string;
  updatedAt?: string;
}

export interface BrandKit {
  id: string;
  ownerId: string;
  name: string;
  primaryColor: string;
  accentColor: string;
  fontFamily: string;
  subtitleStyle: 'cinematic' | 'bold_box' | 'minimal';
  voicePreset: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  introText?: string;
  outroText?: string;
  logoText?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type BoardColumnId = 'todo' | 'in_progress' | 'done';

export interface Board {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  isShared: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface BoardCard {
  id: string;
  boardId: string;
  ownerId: string;
  title: string;
  description?: string;
  column: BoardColumnId;
  priority: 'low' | 'medium' | 'high';
  aspectRatio: AspectRatio;
  assigneeName?: string;
  linkedProjectId?: string;
  order: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface TemplateDefinition {
  id: string;
  category: string;
  title: string;
  description: string;
  aspectRatio: AspectRatio;
  durationSec: number;
  accentColor: string;
  scenes: SceneSchema[];
}

export interface RenderVerificationReport {
  jobId: string;
  mp4Url: string;
  srtUrl?: string;
  fileSizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  videoCodec: string;
  audioCodec?: string;
  hasAudio: boolean;
  verifiedAt: string;
}

export type AgentRole =
  | 'director'
  | 'writer'
  | 'research'
  | 'storyboard'
  | 'animation'
  | 'voice'
  | 'editor'
  | 'quality';

export type WorkflowStepStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'retrying'
  | 'failed'
  | 'skipped';

export interface AgentTaskStep {
  id: string;
  agent: AgentRole;
  label: string;
  status: WorkflowStepStatus;
  detail?: string;
  durationMs?: number;
  retries?: number;
  cached?: boolean;
}

export interface OneIdeaConfig {
  idea: string;
  durationSec: number;
  format: string;
  style: string;
  language: 'th' | 'en';
  aspectRatio: AspectRatio;
  autoVoice: boolean;
  autoRenderMp4: boolean;
  voicePreference?: SceneAudioRef['voiceName'];
}

export interface ProjectVersionSnapshot {
  id: string;
  version: number;
  timestamp: string;
  summary: string;
  command?: string;
  project: StudioProject;
}

export interface NaturalEditPlan {
  command: string;
  affectedParts: string[];
  affectedSceneIndexes: number[];
  explanation: string;
  needsVoiceRegen: boolean;
  needsPartialRender: boolean;
  actions: Array<{
    type: string;
    targetSceneIndex?: number;
    summary: string;
  }>;
}

export interface QualityGateCheck {
  id: string;
  category: 'visual' | 'audio' | 'content' | 'output';
  label: string;
  passed: boolean;
  severity: 'pass' | 'warning' | 'fail';
  detail: string;
  sceneId?: string;
  autoFixable?: boolean;
}

export interface QualityGateReport {
  checkedAt: string;
  overallPassed: boolean;
  passCount: number;
  totalChecks: number;
  checks: QualityGateCheck[];
}

export interface VoiceProviderInfo {
  id: string;
  name: string;
  connected: boolean;
  supportsThai: boolean;
  models: string[];
  note: string;
}

export interface LearningHistoryEntry {
  id: string;
  timestamp: string;
  level: 1 | 2 | 3;
  event: string;
  detail: string;
}

export interface ProjectFeedbackEntry {
  id: string;
  projectId: string;
  projectTitle: string;
  rating: 'good' | 'needs_work';
  note: string;
  timestamp: string;
}

export interface LearningProfile {
  preferredStyle: string;
  preferredVoice: SceneAudioRef['voiceName'];
  preferredSpeed: number;
  preferredAspectRatio: AspectRatio;
  preferredColorGrade: SceneEffects['colorGrade'];
  allowModelTrainingExport: boolean;
  budgetLimitUsd: number;
  acceptedCommandsCount: number;
  revertedCommandsCount: number;
  workflowStats: {
    totalRuns: number;
    cacheHits: number;
    avgDurationMs: number;
    qualityPassRate: number;
  };
  history: LearningHistoryEntry[];
  feedbackLog: ProjectFeedbackEntry[];
}

export interface CostEstimate {
  totalEstimatedUsd: number;
  tier: 'free_tier' | 'api_usage';
  breakdown: Array<{
    item: string;
    provider: string;
    units: string;
    estimatedUsd: number;
    isFreeLocal?: boolean;
  }>;
  cacheSavingsUsd: number;
  budgetLimitUsd: number;
  withinBudget: boolean;
}

export type StudioRoute =
  | 'home'
  | 'agent_orchestrator'
  | 'ai_editor'
  | 'ai_code_engine'
  | 'quality_gate'
  | 'learning_loop'
  | 'projects'
  | 'recent'
  | 'templates'
  | 'media'
  | 'ai_director'
  | 'idea_lab'
  | 'script_studio'
  | 'storyboard'
  | 'scene_generator'
  | 'animation_studio'
  | 'character_studio'
  | 'background_generator'
  | 'vfx_studio'
  | 'voice_studio'
  | 'tts'
  | 'voice_library'
  | 'sound_effects'
  | 'background_audio'
  | 'audio_editor'
  | 'timeline'
  | 'subtitles'
  | 'transitions'
  | 'preview'
  | 'renderer'
  | 'export_center'
  | 'brand_kit'
  | 'ai_translator'
  | 'repurposing'
  | 'social_export'
  | 'analytics'
  | 'publishing'
  | 'account'
  | 'settings'
  | 'api_connections'
  | 'help';
