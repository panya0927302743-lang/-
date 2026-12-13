import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  Clapperboard,
  Clock,
  Code2,
  Cpu,
  Download,
  FileAudio,
  Film,
  FolderKanban,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Kanban,
  Languages,
  Layers,
  LayoutTemplate,
  Lightbulb,
  LogIn,
  Menu,
  Mic,
  Music,
  Palette,
  Play,
  Repeat,
  Scissors,
  Settings,
  Share2,
  ShieldCheck,
  Sliders,
  Sparkles,
  Subtitles,
  User,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import { AiCreationToolsView } from './components/AiCreationToolsView';
import { AiEditorCommandPanel } from './components/AiEditorCommandPanel';
import { AnimationStudioView } from './components/AnimationStudioView';
import { AudioStudioView } from './components/AudioStudioView';
import {
  AgentOrchestratorView,
  AiCodeEngineView,
  LearningLoopView,
  QualityGateView,
} from './components/AutonomousAgentPanels';
import { AutonomousIdeaHomeView } from './components/AutonomousIdeaHomeView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProjectBoardView } from './components/ProjectBoardView';
import { RenderExportView } from './components/RenderExportView';
import { TimelineEditorView } from './components/TimelineEditorView';
import { VideoPreviewPlayer } from './components/VideoPreviewPlayer';
import {
  BrandKitView,
  MediaLibraryView,
  SystemAndCreatorUtilityView,
  TemplatesView,
} from './components/WorkspaceToolsViews';
import { StudioProvider, useStudio } from './context/StudioContext';
import type { StudioRoute } from './types/studio';

