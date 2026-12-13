import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FolderOpen,
  LayoutTemplate,
  LogIn,
  LogOut,
  Palette,
  Play,
  Plus,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { STUDIO_TEMPLATES } from '../data/presets';
import { getTotalDuration } from '../engine/NovaFrameEngine';
import type { BrandKit, StudioRoute } from '../types/studio';
import { VideoPreviewPlayer } from './VideoPreviewPlayer';

export function HomeOverviewView() {
  const {
    activeProject,
    projects,
    setRoute,
    setActiveProjectId,
    renderHistory,
    mediaLibrary,
    createNewProject,
  } = useStudio();

  const [quickTitle, setQuickTitle] = useState('');

  return (
    <div className="space-y-6">
      {/* Hero Workspace Banner */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-5 bg-[#111827] border border-white/10 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="text-xs font-medium text-sky-400">NOVA Frame Engine V1 · Active Project</div>
            <h1 className="text-2xl font-bold text-white leading-snug text-balance">
              {activeProject.title}
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              {activeProject.topic || 'โปรเจกต์แอนิเมชันพร้อมสคริปต์ คำบรรยายภาษาไทย การเคลื่อนกล้อง และระบบส่งออก MP4 จริง'}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums pt-1">
              <span>{activeProject.scenes.length} ฉาก</span>
              <span>·</span>
              <span>{getTotalDuration(activeProject.scenes)} วินาที</span>
              <span>·</span>
              <span>{activeProject.aspectRatio}</span>
              <span>·</span>
              <span>{activeProject.fps} FPS</span>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-white/10">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setRoute('animation_studio')}
                className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>แก้ไขแอนิเมชันและฉาก</span>
              </button>
              <button
                onClick={() => setRoute('voice_studio')}
                className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium flex items-center gap-1.5"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>สร้างเสียงพากย์ไทย</span>
              </button>
              <button
                onClick={() => setRoute('renderer')}
                className="px-4 py-2 rounded-lg bg-emerald-500/15 border border-emerald-400/30 hover:bg-emerald-500/25 text-emerald-300 text-xs font-medium"
              >
                Export MP4 จริง
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!quickTitle.trim()) return;
                createNewProject(quickTitle.trim(), '16:9');
                setQuickTitle('');
              }}
              className="flex gap-2 pt-1"
            >
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="ตั้งชื่อโปรเจกต์ใหม่แล้วเริ่มสร้าง..."
                className="flex-1 px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-xs text-white"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> สร้างใหม่
              </button>
            </form>
          </div>
        </div>

        <div className="xl:col-span-7">
          <VideoPreviewPlayer compact />
        </div>
      </div>

      {/* Real KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-white/10 rounded-xl p-4">
          <div className="text-xs text-slate-400">โปรเจกต์ทั้งหมด</div>
          <div className="text-2xl font-bold text-white tabular-nums mt-1">{projects.length}</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-4">
          <div className="text-xs text-slate-400">ฉากในโปรเจกต์ปัจจุบัน</div>
          <div className="text-2xl font-bold text-white tabular-nums mt-1">{activeProject.scenes.length}</div>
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

      {/* Quick Workflows */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={() => setRoute('projects')}
          className="text-left p-5 rounded-xl bg-[#111827] border border-white/10 hover:border-sky-400/50 transition-colors space-y-1.5"
        >
          <div className="text-sm font-semibold text-white">กระดานงานทีม 3 คอลัมน์</div>
          <p className="text-xs text-slate-400">
            ลากการ์ดเปลี่ยนสถานะ กรองงานด่วน และแชร์ลิงก์ให้เพื่อนร่วมทีมอัปเดตพร้อมกัน
          </p>
        </button>
        <button
          onClick={() => setRoute('ai_director')}
          className="text-left p-5 rounded-xl bg-[#111827] border border-white/10 hover:border-sky-400/50 transition-colors space-y-1.5"
        >
          <div className="text-sm font-semibold text-white">AI Director กำกับวิดีโอ</div>
          <p className="text-xs text-slate-400">
            ใส่หัวข้อหรือสคริปต์เพื่อให้ Gemini แบ่งฉาก ออกแบบมุมกล้อง และเขียนคำบรรยาย
          </p>
        </button>
        <button
          onClick={() => setRoute('timeline')}
          className="text-left p-5 rounded-xl bg-[#111827] border border-white/10 hover:border-sky-400/50 transition-colors space-y-1.5"
        >
          <div className="text-sm font-semibold text-white">Multi-Track Timeline Editor</div>
          <p className="text-xs text-slate-400">
            จัดการ 7 แทร็ก แยกฉาก ปรับระดับเสียง และซิงก์คำบรรยายกับภาพ 30 FPS
          </p>
        </button>
      </div>

      {/* Recent Projects Strip */}
      <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">โปรเจกต์ล่าสุด</h3>
          <button onClick={() => setRoute('projects')} className="text-xs text-sky-400">
            ดูทั้งหมด →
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

export function TemplatesView() {
  const { createProjectFromTemplate } = useStudio();
  const [catFilter, setCatFilter] = useState('all');
  const categories = ['all', ...Array.from(new Set(STUDIO_TEMPLATES.map((t) => t.category)))];

  const list =
    catFilter === 'all'
      ? STUDIO_TEMPLATES
      : STUDIO_TEMPLATES.filter((t) => t.category === catFilter);

  return (
    <div className="space-y-5">
      <div className="bg-[#111827] border border-white/10 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">คลังเทมเพลตแอนิเมชัน ({STUDIO_TEMPLATES.length} หมวด)</h2>
          <p className="text-xs text-slate-400">เลือกเทมเพลตเพื่อสร้างโปรเจกต์ใหม่ที่ปรับแก้ฉาก กราฟ เสียง และคำบรรยายได้ทันที</p>
        </div>
        <div className="flex flex-wrap gap-1 bg-[#0B0F17] p-1 rounded-lg border border-white/10">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCatFilter(cat)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                catFilter === cat ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {cat === 'all' ? 'ทั้งหมด' : cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((tpl) => (
          <div
            key={tpl.id}
            className="bg-[#111827] border border-white/10 rounded-xl p-5 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span style={{ color: tpl.accentColor }} className="font-semibold">
                  {tpl.category}
                </span>
                <span className="font-mono tabular-nums">
                  {tpl.aspectRatio} · {tpl.durationSec}s
                </span>
              </div>
              <h3 className="text-base font-semibold text-white">{tpl.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{tpl.description}</p>
            </div>
            <button
              onClick={() => createProjectFromTemplate(tpl)}
              className="w-full py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5"
            >
              <LayoutTemplate className="w-4 h-4" />
              <span>ใช้เทมเพลตนี้สร้างโปรเจกต์</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BrandKitView() {
  const { activeBrandKit, upsertBrandKit, updateActiveProject, user } = useStudio();
  const [draft, setDraft] = useState<BrandKit>(activeBrandKit);
  const [savedToast, setSavedToast] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const kit: BrandKit = {
      ...draft,
      ownerId: user?.uid || 'local',
    };
    await upsertBrandKit(kit);
    updateActiveProject((p) => ({ ...p, brandKitId: kit.id }));
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  return (
    <form onSubmit={handleSave} className="bg-[#111827] border border-white/10 rounded-xl p-6 space-y-5 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Palette className="w-5 h-5 text-sky-400" /> Brand Kit ของสตูดิโอ
          </h2>
          <p className="text-xs text-slate-400">
            บันทึกโลโก้ สีแบรนด์ ฟอนต์ รูปแบบคำบรรยาย และเสียงพากย์มาตรฐานเพื่อใช้ซ้ำได้ในทุกโปรเจกต์
          </p>
        </div>
        {savedToast && <span className="text-xs text-emerald-400 font-medium">บันทึก Brand Kit แล้ว</span>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="block text-slate-400 mb-1">ชื่อ Brand Kit</label>
          <input
            type="text"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">ข้อความโลโก้มุมจอ</label>
          <input
            type="text"
            value={draft.logoText || ''}
            onChange={(e) => setDraft({ ...draft, logoText: e.target.value })}
            className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">สีหลัก</label>
          <input
            type="color"
            value={draft.primaryColor}
            onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
            className="w-full h-10 bg-[#0B0F17] border border-white/10 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">สีเน้น (Accent)</label>
          <input
            type="color"
            value={draft.accentColor}
            onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
            className="w-full h-10 bg-[#0B0F17] border border-white/10 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">ฟอนต์คำบรรยายและหัวข้อ</label>
          <select
            value={draft.fontFamily}
            onChange={(e) => setDraft({ ...draft, fontFamily: e.target.value })}
            className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
          >
            <option value="Noto Sans Thai">Noto Sans Thai (แนะนำ)</option>
            <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
            <option value="Noto Serif Thai">Noto Serif Thai</option>
          </select>
        </div>
        <div>
          <label className="block text-slate-400 mb-1">รูปแบบกล่องคำบรรยาย</label>
          <select
            value={draft.subtitleStyle}
            onChange={(e) =>
              setDraft({ ...draft, subtitleStyle: e.target.value as BrandKit['subtitleStyle'] })
            }
            className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
          >
            <option value="cinematic">Cinematic Dark Box</option>
            <option value="bold_box">Bold Accent Box</option>
            <option value="minimal">Minimal Text Only</option>
          </select>
        </div>
        <div>
          <label className="block text-slate-400 mb-1">เสียงพากย์ประจำแบรนด์</label>
          <select
            value={draft.voicePreset}
            onChange={(e) =>
              setDraft({ ...draft, voicePreset: e.target.value as BrandKit['voicePreset'] })
            }
            className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
          >
            <option value="Kore">Kore (สารคดี)</option>
            <option value="Puck">Puck (สดใส)</option>
            <option value="Charon">Charon (จริงจัง)</option>
            <option value="Fenrir">Fenrir (ทุ้มหนักแน่น)</option>
            <option value="Zephyr">Zephyr (เล่าเรื่อง)</option>
          </select>
        </div>
      </div>

      <button
        type="submit"
        className="px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs"
      >
        บันทึกและใช้งาน Brand Kit กับโปรเจกต์นี้
      </button>
    </form>
  );
}

export function MediaLibraryView() {
  const { mediaLibrary } = useStudio();
  return (
    <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">คลังสื่อ (Media Library)</h2>
          <p className="text-xs text-slate-400">ไฟล์เสียงพากย์ TTS ไฟล์เสียงนำเข้า และ SFX ที่สร้างไว้ในสตูดิโอ</p>
        </div>
        <span className="text-xs font-mono text-slate-400 tabular-nums">{mediaLibrary.length} รายการ</span>
      </div>

      {mediaLibrary.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-400 border border-dashed border-white/10 rounded-lg">
          ยังไม่มีไฟล์สื่อ — ลองสร้างเสียงพากย์หรืออัปโหลดไฟล์ในเมนู Voice Studio
        </div>
      ) : (
        <div className="space-y-2.5">
          {mediaLibrary.map((m) => (
            <div
              key={m.id}
              className="p-3.5 rounded-lg bg-[#0B0F17] border border-white/10 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-medium text-white">{m.name}</div>
                <div className="text-xs text-slate-400">
                  {m.type} · {m.provider || 'local'} · {m.durationSec ? `${m.durationSec.toFixed(1)}s` : ''}
                </div>
              </div>
              <audio controls src={m.url} className="h-8 w-64" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SystemAndCreatorUtilityView({ route }: { route: StudioRoute }) {
  const {
    user,
    loginWithGoogle,
    logout,
    systemHealth,
    refreshHealth,
    activeProject,
    updateActiveProject,
    projects,
    renderHistory,
    setActiveProjectId,
    setRoute,
    lang,
    setLang,
  } = useStudio();

  if (route === 'recent') {
    return (
      <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
          <Clock className="w-5 h-5 text-sky-400" /> โปรเจกต์ล่าสุด
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {projects.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setActiveProjectId(p.id);
                setRoute('preview');
              }}
              className="text-left p-4 rounded-lg bg-[#0B0F17] border border-white/10 hover:border-sky-400/50 space-y-1.5"
            >
              <div className="text-sm font-semibold text-white truncate">{p.title}</div>
              <div className="text-xs text-slate-400 tabular-nums">
                เวอร์ชัน {p.version} · {p.scenes.length} ฉาก · {p.aspectRatio}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (route === 'analytics') {
    const totalRenderBytes = renderHistory.reduce((acc, r) => acc + r.fileSizeBytes, 0);
    return (
      <div className="space-y-5">
        <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
          <h2 className="text-lg font-semibold text-white">สถิติการผลิตในสตูดิโอ (Workspace Analytics)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-lg bg-[#0B0F17] border border-white/10">
              <div className="text-xs text-slate-400">จำนวนโปรเจกต์ทั้งหมด</div>
              <div className="text-2xl font-bold text-white tabular-nums mt-1">{projects.length}</div>
            </div>
            <div className="p-4 rounded-lg bg-[#0B0F17] border border-white/10">
              <div className="text-xs text-slate-400">MP4 ที่ Render สำเร็จ</div>
              <div className="text-2xl font-bold text-emerald-400 tabular-nums mt-1">{renderHistory.length}</div>
            </div>
            <div className="p-4 rounded-lg bg-[#0B0F17] border border-white/10">
              <div className="text-xs text-slate-400">ปริมาณไฟล์ที่ผลิตแล้ว</div>
              <div className="text-2xl font-bold text-sky-400 tabular-nums mt-1">
                {(totalRenderBytes / (1024 * 1024)).toFixed(2)} MB
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-400">
            สถิติยอดวิวจาก YouTube / TikTok API ภายนอก: Coming Soon (ยังไม่ได้เชื่อมต่อ Social Platform OAuth)
          </p>
        </div>
      </div>
    );
  }

  if (route === 'publishing') {
    return (
      <div className="bg-[#111827] border border-white/10 rounded-xl p-6 space-y-4 max-w-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Publishing Manager</h2>
          <span className="text-xs font-medium text-amber-400">Direct Auto-Publish: Coming Soon</span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          การอัปโหลดอัตโนมัติไปยัง YouTube / TikTok / Meta Reels อยู่ระหว่างการเชื่อมต่อ OAuth (Coming Soon) — ในระหว่างนี้คุณสามารถส่งออกไฟล์ MP4 และไฟล์คำบรรยาย .srt ที่พร้อมเผยแพร่ได้ทันทีจากหน้า Export Center
        </p>
        <div className="p-4 rounded-lg bg-[#0B0F17] border border-white/10 space-y-2 text-xs">
          <div className="text-slate-400">ชื่อคลิปแนะนำ:</div>
          <div className="text-white font-medium">{activeProject.title}</div>
          <div className="text-slate-400 pt-2">คำอธิบายคลิป:</div>
          <div className="text-slate-300">
            {activeProject.scenes.map((s) => s.subtitle.text).join(' ')}
          </div>
        </div>
        <button
          onClick={() => setRoute('renderer')}
          className="px-4 py-2 rounded-lg bg-sky-500 text-slate-950 font-semibold text-xs"
        >
          ไปหน้า Export MP4 & SRT
        </button>
      </div>
    );
  }

  if (route === 'api_connections') {
    return (
      <div className="bg-[#111827] border border-white/10 rounded-xl p-6 space-y-4 max-w-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">สถานะการเชื่อมต่อระบบจริง (API Connections)</h2>
          <button
            onClick={refreshHealth}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-200"
          >
            ตรวจสอบอีกครั้ง
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          {[
            ['Gemini AI Director & Translator (Server-side)', systemHealth?.geminiConnected],
            ['Gemini 3.8 Speech / Thai TTS Provider', systemHealth?.ttsConnected],
            ['FFmpeg H.264 / AAC Video Renderer', systemHealth?.ffmpegAvailable],
            ['ฟอนต์ภาษาไทยบนเซิร์ฟเวอร์ (Noto Sans Thai)', systemHealth?.thaiFontsAvailable],
            ['Firebase Auth & Firestore Database', true],
          ].map(([label, ok]) => (
            <div
              key={String(label)}
              className="p-3.5 rounded-lg bg-[#0B0F17] border border-white/10 flex items-center justify-between"
            >
              <span className="text-slate-200">{label}</span>
              <span className={`flex items-center gap-1.5 font-medium ${ok ? 'text-emerald-400' : 'text-red-400'}`}>
                {ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                <span>{ok ? 'เชื่อมต่อพร้อมใช้งาน' : 'ไม่ได้เชื่อมต่อ'}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (route === 'account') {
    return (
      <div className="bg-[#111827] border border-white/10 rounded-xl p-6 space-y-4 max-w-xl">
        <h2 className="text-lg font-semibold text-white">สมาชิกและบัญชีผู้ใช้</h2>
        {user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-4 rounded-lg bg-[#0B0F17] border border-white/10">
              {user.photoURL && (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover"
                />
              )}
              <div>
                <div className="text-sm font-semibold text-white">{user.displayName}</div>
                <div className="text-xs text-slate-400">{user.email}</div>
              </div>
            </div>
            <button
              onClick={logout}
              className="px-4 py-2 rounded-lg bg-red-500/15 border border-red-400/30 text-red-300 text-xs font-medium flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-slate-400">
              ลงชื่อเข้าใช้ด้วย Google เพื่อซิงก์โปรเจกต์แอนิเมชัน Brand Kit และกระดานงานทีมขึ้น Firestore
            </p>
            <button
              onClick={loginWithGoogle}
              className="px-4 py-2 rounded-lg bg-white text-slate-900 font-semibold text-xs flex items-center gap-2"
            >
              <LogIn className="w-4 h-4" />
              <span>เข้าสู่ระบบด้วย Google</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  if (route === 'settings') {
    return (
      <div className="bg-[#111827] border border-white/10 rounded-xl p-6 space-y-4 max-w-xl text-xs">
        <h2 className="text-lg font-semibold text-white">การตั้งค่าสตูดิโอ</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-400 mb-1">ภาษาอินเทอร์เฟซ</label>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as 'th' | 'en')}
              className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-white"
            >
              <option value="th">ภาษาไทย (ค่าเริ่มต้น)</option>
              <option value="en">English (Beta)</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Frame Rate โปรเจกต์</label>
            <select
              value={activeProject.fps}
              onChange={(e) =>
                updateActiveProject((p) => ({ ...p, fps: Number(e.target.value) || 30 }))
              }
              className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-white"
            >
              <option value={24}>24 FPS (Cinematic)</option>
              <option value={30}>30 FPS (ค่าเริ่มต้นแนะนำ)</option>
              <option value={60}>60 FPS (Smooth Motion)</option>
            </select>
          </div>
        </div>
      </div>
    );
  }

  // Help Center
  return (
    <div className="bg-[#111827] border border-white/10 rounded-xl p-6 space-y-4 max-w-3xl text-xs text-slate-300 leading-relaxed">
      <h2 className="text-lg font-semibold text-white flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-sky-400" /> คู่มือการใช้งาน NOVA AI Studio
      </h2>
      <ol className="list-decimal pl-5 space-y-2">
        <li>
          <strong>โปรเจกต์สารคดีตัวอย่าง 6 ฉาก</strong>: โหลดมาให้แล้วในชื่อ <em>"ทำไมทะเลถึงเป็นสีฟ้า ทั้งที่น้ำใสไม่มีสี?"</em> พร้อมการเคลื่อนไหวจริงทุกฉาก กราฟแท่งแอนิเมชัน และคำบรรยายภาษาไทย
        </li>
        <li>
          <strong>สร้างเสียงพากย์จริง</strong>: ไปที่เมนู <em>Voice Studio</em> แล้วกด <em>สร้างเสียงพากย์จริงทุกฉาก</em> หรือนำเข้าไฟล์ .wav/.mp3 ของคุณเอง
        </li>
        <li>
          <strong>ปรับแต่งบน Timeline & Animation Studio</strong>: แก้ไข Keyframe, กล้อง Pan/Zoom, ตัดแบ่งฉาก (Split), และ Preview ที่ 30 FPS แบบเรียลไทม์
        </li>
        <li>
          <strong>Export MP4 จริง</strong>: ไปที่ <em>Video Renderer</em> เพื่อจับเฟรมและรวมวิดีโอ+เสียงด้วย FFmpeg (libx264/aac) พร้อมไฟล์ .srt
        </li>
        <li>
          <strong>กระดานงานทีม 3 คอลัมน์</strong>: ใช้เมนู <em>โปรเจกต์ของฉัน</em> เพื่อลากการ์ดสถานะและคัดลอกลิงก์แชร์ให้เพื่อนร่วมทีมอัปเดตงานร่วมกัน
        </li>
      </ol>
    </div>
  );
}
