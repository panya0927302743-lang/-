import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Film,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Volume2,
  Wand2,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import {
  estimateWorkflowCost,
  executeOneIdeaAutonomousWorkflow,
} from '../engine/AgentOrchestrator';
import { getTotalDuration } from '../engine/NovaFrameEngine';
import type { AspectRatio, OneIdeaConfig, QualityGateReport, RenderVerificationReport } from '../types/studio';
import { AiEditorCommandPanel } from './AiEditorCommandPanel';
import { VideoPreviewPlayer } from './VideoPreviewPlayer';

const IDEA_PRESETS = [
  'ทำไมทะเลถึงเป็นสีฟ้า ทั้งที่น้ำใสไม่มีสี (สารคดีวิทยาศาสตร์ 30 วินาที)',
  'วิธีทำงานของ AI Agent ในการสร้างวิดีโออัตโนมัติใน 30 วินาที',
  '3 เทคนิคการจัดการเวลาที่ช่วยเพิ่มประสิทธิภาพการทำงาน 2 เท่า',
  'ความลับของหลุมดำและแรงโน้มถ่วงที่บิดเบือนเวลา',
];

const AGENT_LABELS: Record<string, string> = {
  director: 'Director Agent',
  research: 'Research Agent',
  writer: 'Writer Agent',
  storyboard: 'Storyboard Agent',
  animation: 'Animation Agent',
  voice: 'Voice Agent',
  editor: 'Editor Agent',
  quality: 'Quality Agent',
};

