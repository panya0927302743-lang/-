import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Code2,
  Cpu,
  Download,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
  XCircle,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import {
  autoFixQualityIssues,
  runQualityGateInspection,
} from '../engine/AgentOrchestrator';
import {
  compileSandboxedAnimation,
  smokeTestAnimationCode,
} from '../engine/NovaFrameEngine';
import type { AspectRatio, SceneEffects, SceneAudioRef, VoiceProviderInfo } from '../types/studio';

const AGENT_ROSTER = [
  {
    id: 'director',
    name: '1. Director Agent',
    desc: 'วิเคราะห์ไอเดีย กำหนดกลุ่มเป้าหมาย เลือกแนวภาพ จังหวะเล่าเรื่อง ควบคุมลำดับงาน และการกู้คืนเมื่อผิดพลาด',
  },
  {
    id: 'writer',
    name: '2. Writer Agent',
    desc: 'เขียนบทแบบมีโครงสร้าง Hook เปิดเรื่อง 3 วินาที, จุดเปลี่ยน, Climax และ Call-to-Action',
  },
  {
    id: 'research',
    name: '3. Research Agent',
    desc: 'ตรวจสอบข้อเท็จจริงทางวิทยาศาสตร์/ข้อมูล และจัดเก็บแหล่งอ้างอิงเข้า Creative Intelligence',
  },
  {
    id: 'storyboard',
    name: '4. Storyboard Agent',
    desc: 'ออกแบบองค์ประกอบฉาก การจัดวาง มุมกล้อง Pan/Zoom และจังหวะเปลี่ยนฉาก',
  },
  {
    id: 'animation',
    name: '5. Animation Agent',
    desc: 'สร้าง Keyframes 30 FPS กราฟเคลื่อนไหว และเขียน Canvas JS Code ผ่าน Sandbox ปลอดภัย',
  },
  {
    id: 'voice',
    name: '6. Voice Agent',
    desc: 'เลือกเสียงพากย์ให้เข้ากับอารมณ์เนื้อหา สร้างไฟล์ WAV ภาษาไทยจริง และซิงก์ความเร็ว',
  },
  {
    id: 'editor',
    name: '7. Editor Agent',
    desc: 'จัดการ Multi-Track Timeline 7 แทร็ก ซิงก์ Subtitle ภาษาไทย และสังเคราะห์เสียง SFX',
  },
  {
    id: 'quality',
    name: '8. Quality Agent',
    desc: 'ตรวจสอบ Visual, Audio, Content และ Output จริงก่อนส่งมอบงาน พร้อม Auto-Heal จุดที่ซ่อมได้',
  },
];

