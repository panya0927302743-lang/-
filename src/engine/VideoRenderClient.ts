import type { BrandKit, RenderVerificationReport, StudioProject } from '../types/studio';
import { generateRealSfxWav } from './AudioEngine';
import { getTotalDuration, renderFrameAtTime } from './NovaFrameEngine';

export interface RenderProgress {
  phase: 'initializing' | 'rendering_frames' | 'compiling_ffmpeg' | 'completed' | 'error';
  percent: number;
  message: string;
  currentFrame?: number;
  totalFrames?: number;
}

export async function renderProjectToMp4(params: {
  project: StudioProject;
  brandKit?: BrandKit;
  resolutionPreset: '1080p' | '720p';
  onProgress: (p: RenderProgress) => void;
  signal?: AbortSignal;
}): Promise<RenderVerificationReport> {
  const { project, brandKit, resolutionPreset, onProgress, signal } = params;
  const fps = Math.min(60, Math.max(24, project.fps || 30));
  const totalDurationSec = getTotalDuration(project.scenes);
  const totalFrames = Math.max(1, Math.round(totalDurationSec * fps));

  let width = 1920;
  let height = 1080;
  if (project.aspectRatio === '9:16') {
    width = resolutionPreset === '1080p' ? 1080 : 720;
    height = resolutionPreset === '1080p' ? 1920 : 1280;
  } else if (project.aspectRatio === '1:1') {
    width = resolutionPreset === '1080p' ? 1080 : 720;
    height = resolutionPreset === '1080p' ? 1080 : 720;
  } else {
    width = resolutionPreset === '1080p' ? 1920 : 1280;
    height = resolutionPreset === '1080p' ? 1080 : 720;
  }

  onProgress({
    phase: 'initializing',
    percent: 2,
    message: `กำลังเตรียม Render Job (${width}×${height} @ ${fps} FPS, ${totalFrames} เฟรม)...`,
  });

  const startRes = await fetch('/api/render/start', { method: 'POST', signal });
  const startData = await startRes.json();
  if (!startRes.ok || !startData.ok) {
    throw new Error(startData.error || 'ไม่สามารถเริ่ม Render Job ได้');
  }
  const jobId: string = startData.jobId;

  // Prepare offscreen canvas
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับ Canvas 2D Context');
  }

  // Deterministic Frame Capture in Batches
  const BATCH_SIZE = 12;
  let batch: Array<{ index: number; data: string }> = [];

  for (let i = 0; i < totalFrames; i++) {
    if (signal?.aborted) {
      throw new Error('ยกเลิกการ Render วิดีโอแล้ว');
    }
    const t = i / fps;
    renderFrameAtTime(ctx, project, t, width, height, brandKit);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    batch.push({ index: i, data: dataUrl });

    if (batch.length >= BATCH_SIZE || i === totalFrames - 1) {
      const uploadRes = await fetch('/api/render/frames', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, frames: batch }),
        signal,
      });
      if (!uploadRes.ok) {
        const err = await uploadRes.json().catch(() => ({}));
        throw new Error(err.error || 'ส่งข้อมูลเฟรมไปยังเซิร์ฟเวอร์ไม่สำเร็จ');
      }
      batch = [];
      const pct = Math.min(82, Math.round(5 + ((i + 1) / totalFrames) * 77));
      onProgress({
        phase: 'rendering_frames',
        percent: pct,
        currentFrame: i + 1,
        totalFrames,
        message: `กำลังเรนเดอร์และส่งเฟรม ${i + 1} / ${totalFrames}`,
      });
      // Yield to UI event loop so progress bar stays responsive
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  // Collect audio tracks & subtitles
  onProgress({
    phase: 'compiling_ffmpeg',
    percent: 86,
    message: 'กำลังรวมเสียงพากย์ เสียงประกอบ และคำบรรยายด้วย FFmpeg (H.264 / AAC)...',
  });

  const voiceTrackMuted = project.tracks.find((t) => t.type === 'voice')?.muted ?? false;
  const audioTrackMuted = project.tracks.find((t) => t.type === 'audio')?.muted ?? false;
  const voiceTrackVol = project.tracks.find((t) => t.type === 'voice')?.volume ?? 1;
  const audioTrackVol = project.tracks.find((t) => t.type === 'audio')?.volume ?? 0.35;

  const audioTracks: Array<{ filename: string; startTimeSec: number; volume: number; speed: number }> = [];
  const subtitles: Array<{ startSec: number; endSec: number; text: string }> = [];

  let cursor = 0;
  for (const scene of project.scenes) {
    const start = cursor;
    const dur = Math.max(0.5, scene.duration);
    cursor += dur;

    if (scene.subtitle.enabled && scene.subtitle.text.trim()) {
      subtitles.push({ startSec: start, endSec: cursor, text: scene.subtitle.text.trim() });
    }

    if (!voiceTrackMuted && scene.audio.voiceUrl) {
      const fname = scene.audio.voiceUrl.split('/').pop();
      if (fname) {
        audioTracks.push({
          filename: fname,
          startTimeSec: start,
          volume: (scene.audio.voiceVolume ?? 1) * voiceTrackVol,
          speed: scene.audio.voiceSpeed || 1,
        });
      }
    }

    if (!audioTrackMuted && scene.audio.sfxType && scene.audio.sfxType !== 'none') {
      let sfxUrl = scene.audio.sfxUrl;
      if (!sfxUrl) {
        const sfxRes = await generateRealSfxWav(scene.audio.sfxType, Math.min(dur, 6));
        sfxUrl = sfxRes.url;
      }
      const fname = sfxUrl.split('/').pop();
      if (fname) {
        audioTracks.push({
          filename: fname,
          startTimeSec: start,
          volume: (scene.audio.sfxVolume ?? 0.25) * audioTrackVol,
          speed: 1,
        });
      }
    }
  }

  const compileRes = await fetch('/api/render/compile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jobId,
      fps,
      width,
      height,
      totalDurationSec,
      audioTracks,
      subtitles,
    }),
    signal,
  });

  const compileData = await compileRes.json();
  if (!compileRes.ok || !compileData.ok) {
    throw new Error(compileData.error || 'FFmpeg compile failed');
  }

  onProgress({
    phase: 'completed',
    percent: 100,
    message: 'ส่งออกวิดีโอ MP4 และตรวจสอบด้วย ffprobe สำเร็จ',
  });

  return compileData.report as RenderVerificationReport;
}