export function AutonomousIdeaHomeView() {
  const {
    activeProject,
    activeBrandKit,
    user,
    projects,
    setActiveProjectId,
    setRoute,
    agentSteps,
    setAgentSteps,
    addAutonomousProject,
    addMediaAsset,
    addRenderReport,
    renderHistory,
    mediaLibrary,
    qualityReport,
    learningProfile,
    systemHealth,
    updateLearningProfile,
    recordLearningEvent,
    submitProjectFeedback,
  } = useStudio();

  const [idea, setIdea] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [durationSec, setDurationSec] = useState(30);
  const [format, setFormat] = useState('Explainer Documentary');
  const [style, setStyle] = useState(learningProfile.preferredStyle || 'Cinematic Motion Graphics');
  const [language, setLanguage] = useState<'th' | 'en'>('th');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(learningProfile.preferredAspectRatio || '16:9');
  const [autoVoice, setAutoVoice] = useState(true);
  const [autoRenderMp4, setAutoRenderMp4] = useState(false);

  useEffect(() => {
    if (systemHealth?.mode === 'nova-local') {
      setAutoVoice(false);
    }
  }, [systemHealth?.mode]);

  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastRunMeta, setLastRunMeta] = useState<{
    elapsedMs: number;
    cacheHit: boolean;
    quality: QualityGateReport;
    render: RenderVerificationReport | null;
  } | null>(null);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  const config: OneIdeaConfig = useMemo(
    () => ({
      idea: idea.trim() || 'วิดีโอสารคดีสั้นอธิบายหัวข้อที่น่าสนใจ',
      durationSec,
      format,
      style,
      language,
      aspectRatio,
      autoVoice,
      autoRenderMp4,
      voicePreference: learningProfile.preferredVoice,
    }),
    [aspectRatio, autoRenderMp4, autoVoice, durationSec, format, idea, language, learningProfile.preferredVoice, style]
  );

  const costEstimate = useMemo(
    () => estimateWorkflowCost(config, learningProfile),
    [config, learningProfile]
  );

  const handleBuildWithNova = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idea.trim() || isRunning) return;

    setIsRunning(true);
    setErrorMsg(null);
    setLastRunMeta(null);

    try {
      const res = await executeOneIdeaAutonomousWorkflow({
        config: { ...config, idea: idea.trim() },
        ownerId: user?.uid || 'local',
        brandKit: activeBrandKit,
        learningProfile,
        onStepsUpdate: (steps) => setAgentSteps(steps),
        onAssetCreated: (asset) =>
          addMediaAsset({
            ...asset,
            createdAt: new Date().toISOString(),
          }),
      });

      addAutonomousProject(res.project, `NOVA One-Idea: "${idea.trim().slice(0, 40)}"`);
      if (res.renderReport) {
        addRenderReport(res.renderReport);
      }

      setLastRunMeta({
        elapsedMs: res.totalElapsedMs,
        cacheHit: res.cacheHit,
        quality: res.qualityReport,
        render: res.renderReport,
      });

      // Level 2 Learning Loop: update workflow optimization telemetry
      updateLearningProfile((prev) => {
        const nextRuns = prev.workflowStats.totalRuns + 1;
        const prevTotalTime = prev.workflowStats.avgDurationMs * prev.workflowStats.totalRuns;
        const passPct = res.qualityReport.overallPassed ? 100 : 50;
        return {
          ...prev,
          preferredStyle: style,
          preferredAspectRatio: aspectRatio,
          workflowStats: {
            totalRuns: nextRuns,
            cacheHits: prev.workflowStats.cacheHits + (res.cacheHit ? 1 : 0),
            avgDurationMs: Math.round((prevTotalTime + res.totalElapsedMs) / nextRuns),
            qualityPassRate: Math.round(
              (prev.workflowStats.qualityPassRate * prev.workflowStats.totalRuns + passPct) / nextRuns
            ),
          },
        };
      });
      recordLearningEvent(
        2,
        'สร้างวิดีโออัตโนมัติสำเร็จ (One-Idea Workflow)',
        `${res.project.title} (${res.project.scenes.length} ฉาก · ${(res.totalElapsedMs / 1000).toFixed(1)}s)`
      );
      setFeedbackSent(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างสร้างวิดีโอ');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* PART 10: IDEA TO VIDEO HERO */}
      <section className="bg-[#111827] border border-white/10 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-semibold text-sky-400 flex items-center gap-1.5">
              <Bot className="w-4 h-4" />
              <span>NOVA Autonomous Creative Agent · One-Idea Workflow</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white text-balance">
              วันนี้คุณอยากสร้างวิดีโออะไร?
            </h1>
            <p className="text-sm text-slate-400">
              ป้อนเพียงไอเดียเดียว ทีม AI Agent ทั้ง 8 ตำแหน่งจะวางแผน เขียนบท สร้างฉาก Animation 30 FPS พากย์เสียงภาษาไทย ตัดต่อ Timeline และตรวจสอบคุณภาพให้ครบจบอัตโนมัติ
            </p>
          </div>

          <button
            type="button"
            onClick={() => setRoute('agent_orchestrator')}
            className="px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-200 font-medium whitespace-nowrap"
          >
            ดูการทำงาน 8 AI Agents →
          </button>
        </div>

        <form onSubmit={handleBuildWithNova} className="space-y-4">
          <div className="flex flex-col lg:flex-row gap-3">
            <textarea
              rows={2}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              disabled={isRunning}
              placeholder="พิมพ์ไอเดียของคุณ เช่น ทำไมทะเลถึงเป็นสีฟ้า, สรุปเทรนด์ AI ปีนี้สำหรับผู้เริ่มต้น, หรือวิธีสร้างแบรนด์สินค้า..."
              className="flex-1 px-4 py-3 bg-[#0B0F17] border border-white/15 focus:border-sky-500 rounded-xl text-sm text-white outline-none resize-none"
            />
            <button
              type="submit"
              disabled={isRunning || !idea.trim() || !costEstimate.withinBudget}
              className="px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              {isRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Agent กำลังผลิตวิดีโอ...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>สร้างวิดีโอด้วย NOVA</span>
                </>
              )}
            </button>
          </div>

          {/* One-click Idea Starters */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">ตัวอย่างไอเดีย:</span>
            {IDEA_PRESETS.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={isRunning}
                onClick={() => setIdea(sample)}
                className="px-2.5 py-1 rounded-md bg-[#0B0F17] border border-white/10 hover:border-sky-400/50 text-xs text-slate-300 hover:text-white transition-colors text-left"
              >
                {sample}
              </button>
            ))}
          </div>

          {/* Optional Configuration Bar */}
          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-xs font-medium text-slate-300 hover:text-white flex items-center gap-1.5"
            >
              {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              <span>ตัวเลือกเสริม (ความยาว {durationSec}s · {aspectRatio} · {style})</span>
            </button>

            {/* PART 11: Cost & Provider Transparency */}
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 tabular-nums">
              <span>
                Provider:{' '}
                <strong className="text-slate-200">
                  {systemHealth?.mode === 'nova-local' ? 'NOVA Local + Local SFX' : 'Gemini AI + TTS'}
                </strong>
              </span>
              <span>·</span>
              <span>
                ประมาณการค่าใช้จ่าย:{' '}
                <strong className={costEstimate.withinBudget ? 'text-emerald-400' : 'text-amber-400'}>
                  ~${systemHealth?.mode === 'nova-local' ? '0.0000' : costEstimate.totalEstimatedUsd.toFixed(4)}
                </strong>{' '}
                (งบสูงสุด ${costEstimate.budgetLimitUsd.toFixed(2)})
              </span>
            </div>
          </div>

          {showAdvanced && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-4 rounded-xl bg-[#0B0F17] border border-white/10 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">ความยาววิดีโอ</label>
                <select
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white"
                >
                  <option value={18}>18 วินาที (สั้นกระชับ)</option>
                  <option value={30}>30 วินาที (มาตรฐาน)</option>
                  <option value={45}>45 วินาที (เจาะลึก)</option>
                  <option value={60}>60 วินาที (สารคดีเต็มรูปแบบ)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">รูปแบบวิดีโอ</label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white"
                >
                  <option value="Explainer Documentary">Explainer Documentary</option>
                  <option value="Short Viral Reels">Short Viral Reels / TikTok</option>
                  <option value="Educational Story">Educational Story</option>
                  <option value="Product & Tech Showcase">Product & Tech Showcase</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">สไตล์ภาพและแอนิเมชัน</label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white"
                >
                  <option value="Cinematic Motion Graphics">Cinematic Motion Graphics</option>
                  <option value="2D Vector Animation">2D Vector Animation</option>
                  <option value="Minimal Data Motion">Minimal Data Motion</option>
                  <option value="Sci-Fi Space Documentary">Sci-Fi Space Documentary</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">ภาษาหลัก</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'th' | 'en')}
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white"
                >
                  <option value="th">ภาษาไทย (TH)</option>
                  <option value="en">English (EN)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">อัตราส่วนภาพ</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                  className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-white"
                >
                  <option value="16:9">16:9 (YouTube / Landscape)</option>
                  <option value="9:16">9:16 (Shorts / Reels / TikTok)</option>
                  <option value="1:1">1:1 (Square Social)</option>
                </select>
              </div>

              <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center gap-5 pt-2 border-t border-white/10">
                <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoVoice}
                    onChange={(e) => setAutoVoice(e.target.checked)}
                    className="accent-sky-500"
                  />
                  <span>ให้ Voice Agent สร้างเสียงพากย์จริงอัตโนมัติ (Gemini TTS)</span>
                </label>
                <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoRenderMp4}
                    onChange={(e) => setAutoRenderMp4(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Render ไฟล์ MP4 ด้วย FFmpeg อัตโนมัติหลังสร้างเสร็จ</span>
                </label>
              </div>
            </div>
          )}

          {!costEstimate.withinBudget && (
            <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>ค่าใช้จ่ายโดยประมาณเกินงบประมาณที่ตั้งไว้ (${costEstimate.budgetLimitUsd.toFixed(2)}) — ปรับเพิ่มงบได้ที่หน้า Learning & Cost Control</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/40 text-xs text-red-200">
              {errorMsg}
            </div>
          )}
        </form>

        {/* Live Workflow Stepper */}
        {agentSteps.length > 0 && (
          <div className="pt-4 border-t border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-white">ความคืบหน้า NOVA One-Idea Workflow</span>
              {lastRunMeta && (
                <span className="text-emerald-400 tabular-nums">
                  เสร็จสมบูรณ์ใน {(lastRunMeta.elapsedMs / 1000).toFixed(1)} วินาที
                  {lastRunMeta.cacheHit ? ' · ใช้ Cache ประหยัด API' : ''}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
              {agentSteps.map((step) => (
                <div
                  key={step.id}
                  className={`p-3 rounded-lg border text-xs space-y-1 ${
                    step.status === 'running' || step.status === 'retrying'
                      ? 'bg-sky-950/30 border-sky-500/50'
                      : step.status === 'completed'
                      ? 'bg-emerald-950/20 border-emerald-500/30'
                      : step.status === 'failed'
                      ? 'bg-red-950/30 border-red-500/40'
                      : 'bg-[#0B0F17] border-white/10 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-200 truncate">
                      {AGENT_LABELS[step.agent] || step.agent}
                    </span>
                    {step.status === 'running' && <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400 shrink-0" />}
                    {step.status === 'retrying' && <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-400 shrink-0" />}
                    {step.status === 'completed' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    {step.status === 'pending' && <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                  </div>
                  <div className="text-slate-300 leading-snug">{step.label}</div>
                  {step.detail && (
                    <div className="text-[11px] text-slate-400 truncate" title={step.detail}>
                      {step.detail}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ACTIVE RESULT WORKSPACE: PREVIEW + AI EDITOR COMMAND */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7">
          <VideoPreviewPlayer compact />
        </div>

        <div className="xl:col-span-5 bg-[#111827] border border-white/10 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-sky-400 font-medium">โปรเจกต์ที่กำลังเปิดใช้งาน · v{activeProject.version}</span>
              <button
                onClick={() => setRoute('quality_gate')}
                className={`font-medium flex items-center gap-1 ${
                  qualityReport.overallPassed ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Quality Gate {qualityReport.passCount}/{qualityReport.totalChecks}</span>
              </button>
            </div>

            <h2 className="text-lg font-bold text-white leading-snug">{activeProject.title}</h2>
            <p className="text-xs text-slate-400 leading-relaxed">{activeProject.topic}</p>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
              <span>{activeProject.scenes.length} ฉาก</span>
              <span>·</span>
              <span>{getTotalDuration(activeProject.scenes).toFixed(1)} วินาที</span>
              <span>·</span>
              <span>{activeProject.aspectRatio}</span>
              <span>·</span>
              <span>{activeProject.fps} FPS</span>
            </div>

            {activeProject.creativeMeta && (
              <div className="p-3 rounded-lg bg-[#0B0F17] border border-white/10 text-xs space-y-1.5">
                <div className="font-semibold text-slate-200">Story & Creative Intelligence</div>
                <div className="text-slate-400">
                  <strong className="text-slate-300">Hook:</strong> {activeProject.creativeMeta.storyArc.hook}
                </div>
                <div className="text-slate-400">
                  <strong className="text-slate-300">Climax:</strong> {activeProject.creativeMeta.storyArc.climax}
                </div>
                {activeProject.creativeMeta.researchFacts?.length > 0 && (
                  <div className="text-slate-400">
                    <strong className="text-slate-300">หลักฐานอ้างอิง:</strong>{' '}
                    {activeProject.creativeMeta.researchFacts[0].claim} ({activeProject.creativeMeta.researchFacts[0].source})
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-3 border-t border-white/10">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setRoute('renderer')}
                className="flex-1 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5"
              >
                <Film className="w-3.5 h-3.5" />
                <span>Render & Export MP4</span>
              </button>
              <button
                onClick={() => setRoute('animation_studio')}
                className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>แก้ฉาก</span>
              </button>
              <button
                onClick={() => setRoute('ai_code_engine')}
                className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Code</span>
              </button>
              <button
                onClick={() => setRoute('voice_studio')}
                className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium flex items-center gap-1.5"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>เสียงพากย์</span>
              </button>
            </div>

            {/* Quick Learning Feedback */}
            <div className="flex items-center gap-2 pt-1 text-xs">
              <input
                type="text"
                value={feedbackNote}
                onChange={(e) => setFeedbackNote(e.target.value)}
                placeholder="บันทึก Feedback เพื่อช่วย NOVA เรียนรู้สไตล์ของคุณ..."
                className="flex-1 px-2.5 py-1.5 bg-[#0B0F17] border border-white/10 rounded-lg text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  submitProjectFeedback('good', feedbackNote || 'ผลลัพธ์ตรงตามความต้องการ');
                  setFeedbackNote('');
                  setFeedbackSent(true);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-emerald-500/20 text-emerald-300 whitespace-nowrap"
              >
                {feedbackSent ? 'บันทึกแล้ว' : 'ถูกใจผลงาน'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* PART 4: NATURAL LANGUAGE AI EDITOR COMMAND */}
      <AiEditorCommandPanel compact />

      {/* Real Studio Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-white/10 rounded-xl p-4">
          <div className="text-xs text-slate-400">โปรเจกต์ทั้งหมด</div>
          <div className="text-2xl font-bold text-white tabular-nums mt-1">{projects.length}</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-4">
          <div className="text-xs text-slate-400">ผลตรวจ Quality Gate</div>
          <div className="text-2xl font-bold text-white tabular-nums mt-1">
            {qualityReport.passCount}/{qualityReport.totalChecks}
          </div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-4">
          <div className="text-xs text-slate-400">ไฟล์เสียงและสื่อ</div>
          <div className="text-2xl font-bold text-white tabular-nums mt-1">{mediaLibrary.length}</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-4">
          <div className="text-xs text-slate-400">MP4 ที่ส่งออกสำเร็จ</div>
          <div className="text-2xl font-bold text-emerald-400 tabular-nums mt-1">{renderHistory.length}</div>
        </div>
      </div>

      {/* Recent Projects Strip */}
      <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">โปรเจกต์ล่าสุด</h3>
          <button onClick={() => setRoute('projects')} className="text-xs text-sky-400">
            ดูโปรเจกต์และกระดานงานทีม →
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {projects.slice(0, 3).map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setActiveProjectId(p.id);
                setRoute('preview');
              }}
              className="text-left p-3.5 rounded-lg bg-[#0B0F17] border border-white/10 hover:border-sky-400/40 space-y-1"
            >
              <div className="text-sm font-medium text-white truncate">{p.title}</div>
              <div className="text-xs text-slate-400 tabular-nums">
                {p.category} · {p.aspectRatio} · {p.scenes.length} ฉาก
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
