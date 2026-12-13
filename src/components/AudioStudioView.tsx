import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mic,
  Music,
  Play,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import {
  GeminiTTSAdapter,
  generateRealSfxWav,
  uploadUserAudioFile,
} from '../engine/AudioEngine';
import type { SceneAudioRef } from '../types/studio';

const VOICE_LIBRARY: Array<{
  id: SceneAudioRef['voiceName'];
  name: string;
  tone: string;
  bestFor: string;
}> = [
  { id: 'Kore', name: 'Kore — สุขุม นุ่มลึก', tone: 'Cinematic Documentary', bestFor: 'สารคดี วิทยาศาสตร์ ประวัติศาสตร์' },
  { id: 'Puck', name: 'Puck — สดใส กระฉับกระเฉง', tone: 'Energetic Creator', bestFor: 'Shorts, TikTok, รีวิวสินค้า' },
  { id: 'Charon', name: 'Charon — จริงจัง น่าเชื่อถือ', tone: 'Executive Narrator', bestFor: 'ธุรกิจ เทคโนโลยี ข่าวสาร' },
  { id: 'Fenrir', name: 'Fenrir — ทุ้ม หนักแน่น', tone: 'Dramatic Trailer', bestFor: 'เล่าเรื่อง แรงบันดาลใจ ภาพยนตร์' },
  { id: 'Zephyr', name: 'Zephyr — อ่อนโยน เป็นกันเอง', tone: 'Warm Storyteller', bestFor: 'บทเรียน การศึกษา ไลฟ์สไตล์' },
];

