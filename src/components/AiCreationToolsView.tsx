import React, { useState } from 'react';
import {
  Check,
  Languages,
  Lightbulb,
  Loader2,
  Repeat,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { buildTracksFromScenes } from '../data/presets';
import type {
  AspectRatio,
  BackgroundType,
  SceneSchema,
  StudioProject,
  TransitionType,
  VisualElementType,
} from '../types/studio';

interface DirectorSceneDraft {
  title: string;
  duration: number;
  backgroundType: string;
  primaryColor: string;
  secondaryColor: string;
  headline: string;
  subheadline: string;
  visualType: string;
  animationPreset: string;
  cameraNote: string;
  startZoom: number;
  endZoom: number;
  startX: number;
  endX: number;
  transitionType: string;
  sfxType: string;
  voiceText: string;
  voiceStyle: string;
  subtitleText: string;
  chartData?: Array<{ label: string; value: number; color: string }>;
}

interface DirectorPlanDraft {
  projectTitle: string;
  creativeSummary: string;
  recommendedVoice: string;
  scenes: DirectorSceneDraft[];
}

export function AiCreationToolsView({
  initialTool = 'ai_director',
}: {
  initialTool?: 'ai_director' | 'idea_lab' | 'script_studio' | 'ai_translator' | 'repurposing';
}) {
  const {
    activeProject,
    updateActiveProject,
    updateScene,
    setActiveProjectId,
    setRoute,
    user,
    activeBrandKit,
    systemHealth,
  } = useStudio();

  const [tool, setTool] = useState(initialTool);
  const [topic, setTopic] = useState('ทำไมท้องฟ้าถึงเปลี่ยนเป็นสีส้มแดงในยามเย็น?');
  const [scriptInput, setScriptInput] = useState('');
  const [style, setStyle] = useState('Cinematic Documentary');
  const [targetRatio, setTargetRatio] = useState<AspectRatio>('16:9');
  const [sceneCount, setSceneCount] = useState(6);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [plan, setPlan] = useState<DirectorPlanDraft | null>(null);

  // Idea Lab
  const [ideas, setIdeas] = useState<
    Array<{ title: string; hook: string; angle: string; recommendedFormat: string }>
  >([]);

  // Translator
  const [targetLang, setTargetLang] = useState('English');
  const [translatedLines, setTranslatedLines] = useState<string[]>([]);

  const handleRunDirector = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/ai/director', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          script: scriptInput,
          style,
          aspectRatio: targetRatio,
          sceneCount,
          targetDuration: sceneCount * 6,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'AI Director ไม่สามารถสร้างแผนได้');
      }
      setPlan(data.plan);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setLoading(false);
    }
  };

  const applyDirectorPlanToProject = () => {
    if (!plan || !plan.scenes?.length) return;
    const allowedBg = new Set([
      'ocean_caustics',
      'prism_light',
      'deep_gradient',
      'starfield',
      'grid_tech',
      'sunset_cinema',
    ]);
    const allowedVisual = new Set([
      'kinetic_text',
      'chart_bar',
      'chart_line',
      'light_ray',
      'water_molecule',
      'glass_vs_ocean',
      'character_presenter',
      'shape_orb',
      'shape_ring',
    ]);
    const allowedTrans = new Set(['crossfade', 'wipe_left', 'zoom_cut', 'slide_up', 'none']);

    const builtScenes: SceneSchema[] = plan.scenes.map((ds, idx) => {
      const sid = `scene_ai_${Date.now()}_${idx + 1}`;
      const bgType = (allowedBg.has(ds.backgroundType)
        ? ds.backgroundType
        : 'deep_gradient') as BackgroundType;
      const vType = (allowedVisual.has(ds.visualType)
        ? ds.visualType
        : 'shape_orb') as VisualElementType;
      const trans = (allowedTrans.has(ds.transitionType)
        ? ds.transitionType
        : 'crossfade') as TransitionType;

      const elements: SceneSchema['elements'] = [
        {
          id: `el_${sid}_main`,
          name: 'Visual Graphic',
          type: vType,
          layerOrder: 1,
          visible: true,
          x: 50,
          y: vType === 'kinetic_text' ? 46 : 56,
          width: vType === 'chart_bar' ? 76 : 68,
          height: vType === 'chart_bar' ? 46 : 42,
          rotation: 0,
          scale: 1,
          opacity: 0.92,
          color: ds.secondaryColor || '#38BDF8',
          secondaryColor: ds.primaryColor || '#0F172A',
          chartData: ds.chartData,
          text: ds.subheadline || ds.headline,
          fontSize: 30,
          animationPreset: 'kinetic_pop',
          keyframes: [
            { timeOffset: 0, x: 50, y: 60, scale: 0.9, rotation: 0, opacity: 0, easing: 'power2.out' },
            { timeOffset: 0.25, x: 50, y: 56, scale: 1, rotation: 0, opacity: 0.95, easing: 'power2.out' },
            { timeOffset: 1, x: 50, y: 55, scale: 1.03, rotation: 0, opacity: 0.95, easing: 'linear' },
          ],
        },
        {
          id: `el_${sid}_headline`,
          name: 'หัวข้อฉาก',
          type: 'kinetic_text',
          layerOrder: 2,
          visible: true,
          x: 50,
          y: vType === 'kinetic_text' ? 42 : 20,
          width: 82,
          height: 18,
          rotation: 0,
          scale: 1,
          opacity: 1,
          color: '#F8FAFC',
          text: ds.headline || ds.title,
          fontSize: 44,
          animationPreset: 'fade_slide_up',
          keyframes: [
            { timeOffset: 0, x: 50, y: 26, scale: 0.92, rotation: 0, opacity: 0, easing: 'power2.out' },
            { timeOffset: 0.25, x: 50, y: vType === 'kinetic_text' ? 42 : 20, scale: 1, rotation: 0, opacity: 1, easing: 'power2.out' },
            { timeOffset: 1, x: 50, y: vType === 'kinetic_text' ? 42 : 20, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          ],
        },
      ];

      return {
        id: sid,
        order: idx + 1,
        title: ds.title || `ฉากที่ ${idx + 1}`,
        duration: Math.max(3, Math.min(15, Number(ds.duration) || 6)),
        background: {
          type: bgType,
          primaryColor: ds.primaryColor || '#071324',
          secondaryColor: ds.secondaryColor || '#0E4C8A',
        },
        elements,
        camera: {
          startZoom: Number(ds.startZoom) || 1,
          endZoom: Number(ds.endZoom) || 1.08,
          startX: Number(ds.startX) || 0,
          endX: Number(ds.endX) || 0,
          startY: 0,
          endY: 0,
          easing: 'power2.out',
        },
        transition: { type: trans, duration: 0.5 },
        audio: {
          voiceText: ds.voiceText || ds.subtitleText || ds.headline,
          voiceName: (['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'].includes(plan.recommendedVoice)
            ? plan.recommendedVoice
            : 'Kore') as SceneSchema['audio']['voiceName'],
          voiceStyle: ds.voiceStyle || 'Cinematic documentary narrator',
          voiceSpeed: 1,
          voiceVolume: 1,
          voiceSource: 'none',
          sfxType: (['ocean_ambience', 'whoosh', 'chime', 'riser', 'documentary_pad'].includes(ds.sfxType)
            ? ds.sfxType
            : 'none') as SceneSchema['audio']['sfxType'],
          sfxVolume: 0.25,
        },
        subtitle: {
          enabled: true,
          text: ds.subtitleText || ds.voiceText || ds.headline,
          position: 'bottom',
        },
        effects: {
          vignette: 0.4,
          filmGrain: 0.08,
          particles: 0.55,
          colorGrade: 'cinematic_teal',
        },
      };
    });

    const newId = `proj_ai_${Date.now()}`;
    const newProj: StudioProject = {
      id: newId,
      ownerId: user?.uid || 'local',
      title: plan.projectTitle || topic,
      topic,
      category: style,
      aspectRatio: targetRatio,
      fps: 30,
      version: 1,
      brandKitId: activeBrandKit.id,
      renderStatus: 'draft',
      scenes: builtScenes,
      tracks: buildTracksFromScenes(builtScenes),
    };

    // Add via update/set in context by reusing create + update or direct state
    // Since updateActiveProject updates active project, let's replace current or update cleanly:
    updateActiveProject(() => newProj);
    setActiveProjectId(newId);
    setRoute('animation_studio');
  };

  const handleRepurpose = (platform: string, ratio: AspectRatio) => {
    updateActiveProject((prev) => ({
      ...prev,
      aspectRatio: ratio,
      scenes: prev.scenes.map((s) => ({
        ...s,
        subtitle: {
          ...s.subtitle,
          position: ratio === '9:16' ? 'center' : 'bottom',
        },
        elements: s.elements.map((el) =>
          el.type === 'kinetic_text'
            ? {
                ...el,
                fontSize: ratio === '9:16' ? Math.min(44, el.fontSize || 40) : el.fontSize,
                width: ratio === '9:16' ? 86 : 82,
              }
            : el
        ),
      })),
    }));
    setRoute('preview');
  };

  return (
    <div className="space-y-5">
      {/* Tool Switcher */}
      <div className="bg-[#111827] border border-white/10 rounded-xl p-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ['ai_director', 'AI Director'],
              ['idea_lab', 'Idea Lab'],
              ['script_studio', 'Script Studio'],
              ['ai_translator', 'AI Translator'],
              ['repurposing', 'Content Repurposing & Social'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTool(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                tool === id ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-400 px-2">
          Gemini AI: {systemHealth?.geminiConnected ? 'เชื่อมต่อแล้ว' : 'ยังไม่ได้ตั้งค่า Key'}
        </span>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/40 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {tool === 'ai_director' && (
        <div className="space-y-5">
          <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-white">AI Director — ผู้ช่วยกำกับวิดีโออัจฉริยะ</h3>
              <p className="text-xs text-slate-400">
                ระบุหัวข้อหรือวางสคริปต์ เพื่อให้ Gemini วิเคราะห์ แบ่งฉาก ออกแบบการเคลื่อนกล้อง แอนิเมชัน และบทพากย์ภาษาไทยให้แก้ไขได้ก่อนสร้าง
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs text-slate-400 mb-1">หัวข้อวิดีโอ</label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">สไตล์</label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
                >
                  <option>Cinematic Documentary</option>
                  <option>Educational Infographic</option>
                  <option>Motion Graphics Tech</option>
                  <option>Viral Social Shorts</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">สัดส่วน</label>
                  <select
                    value={targetRatio}
                    onChange={(e) => setTargetRatio(e.target.value as AspectRatio)}
                    className="w-full px-2 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
                  >
                    <option value="16:9">16:9</option>
                    <option value="9:16">9:16</option>
                    <option value="1:1">1:1</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">จำนวนฉาก</label>
                  <input
                    type="number"
                    min={3}
                    max={10}
                    value={sceneCount}
                    onChange={(e) => setSceneCount(Number(e.target.value) || 6)}
                    className="w-full px-2 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white font-mono"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">สคริปต์ตั้งต้น (ไม่บังคับ)</label>
              <textarea
                rows={3}
                value={scriptInput}
                onChange={(e) => setScriptInput(e.target.value)}
                placeholder="วางสคริปต์หรือประเด็นที่ต้องการให้ AI Director แบ่งฉาก..."
                className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
              />
            </div>

            <button
              disabled={loading}
              onClick={handleRunDirector}
              className="px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              <span>วิเคราะห์และสร้าง Storyboard ด้วย AI Director</span>
            </button>
          </div>

          {plan && (
            <div className="bg-[#111827] border border-sky-500/30 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-base font-semibold text-white">{plan.projectTitle}</h4>
                  <p className="text-xs text-slate-400 mt-0.5">{plan.creativeSummary}</p>
                </div>
                <button
                  onClick={applyDirectorPlanToProject}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>ยืนยันและนำไปสร้างแอนิเมชันจริง</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {plan.scenes.map((sc, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-lg bg-[#0B0F17] border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={sc.title}
                        onChange={(e) => {
                          const next = [...plan.scenes];
                          next[idx] = { ...sc, title: e.target.value };
                          setPlan({ ...plan, scenes: next });
                        }}
                        className="font-medium text-sm text-white bg-transparent border-b border-transparent focus:border-sky-500 focus:outline-none flex-1"
                      />
                      <span className="text-xs font-mono text-sky-400">{sc.duration}s</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      ภาพ: {sc.visualType} · กล้อง: {sc.cameraNote} · Transition: {sc.transitionType}
                    </div>
                    <textarea
                      rows={2}
                      value={sc.voiceText}
                      onChange={(e) => {
                        const next = [...plan.scenes];
                        next[idx] = { ...sc, voiceText: e.target.value, subtitleText: e.target.value };
                        setPlan({ ...plan, scenes: next });
                      }}
                      className="w-full px-2.5 py-1.5 bg-[#111827] border border-white/10 rounded text-xs text-slate-200"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tool === 'idea_lab' && (
        <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-white">Idea Lab — คิดหัวข้อและ Hook ไวรัล</h3>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="flex-1 min-w-[240px] px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
              placeholder="ใส่หัวข้อหรือความสนใจ..."
            />
            <button
              disabled={loading}
              onClick={async () => {
                setErrorMsg(null);
                setLoading(true);
                try {
                  const res = await fetch('/api/ai/idea-lab', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ topic, category: style }),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error);
                  setIdeas(data.ideas || []);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
                } finally {
                  setLoading(false);
                }
              }}
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lightbulb className="w-4 h-4" />}
              <span>ระดมไอเดียด้วย Gemini</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ideas.map((idea, i) => (
              <div key={i} className="p-4 rounded-lg bg-[#0B0F17] border border-white/10 space-y-2">
                <div className="text-sm font-semibold text-white">{idea.title}</div>
                <div className="text-xs text-sky-400">Hook: {idea.hook}</div>
                <p className="text-xs text-slate-400">{idea.angle}</p>
                <button
                  onClick={() => {
                    setTopic(idea.title);
                    setTool('ai_director');
                  }}
                  className="text-xs text-emerald-400 hover:text-emerald-300 font-medium"
                >
                  ส่งเข้า AI Director →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tool === 'script_studio' && (
        <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">Script Studio — แก้ไขสคริปต์และคำบรรยายทุกฉาก</h3>
            <button
              onClick={() => setRoute('voice_studio')}
              className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-semibold text-xs"
            >
              ไปหน้าสร้างเสียงพากย์ →
            </button>
          </div>
          <div className="space-y-3">
            {activeProject.scenes.map((sc, i) => (
              <div key={sc.id} className="p-4 rounded-lg bg-[#0B0F17] border border-white/10 space-y-2">
                <div className="text-xs font-semibold text-sky-400">
                  ฉากที่ {i + 1}: {sc.title} ({sc.duration}s)
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">บทพากย์ (Voiceover)</label>
                    <textarea
                      rows={2}
                      value={sc.audio.voiceText}
                      onChange={(e) =>
                        updateScene(sc.id, (prev) => ({
                          ...prev,
                          audio: { ...prev.audio, voiceText: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">คำบรรยายบนจอ (Subtitle)</label>
                    <textarea
                      rows={2}
                      value={sc.subtitle.text}
                      onChange={(e) =>
                        updateScene(sc.id, (prev) => ({
                          ...prev,
                          subtitle: { ...prev.subtitle, text: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tool === 'ai_translator' && (
        <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-white">AI Translator — แปลบทพากย์และคำบรรยายทั้งโปรเจกต์</h3>
              <p className="text-xs text-slate-400">แปลสคริปต์ทุกฉากด้วย Gemini 4 แล้วอัปเดตลงโปรเจกต์ได้ทันที</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-xs text-white"
              >
                <option value="English">English (อังกฤษ)</option>
                <option value="Japanese">Japanese (ญี่ปุ่น)</option>
                <option value="Chinese">Chinese (จีน)</option>
                <option value="Thai">Thai (ไทย)</option>
              </select>
              <button
                disabled={loading}
                onClick={async () => {
                  setErrorMsg(null);
                  setLoading(true);
                  try {
                    const lines = activeProject.scenes.map((s) => s.subtitle.text || s.audio.voiceText);
                    const res = await fetch('/api/ai/translate', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ lines, targetLanguage: targetLang }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error);
                    setTranslatedLines(data.translations || []);
                  } catch (err) {
                    setErrorMsg(err instanceof Error ? err.message : 'แปลภาษาไม่สำเร็จ');
                  } finally {
                    setLoading(false);
                  }
                }}
                className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Languages className="w-4 h-4" />}
                <span>แปลทุกฉาก</span>
              </button>
            </div>
          </div>

          {translatedLines.length > 0 && (
            <div className="space-y-3">
              {translatedLines.map((tr, i) => (
                <div key={i} className="p-3 rounded-lg bg-[#0B0F17] border border-white/10 text-xs space-y-1">
                  <div className="text-slate-400">ต้นฉบับ: {activeProject.scenes[i]?.subtitle.text}</div>
                  <div className="text-emerald-300 font-medium">แปล ({targetLang}): {tr}</div>
                </div>
              ))}
              <button
                onClick={() => {
                  activeProject.scenes.forEach((sc, idx) => {
                    if (translatedLines[idx]) {
                      updateScene(sc.id, (prev) => ({
                        ...prev,
                        subtitle: { ...prev.subtitle, text: translatedLines[idx] },
                        audio: { ...prev.audio, voiceText: translatedLines[idx] },
                      }));
                    }
                  });
                  setRoute('preview');
                }}
                className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>นำคำแปลไปใช้กับคำบรรยายและบทพากย์ทันที</span>
              </button>
            </div>
          )}
        </div>
      )}

      {tool === 'repurposing' && (
        <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-white">Content Repurposing & Social Media Export</h3>
            <p className="text-xs text-slate-400">
              ปรับสัดส่วนและจัดวางตำแหน่งข้อความ/คำบรรยายของโปรเจกต์ "{activeProject.title}" ให้เหมาะกับแต่ละแพลตฟอร์มอัตโนมัติ
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              [
                ['YouTube Shorts', '9:16', '1080×1920 · คำบรรยายกลางจออ่านง่าย'],
                ['TikTok', '9:16', '1080×1920 · Safe-zone ป้องกันปุ่มทับข้อความ'],
                ['Instagram Reels', '9:16', '1080×1920 · ปรับขนาด Kinetic Text อัตโนมัติ'],
                ['Facebook Reels', '9:16', '1080×1920 · พร้อมส่งออก MP4 H.264'],
                ['YouTube Landscape', '16:9', '1920×1080 · สารคดี/อธิบายจอกว้างเต็มตา'],
                ['Social Square Feed', '1:1', '1080×1080 · เหมาะกับโพสต์ฟีดและโฆษณา'],
              ] as Array<[string, AspectRatio, string]>
            ).map(([platform, ratio, desc]) => (
              <button
                key={platform}
                onClick={() => handleRepurpose(platform, ratio)}
                className="p-4 rounded-xl bg-[#0B0F17] border border-white/10 hover:border-sky-400 text-left space-y-1.5 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">{platform}</span>
                  <span className="text-xs font-mono text-sky-400">{ratio}</span>
                </div>
                <p className="text-xs text-slate-400">{desc}</p>
                <div className="text-[11px] text-emerald-400 flex items-center gap-1 pt-1">
                  <Repeat className="w-3.5 h-3.5" />
                  <span>แปลงสัดส่วนและเปิด Preview</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