interface NavGroup {
  groupTitle: string;
  items: Array<{
    id: StudioRoute;
    label: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    groupTitle: '0. AUTONOMOUS AGENT',
    items: [
      { id: 'home', label: 'Idea to Video', labelEn: 'Idea to Video', icon: Home },
      { id: 'agent_orchestrator', label: 'AI Agent Team (8)', labelEn: 'AI Agent Team', icon: Bot },
      { id: 'ai_editor', label: 'AI Editor Command', labelEn: 'AI Editor Command', icon: Wand2 },
      { id: 'ai_code_engine', label: 'AI Code Engine', labelEn: 'AI Code Engine', icon: Code2 },
      { id: 'quality_gate', label: 'Quality Gate', labelEn: 'Quality Gate', icon: ShieldCheck },
      { id: 'learning_loop', label: 'Learning & Cost', labelEn: 'Learning & Cost', icon: Cpu },
    ],
  },
  {
    groupTitle: 'A. WORKSPACE',
    items: [
      { id: 'projects', label: 'โปรเจกต์ของฉัน', labelEn: 'Projects & Board', icon: Kanban },
      { id: 'recent', label: 'โปรเจกต์ล่าสุด', labelEn: 'Recent Projects', icon: Clock },
      { id: 'templates', label: 'เทมเพลต', labelEn: 'Templates', icon: LayoutTemplate },
      { id: 'media', label: 'คลังสื่อ', labelEn: 'Media Library', icon: FolderKanban },
    ],
  },
  {
    groupTitle: 'B. AI CREATION',
    items: [
      { id: 'ai_director', label: 'AI Director', labelEn: 'AI Director', icon: Wand2 },
      { id: 'idea_lab', label: 'Idea Lab', labelEn: 'Idea Lab', icon: Lightbulb },
      { id: 'script_studio', label: 'Script Studio', labelEn: 'Script Studio', icon: BookOpen },
      { id: 'storyboard', label: 'Storyboard Studio', labelEn: 'Storyboard', icon: Clapperboard },
      { id: 'scene_generator', label: 'Scene Generator', labelEn: 'Scene Generator', icon: Layers },
      { id: 'animation_studio', label: 'Animation Studio', labelEn: 'Animation Studio', icon: Sparkles },
      { id: 'character_studio', label: 'Character Studio', labelEn: 'Character Studio', icon: UserCheck },
      { id: 'background_generator', label: 'Background Generator', labelEn: 'Backgrounds', icon: ImageIcon },
      { id: 'vfx_studio', label: 'Visual Effects Studio', labelEn: 'Visual Effects', icon: Sliders },
    ],
  },
  {
    groupTitle: 'C. AUDIO STUDIO',
    items: [
      { id: 'voice_studio', label: 'Voice Studio', labelEn: 'Voice Studio', icon: Mic },
      { id: 'tts', label: 'Text-to-Speech', labelEn: 'Text-to-Speech', icon: Activity },
      { id: 'voice_library', label: 'Voice Library', labelEn: 'Voice Library', icon: User },
      { id: 'sound_effects', label: 'Sound Effects', labelEn: 'Sound Effects', icon: Music },
      { id: 'background_audio', label: 'Background Audio', labelEn: 'Background Audio', icon: FileAudio },
      { id: 'audio_editor', label: 'Audio Editor', labelEn: 'Audio Editor', icon: Sliders },
    ],
  },
  {
    groupTitle: 'D. VIDEO EDITING',
    items: [
      { id: 'timeline', label: 'Timeline Editor', labelEn: 'Timeline Editor', icon: Scissors },
      { id: 'subtitles', label: 'Subtitle Studio', labelEn: 'Subtitle Studio', icon: Subtitles },
      { id: 'transitions', label: 'Transition Editor', labelEn: 'Transitions', icon: Repeat },
      { id: 'preview', label: 'Video Preview', labelEn: 'Video Preview', icon: Play },
      { id: 'renderer', label: 'Video Renderer', labelEn: 'Video Renderer', icon: Film },
      { id: 'export_center', label: 'Export Center', labelEn: 'Export Center', icon: Download },
    ],
  },
  {
    groupTitle: 'E. CREATOR TOOLS',
    items: [
      { id: 'brand_kit', label: 'Brand Kit', labelEn: 'Brand Kit', icon: Palette },
      { id: 'ai_translator', label: 'AI Translator', labelEn: 'AI Translator', icon: Languages },
      { id: 'repurposing', label: 'Content Repurposing', labelEn: 'Repurposing', icon: Repeat },
      { id: 'social_export', label: 'Social Media Export', labelEn: 'Social Export', icon: Share2 },
      { id: 'analytics', label: 'Analytics', labelEn: 'Analytics', icon: BarChart3 },
      { id: 'publishing', label: 'Publishing Manager', labelEn: 'Publishing', icon: Share2 },
    ],
  },
  {
    groupTitle: 'F. SYSTEM',
    items: [
      { id: 'account', label: 'สมาชิกและบัญชี', labelEn: 'Account', icon: User },
      { id: 'settings', label: 'การตั้งค่า', labelEn: 'Settings', icon: Settings },
      { id: 'api_connections', label: 'API Connections', labelEn: 'API Connections', icon: Activity },
      { id: 'help', label: 'Help Center', labelEn: 'Help Center', icon: HelpCircle },
    ],
  },
];

