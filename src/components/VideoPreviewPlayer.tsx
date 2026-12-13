import React, { useEffect, useRef } from 'react';
import { Download, Film, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { TimelineAudioSynchronizer } from '../engine/AudioEngine';
import {
  getResolutionForAspect,
  getTotalDuration,
  renderFrameAtTime,
} from '../engine/NovaFrameEngine';
import type { AspectRatio } from '../types/studio';

function formatTimecode(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec - Math.floor(sec)) * 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function VideoPreviewPlayer({ compact = false }: { compact?: boolean }) {
  const {
    activeProject,
    activeBrandKit,
    currentTime,
    setCurrentTime,
    isPlaying,
    setIsPlaying,
    updateActiveProject,
    setActiveSceneId,
    setRoute,
  } = useStudio();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioSyncRef = useRef<TimelineAudioSynchronizer | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);
  const currentTimeRef = useRef<number>(currentTime);

  currentTimeRef.current = currentTime;

  const totalDuration = getTotalDuration(activeProject.scenes);
  const { width, height } = getResolutionForAspect(activeProject.aspectRatio, 'preview');

  useEffect(() => {
    if (!audioSyncRef.current) {
      audioSyncRef.current = new TimelineAudioSynchronizer();
    }
    return () => {
      audioSyncRef.current?.stopAll();
    };
  }, []);

  // Draw current frame whenever time/project/brandKit changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderFrameAtTime(ctx, activeProject, currentTime, width, height, activeBrandKit);
    audioSyncRef.current?.syncAtTime(activeProject, currentTime, isPlaying);

    // Highlight active scene in editor
    let cursor = 0;
    for (const s of activeProject.scenes) {
      if (currentTime >= cursor && currentTime < cursor + s.duration) {
        setActiveSceneId(s.id);
        break;
      }
      cursor += s.duration;
    }
  }, [activeProject, activeBrandKit, currentTime, width, height, isPlaying, setActiveSceneId]);

  // 30 FPS playback loop
  useEffect(() => {
    if (!isPlaying) {
      audioSyncRef.current?.stopAll();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    lastFrameTsRef.current = performance.now();
    const fps = activeProject.fps || 30;
    const stepMs = 1000 / fps;
    let accum = 0;

    const tick = (now: number) => {
      const dt = now - lastFrameTsRef.current;
      lastFrameTsRef.current = now;
      accum += dt;

      if (accum >= stepMs) {
        const next = currentTimeRef.current + accum / 1000;
        accum = 0;
        if (next >= totalDuration) {
          setCurrentTime(0);
          setIsPlaying(false);
          audioSyncRef.current?.stopAll();
          return;
        }
        setCurrentTime(next);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, activeProject.fps, totalDuration, setCurrentTime, setIsPlaying]);

  const handleSaveFramePng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeProject.id}-frame-${currentTime.toFixed(1)}s.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  };

  const ratios: AspectRatio[] = ['16:9', '9:16', '1:1'];

  return (
    <div className="bg-[#111827] border border-white/10 rounded-xl overflow-hidden flex flex-col">
      {/* Top Bar */}
      <div className="px-4 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#0F172A]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-semibold text-slate-200 truncate">
            {activeProject.title}
          </span>
          <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
            {width * (activeProject.aspectRatio === '9:16' ? 2 : activeProject.aspectRatio === '1:1' ? 1.5 : 2)}×
            {height * (activeProject.aspectRatio === '9:16' ? 2 : activeProject.aspectRatio === '1:1' ? 1.5 : 2)} ·{' '}
            {activeProject.fps} FPS
          </span>
        </div>

        <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-white/10">
          {ratios.map((r) => (
            <button
              key={r}
              onClick={() => updateActiveProject((p) => ({ ...p, aspectRatio: r }))}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeProject.aspectRatio === r
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        className={`relative bg-[#050810] flex items-center justify-center p-4 ${
          compact ? 'min-h-[240px] max-h-[380px]' : 'min-h-[320px] max-h-[540px]'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          className={`max-w-full rounded-lg shadow-2xl border border-white/10 object-contain ${
            compact ? 'max-h-[340px]' : 'max-h-[500px]'
          }`}
          style={{
            aspectRatio: `${width} / ${height}`,
          }}
        />
      </div>

      {/* Scrub & Transport Controls */}
      <div className="px-4 py-3 border-t border-white/10 bg-[#0F172A] space-y-2.5">
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-sky-400 tabular-nums w-16 shrink-0">
            {formatTimecode(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(0.1, totalDuration)}
            step={1 / (activeProject.fps || 30)}
            value={currentTime}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentTime(Number(e.target.value));
            }}
            className="w-full accent-sky-500 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
            aria-label="เลื่อนตำแหน่งเวลา"
          />
          <span className="text-xs font-mono text-slate-400 tabular-nums w-16 text-right shrink-0">
            {formatTimecode(totalDuration)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                setIsPlaying(false);
                setCurrentTime(0);
              }}
              className="p-2 rounded-lg text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
              title="กลับไปจุดเริ่มต้น"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setIsPlaying(false);
                setCurrentTime(Math.max(0, currentTime - 1));
              }}
              className="p-2 rounded-lg text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
              title="ถอยหลัง 1 วินาที"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isPlaying ? 'หยุดเล่น' : 'เล่น Preview'}</span>
            </button>
            <button
              onClick={() => {
                setIsPlaying(false);
                setCurrentTime(Math.min(totalDuration, currentTime + 1));
              }}
              className="p-2 rounded-lg text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
              title="เดินหน้า 1 วินาที"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSaveFramePng}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
              title="บันทึกภาพเฟรมนี้เป็น PNG"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ภาพเฟรม PNG</span>
            </button>
            <button
              onClick={() => setRoute('renderer')}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/30 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Film className="w-3.5 h-3.5" />
              <span>ส่งออก MP4</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
