import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  History,
  Loader2,
  Redo2,
  RotateCcw,
  Send,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import {
  applyNaturalEditOperations,
  runQualityGateInspection,
} from '../engine/AgentOrchestrator';
import { GeminiTTSAdapter } from '../engine/AudioEngine';
import { getTotalDuration } from '../engine/NovaFrameEngine';
import type { NaturalEditPlan, StudioProject } from '../types/studio';

const QUICK_COMMANDS = [
  'ทำวิดีโอให้ Cinematic มากขึ้น',
  'เปลี่ยนเสียงพากย์เป็นเสียงที่เป็นธรรมชาติ',
  'ทำ Hook ใหม่ให้น่าสนใจขึ้นในฉากแรก',
  'เพิ่มฉากแอนิเมชันสรุปข้อมูลท้ายเรื่อง',
  'เปลี่ยนภาพพื้นหลังในฉากที่ 3 เป็นแบบ Prism Light',
  'ทำให้วิดีโอสั้นลงเหลือ 30 วินาที',
  'ปรับจังหวะการเล่าเรื่องให้กระชับขึ้น',
  'ทำ Subtitle ให้อ่านง่ายขึ้นทุกฉาก',
  'เปลี่ยนสไตล์เป็น 2D Animation',
  'แปลเป็นภาษาอังกฤษทั้งหมด',
];

interface PendingDiff {
  command: string;
  plan: NaturalEditPlan;
  beforeProject: StudioProject;
  afterProject: StudioProject;
  affectedSceneIndexes: number[];
  voiceRegenCount: number;
  beforePass: string;
  afterPass: string;
}

