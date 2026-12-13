import React, { useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileArchive,
  Film,
  Loader2,
  Play,
  Square,
  Subtitles,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { getTotalDuration } from '../engine/NovaFrameEngine';
import { renderProjectToMp4, type RenderProgress } from '../engine/VideoRenderClient';
import type { AspectRatio, RenderVerificationReport } from '../types/studio';

export function RenderExportView({ initialTab = 'renderer' }: { initialTab?: 'renderer' | 'export_center' }) {
  const {
    activeProject,
    activeBrandKit,
    updateActiveProject,
    renderHistory,
    addRenderReport,
    systemHealth,
    setRoute,
  } = useStudio();

  const [tab, setTab] = useState(initialTab);
  const [resolutionPreset, setResolutionPreset] = useState<'1080p' | '720p'>('720p');
  const [isRendering, setIsRendering] = useState(false);
  const [progress, setProgress] = useState<RenderProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestReport, setLatestReport] = useState<RenderVerificationReport | null>(
    renderHistory[0] || null
  );
  const abortRef = useRef<AbortController | null>(null);

  const totalDur = getTotalDuration(activeProject.scenes);
  const voicedCount = activeProject.scenes.filter((s) => Boolean(s.audio.voiceUrl)).length;

  const handleStartRender = async () => {
    setErrorMsg(null);
    setIsRendering(true);
    const controller = new AbortController();
    abortRef.current = controller;

    updateActiveProject((p) => ({ ...p, renderStatus: 'rendering' }));

    try {
      const report = await renderProjectToMp4({
        project: activeProject,
        brandKit: activeBrandKit,
        resolutionPreset,
        onProgress: (p) => setProgress(p),
        signal: controller.signal,
      });
      setLatestReport(report);
      addRenderReport(report);
      updateActiveProject((p) => ({
        ...p,
        renderStatus: 'completed',
        lastRenderUrl: report.mp4Url,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเรนเดอร์';
      setErrorMsg(msg);
      updateActiveProject((p) => ({ ...p, renderStatus: 'error' }));
    } finally {
      setIsRendering(false);
      abortRef.current = null;
    }
  };

  const handleDownloadProjectZip = async () => {
    const zip = new JSZip();
    zip.file('project.json', JSON.stringify(activeProject, null, 2));
    zip.file('brand-kit.json', JSON.stringify(activeBrandKit, null, 2));

    let cursor = 0;
    const srt = activeProject.scenes
      .map((s, i) => {
        const start = cursor;
        const end = cursor + s.duration;
        cursor = end;
        const fmt = (sec: number) => {
          const h = Math.floor(sec / 3600);
          const m = Math.floor((sec % 3600) / 60);
          const secInt = Math.floor(sec % 60);
          const ms = Math.round((sec - Math.floor(sec)) * 1000);
          return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(secInt).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
        };
        return `${i + 1}\n${fmt(start)} --> ${fmt(end)}\n${s.subtitle.text}\n`;
      })
      .join('\n');
    zip.file('subtitles.srt', srt);

    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.id}-bundle.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const triggerBlobDownload = async (url: string, filename: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('ไม่พบไฟล์สำหรับดาวน์โหลด (กรุณา Render ใหม่อีกครั้ง)');
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ดาวน์โหลดไฟล์ไม่สำเร็จ');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-[#111827] border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Video Renderer & Export Center (FFmpeg MP4)</h2>
          <p className="text-xs text-slate-400">
            เรนเดอร์เฟรมแอนิเมชันจริงทีละเฟรม แล้วรวมเสียงพากย์ เสียงประกอบ และคำบรรยายเป็นไฟล์ .mp4 ด้วย FFmpeg + ตรวจสอบด้วย ffprobe
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-white/10">
          <button
            onClick={() => setTab('renderer')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${
              tab === 'renderer' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Video Renderer
          </button>
          <button
            onClick={() => setTab('export_center')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${
              tab === 'export_center' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            ประวัติส่งออก ({renderHistory.length})
          </button>
        </div>
      </div>

      {tab === 'renderer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Render Configuration */}
          <div className="lg:col-span-5 bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white">ตั้งค่าการส่งออกวิดีโอ MP4 จริง</h3>

            <div className="p-3 rounded-lg bg-[#0B0F17] border border-white/10 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">โปรเจกต์:</span>
                <span className="text-white font-medium truncate max-w-[200px]">{activeProject.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">จำนวนฉาก / ความยาว:</span>
                <span className="text-white font-mono tabular-nums">
                  {activeProject.scenes.length} ฉาก · {totalDur.toFixed(1)}s
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">เสียงพากย์ที่พร้อมใช้งาน:</span>
                <span className={voicedCount > 0 ? 'text-emerald-400 font-mono' : 'text-amber-400 font-mono'}>
                  {voicedCount} / {activeProject.scenes.length} ฉาก
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">FFmpeg Engine:</span>
                <span className={systemHealth?.ffmpegAvailable ? 'text-emerald-400' : 'text-red-400'}>
                  {systemHealth?.ffmpegAvailable ? 'พร้อมใช้งาน (libx264 + AAC)' : 'กำลังตรวจสอบ...'}
                </span>
              </div>
            </div>

            {voicedCount === 0 && (
              <div className="p-3 rounded-lg bg-amber-950/30 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  ยังไม่มีไฟล์เสียงพากย์ในฉาก — คุณสามารถ{' '}
                  <button
                    onClick={() => setRoute('voice_studio')}
                    className="underline font-semibold text-amber-100"
                  >
                    ไปที่ Voice Studio เพื่อสร้างเสียงพากย์ไทยหรือนำเข้าไฟล์เสียง
                  </button>{' '}
                  ก่อนส่งออก MP4 ได้
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">ความละเอียด</label>
                <select
                  value={resolutionPreset}
                  onChange={(e) => setResolutionPreset(e.target.value as '1080p' | '720p')}
                  className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-white"
                >
                  <option value="720p">HD 720p (เรนเดอร์เร็ว)</option>
                  <option value="1080p">Full HD 1080p (1920×1080 / 1080×1920)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">สัดส่วนวิดีโอ</label>
                <select
                  value={activeProject.aspectRatio}
                  onChange={(e) =>
                    updateActiveProject((p) => ({
                      ...p,
                      aspectRatio: e.target.value as AspectRatio,
                    }))
                  }
                  className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-white"
                >
                  <option value="16:9">16:9 (Landscape)</option>
                  <option value="9:16">9:16 (Shorts / Reels)</option>
                  <option value="1:1">1:1 (Square)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {!isRendering ? (
                <button
                  disabled={systemHealth !== null && !systemHealth.ffmpegAvailable}
                  onClick={handleStartRender}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2"
                >
                  <Film className="w-4 h-4" />
                  <span>เริ่ม Render และ Export MP4 จริง</span>
                </button>
              ) : (
                <button
                  onClick={() => abortRef.current?.abort()}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-red-500 hover:bg-red-400 text-white font-semibold text-xs flex items-center justify-center gap-2"
                >
                  <Square className="w-4 h-4" />
                  <span>ยกเลิกการ Render</span>
                </button>
              )}

              <button
                onClick={handleDownloadProjectZip}
                className="px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium flex items-center gap-1.5"
              >
                <FileArchive className="w-4 h-4" />
                <span>ZIP โปรเจกต์</span>
              </button>
            </div>

            {progress && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    {isRendering && <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />}
                    <span>{progress.message}</span>
                  </span>
                  <span className="font-mono text-sky-400 tabular-nums">{progress.percent}%</span>
                </div>
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-sky-500 transition-all duration-200"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/40 text-xs text-red-200">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Verified MP4 Output Player */}
          <div className="lg:col-span-7 bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white">ผลลัพธ์วิดีโอ MP4 ที่ผ่านการตรวจสอบ</h3>

            {latestReport ? (
              <div className="space-y-4">
                <video
                  controls
                  src={`/api/render/stream/${latestReport.jobId}`}
                  className="w-full max-h-[380px] rounded-lg bg-black border border-white/10"
                />

                <div className="p-3.5 rounded-lg bg-emerald-950/20 border border-emerald-500/30 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <div className="text-slate-400">Codec</div>
                    <div className="text-emerald-300 font-mono">
                      {latestReport.videoCodec} / {latestReport.audioCodec || 'none'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">ความละเอียด</div>
                    <div className="text-white font-mono tabular-nums">
                      {latestReport.width}×{latestReport.height} @ {latestReport.fps}fps
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">ความยาวจริง</div>
                    <div className="text-white font-mono tabular-nums">
                      {latestReport.durationSec.toFixed(2)}s
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">ขนาดไฟล์ MP4</div>
                    <div className="text-white font-mono tabular-nums">
                      {(latestReport.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      triggerBlobDownload(latestReport.mp4Url, `nova-${latestReport.jobId}.mp4`)
                    }
                    className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>ดาวน์โหลด MP4 ({(latestReport.fileSizeBytes / 1024).toFixed(0)} KB)</span>
                  </button>
                  {latestReport.srtUrl && (
                    <button
                      onClick={() =>
                        triggerBlobDownload(latestReport.srtUrl!, `nova-${latestReport.jobId}.srt`)
                      }
                      className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium flex items-center gap-1.5"
                    >
                      <Subtitles className="w-4 h-4" />
                      <span>ดาวน์โหลดไฟล์คำบรรยาย (.srt)</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-64 border border-dashed border-white/10 rounded-lg flex flex-col items-center justify-center text-center p-6 space-y-2">
                <Play className="w-8 h-8 text-slate-600" />
                <div className="text-sm text-slate-300 font-medium">ยังไม่มีวิดีโอ MP4 ที่ส่งออกในเซสชันนี้</div>
                <p className="text-xs text-slate-500 max-w-md">
                  กดปุ่ม "เริ่ม Render และ Export MP4 จริง" ด้านซ้าย เพื่อให้ระบบจับภาพทุกเฟรมจาก NOVA Frame Engine และรวมเสียงด้วย FFmpeg
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'export_center' && (
        <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-white">ประวัติการส่งออก MP4 ({renderHistory.length})</h3>
          {renderHistory.length === 0 ? (
            <div className="text-sm text-slate-400 py-8 text-center">ยังไม่มีประวัติการ Render</div>
          ) : (
            <div className="space-y-3">
              {renderHistory.map((item) => (
                <div
                  key={item.jobId}
                  className="p-4 rounded-lg bg-[#0B0F17] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-medium text-white">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>{item.jobId}</span>
                    </div>
                    <div className="text-xs text-slate-400 font-mono tabular-nums">
                      {item.width}×{item.height} · {item.fps} FPS · {item.durationSec.toFixed(1)}s ·{' '}
                      {(item.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => triggerBlobDownload(item.mp4Url, `nova-${item.jobId}.mp4`)}
                      className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-semibold text-xs flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> MP4
                    </button>
                    {item.srtUrl && (
                      <button
                        onClick={() => triggerBlobDownload(item.srtUrl!, `nova-${item.jobId}.srt`)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 text-slate-200 text-xs"
                      >
                        SRT
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
