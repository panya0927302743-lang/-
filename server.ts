import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import {
  generateDirectorPlan,
  generateIdeas,
  hasGeminiKey,
  synthesizeGeminiSpeech,
  translateLines,
} from './server/geminiService.ts';
import {
  AUDIO_DIR,
  RENDERS_DIR,
  checkRenderCapabilities,
  compileRenderJob,
  probeMediaFile,
  safeResolve,
  sanitizeId,
  synthesizeSfxWav,
} from './server/renderService.ts';
import {
  generateOrFixAnimationCode,
  planNaturalLanguageEdit,
  recommendVoiceForContent,
  runAutonomousDirectorPipeline,
} from './server/agentService.ts';
import { validateAnimationCode } from './server/sandboxValidator.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  // 1. Health & real system capabilities
  app.get('/api/health', async (_req, res) => {
    const renderCaps = await checkRenderCapabilities();
    res.json({
      ok: true,
      geminiConnected: hasGeminiKey(),
      ttsConnected: hasGeminiKey(),
      ffmpegAvailable: renderCaps.hasFfmpeg,
      ffprobeAvailable: renderCaps.hasFfprobe,
      ffmpegVersion: renderCaps.ffmpegVersion,
      thaiFontsAvailable: renderCaps.hasThaiFonts,
      storageReady: fs.existsSync(AUDIO_DIR) && fs.existsSync(RENDERS_DIR),
      mode: hasGeminiKey() ? 'gemini-connected' : 'nova-local',
    });
  });

  app.get('/api/status', async (_req, res) => {
    const renderCaps = await checkRenderCapabilities();
    res.json({
      ok: true,
      service: 'NOVA AI Studio',
      version: '1',
      mode: hasGeminiKey() ? 'gemini-connected' : 'nova-local',
      providers: {
        director: hasGeminiKey() ? 'gemini' : 'nova-local',
        ideas: hasGeminiKey() ? 'gemini' : 'nova-local',
        translator: hasGeminiKey() ? 'gemini' : 'nova-local',
        tts: hasGeminiKey() ? 'gemini' : 'not-configured',
        sfx: 'local-pcm',
        render: renderCaps.hasFfmpeg && renderCaps.hasFfprobe ? 'ffmpeg' : 'unavailable',
      },
      capabilities: {
        textAi: true,
        localAnimationPlanning: true,
        realMp4Export: renderCaps.hasFfmpeg && renderCaps.hasFfprobe,
        thaiFonts: renderCaps.hasThaiFonts,
      },
    });
  });

  // 2. AI Director (Gemini 4 Hydrogen)
  app.post('/api/ai/director', async (req, res) => {
    try {
      const { topic, script, style, aspectRatio, sceneCount, targetDuration } = req.body || {};
      if (!topic || typeof topic !== 'string') {
        res.status(400).json({ error: 'กรุณาระบุหัวข้อวิดีโอ' });
        return;
      }
      const plan = await generateDirectorPlan({
        topic: topic.slice(0, 400),
        script: typeof script === 'string' ? script.slice(0, 6000) : undefined,
        style,
        aspectRatio,
        sceneCount,
        targetDuration,
      });
      res.json({ ok: true, plan });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'AI Director error';
      res.status(500).json({ error: msg });
    }
  });

  // 3. Idea Lab
  app.post('/api/ai/idea-lab', async (req, res) => {
    try {
      const { topic, category } = req.body || {};
      if (!topic || typeof topic !== 'string') {
        res.status(400).json({ error: 'กรุณาระบุหัวข้อหรือคีย์เวิร์ด' });
        return;
      }
      const ideas = await generateIdeas(topic.slice(0, 300), String(category || 'Documentary').slice(0, 80));
      res.json({ ok: true, ideas });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Idea Lab error';
      res.status(500).json({ error: msg });
    }
  });

  // 4. AI Translator
  app.post('/api/ai/translate', async (req, res) => {
    try {
      const { lines, targetLanguage } = req.body || {};
      if (!Array.isArray(lines) || lines.length === 0) {
        res.status(400).json({ error: 'ไม่มีข้อความสำหรับแปล' });
        return;
      }
      const safeLines = lines.slice(0, 30).map((l) => String(l).slice(0, 800));
      const result = await translateLines(safeLines, String(targetLanguage || 'English').slice(0, 40));
      res.json({ ok: true, translations: result.translations || [] });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Translation error';
      res.status(500).json({ error: msg });
    }
  });

  // 4b. Autonomous One-Idea Director Pipeline (Part 1, 2, 3, 9, 11)
  app.post('/api/agent/one-idea', async (req, res) => {
    try {
      const {
        idea,
        durationSec,
        format,
        style,
        language,
        aspectRatio,
        preferredVoice,
        preferredColorGrade,
      } = req.body || {};
      if (!idea || typeof idea !== 'string' || !idea.trim()) {
        res.status(400).json({ error: 'กรุณาป้อนไอเดียวิดีโอที่ต้องการสร้าง' });
        return;
      }
      const voiceRec = recommendVoiceForContent(idea, String(style || ''), preferredVoice);
      const result = await runAutonomousDirectorPipeline({
        idea: idea.trim().slice(0, 600),
        durationSec: Number(durationSec || 30),
        format: String(format || 'Explainer Documentary').slice(0, 80),
        style: String(style || 'Cinematic Motion Graphics').slice(0, 80),
        language: language === 'en' ? 'en' : 'th',
        aspectRatio: ['16:9', '9:16', '1:1'].includes(aspectRatio) ? aspectRatio : '16:9',
        preferredVoice: voiceRec.voiceName,
        preferredColorGrade: typeof preferredColorGrade === 'string' ? preferredColorGrade : 'natural',
      });
      res.json({ ok: true, voiceRecommendation: voiceRec, ...result });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Autonomous Director Pipeline error';
      res.status(500).json({ error: msg });
    }
  });

  // 4c. Natural Language Editing Interpreter (Part 4: AI EDITOR COMMAND)
  app.post('/api/agent/editor-command', async (req, res) => {
    try {
      const { command, projectSummary } = req.body || {};
      if (!command || typeof command !== 'string' || !command.trim()) {
        res.status(400).json({ error: 'กรุณาพิมพ์คำสั่งแก้ไขที่ต้องการ' });
        return;
      }
      if (!projectSummary || !Array.isArray(projectSummary.scenes)) {
        res.status(400).json({ error: 'ไม่พบข้อมูลโปรเจกต์สำหรับวิเคราะห์คำสั่ง' });
        return;
      }
      const plan = await planNaturalLanguageEdit({
        command: command.trim().slice(0, 500),
        projectSummary,
      });
      res.json({ ok: true, plan });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'AI Editor Command error';
      res.status(500).json({ error: msg });
    }
  });

  // 4d. Autonomous AI Code Engine (Part 5: Sandboxed Animation Code)
  app.post('/api/agent/code-engine', async (req, res) => {
    try {
      const { prompt, existingCode, errorFeedback, sceneTitle } = req.body || {};
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'กรุณาระบุคำอธิบายแอนิเมชันหรือ Bug ที่ต้องการแก้ไข' });
        return;
      }
      const result = await generateOrFixAnimationCode({
        prompt: prompt.trim().slice(0, 800),
        existingCode: typeof existingCode === 'string' ? existingCode.slice(0, 8000) : undefined,
        errorFeedback: typeof errorFeedback === 'string' ? errorFeedback.slice(0, 400) : undefined,
        sceneTitle: typeof sceneTitle === 'string' ? sceneTitle.slice(0, 120) : undefined,
      });
      res.json({ ok: true, ...result });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'AI Code Engine error';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/agent/code-validate', (req, res) => {
    const { code } = req.body || {};
    const validation = validateAnimationCode(String(code || ''));
    res.json({ ok: true, ...validation });
  });

  // 4e. Multi-Provider Voice Adapter Status (Part 6)
  app.get('/api/audio/providers', (_req, res) => {
    const geminiConnected = hasGeminiKey();
    res.json({
      ok: true,
      providers: [
        {
          id: 'gemini_tts',
          name: 'Gemini Speech TTS (v1beta)',
          connected: geminiConnected,
          supportsThai: true,
          models: [
            process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts',
            process.env.GEMINI_TTS_DESIGN_MODEL || 'gemini-2.5-flash-preview-tts',
          ],
          note: geminiConnected
            ? 'เชื่อมต่อพร้อมใช้งานจริง (สร้างไฟล์ WAV 24kHz ภาษาไทยได้ทันที)'
            : 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Settings > Secrets',
        },
        {
          id: 'user_upload',
          name: 'User Audio Import',
          connected: true,
          supportsThai: true,
          models: ['WAV / MP3 / OGG / M4A'],
          note: 'นำเข้าไฟล์เสียงพากย์จริงของผู้ใช้ได้ทันที',
        },
        {
          id: 'elevenlabs',
          name: 'ElevenLabs Voice Adapter',
          connected: Boolean(process.env.ELEVENLABS_API_KEY),
          supportsThai: true,
          models: ['eleven_multilingual_v2'],
          note: process.env.ELEVENLABS_API_KEY
            ? 'เชื่อมต่อแล้ว'
            : 'ยังไม่ได้เชื่อมต่อ API Key (Adapter พร้อมรองรับเมื่อเพิ่ม Key)',
        },
      ],
    });
  });

  // 5. Real Gemini TTS Audio Generation
  app.post('/api/audio/tts', async (req, res) => {
    try {
      const { text, voiceName, style, useDesignModel } = req.body || {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'กรุณาระบุข้อความสำหรับสร้างเสียงพากย์' });
        return;
      }
      const wavBuffer = await synthesizeGeminiSpeech({
        text: text.trim().slice(0, 1500),
        voiceName: voiceName || 'Kore',
        style: typeof style === 'string' ? style.slice(0, 200) : undefined,
        useDesignModel: Boolean(useDesignModel),
      });
      const filename = `tts_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.wav`;
      const outPath = safeResolve(AUDIO_DIR, filename);
      fs.writeFileSync(outPath, wavBuffer);
      const probe = await probeMediaFile(outPath);
      const durationSec = Number(probe.format?.duration || 3);
      res.json({
        ok: true,
        filename,
        url: `/api/media/audio/${filename}`,
        durationSec,
        sizeBytes: wavBuffer.length,
        provider: useDesignModel
          ? (process.env.GEMINI_TTS_DESIGN_MODEL || 'gemini-2.5-flash-preview-tts')
          : (process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts'),
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'TTS generation failed';
      res.status(500).json({ error: msg });
    }
  });

  // 6. User Imported Audio Upload (WAV / MP3 / OGG)
  app.post('/api/audio/upload', async (req, res) => {
    try {
      const { filename, base64Data } = req.body || {};
      if (!base64Data || typeof base64Data !== 'string') {
        res.status(400).json({ error: 'ไม่พบข้อมูลไฟล์เสียง' });
        return;
      }
      const cleanExt = path.extname(String(filename || 'audio.wav')).toLowerCase();
      const allowedExt = new Set(['.wav', '.mp3', '.ogg', '.m4a', '.webm']);
      const ext = allowedExt.has(cleanExt) ? cleanExt : '.wav';
      const base64Body = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
      const buf = Buffer.from(base64Body, 'base64');
      if (buf.length < 128) {
        res.status(400).json({ error: 'ไฟล์เสียงมีขนาดเล็กเกินไปหรือไม่ถูกต้อง' });
        return;
      }
      const outName = `upload_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
      const outPath = safeResolve(AUDIO_DIR, outName);
      fs.writeFileSync(outPath, buf);
      const probe = await probeMediaFile(outPath);
      const durationSec = Number(probe.format?.duration || 4);
      res.json({
        ok: true,
        filename: outName,
        url: `/api/media/audio/${outName}`,
        durationSec,
        sizeBytes: buf.length,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Audio upload error';
      res.status(500).json({ error: msg });
    }
  });

  // 7. Real PCM Synthesized Sound Effects & Documentary Pad
  app.post('/api/audio/sfx', async (req, res) => {
    try {
      const { type, durationSec } = req.body || {};
      const allowed = new Set(['ocean_ambience', 'whoosh', 'chime', 'riser', 'documentary_pad']);
      const sfxType = allowed.has(type) ? type : 'ocean_ambience';
      const dur = Math.min(Math.max(Number(durationSec || 4), 1), 40);
      const wavBuffer = synthesizeSfxWav(sfxType, dur);
      const filename = `sfx_${sfxType}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.wav`;
      const outPath = safeResolve(AUDIO_DIR, filename);
      fs.writeFileSync(outPath, wavBuffer);
      res.json({
        ok: true,
        filename,
        url: `/api/media/audio/${filename}`,
        durationSec: dur,
        sizeBytes: wavBuffer.length,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'SFX generation error';
      res.status(500).json({ error: msg });
    }
  });

  // Serve generated/uploaded audio safely
  app.get('/api/media/audio/:filename', (req, res) => {
    try {
      const clean = path.basename(req.params.filename);
      const filePath = safeResolve(AUDIO_DIR, clean);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Audio file not found' });
        return;
      }
      res.sendFile(filePath);
    } catch {
      res.status(400).json({ error: 'Invalid filename' });
    }
  });

  // 8. Video Render Pipeline (Start -> Upload Frame Batches -> Compile MP4 with FFmpeg)
  app.post('/api/render/start', (req, res) => {
    try {
      const jobId = `job_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const jobDir = safeResolve(RENDERS_DIR, jobId);
      const framesDir = safeResolve(jobDir, 'frames');
      fs.mkdirSync(framesDir, { recursive: true });
      res.json({ ok: true, jobId });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to initialize render job';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/render/frames', (req, res) => {
    try {
      const { jobId, frames } = req.body || {};
      const safeJob = sanitizeId(String(jobId || ''));
      const framesDir = safeResolve(RENDERS_DIR, safeJob, 'frames');
      if (!fs.existsSync(framesDir)) {
        res.status(404).json({ error: 'Render job not found' });
        return;
      }
      if (!Array.isArray(frames) || frames.length === 0) {
        res.status(400).json({ error: 'No frames in batch' });
        return;
      }
      for (const frame of frames) {
        const idx = Number(frame.index);
        if (!Number.isInteger(idx) || idx < 0 || idx > 20000) continue;
        const dataStr = String(frame.data || '');
        const isPng = dataStr.startsWith('data:image/png');
        const ext = isPng ? 'png' : 'jpg';
        const base64Body = dataStr.includes(',') ? dataStr.split(',')[1] : dataStr;
        const buf = Buffer.from(base64Body, 'base64');
        const fileName = `frame_${String(idx + 1).padStart(6, '0')}.${ext}`;
        fs.writeFileSync(safeResolve(framesDir, fileName), buf);
      }
      res.json({ ok: true, saved: frames.length });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Frame upload failed';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/render/compile', async (req, res) => {
    try {
      const { jobId, fps, width, height, totalDurationSec, audioTracks, subtitles } = req.body || {};
      const report = await compileRenderJob({
        jobId: String(jobId || ''),
        fps: Math.min(Math.max(Number(fps || 30), 15), 60),
        width: Math.min(Math.max(Number(width || 1280), 360), 1920),
        height: Math.min(Math.max(Number(height || 720), 360), 1920),
        totalDurationSec: Math.min(Math.max(Number(totalDurationSec || 10), 1), 180),
        audioTracks: Array.isArray(audioTracks) ? audioTracks : [],
        subtitles: Array.isArray(subtitles) ? subtitles : [],
      });
      res.json({ ok: true, report });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'FFmpeg render failed';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/render/download/:jobId', (req, res) => {
    try {
      const jobId = sanitizeId(req.params.jobId);
      const mp4Path = safeResolve(RENDERS_DIR, jobId, 'output.mp4');
      if (!fs.existsSync(mp4Path)) {
        res.status(404).json({ error: 'Rendered MP4 not found' });
        return;
      }
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Disposition', `attachment; filename="nova-${jobId}.mp4"`);
      res.sendFile(mp4Path);
    } catch {
      res.status(400).json({ error: 'Invalid job ID' });
    }
  });

  app.get('/api/render/stream/:jobId', (req, res) => {
    try {
      const jobId = sanitizeId(req.params.jobId);
      const mp4Path = safeResolve(RENDERS_DIR, jobId, 'output.mp4');
      if (!fs.existsSync(mp4Path)) {
        res.status(404).json({ error: 'Rendered MP4 not found' });
        return;
      }
      res.setHeader('Content-Type', 'video/mp4');
      res.sendFile(mp4Path);
    } catch {
      res.status(400).json({ error: 'Invalid job ID' });
    }
  });

  app.get('/api/render/srt/:jobId', (req, res) => {
    try {
      const jobId = sanitizeId(req.params.jobId);
      const srtPath = safeResolve(RENDERS_DIR, jobId, 'subtitles.srt');
      if (!fs.existsSync(srtPath)) {
        res.status(404).json({ error: 'Subtitle file not found' });
        return;
      }
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="nova-${jobId}.srt"`);
      res.sendFile(srtPath);
    } catch {
      res.status(400).json({ error: 'Invalid job ID' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NOVA AI Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