export function AiEditorCommandPanel({ compact = false }: { compact?: boolean }) {
  const {
    activeProject,
    versionHistory,
    canUndo,
    canRedo,
    undoProject,
    redoProject,
    commitProjectVersion,
    restoreSnapshot,
    updateLearningProfile,
    recordLearningEvent,
    renderHistory,
    setActiveSceneId,
    setCurrentTime,
    setIsPlaying,
  } = useStudio();

  const [command, setCommand] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingDiff, setPendingDiff] = useState<PendingDiff | null>(null);
  const [showHistory, setShowHistory] = useState(!compact);

  const handleRunCommand = async (cmdText?: string) => {
    const activeCmd = (cmdText ?? command).trim();
    if (!activeCmd || isProcessing) return;

    setIsProcessing(true);
    setErrorMsg(null);
    setStatusMsg('AI Editor กำลังวิเคราะห์คำสั่งและระบุฉากที่ได้รับผลกระทบ...');

    try {
      const summary = {
        title: activeProject.title,
        aspectRatio: activeProject.aspectRatio,
        totalDurationSec: getTotalDuration(activeProject.scenes),
        scenes: activeProject.scenes.map((s, idx) => ({
          index: idx,
          title: s.title,
          duration: s.duration,
          visualTypes: s.elements.map((e) => e.type),
          backgroundType: s.background.type,
          colorGrade: s.effects.colorGrade,
          voiceName: s.audio.voiceName,
          voiceSpeed: s.audio.voiceSpeed,
          voiceText: s.audio.voiceText,
          subtitleText: s.subtitle.text,
        })),
      };

      const res = await fetch('/api/agent/editor-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: activeCmd, projectSummary: summary }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'AI Editor Command failed');

      const plan = data.plan as NaturalEditPlan & { operations?: Array<Record<string, unknown>> };
      const { nextProject, affectedSceneIndexes, voiceRegenIndexes } = applyNaturalEditOperations(
        activeProject,
        plan
      );

      let voiceRegenCount = 0;
      const hadExistingVoice = activeProject.scenes.some((s) => Boolean(s.audio.voiceUrl));
      if (voiceRegenIndexes.length > 0 && (hadExistingVoice || plan.needsVoiceRegen)) {
        setStatusMsg(`กำลังสร้างเสียงพากย์ใหม่เฉพาะฉากที่เปลี่ยน (${voiceRegenIndexes.length} ฉาก)...`);
        for (const idx of voiceRegenIndexes) {
          const sc = nextProject.scenes[idx];
          if (!sc || !sc.audio.voiceText.trim()) continue;
          try {
            const voiceRes = await GeminiTTSAdapter.generateSpeech({
              text: sc.audio.voiceText,
              voiceName: sc.audio.voiceName,
              style: sc.audio.voiceStyle,
            });
            sc.audio.voiceUrl = voiceRes.url;
            sc.audio.voiceDuration = voiceRes.durationSec;
            sc.audio.voiceSource = 'gemini_tts';
            voiceRegenCount++;
          } catch {
            // Keep existing or continue cleanly
          }
        }
      }

      const beforeQ = runQualityGateInspection(activeProject, renderHistory[0] || null);
      const afterQ = runQualityGateInspection(nextProject, renderHistory[0] || null);

      setIsPlaying(false);
      setPendingDiff({
        command: activeCmd,
        plan: {
          command: activeCmd,
          affectedParts: plan.affectedParts || [],
          affectedSceneIndexes,
          explanation: plan.explanation || 'ปรับปรุงโปรเจกต์ตามคำสั่งแล้ว',
          needsVoiceRegen: Boolean(plan.needsVoiceRegen),
          needsPartialRender: Boolean(plan.needsPartialRender),
          actions: Array.isArray(plan.operations)
            ? plan.operations.map((o) => ({
                type: String(o.type || ''),
                targetSceneIndex: typeof o.targetSceneIndex === 'number' ? o.targetSceneIndex : undefined,
                summary: String(o.summary || o.type || 'Edit'),
              }))
            : [],
        },
        beforeProject: structuredClone(activeProject),
        afterProject: nextProject,
        affectedSceneIndexes,
        voiceRegenCount,
        beforePass: `${beforeQ.passCount}/${beforeQ.totalChecks}`,
        afterPass: `${afterQ.passCount}/${afterQ.totalChecks}`,
      });

      // Apply preview immediately so user sees the result in Canvas right away
      commitProjectVersion(nextProject, plan.explanation || activeCmd, activeCmd);
      if (affectedSceneIndexes.length > 0) {
        const firstAffected = nextProject.scenes[affectedSceneIndexes[0]];
        if (firstAffected) {
          setActiveSceneId(firstAffected.id);
          let cursor = 0;
          for (let i = 0; i < affectedSceneIndexes[0]; i++) {
            cursor += nextProject.scenes[i].duration;
          }
          setCurrentTime(cursor + 0.4);
        }
      }

      setCommand('');
      setStatusMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถตีความคำสั่งแก้ไขได้');
      setStatusMsg(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAcceptChange = () => {
    if (!pendingDiff) return;
    const firstScene = pendingDiff.afterProject.scenes[0];
    updateLearningProfile((prev) => ({
      ...prev,
      acceptedCommandsCount: prev.acceptedCommandsCount + 1,
      preferredVoice: firstScene?.audio.voiceName || prev.preferredVoice,
      preferredColorGrade: firstScene?.effects.colorGrade || prev.preferredColorGrade,
    }));
    recordLearningEvent(
      1,
      'ยอมรับคำสั่งแก้ไข AI Editor',
      `"${pendingDiff.command}" (กระทบ ${pendingDiff.affectedSceneIndexes.length} ฉาก)`
    );
    setPendingDiff(null);
  };

  const handleRevertChange = () => {
    if (!pendingDiff) return;
    undoProject();
    updateLearningProfile((prev) => ({
      ...prev,
      revertedCommandsCount: prev.revertedCommandsCount + 1,
    }));
    recordLearningEvent(1, 'ย้อนกลับคำสั่งแก้ไข', `"${pendingDiff.command}"`);
    setPendingDiff(null);
  };

  const projectSnapshots = versionHistory.filter((v) => v.project.id === activeProject.id);

  return (
    <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-400" />
            <span>AI Editor Command — สั่งแก้ไขด้วยภาษาธรรมชาติ</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            AI จะแก้ไขเฉพาะฉากและองค์ประกอบที่เกี่ยวข้อง พร้อมตรวจสอบผล Before / After และ Undo ได้ทุกขั้นตอน
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={undoProject}
            disabled={!canUndo}
            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-35 text-xs text-slate-200 flex items-center gap-1"
            title="ย้อนกลับ (Undo)"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            onClick={redoProject}
            disabled={!canRedo}
            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-35 text-xs text-slate-200 flex items-center gap-1"
            title="ทำซ้ำ (Redo)"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>Redo</span>
          </button>
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-200 flex items-center gap-1"
          >
            <History className="w-3.5 h-3.5" />
            <span>เวอร์ชัน ({projectSnapshots.length})</span>
          </button>
        </div>
      </div>

      {/* Natural Language Command Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleRunCommand();
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <input
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          disabled={isProcessing}
          placeholder='พิมพ์คำสั่ง เช่น "ทำวิดีโอให้ Cinematic มากขึ้น" หรือ "เปลี่ยนเสียงพากย์เป็นเสียงที่เป็นธรรมชาติ"'
          className="flex-1 px-3.5 py-2.5 bg-[#0B0F17] border border-white/15 focus:border-sky-500 rounded-lg text-sm text-white outline-none"
        />
        <button
          type="submit"
          disabled={isProcessing || !command.trim()}
          className="px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
        >
          {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>สั่งแก้ไขด้วย AI</span>
        </button>
      </form>

      {/* Quick Command Suggestions */}
      <div className="flex flex-wrap gap-1.5">
        {(compact ? QUICK_COMMANDS.slice(0, 6) : QUICK_COMMANDS).map((q) => (
          <button
            key={q}
            type="button"
            disabled={isProcessing}
            onClick={() => {
              setCommand(q);
              handleRunCommand(q);
            }}
            className="px-2.5 py-1 rounded-md bg-[#0B0F17] border border-white/10 hover:border-sky-400/50 text-[11px] text-slate-300 hover:text-white transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-sky-950/30 border border-sky-500/30 text-xs text-sky-200 flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/40 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {/* Before / After Diff Confirmation Card */}
      {pendingDiff && (
        <div className="p-4 rounded-xl bg-[#0B0F17] border border-sky-500/40 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-sky-300">
              ผลลัพธ์ Before / After · &ldquo;{pendingDiff.command}&rdquo;
            </div>
            <div className="text-xs text-slate-400 tabular-nums">
              Quality Gate: {pendingDiff.beforePass} <ArrowRight className="w-3 h-3 inline mx-1" />{' '}
              <span className="text-emerald-400 font-semibold">{pendingDiff.afterPass}</span>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{pendingDiff.plan.explanation}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-white/5 space-y-1">
              <div className="text-slate-400 font-medium">ก่อนแก้ไข (v{pendingDiff.beforeProject.version})</div>
              <div className="text-slate-300 tabular-nums">
                {pendingDiff.beforeProject.scenes.length} ฉาก ·{' '}
                {getTotalDuration(pendingDiff.beforeProject.scenes).toFixed(1)}s · สี{' '}
                {pendingDiff.beforeProject.scenes[0]?.effects.colorGrade}
              </div>
              <div className="text-slate-400 truncate">
                เสียง: {pendingDiff.beforeProject.scenes[0]?.audio.voiceName} ·{' '}
                {pendingDiff.beforeProject.scenes[0]?.subtitle.text}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-500/30 space-y-1">
              <div className="text-emerald-300 font-medium">หลังแก้ไข (v{pendingDiff.afterProject.version})</div>
              <div className="text-white tabular-nums">
                {pendingDiff.afterProject.scenes.length} ฉาก ·{' '}
                {getTotalDuration(pendingDiff.afterProject.scenes).toFixed(1)}s · สี{' '}
                {pendingDiff.afterProject.scenes[0]?.effects.colorGrade}
              </div>
              <div className="text-slate-300 truncate">
                เสียง: {pendingDiff.afterProject.scenes[0]?.audio.voiceName}
                {pendingDiff.voiceRegenCount > 0 ? ` (สร้างเสียงใหม่ ${pendingDiff.voiceRegenCount} ฉาก)` : ''} ·{' '}
                {pendingDiff.afterProject.scenes[0]?.subtitle.text}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="text-[11px] text-slate-400">
              ส่วนที่แก้ไข: {pendingDiff.plan.affectedParts.join(', ') || 'ฉากที่ระบุ'}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleRevertChange}
                className="px-3.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ย้อนกลับ</span>
              </button>
              <button
                onClick={handleAcceptChange}
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>ยอมรับการแก้ไข</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version History Drawer */}
      {showHistory && projectSnapshots.length > 0 && (
        <div className="pt-2 border-t border-white/10 space-y-2">
          <div className="text-xs font-medium text-slate-400">
            Version History ของโปรเจกต์นี้ ({projectSnapshots.length})
          </div>
          <div className="space-y-1.5 max-h-44 overflow-y-auto">
            {projectSnapshots.map((snap) => (
              <div
                key={snap.id}
                className="px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="text-slate-200 font-medium truncate">
                    v{snap.version} · {snap.summary}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {new Date(snap.timestamp).toLocaleTimeString('th-TH')}
                  </div>
                </div>
                <button
                  onClick={() => restoreSnapshot(snap.id)}
                  className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-sky-300 text-[11px] whitespace-nowrap shrink-0"
                >
                  ย้อนใช้เวอร์ชันนี้
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