export function AudioStudioView({ initialMode = 'voice' }: { initialMode?: 'voice' | 'library' | 'sfx' | 'editor' }) {
  const {
    activeProject,
    updateScene,
    systemHealth,
    addMediaAsset,
  } = useStudio();

  const [mode, setMode] = useState(initialMode);
  const [selectedVoice, setSelectedVoice] = useState<SceneAudioRef['voiceName']>('Kore');
  const [voiceStyle, setVoiceStyle] = useState('Cinematic documentary narrator, clear Thai tone');
  const [useDesignModel, setUseDesignModel] = useState(false);
  const [quickText, setQuickText] = useState('สวัสดีครับ ยินดีต้อนรับสู่ NOVA AI Studio ระบบสร้างเสียงพากย์ภาษาไทยคุณภาพสูง');
  const [quickPreviewUrl, setQuickPreviewUrl] = useState<string | null>(null);
  const [busySceneId, setBusySceneId] = useState<string | null>(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const ttsAvailable = systemHealth?.ttsConnected ?? false;

  const generateForScene = async (sceneId: string) => {
    const scene = activeProject.scenes.find((s) => s.id === sceneId);
    if (!scene || !scene.audio.voiceText.trim()) return;
    setErrorMsg(null);
    setBusySceneId(sceneId);
    try {
      const result = await GeminiTTSAdapter.generateSpeech({
        text: scene.audio.voiceText,
        voiceName: scene.audio.voiceName || selectedVoice,
        style: scene.audio.voiceStyle || voiceStyle,
        useDesignModel,
      });
      updateScene(sceneId, (prev) => ({
        ...prev,
        audio: {
          ...prev.audio,
          voiceUrl: result.url,
          voiceDuration: result.durationSec,
          voiceSource: 'gemini_tts',
        },
      }));
      addMediaAsset({
        id: `media_${Date.now()}_${sceneId}`,
        name: `เสียงพากย์: ${scene.title}`,
        type: 'audio',
        url: result.url,
        durationSec: result.durationSec,
        provider: result.provider,
        createdAt: new Date().toISOString(),
      });
      setStatusMsg(`สร้างเสียงพากย์ "${scene.title}" สำเร็จ (${result.durationSec.toFixed(1)}s)`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถสร้างเสียงได้');
    } finally {
      setBusySceneId(null);
    }
  };

  const generateAllScenesTts = async () => {
    setErrorMsg(null);
    setBatchLoading(true);
    let done = 0;
    try {
      for (const scene of activeProject.scenes) {
        if (!scene.audio.voiceText.trim()) continue;
        setBusySceneId(scene.id);
        const result = await GeminiTTSAdapter.generateSpeech({
          text: scene.audio.voiceText,
          voiceName: scene.audio.voiceName || selectedVoice,
          style: scene.audio.voiceStyle || voiceStyle,
          useDesignModel,
        });
        updateScene(scene.id, (prev) => ({
          ...prev,
          audio: {
            ...prev.audio,
            voiceUrl: result.url,
            voiceDuration: result.durationSec,
            voiceSource: 'gemini_tts',
          },
        }));
        done++;
      }
      setStatusMsg(`สร้างเสียงพากย์จริงครบทั้ง ${done} ฉากเรียบร้อย พร้อม Preview และส่งออก MP4`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างสร้างเสียง');
    } finally {
      setBusySceneId(null);
      setBatchLoading(false);
    }
  };

  const handleUploadSceneAudio = async (sceneId: string, file: File) => {
    setErrorMsg(null);
    setBusySceneId(sceneId);
    try {
      const result = await uploadUserAudioFile(file);
      updateScene(sceneId, (prev) => ({
        ...prev,
        audio: {
          ...prev.audio,
          voiceUrl: result.url,
          voiceDuration: result.durationSec,
          voiceSource: 'uploaded',
        },
      }));
      addMediaAsset({
        id: `media_${Date.now()}`,
        name: file.name,
        type: 'audio',
        url: result.url,
        durationSec: result.durationSec,
        provider: 'uploaded',
        createdAt: new Date().toISOString(),
      });
      setStatusMsg(`นำเข้าไฟล์ "${file.name}" สำเร็จ (${result.durationSec.toFixed(1)}s)`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'นำเข้าไฟล์เสียงไม่สำเร็จ');
    } finally {
      setBusySceneId(null);
    }
  };

  const handleGenerateSfx = async (
    sceneId: string,
    sfxType: 'ocean_ambience' | 'whoosh' | 'chime' | 'riser' | 'documentary_pad'
  ) => {
    setErrorMsg(null);
    setBusySceneId(sceneId);
    try {
      const result = await generateRealSfxWav(sfxType, 5);
      updateScene(sceneId, (prev) => ({
        ...prev,
        audio: {
          ...prev.audio,
          sfxType,
          sfxUrl: result.url,
        },
      }));
      addMediaAsset({
        id: `sfx_${Date.now()}`,
        name: `SFX: ${sfxType}`,
        type: 'sfx',
        url: result.url,
        durationSec: result.durationSec,
        provider: 'pcm_sfx',
        createdAt: new Date().toISOString(),
      });
      setStatusMsg(`สร้างเสียงประกอบ ${sfxType} WAV จริงเรียบร้อย`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'สร้างเสียงประกอบไม่สำเร็จ');
    } finally {
      setBusySceneId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Provider Status Banner (Honest reporting) */}
      <div
        className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
          ttsAvailable
            ? 'bg-emerald-950/25 border-emerald-500/30 text-emerald-200'
            : 'bg-amber-950/30 border-amber-500/30 text-amber-200'
        }`}
      >
        <div className="flex items-center gap-2.5 text-xs">
          {ttsAvailable ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span>
            {ttsAvailable
              ? 'เชื่อมต่อ Gemini Speech Provider (TTS ภาษาไทยจริง) พร้อมใช้งาน — ไฟล์เสียงเป็น WAV 24kHz แท้'
              : 'ยังไม่ได้เชื่อมต่อ API Key สำหรับ TTS บนเซิร์ฟเวอร์ — คุณยังสามารถนำเข้าไฟล์เสียงจริง (.wav / .mp3) หรือสร้างเสียงประกอบ PCM WAV ได้'}
          </span>
        </div>

        <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-white/10">
          {(
            [
              ['voice', 'เสียงพากย์รายฉาก'],
              ['library', 'คลังเสียง & ทดลอง TTS'],
              ['sfx', 'SFX & ดนตรีพื้นหลัง'],
              ['editor', 'Audio Mixer'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setMode(id)}
              className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                mode === id ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/40 text-xs text-red-200">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="p-3 rounded-lg bg-sky-950/40 border border-sky-500/40 text-xs text-sky-200">
          {statusMsg}
        </div>
      )}

      {mode === 'library' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-white">คลังเสียงพากย์ (TTS Provider Voices)</h3>
            <div className="space-y-2.5">
              {VOICE_LIBRARY.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setSelectedVoice(v.id)}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                    selectedVoice === v.id
                      ? 'bg-sky-500/15 border-sky-400'
                      : 'bg-[#0B0F17] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-white">{v.name}</span>
                    <span className="text-xs text-sky-400">{v.tone}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">เหมาะสำหรับ: {v.bestFor}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-white">ทดสอบสร้างเสียง Text-to-Speech ทันที</h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">ข้อความภาษาไทย / อังกฤษ</label>
              <textarea
                rows={4}
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">โทนเสียง / Style Direction</label>
              <input
                type="text"
                value={voiceStyle}
                onChange={(e) => setVoiceStyle(e.target.value)}
                className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={useDesignModel}
                onChange={(e) => setUseDesignModel(e.target.checked)}
                className="accent-sky-500"
              />
              <span>ใช้โหมด Flagship Voice Design (gemini-3.8-flash-tts)</span>
            </label>
            <button
              disabled={!ttsAvailable || busySceneId === 'quick'}
              onClick={async () => {
                setErrorMsg(null);
                setBusySceneId('quick');
                try {
                  const res = await GeminiTTSAdapter.generateSpeech({
                    text: quickText,
                    voiceName: selectedVoice,
                    style: voiceStyle,
                    useDesignModel,
                  });
                  setQuickPreviewUrl(res.url);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'TTS failed');
                } finally {
                  setBusySceneId(null);
                }
              }}
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-semibold text-xs flex items-center gap-2"
            >
              {busySceneId === 'quick' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
              <span>สังเคราะห์เสียง WAV จริง</span>
            </button>

            {quickPreviewUrl && (
              <div className="pt-2">
                <audio controls src={quickPreviewUrl} className="w-full" />
              </div>
            )}
          </div>
        </div>
      )}

      {(mode === 'voice' || mode === 'sfx' || mode === 'editor') && (
        <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <h3 className="text-base font-semibold text-white">
                จัดการเสียงพากย์และเสียงประกอบรายฉาก ({activeProject.scenes.length} ฉาก)
              </h3>
              <p className="text-xs text-slate-400">
                สร้างเสียงด้วย Gemini TTS, นำเข้าไฟล์เสียงจากเครื่องคุณ, หรือสร้างเสียงประกอบ WAV จริงแล้วฟัง Preview ก่อนเรนเดอร์
              </p>
            </div>
            <button
              disabled={!ttsAvailable || batchLoading}
              onClick={generateAllScenesTts}
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-semibold text-xs flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              {batchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>สร้างเสียงพากย์จริงทุกฉาก</span>
            </button>
          </div>

          <div className="space-y-4">
            {activeProject.scenes.map((scene) => {
              const isBusy = busySceneId === scene.id;
              return (
                <div
                  key={scene.id}
                  className="p-4 rounded-xl bg-[#0B0F17] border border-white/10 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">{scene.title}</span>
                      <span className="text-xs text-slate-400 tabular-nums">({scene.duration}s)</span>
                    </div>
                    <div className="text-xs">
                      {scene.audio.voiceUrl ? (
                        <span className="text-emerald-400 font-medium">
                          มีไฟล์เสียงพร้อมใช้ ({scene.audio.voiceSource === 'uploaded' ? 'นำเข้าเอง' : 'Gemini TTS'})
                        </span>
                      ) : (
                        <span className="text-slate-500">ยังไม่มีไฟล์เสียงพากย์</span>
                      )}
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={scene.audio.voiceText}
                    onChange={(e) =>
                      updateScene(scene.id, (s) => ({
                        ...s,
                        audio: { ...s.audio, voiceText: e.target.value },
                      }))
                    }
                    placeholder="บทพากย์ภาษาไทยสำหรับฉากนี้..."
                    className="w-full px-3 py-2 bg-[#111827] border border-white/10 rounded-lg text-sm text-white"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-400 mb-1">เสียงพากย์</label>
                      <select
                        value={scene.audio.voiceName}
                        onChange={(e) =>
                          updateScene(scene.id, (s) => ({
                            ...s,
                            audio: { ...s.audio, voiceName: e.target.value as SceneAudioRef['voiceName'] },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 bg-[#111827] border border-white/10 rounded-lg text-white"
                      >
                        {VOICE_LIBRARY.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">
                        ความเร็ว ({scene.audio.voiceSpeed.toFixed(2)}x)
                      </label>
                      <input
                        type="range"
                        min={0.75}
                        max={1.35}
                        step={0.05}
                        value={scene.audio.voiceSpeed}
                        onChange={(e) =>
                          updateScene(scene.id, (s) => ({
                            ...s,
                            audio: { ...s.audio, voiceSpeed: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-sky-500 mt-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">
                        ระดับเสียง ({Math.round(scene.audio.voiceVolume * 100)}%)
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={scene.audio.voiceVolume}
                        onChange={(e) =>
                          updateScene(scene.id, (s) => ({
                            ...s,
                            audio: { ...s.audio, voiceVolume: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-emerald-400 mt-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">เสียงประกอบ (SFX / BGM)</label>
                      <div className="flex gap-1.5">
                        <select
                          value={scene.audio.sfxType || 'none'}
                          onChange={(e) =>
                            updateScene(scene.id, (s) => ({
                              ...s,
                              audio: {
                                ...s.audio,
                                sfxType: e.target.value as SceneAudioRef['sfxType'],
                              },
                            }))
                          }
                          className="flex-1 px-2 py-1.5 bg-[#111827] border border-white/10 rounded-lg text-white"
                        >
                          <option value="none">ไม่มี SFX</option>
                          <option value="ocean_ambience">เสียงคลื่นทะเล</option>
                          <option value="whoosh">Whoosh เปลี่ยนฉาก</option>
                          <option value="chime">Chime ไฮไลต์</option>
                          <option value="riser">Riser ไต่ระดับ</option>
                          <option value="documentary_pad">Documentary Pad</option>
                        </select>
                        {scene.audio.sfxType && scene.audio.sfxType !== 'none' && (
                          <button
                            disabled={isBusy}
                            onClick={() => handleGenerateSfx(scene.id, scene.audio.sfxType as 'ocean_ambience')}
                            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white whitespace-nowrap"
                            title="สร้างไฟล์เสียงประกอบ WAV จริง"
                          >
                            <Music className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        disabled={!ttsAvailable || isBusy}
                        onClick={() => generateForScene(scene.id)}
                        className="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/30 hover:bg-sky-500/30 disabled:opacity-40 text-xs text-sky-200 flex items-center gap-1.5"
                      >
                        {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
                        <span>สร้างเสียง TTS ฉากนี้</span>
                      </button>

                      <label className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>นำเข้าไฟล์เสียง</span>
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadSceneAudio(scene.id, f);
                          }}
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {scene.audio.voiceUrl && (
                        <div className="flex items-center gap-2">
                          <Play className="w-3.5 h-3.5 text-emerald-400" />
                          <audio controls src={scene.audio.voiceUrl} className="h-8 w-56" />
                        </div>
                      )}
                      {scene.audio.sfxUrl && (
                        <audio controls src={scene.audio.sfxUrl} className="h-8 w-44" />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
