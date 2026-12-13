import type { SceneAudioRef, StudioProject } from '../types/studio';

export interface GeneratedAudioResult {
  url: string;
  filename: string;
  durationSec: number;
  sizeBytes: number;
  provider: string;
}

export interface TTSProviderAdapter {
  id: string;
  label: string;
  generateSpeech(params: {
    text: string;
    voiceName: SceneAudioRef['voiceName'];
    style?: string;
    useDesignModel?: boolean;
  }): Promise<GeneratedAudioResult>;
}

export const GeminiTTSAdapter: TTSProviderAdapter = {
  id: 'gemini_tts',
  label: 'Gemini 3.8 Speech Engine',
  async generateSpeech(params) {
    const res = await fetch('/api/audio/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'ไม่สามารถสร้างเสียงพากย์จาก Gemini TTS ได้');
    }
    return {
      url: data.url,
      filename: data.filename,
      durationSec: data.durationSec,
      sizeBytes: data.sizeBytes,
      provider: data.provider,
    };
  },
};

export async function uploadUserAudioFile(file: File): Promise<GeneratedAudioResult> {
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์เสียงได้'));
    reader.readAsDataURL(file);
  });

  const res = await fetch('/api/audio/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: file.name, base64Data }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'อัปโหลดไฟล์เสียงไม่สำเร็จ');
  }
  return {
    url: data.url,
    filename: data.filename,
    durationSec: data.durationSec,
    sizeBytes: data.sizeBytes,
    provider: 'user_upload',
  };
}

export async function generateRealSfxWav(
  type: 'ocean_ambience' | 'whoosh' | 'chime' | 'riser' | 'documentary_pad',
  durationSec = 4
): Promise<GeneratedAudioResult> {
  const res = await fetch('/api/audio/sfx', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, durationSec }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'สร้างเสียงประกอบไม่สำเร็จ');
  }
  return {
    url: data.url,
    filename: data.filename,
    durationSec: data.durationSec,
    sizeBytes: data.sizeBytes,
    provider: 'pcm_sfx_synthesizer',
  };
}

/**
 * Synchronizes HTMLAudioElement clips against timeline playhead during preview playback.
 */
export class TimelineAudioSynchronizer {
  private activeEls = new Map<string, HTMLAudioElement>();
  private lastSceneId: string | null = null;

  stopAll() {
    for (const el of this.activeEls.values()) {
      el.pause();
      el.currentTime = 0;
    }
    this.activeEls.clear();
    this.lastSceneId = null;
  }

  syncAtTime(project: StudioProject, globalTime: number, isPlaying: boolean) {
    if (!isPlaying) {
      this.stopAll();
      return;
    }

    const voiceTrackMuted = project.tracks.find((t) => t.type === 'voice')?.muted ?? false;
    const audioTrackMuted = project.tracks.find((t) => t.type === 'audio')?.muted ?? false;
    const voiceTrackVol = project.tracks.find((t) => t.type === 'voice')?.volume ?? 1;
    const audioTrackVol = project.tracks.find((t) => t.type === 'audio')?.volume ?? 0.35;

    let cursor = 0;
    for (const scene of project.scenes) {
      const start = cursor;
      const end = cursor + Math.max(0.5, scene.duration);
      cursor = end;

      const isCurrent = globalTime >= start && globalTime < end;
      const voiceKey = `voice_${scene.id}`;
      const sfxKey = `sfx_${scene.id}`;

      if (isCurrent) {
        const localT = globalTime - start;
        if (scene.audio.voiceUrl && !voiceTrackMuted) {
          let el = this.activeEls.get(voiceKey);
          if (!el || el.src !== new URL(scene.audio.voiceUrl, window.location.origin).href) {
            el = new Audio(scene.audio.voiceUrl);
            this.activeEls.set(voiceKey, el);
          }
          el.volume = Math.min(1, Math.max(0, (scene.audio.voiceVolume ?? 1) * voiceTrackVol));
          el.playbackRate = scene.audio.voiceSpeed || 1;
          if (this.lastSceneId !== scene.id || (el.paused && localT < (el.duration || scene.duration))) {
            if (Math.abs(el.currentTime - localT) > 0.35) {
              el.currentTime = Math.min(localT, Math.max(0, (el.duration || scene.duration) - 0.1));
            }
            if (el.paused) {
              el.play().catch(() => {});
            }
          }
        }

        if (scene.audio.sfxUrl && !audioTrackMuted) {
          let sfxEl = this.activeEls.get(sfxKey);
          if (!sfxEl || sfxEl.src !== new URL(scene.audio.sfxUrl, window.location.origin).href) {
            sfxEl = new Audio(scene.audio.sfxUrl);
            this.activeEls.set(sfxKey, sfxEl);
          }
          sfxEl.volume = Math.min(1, Math.max(0, (scene.audio.sfxVolume ?? 0.3) * audioTrackVol));
          if (this.lastSceneId !== scene.id || sfxEl.paused) {
            if (Math.abs(sfxEl.currentTime - localT) > 0.4) {
              sfxEl.currentTime = localT % Math.max(1, sfxEl.duration || 4);
            }
            sfxEl.play().catch(() => {});
          }
        }
        this.lastSceneId = scene.id;
      } else {
        const vEl = this.activeEls.get(voiceKey);
        if (vEl && !vEl.paused) vEl.pause();
        const sEl = this.activeEls.get(sfxKey);
        if (sEl && !sEl.paused) sEl.pause();
      }
    }
  }
}
