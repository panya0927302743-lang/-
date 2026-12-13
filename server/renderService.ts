import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const BASE_WORK_DIR = path.resolve('/tmp/nova-studio');
export const AUDIO_DIR = path.join(BASE_WORK_DIR, 'audio');
export const RENDERS_DIR = path.join(BASE_WORK_DIR, 'renders');

fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(RENDERS_DIR, { recursive: true });

export function safeResolve(baseDir: string, ...segments: string[]): string {
  const resolved = path.resolve(baseDir, ...segments);
  if (resolved !== baseDir && !resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid path access outside workspace directory');
  }
  return resolved;
}

export function sanitizeId(raw: string): string {
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(raw)) {
    throw new Error('Invalid identifier');
  }
  return raw;
}

export async function checkRenderCapabilities() {
  let ffmpegVersion = '';
  let hasFfmpeg = false;
  let hasFfprobe = false;
  let hasThaiFonts = false;
  try {
    const { stdout } = await execFileAsync('ffmpeg', ['-version']);
    ffmpegVersion = stdout.split('\n')[0] || 'ffmpeg available';
    hasFfmpeg = true;
  } catch {
    hasFfmpeg = false;
  }

  try {
    await execFileAsync('ffprobe', ['-version']);
    hasFfprobe = true;
  } catch {
    hasFfprobe = false;
  }

  try {
    hasThaiFonts = fs.existsSync('/usr/share/fonts/truetype/noto/NotoSansThai-Regular.ttf');
  } catch {
    hasThaiFonts = false;
  }

  return { hasFfmpeg, hasFfprobe, ffmpegVersion, hasThaiFonts };
}

export async function probeMediaFile(filePath: string) {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    filePath,
  ]);
  return JSON.parse(stdout);
}

/**
 * Generates real 16-bit PCM WAV sound effects for documentary/motion graphics tracks.
 */
export function synthesizeSfxWav(
  type: 'ocean_ambience' | 'whoosh' | 'chime' | 'riser' | 'documentary_pad',
  durationSec = 4
): Buffer {
  const sampleRate = 24000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2; // 16-bit mono
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF WAV Header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  let lp = 0;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const norm = i / numSamples;
    let sample = 0;

    if (type === 'ocean_ambience') {
      const noise = Math.random() * 2 - 1;
      lp = lp * 0.965 + noise * 0.035;
      const swell = 0.45 + 0.55 * Math.sin(2 * Math.PI * 0.25 * t) ** 2;
      const fade = Math.min(1, t * 2) * Math.min(1, (durationSec - t) * 2);
      sample = lp * 2.8 * swell * fade * 0.35;
    } else if (type === 'whoosh') {
      const noise = Math.random() * 2 - 1;
      const env = Math.sin(Math.PI * norm) ** 2;
      lp = lp * (0.92 - env * 0.4) + noise * (0.08 + env * 0.4);
      sample = lp * env * 0.6;
    } else if (type === 'chime') {
      const env = Math.exp(-t * 2.8);
      sample =
        (Math.sin(2 * Math.PI * 523.25 * t) * 0.5 +
          Math.sin(2 * Math.PI * 783.99 * t) * 0.3 +
          Math.sin(2 * Math.PI * 1046.5 * t) * 0.2) *
        env *
        0.45;
    } else if (type === 'riser') {
      const freq = 110 + 550 * norm * norm;
      const env = Math.min(1, norm * 1.4) * Math.min(1, (1 - norm) * 8);
      sample = Math.sin(2 * Math.PI * freq * t) * env * 0.35;
    } else {
      // documentary_pad: warm Cmin9 chord drone
      const fade = Math.min(1, t * 1.5) * Math.min(1, (durationSec - t) * 1.5);
      sample =
        (Math.sin(2 * Math.PI * 130.81 * t) * 0.35 +
          Math.sin(2 * Math.PI * 196.0 * t) * 0.25 +
          Math.sin(2 * Math.PI * 233.08 * t) * 0.2 +
          Math.sin(2 * Math.PI * 293.66 * t) * 0.15) *
        fade *
        0.28;
    }

    const clamped = Math.max(-1, Math.min(1, sample));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  return buffer;
}

export interface AudioMixItem {
  filename: string;
  startTimeSec: number;
  volume: number;
  speed?: number;
}

export interface SubtitleItem {
  startSec: number;
  endSec: number;
  text: string;
}