export function AgentOrchestratorView() {
  const { activeProject, agentSteps, qualityReport, setRoute, updateActiveProject } = useStudio();

  const handleMultiFormatAdapt = (ratio: AspectRatio) => {
    updateActiveProject((p) => ({ ...p, aspectRatio: ratio }));
  };

  return (
    <div className="space-y-5">
      <div className="bg-[#111827] border border-white/10 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Bot className="w-5 h-5 text-sky-400" />
            <span>Autonomous AI Agent Team & Creative Intelligence</span>
          </h2>
          <p className="text-xs text-slate-400">
            การทำงานร่วมกันของ AI Agent ทั้ง 8 ตำแหน่งบน Project Context เดียวกัน เพื่อสร้างวิดีโอจากไอเดียเดียว
          </p>
        </div>
        <button
          onClick={() => setRoute('home')}
          className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs"
        >
          สั่งงาน One-Idea Workflow →
        </button>
      </div>

      {/* 8 Agent Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {AGENT_ROSTER.map((ag) => (
          <div key={ag.id} className="bg-[#111827] border border-white/10 rounded-xl p-4 space-y-2">
            <div className="text-sm font-semibold text-white">{ag.name}</div>
            <p className="text-xs text-slate-400 leading-relaxed">{ag.desc}</p>
          </div>
        ))}
      </div>

      {/* Creative Intelligence (Part 9) */}
      <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Creative Intelligence สำหรับโปรเจกต์: {activeProject.title}
            </h3>
            <p className="text-xs text-slate-400">
              Style Guide, Character Consistency, Story Arc, Research Facts และ Multi-Format Adaptation
            </p>
          </div>
          <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-white/10">
            {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((r) => (
              <button
                key={r}
                onClick={() => handleMultiFormatAdapt(r)}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  activeProject.aspectRatio === r ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {activeProject.creativeMeta ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-lg bg-[#0B0F17] border border-white/10 space-y-2">
              <div className="font-semibold text-sky-400">Story Intelligence (4-Act Arc)</div>
              <div><strong className="text-slate-200">Hook:</strong> <span className="text-slate-400">{activeProject.creativeMeta.storyArc.hook}</span></div>
              <div><strong className="text-slate-200">จุดเปลี่ยน:</strong> <span className="text-slate-400">{activeProject.creativeMeta.storyArc.turningPoint}</span></div>
              <div><strong className="text-slate-200">Climax:</strong> <span className="text-slate-400">{activeProject.creativeMeta.storyArc.climax}</span></div>
              <div><strong className="text-slate-200">บทสรุป:</strong> <span className="text-slate-400">{activeProject.creativeMeta.storyArc.conclusion}</span></div>
            </div>

            <div className="p-4 rounded-lg bg-[#0B0F17] border border-white/10 space-y-2">
              <div className="font-semibold text-emerald-400">Style & Pacing Intelligence</div>
              <div className="text-slate-300">{activeProject.creativeMeta.styleGuide}</div>
              <div className="text-slate-400">{activeProject.creativeMeta.pacingNote}</div>
              {activeProject.creativeMeta.characters?.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1">
                  <div className="font-semibold text-slate-200">Character Consistency:</div>
                  {activeProject.creativeMeta.characters.map((c, idx) => (
                    <div key={idx} className="text-slate-400">
                      {c.name} ({c.role}) — {c.traits}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 rounded-lg bg-[#0B0F17] border border-white/10 space-y-2">
              <div className="font-semibold text-amber-400">Research Agent Facts</div>
              {activeProject.creativeMeta.researchFacts?.length > 0 ? (
                activeProject.creativeMeta.researchFacts.map((f, idx) => (
                  <div key={idx} className="pb-2 border-b border-white/5 last:border-b-0">
                    <div className="text-slate-200">{f.claim}</div>
                    <div className="text-[11px] text-slate-500">แหล่งอ้างอิง: {f.source}</div>
                  </div>
                ))
              ) : (
                <div className="text-slate-500">ยังไม่มีข้อมูล Research สำหรับโปรเจกต์นี้</div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-slate-400">
            โปรเจกต์ปัจจุบันสร้างแบบ Manual/Preset — สร้างโปรเจกต์ใหม่ผ่านหน้าหลัก One-Idea Workflow เพื่อให้ 8 AI Agents สร้าง Creative Intelligence อัตโนมัติ
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
          <span className="text-slate-400">
            สถานะ Quality Gate ล่าสุด: {qualityReport.passCount}/{qualityReport.totalChecks} รายการ
            {agentSteps.length > 0 ? ` · Workflow ล่าสุดรัน ${agentSteps.length} ขั้นตอน` : ''}
          </span>
          <button onClick={() => setRoute('quality_gate')} className="text-sky-400 hover:underline">
            เปิดดูรายงาน Quality Gate →
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * PART 5: AUTONOMOUS CODE ENGINE (Sandboxed Animation Code)
 */
export function AiCodeEngineView() {
  const { activeProject, activeSceneId, setActiveSceneId, commitProjectVersion, recordLearningEvent } =
    useStudio();

  const selectedScene =
    activeProject.scenes.find((s) => s.id === activeSceneId) || activeProject.scenes[0];

  const [prompt, setPrompt] = useState(
    'สร้างคลื่นแสงออร่าและวงโคจรอนุภาค 3 ชั้นที่หมุนประสานกันอย่างนุ่มนวลตาม progress'
  );
  const [codeDraft, setCodeDraft] = useState<string>(
    selectedScene?.customCode?.code ||
      `// ทำงานใน Sandbox ปลอดภัย (รองรับ ctx และ state.width, state.height, state.progress, state.localTime)\nconst cx = state.width * 0.28;\nconst cy = state.height * 0.48;\nconst baseR = Math.min(state.width, state.height) * 0.16;\nfor (let i = 0; i < 4; i++) {\n  const angle = state.localTime * (0.6 + i * 0.25) + i;\n  const r = baseR * (0.55 + i * 0.28);\n  ctx.beginPath();\n  ctx.strokeStyle = i % 2 === 0 ? state.accentColor : 'rgba(255,255,255,0.35)';\n  ctx.lineWidth = 2.5;\n  ctx.arc(cx, cy, r, angle, angle + Math.PI * 1.4);\n  ctx.stroke();\n}`
  );
  const [codeVersions, setCodeVersions] = useState<Array<{ version: number; code: string; desc: string }>>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ passed: boolean; drewPixels: boolean; error?: string } | null>(
    null
  );
  const [previewProgress, setPreviewProgress] = useState(0.5);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (selectedScene?.customCode?.code) {
      setCodeDraft(selectedScene.customCode.code);
    }
  }, [selectedScene?.id]);

  // Live Sandbox Preview Canvas
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = selectedScene?.background.primaryColor || '#041221';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const { fn, error } = compileSandboxedAnimation(codeDraft);
    if (!fn) {
      setTestResult({ passed: false, drewPixels: false, error });
      return;
    }
    try {
      fn(ctx, {
        width: canvas.width,
        height: canvas.height,
        localTime: previewProgress * (selectedScene?.duration || 5),
        sceneDuration: selectedScene?.duration || 5,
        progress: previewProgress,
        primaryColor: selectedScene?.background.primaryColor || '#041221',
        secondaryColor: selectedScene?.background.secondaryColor || '#0E4C8A',
        accentColor: '#38BDF8',
      });
    } catch (err) {
      setTestResult({
        passed: false,
        drewPixels: false,
        error: err instanceof Error ? err.message : 'Runtime error',
      });
    }
  }, [codeDraft, previewProgress, selectedScene]);

  const handleGenerateCode = async (fixError?: string) => {
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/agent/code-engine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          existingCode: fixError ? codeDraft : undefined,
          errorFeedback: fixError,
          sceneTitle: selectedScene?.title,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Code Engine error');
      if (data.code) {
        setCodeDraft(data.code);
        setCodeVersions((prev) => [
          { version: prev.length + 1, code: data.code, desc: data.description || prompt },
          ...prev,
        ].slice(0, 10));
        const smoke = smokeTestAnimationCode(data.code);
        setTestResult(smoke);
      }
      if (!data.validated && data.validationErrors?.length) {
        setErrorMsg(data.validationErrors.join(' | '));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'สร้างโค้ดไม่สำเร็จ');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleTestAndApply = () => {
    const smoke = smokeTestAnimationCode(codeDraft);
    setTestResult(smoke);
    if (!smoke.passed || !selectedScene) return;

    const nextScenes = activeProject.scenes.map((sc) =>
      sc.id === selectedScene.id
        ? {
            ...sc,
            customCode: {
              code: codeDraft,
              version: (sc.customCode?.version || 0) + 1,
              description: prompt,
              validated: true,
              updatedAt: new Date().toISOString(),
            },
          }
        : sc
    );

    commitProjectVersion(
      { ...activeProject, scenes: nextScenes },
      `AI Code Engine: เพิ่มแอนิเมชันโค้ดใน "${selectedScene.title}"`
    );
    recordLearningEvent(2, 'ทดสอบและติดตั้ง Animation Code', selectedScene.title);
  };

  const handleClearCustomCode = () => {
    if (!selectedScene) return;
    const nextScenes = activeProject.scenes.map((sc) =>
      sc.id === selectedScene.id ? { ...sc, customCode: undefined } : sc
    );
    commitProjectVersion(
      { ...activeProject, scenes: nextScenes },
      `ล้าง Custom Code จาก "${selectedScene.title}"`
    );
  };

  return (
    <div className="space-y-5">
      <div className="bg-[#111827] border border-white/10 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Code2 className="w-5 h-5 text-sky-400" />
            <span>Autonomous AI Animation Code Engine (Sandboxed)</span>
          </h2>
          <p className="text-xs text-slate-400">
            ให้ AI เขียน แก้ไข Bug และทดสอบ Canvas 2D JavaScript Animation ใน Sandbox ที่ปิดกั้น DOM/Network/Storage ก่อนนำไปใช้กับฉากจริง
          </p>
        </div>
        <select
          value={selectedScene?.id || ''}
          onChange={(e) => setActiveSceneId(e.target.value)}
          className="px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-xs text-white"
        >
          {activeProject.scenes.map((s) => (
            <option key={s.id} value={s.id}>
              ฉาก {s.order}: {s.title}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="อธิบายแอนิเมชันที่ต้องการให้ AI เขียน..."
              className="flex-1 px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-xs text-white"
            />
            <button
              onClick={() => handleGenerateCode()}
              disabled={isGenerating}
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-slate-950 font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap"
            >
              {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
              <span>AI สร้างโค้ด</span>
            </button>
          </div>

          <textarea
            rows={13}
            value={codeDraft}
            onChange={(e) => setCodeDraft(e.target.value)}
            spellCheck={false}
            className="w-full p-3.5 bg-[#050810] border border-white/10 rounded-lg font-mono text-xs text-sky-200 leading-relaxed outline-none"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setTestResult(smokeTestAnimationCode(codeDraft))}
              className="px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium flex items-center gap-1.5"
            >
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              <span>ทดสอบ Sandbox</span>
            </button>
            <button
              onClick={handleTestAndApply}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              <span>ทดสอบและใช้กับฉากนี้</span>
            </button>
            {testResult && !testResult.passed && (
              <button
                onClick={() => handleGenerateCode(testResult.error)}
                disabled={isGenerating}
                className="px-3.5 py-2 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-medium flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>ให้ AI แก้ Bug อัตโนมัติ</span>
              </button>
            )}
            {selectedScene?.customCode && (
              <button
                onClick={handleClearCustomCode}
                className="px-3 py-2 rounded-lg bg-red-500/15 text-red-300 text-xs hover:bg-red-500/25"
              >
                ถอดโค้ดออกจากฉาก
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/40 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          {testResult && (
            <div
              className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                testResult.passed
                  ? 'bg-emerald-950/25 border-emerald-500/35 text-emerald-200'
                  : 'bg-red-950/35 border-red-500/40 text-red-200'
              }`}
            >
              {testResult.passed ? (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    ผ่าน Sandbox Security & Smoke Test ({testResult.drewPixels ? 'วาดกราฟิกจริงบน Canvas' : 'คำเตือน: ยังไม่พบพิกเซลถูกวาด'})
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>ไม่ผ่าน Sandbox Test: {testResult.error}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Isolated Sandbox Preview + Code Versions */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">Sandbox Canvas Preview</span>
              <span className="font-mono text-sky-400 tabular-nums">
                Progress: {Math.round(previewProgress * 100)}%
              </span>
            </div>
            <canvas
              ref={previewCanvasRef}
              width={480}
              height={270}
              className="w-full rounded-lg border border-white/10 bg-[#041221]"
            />
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={previewProgress}
              onChange={(e) => setPreviewProgress(Number(e.target.value))}
              className="w-full accent-sky-500"
            />
            <div className="text-[11px] text-slate-400 leading-relaxed">
              ข้อกำหนดความปลอดภัย Sandbox: ปิดกั้น <code className="text-slate-300">window / document / fetch / eval / localStorage</code> และจำกัดขนาดโค้ดเพื่อป้องกันการแก้ไข Core System
            </div>
          </div>

          {codeVersions.length > 0 && (
            <div className="bg-[#111827] border border-white/10 rounded-xl p-4 space-y-2">
              <div className="text-xs font-semibold text-white">Code Version History</div>
              {codeVersions.map((cv) => (
                <button
                  key={cv.version}
                  onClick={() => setCodeDraft(cv.code)}
                  className="w-full text-left px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 hover:border-sky-400/50 text-xs"
                >
                  <div className="text-slate-200 font-medium truncate">
                    Code v{cv.version} · {cv.desc}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * PART 8: NOVA QUALITY GATE
 */
export function QualityGateView() {
  const { activeProject, commitProjectVersion, qualityReport, setRoute, recordLearningEvent } =
    useStudio();

  const handleAutoHeal = () => {
    const fixed = autoFixQualityIssues(activeProject);
    const after = runQualityGateInspection(fixed);
    commitProjectVersion(fixed, `Quality Gate Auto-Heal (${after.passCount}/${after.totalChecks})`);
    recordLearningEvent(2, 'Quality Gate แก้ไขจุดบกพร่องอัตโนมัติ', `${after.passCount}/${after.totalChecks} รายการ`);
  };

  const categories: Array<{ id: 'visual' | 'audio' | 'content' | 'output'; label: string }> = [
    { id: 'visual', label: 'VISUAL — ภาพ แอนิเมชัน และ Safe Frame' },
    { id: 'audio', label: 'AUDIO — ไฟล์เสียงจริงและการซิงก์ความยาว' },
    { id: 'content', label: 'CONTENT — บทพากย์ ไม่ซ้ำ และ Subtitle' },
    { id: 'output', label: 'OUTPUT — สเปก 30 FPS และ MP4 ffprobe' },
  ];

  const fixableCount = qualityReport.checks.filter((c) => !c.passed && c.autoFixable).length;

  return (
    <div className="space-y-5">
      <div className="bg-[#111827] border border-white/10 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <span>NOVA Quality Gate — ตรวจสอบคุณภาพจริงก่อนส่งออก</span>
          </h2>
          <p className="text-xs text-slate-400">
            ตรวจสอบจากโครงสร้างฉาก Keyframes ไฟล์เสียง WAV/MP3 จริง และผล ffprobe ของไฟล์ MP4 (ไม่ใช้คะแนนจำลอง)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {fixableCount > 0 && (
            <button
              onClick={handleAutoHeal}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>แก้ไขจุดที่ซ่อมได้อัตโนมัติ ({fixableCount})</span>
            </button>
          )}
          <button
            onClick={() => setRoute('voice_studio')}
            className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs"
          >
            ไปสร้างเสียงพากย์
          </button>
          <button
            onClick={() => setRoute('renderer')}
            className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs"
          >
            ไปหน้า Render MP4
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {categories.map((cat) => {
          const items = qualityReport.checks.filter((c) => c.category === cat.id);
          return (
            <div key={cat.id} className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3">
              <div className="text-xs font-semibold text-sky-400">{cat.label}</div>
              <div className="space-y-2.5">
                {items.map((chk) => (
                  <div
                    key={chk.id}
                    className="p-3 rounded-lg bg-[#0B0F17] border border-white/10 flex items-start gap-2.5 text-xs"
                  >
                    {chk.severity === 'pass' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : chk.severity === 'warning' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      <div className="font-semibold text-white">{chk.label}</div>
                      <div className="text-slate-400">{chk.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * PART 6 (Provider Adapters) + PART 7 (Learning Loop Levels 1-3) + PART 11 (Cost Controls)
 */
export function LearningLoopView() {
  const {
    learningProfile,
    updateLearningProfile,
    resetLearningData,
    activeProject,
    submitProjectFeedback,
  } = useStudio();

  const [providers, setProviders] = useState<VoiceProviderInfo[]>([]);
  const [fbText, setFbText] = useState('');

  useEffect(() => {
    fetch('/api/audio/providers')
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && Array.isArray(d.providers)) setProviders(d.providers);
      })
      .catch(() => {});
  }, []);

  const handleExportAuthorizedDataset = () => {
    if (!learningProfile.allowModelTrainingExport) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      consentGranted: true,
      preferences: {
        preferredStyle: learningProfile.preferredStyle,
        preferredVoice: learningProfile.preferredVoice,
        preferredAspectRatio: learningProfile.preferredAspectRatio,
        preferredColorGrade: learningProfile.preferredColorGrade,
      },
      feedbackLog: learningProfile.feedbackLog,
      workflowStats: learningProfile.workflowStats,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nova-authorized-learning-dataset.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="bg-[#111827] border border-white/10 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Cpu className="w-5 h-5 text-sky-400" />
            <span>NOVA Learning Loop, Voice Adapters & Cost Control</span>
          </h2>
          <p className="text-xs text-slate-400">
            ระบบเรียนรู้ความชอบผู้ใช้ 3 ระดับ การควบคุมงบประมาณ API และสถานะผู้ให้บริการเสียงพากย์จริง
          </p>
        </div>
        <button
          onClick={resetLearningData}
          className="px-3 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs font-medium flex items-center gap-1.5"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>ล้างข้อมูลการเรียนรู้ทั้งหมด</span>
        </button>
      </div>

      {/* Levels 1, 2, 3 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* LEVEL 1 */}
        <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3 text-xs">
          <div className="font-semibold text-sky-400">LEVEL 1 — User Preference Memory</div>
          <div>
            <label className="block text-slate-400 mb-1">สไตล์เริ่มต้นที่ชอบ</label>
            <select
              value={learningProfile.preferredStyle}
              onChange={(e) =>
                updateLearningProfile((p) => ({ ...p, preferredStyle: e.target.value }))
              }
              className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-white"
            >
              <option value="Cinematic Motion Graphics">Cinematic Motion Graphics</option>
              <option value="2D Vector Animation">2D Vector Animation</option>
              <option value="Minimal Data Motion">Minimal Data Motion</option>
              <option value="Sci-Fi Space Documentary">Sci-Fi Space Documentary</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">เสียงพากย์ที่เลือกใช้บ่อย</label>
            <select
              value={learningProfile.preferredVoice}
              onChange={(e) =>
                updateLearningProfile((p) => ({
                  ...p,
                  preferredVoice: e.target.value as SceneAudioRef['voiceName'],
                }))
              }
              className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-white"
            >
              <option value="Kore">Kore (ธรรมชาติ)</option>
              <option value="Charon">Charon (สารคดีสุขุม)</option>
              <option value="Puck">Puck (กระฉับกระเฉง)</option>
              <option value="Fenrir">Fenrir (หนักแน่น)</option>
              <option value="Zephyr">Zephyr (ทันสมัย)</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">โทนสีเริ่มต้น</label>
            <select
              value={learningProfile.preferredColorGrade}
              onChange={(e) =>
                updateLearningProfile((p) => ({
                  ...p,
                  preferredColorGrade: e.target.value as SceneEffects['colorGrade'],
                }))
              }
              className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-white"
            >
              <option value="natural">Natural</option>
              <option value="cinematic_teal">Cinematic Teal</option>
              <option value="warm_doc">Warm Documentary</option>
              <option value="high_contrast">High Contrast</option>
            </select>
          </div>
        </div>

        {/* LEVEL 2 */}
        <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3 text-xs">
          <div className="font-semibold text-emerald-400">LEVEL 2 — Workflow Optimization & Cost Guard</div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-lg bg-[#0B0F17] border border-white/10">
              <div className="text-slate-400">รัน One-Idea ทั้งหมด</div>
              <div className="text-lg font-bold text-white tabular-nums mt-0.5">
                {learningProfile.workflowStats.totalRuns}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0B0F17] border border-white/10">
              <div className="text-slate-400">Cache Hits</div>
              <div className="text-lg font-bold text-emerald-400 tabular-nums mt-0.5">
                {learningProfile.workflowStats.cacheHits}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0B0F17] border border-white/10">
              <div className="text-slate-400">ยอมรับ / ย้อนกลับ AI Edit</div>
              <div className="text-lg font-bold text-white tabular-nums mt-0.5">
                {learningProfile.acceptedCommandsCount} / {learningProfile.revertedCommandsCount}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0B0F17] border border-white/10">
              <div className="text-slate-400">เวลาเฉลี่ยต่อรอบ</div>
              <div className="text-lg font-bold text-white tabular-nums mt-0.5">
                {(learningProfile.workflowStats.avgDurationMs / 1000).toFixed(1)}s
              </div>
            </div>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">
              จำกัดงบประมาณ API ต่อรอบการสร้าง (USD): ${learningProfile.budgetLimitUsd.toFixed(2)}
            </label>
            <input
              type="range"
              min={0.05}
              max={5}
              step={0.05}
              value={learningProfile.budgetLimitUsd}
              onChange={(e) =>
                updateLearningProfile((p) => ({ ...p, budgetLimitUsd: Number(e.target.value) }))
              }
              className="w-full accent-sky-500"
            />
          </div>
        </div>

        {/* LEVEL 3 */}
        <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3 text-xs">
          <div className="font-semibold text-amber-400">LEVEL 3 — Controlled Model Improvement & Privacy</div>
          <p className="text-slate-400 leading-relaxed">
            NOVA จะไม่นำข้อมูลส่วนตัวหรือสคริปต์ไปฝึกโมเดลโดยเด็ดขาดหากไม่ได้รับอนุญาต และจะไม่ปรับเปลี่ยน Model Weights อัตโนมัติ
          </p>
          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0B0F17] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={learningProfile.allowModelTrainingExport}
              onChange={(e) =>
                updateLearningProfile((p) => ({
                  ...p,
                  allowModelTrainingExport: e.target.checked,
                }))
              }
              className="accent-sky-500 mt-0.5"
            />
            <span className="text-slate-200">
              อนุญาตให้ส่งออกชุดข้อมูล Feedback ที่ตรวจสอบแล้วเพื่อการประเมินและ Fine-tuning แบบควบคุมสิทธิ์
            </span>
          </label>
          <button
            disabled={!learningProfile.allowModelTrainingExport}
            onClick={handleExportAuthorizedDataset}
            className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-35 text-white font-medium flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ส่งออก Authorized Evaluation Dataset (.json)</span>
          </button>
        </div>
      </div>

      {/* Multi-Provider Voice Adapter Status (Part 6) */}
      <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Activity className="w-4 h-4 text-sky-400" />
          <span>Voice Provider Adapters (รายงานสถานะจริง ไม่จำลองเสียง)</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {providers.map((pv) => (
            <div key={pv.id} className="p-3.5 rounded-lg bg-[#0B0F17] border border-white/10 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">{pv.name}</span>
                <span className={pv.connected ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                  {pv.connected ? 'เชื่อมต่อจริง' : 'ยังไม่เชื่อมต่อ'}
                </span>
              </div>
              <div className="text-slate-400">{pv.note}</div>
              <div className="text-[11px] text-slate-500 font-mono">{pv.models.join(', ')}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Feedback & Learning History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3 text-xs">
          <h3 className="text-sm font-semibold text-white">บันทึก Project Feedback ({activeProject.title})</h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={fbText}
              onChange={(e) => setFbText(e.target.value)}
              placeholder="เช่น ต้องการให้พากย์ช้าลงอีกนิดในฉากสรุป..."
              className="flex-1 px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-white"
            />
            <button
              onClick={() => {
                if (!fbText.trim()) return;
                submitProjectFeedback('needs_work', fbText.trim());
                setFbText('');
              }}
              className="px-3.5 py-2 rounded-lg bg-sky-500 text-slate-950 font-semibold"
            >
              บันทึก
            </button>
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {learningProfile.feedbackLog.length === 0 ? (
              <div className="text-slate-500 py-4">ยังไม่มี Feedback ที่บันทึกไว้</div>
            ) : (
              learningProfile.feedbackLog.map((fb) => (
                <div key={fb.id} className="p-2.5 rounded-lg bg-[#0B0F17] border border-white/10">
                  <div className="text-slate-200 font-medium">{fb.projectTitle}</div>
                  <div className="text-slate-400">{fb.note}</div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3 text-xs">
          <h3 className="text-sm font-semibold text-white">Learning History ({learningProfile.history.length})</h3>
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {learningProfile.history.length === 0 ? (
              <div className="text-slate-500 py-4">ระบบจะบันทึกการเรียนรู้เมื่อคุณใช้งาน AI Editor หรือ One-Idea Workflow</div>
            ) : (
              learningProfile.history.map((h) => (
                <div key={h.id} className="p-2.5 rounded-lg bg-[#0B0F17] border border-white/10 flex justify-between gap-2">
                  <div>
                    <div className="text-slate-200 font-medium">
                      Level {h.level} · {h.event}
                    </div>
                    <div className="text-slate-400">{h.detail}</div>
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums shrink-0">
                    {new Date(h.timestamp).toLocaleTimeString('th-TH')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