function MainViewport() {
  const { route } = useStudio();

  switch (route) {
    case 'home':
      return <AutonomousIdeaHomeView />;
    case 'agent_orchestrator':
      return <AgentOrchestratorView />;
    case 'ai_editor':
      return (
        <div className="space-y-5">
          <VideoPreviewPlayer compact />
          <AiEditorCommandPanel />
        </div>
      );
    case 'ai_code_engine':
      return <AiCodeEngineView />;
    case 'quality_gate':
      return <QualityGateView />;
    case 'learning_loop':
      return <LearningLoopView />;
    case 'projects':
      return <ProjectBoardView />;
    case 'recent':
      return <SystemAndCreatorUtilityView route="recent" />;
    case 'templates':
      return <TemplatesView />;
    case 'media':
      return <MediaLibraryView />;

    case 'ai_director':
      return <AiCreationToolsView key="ai_director" initialTool="ai_director" />;
    case 'idea_lab':
      return <AiCreationToolsView key="idea_lab" initialTool="idea_lab" />;
    case 'script_studio':
      return <AiCreationToolsView key="script_studio" initialTool="script_studio" />;

    case 'storyboard':
    case 'scene_generator':
      return <AnimationStudioView key="storyboard" initialTab="storyboard" />;
    case 'animation_studio':
      return <AnimationStudioView key="animation" initialTab="animation" />;
    case 'character_studio':
      return <AnimationStudioView key="character" initialTab="character" />;
    case 'background_generator':
      return <AnimationStudioView key="background" initialTab="background" />;
    case 'vfx_studio':
      return <AnimationStudioView key="vfx" initialTab="vfx" />;

    case 'voice_studio':
    case 'tts':
      return <AudioStudioView key="voice" initialMode="voice" />;
    case 'voice_library':
      return <AudioStudioView key="library" initialMode="library" />;
    case 'sound_effects':
    case 'background_audio':
      return <AudioStudioView key="sfx" initialMode="sfx" />;
    case 'audio_editor':
      return <AudioStudioView key="editor" initialMode="editor" />;

    case 'timeline':
      return <TimelineEditorView />;
    case 'subtitles':
      return <AnimationStudioView key="subtitles" initialTab="subtitles" />;
    case 'transitions':
      return <AnimationStudioView key="transitions" initialTab="transitions" />;
    case 'preview':
      return <VideoPreviewPlayer />;
    case 'renderer':
      return <RenderExportView key="renderer" initialTab="renderer" />;
    case 'export_center':
      return <RenderExportView key="export_center" initialTab="export_center" />;

    case 'brand_kit':
      return <BrandKitView />;
    case 'ai_translator':
      return <AiCreationToolsView key="ai_translator" initialTool="ai_translator" />;
    case 'repurposing':
    case 'social_export':
      return <AiCreationToolsView key="repurposing" initialTool="repurposing" />;
    case 'analytics':
    case 'publishing':
    case 'account':
    case 'settings':
    case 'api_connections':
    case 'help':
      return <SystemAndCreatorUtilityView route={route} />;
    default:
      return <AutonomousIdeaHomeView />;
  }
}

function StudioShell() {
  const {
    route,
    setRoute,
    activeProject,
    user,
    loginWithGoogle,
    saveStatus,
    lang,
  } = useStudio();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNavItem = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === route);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F172A] border-r border-white/10">
      <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between">
        <button
          onClick={() => {
            setRoute('home');
            setMobileMenuOpen(false);
          }}
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          NOVA AI Studio
        </button>
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          aria-label="ปิดเมนู"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.groupTitle} className="space-y-1">
            <div className="px-2.5 text-[11px] font-semibold tracking-wider text-slate-500">
              {group.groupTitle}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setRoute(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-sky-500/15 text-sky-300'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{lang === 'en' ? item.labelEn : item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10 text-xs">
        {user ? (
          <button
            onClick={() => {
              setRoute('account');
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center gap-2.5 p-2 rounded-lg hover:bg-white/5 text-left"
          >
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User'}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-sky-500/20 flex items-center justify-center text-sky-300 font-semibold">
                {user.displayName?.[0] || 'N'}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-white font-medium truncate">{user.displayName || 'Creator'}</div>
              <div className="text-[11px] text-slate-400 truncate">
                {saveStatus === 'saving'
                  ? 'กำลังบันทึก...'
                  : saveStatus === 'saved'
                  ? 'ซิงก์ Firestore แล้ว'
                  : 'บันทึกในเครื่อง'}
              </div>
            </div>
          </button>
        ) : (
          <button
            onClick={loginWithGoogle}
            className="w-full py-2 px-3 rounded-lg bg-white text-slate-900 font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-200 transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>เข้าสู่ระบบ Google</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Top Header */}
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-6 bg-[#0B0F17]/90 backdrop-blur border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-white/5"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
              <span className="hidden sm:inline truncate max-w-[180px]">{activeProject.title}</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="text-sm font-semibold text-white truncate">
                {lang === 'en' ? currentNavItem?.labelEn : currentNavItem?.label || 'NOVA Studio'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setRoute('renderer')}
              className="px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 transition-colors"
            >
              Export MP4
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          <MainViewport />
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioProvider>
        <StudioShell />
      </StudioProvider>
    </ErrorBoundary>
  );
}