function formatSrtTime(sec: number): string {
  const safe = Math.max(0, sec);
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export async function compileRenderJob(params: {
  jobId: string;
  fps: number;
  width: number;
  height: number;
  totalDurationSec: number;
  audioTracks: AudioMixItem[];
  subtitles: SubtitleItem[];
}) {
  const jobId = sanitizeId(params.jobId);
  const jobDir = safeResolve(RENDERS_DIR, jobId);
  const framesDir = safeResolve(jobDir, 'frames');
  if (!fs.existsSync(framesDir)) {
    throw new Error('Frames directory not found for render job');
  }

  const frameFiles = fs.readdirSync(framesDir).filter((f) => f.endsWith('.jpg') || f.endsWith('.png')).sort();
  if (frameFiles.length === 0) {
    throw new Error('No frames uploaded for render job');
  }

  const outputMp4 = safeResolve(jobDir, 'output.mp4');
  const srtPath = safeResolve(jobDir, 'subtitles.srt');

  // Write real UTF-8 SRT file
  const srtContent = params.subtitles
    .filter((s) => s.text.trim().length > 0)
    .map(
      (s, idx) =>
        `${idx + 1}\n${formatSrtTime(s.startSec)} --> ${formatSrtTime(s.endSec)}\n${s.text.trim()}\n`
    )
    .join('\n');
  fs.writeFileSync(srtPath, srtContent || '1\n00:00:00,000 --> 00:00:02,000\nNOVA AI Studio\n', 'utf-8');

  const ext = frameFiles[0].endsWith('.png') ? 'png' : 'jpg';
  const framePattern = safeResolve(framesDir, `frame_%06d.${ext}`);

  const validAudioTracks: Array<{ filePath: string; startTimeSec: number; volume: number; speed: number }> = [];
  for (const item of params.audioTracks) {
    const cleanName = path.basename(item.filename);
    const audioPath = safeResolve(AUDIO_DIR, cleanName);
    if (fs.existsSync(audioPath)) {
      validAudioTracks.push({
        filePath: audioPath,
        startTimeSec: Math.max(0, item.startTimeSec || 0),
        volume: Math.min(2, Math.max(0, item.volume ?? 1)),
        speed: Math.min(1.5, Math.max(0.7, item.speed ?? 1)),
      });
    }
  }

  const args: string[] = [
    '-y',
    '-framerate',
    String(params.fps),
    '-i',
    framePattern,
  ];

  // Add real audio inputs if present, otherwise add silent stereo track so MP4 has valid AAC stream
  if (validAudioTracks.length > 0) {
    for (const track of validAudioTracks) {
      args.push('-i', track.filePath);
    }
  } else {
    args.push('-f', 'lavfi', '-t', String(params.totalDurationSec), '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');
  }

  // Add SRT subtitle input for embedded mov_text track
  args.push('-i', srtPath);
  const srtInputIdx = validAudioTracks.length > 0 ? validAudioTracks.length + 1 : 2;

  const evenW = params.width % 2 === 0 ? params.width : params.width - 1;
  const evenH = params.height % 2 === 0 ? params.height : params.height - 1;
  const targetDur = Math.max(0.5, params.totalDurationSec).toFixed(3);

  const filters: string[] = [
    `[0:v]scale=${evenW}:${evenH}:flags=lanczos,fps=${params.fps},format=yuv420p[vout]`,
  ];

  if (validAudioTracks.length > 0) {
    const mixInputs: string[] = [];
    validAudioTracks.forEach((track, i) => {
      const inputIdx = i + 1;
      const delayMs = Math.round(track.startTimeSec * 1000);
      const label = `a${i}`;
      const atempo = track.speed !== 1 ? `,atempo=${track.speed.toFixed(2)}` : '';
      filters.push(
        `[${inputIdx}:a]aresample=44100,aformat=channel_layouts=stereo${atempo},volume=${track.volume.toFixed(2)},adelay=${delayMs}|${delayMs}[${label}]`
      );
      mixInputs.push(`[${label}]`);
    });
    filters.push(
      `${mixInputs.join('')}amix=inputs=${validAudioTracks.length}:duration=longest:dropout_transition=0,apad[aout]`
    );
    args.push('-filter_complex', filters.join(';'));
    args.push('-map', '[vout]', '-map', '[aout]', '-map', `${srtInputIdx}:s`);
  } else {
    args.push('-filter_complex', filters.join(';'));
    args.push('-map', '[vout]', '-map', '1:a', '-map', `${srtInputIdx}:s`);
  }

  args.push(
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-threads',
    '0',
    '-crf',
    '21',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-c:s',
    'mov_text',
    '-metadata:s:s:0',
    'language=tha',
    '-t',
    targetDur,
    '-movflags',
    '+faststart',
    outputMp4
  );

  await execFileAsync('ffmpeg', args, { maxBuffer: 20 * 1024 * 1024 });

  if (!fs.existsSync(outputMp4)) {
    throw new Error('FFmpeg finished without generating output.mp4');
  }

  const stat = fs.statSync(outputMp4);
  if (stat.size < 1024) {
    throw new Error('Rendered MP4 file is corrupted or empty');
  }

  const probe = await probeMediaFile(outputMp4);
  const videoStream = (probe.streams || []).find((s: Record<string, unknown>) => s.codec_type === 'video');
  const audioStream = (probe.streams || []).find((s: Record<string, unknown>) => s.codec_type === 'audio');

  if (!videoStream) {
    throw new Error('FFprobe verification failed: no video stream in MP4');
  }

  const report = {
    jobId,
    mp4Url: `/api/render/download/${jobId}`,
    srtUrl: `/api/render/srt/${jobId}`,
    fileSizeBytes: stat.size,
    durationSec: Number(probe.format?.duration || params.totalDurationSec),
    width: Number(videoStream.width || evenW),
    height: Number(videoStream.height || evenH),
    fps: params.fps,
    videoCodec: String(videoStream.codec_name || 'h264'),
    audioCodec: audioStream ? String(audioStream.codec_name || 'aac') : undefined,
    hasAudio: Boolean(audioStream),
    verifiedAt: new Date().toISOString(),
  };

  fs.writeFileSync(safeResolve(jobDir, 'report.json'), JSON.stringify(report, null, 2), 'utf-8');
  return report;
}
