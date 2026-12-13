import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Film, Layers3, Mic2, Play, RotateCcw, Sparkles, WandSparkles } from 'lucide-react';

type Scene = {
  id: string;
  title: string;
  headline: string;
  narration: string;
  subtitle: string;
  duration: number;
  accent: string;
  background: string;
  motion: 'rise' | 'pan' | 'zoom' | 'slide';
};

type Project = {
  id: string;
  title: string;
  idea: string;
  style: string;
  aspectRatio: '16:9' | '9:16' | '1:1';
  duration: number;
  fps: number;
  scenes: Scene[];
  quality: { score: number; checks: { label: string; passed: boolean }[] };
};

const presetIdeas = [
  'ทำไมทะเลถึงเป็นสีฟ้า',
  'อนาคตของพลังงานสะอาด',
  'วิธีทำงานของสมองอย่างง่าย',
  '10 สิ่งที่ทำให้แบรนด์น่าจดจำ',
];

export default function App() {
  const [idea, setIdea] = useState('');
  const [style, setStyle] = useState('Cinematic Documentary');
  const [aspectRatio, setAspectRatio] = useState<Project['aspectRatio']>('16:9');
  const [duration, setDuration] = useState(30);
  const [project, setProject] = useState<Project | null>(null);
  const [activeScene, setActiveScene] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [command, setCommand] = useState('');
  const [message, setMessage] = useState('');
  const [renderUrl, setRenderUrl] = useState('');
  const [health, setHealth] = useState<Record<string, boolean | string> | null>(null);
  const playTimer = useRef<number | null>(null);

  useEffect(() => {
    fetch('/api/health').then((r) => r.json()).then(setHealth).catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    if (!playing || !project) return;
    playTimer.current = window.setInterval(() => {
      setActiveScene((current) => (current + 1) % project.scenes.length);
    }, 3000);
    return () => {
      if (playTimer.current) window.clearInterval(playTimer.current);
    };
  }, [playing, project]);

  const currentScene = useMemo(
    () => project?.scenes[activeScene] || null,
    [activeScene, project]
  );

  async function createProject() {
    if (!idea.trim() || busy) return;
    setBusy(true);
    setMessage('');
    setRenderUrl('');
    try {
      const res = await fetch('/api/project/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea: idea.trim(), style, aspectRatio, duration }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setProject(data.project);
      setActiveScene(0);
      setMessage('สร้างโปรเจกต์และ Storyboard สำเร็จ');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'สร้างไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  async function editProject() {
    if (!project || !command.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/project/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project, command }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setProject(data.project);
      setMessage(`แก้ไขแล้ว: ${command}`);
      setCommand('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'แก้ไขไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  async function renderProject() {
    if (!project) return;
    setBusy(true);
    setMessage('กำลังสร้างเสียงพากย์และเฟรมวิดีโอด้วย FFmpeg...');
    setRenderUrl('');
    try {
      const res = await fetch('/api/render/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRenderUrl(data.url);
      setMessage('ส่งออก MP4 และตรวจสอบไฟล์สำเร็จ');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Render ไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  const previewClass = aspectRatio === '9:16' ? 'preview portrait' : aspectRatio === '1:1' ? 'preview square' : 'preview';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Sparkles size={18} /></div>
          <div><strong>NOVA</strong><span>Free Studio</span></div>
        </div>
        <nav>
          <button className="nav-item active"><WandSparkles size={17} /> สร้างวิดีโอ</button>
          <button className="nav-item" onClick={() => document.querySelector('.timeline')?.scrollIntoView()}><Layers3 size={17} /> Timeline</button>
          <button className="nav-item" onClick={() => document.querySelector('.command-box')?.scrollIntoView()}><RotateCcw size={17} /> AI Editor</button>
          <button className="nav-item" onClick={renderProject} disabled={!project || busy}><Film size={17} /> Export MP4</button>
        </nav>
        <div className="system-card">
          <span className="status-dot" />
          <div><strong>Fully local</strong><small>{health?.ffmpeg ? 'FFmpeg พร้อม' : 'กำลังตรวจระบบ'}</small></div>
        </div>
      </aside>

      <main>
        <header>
          <div>
            <small>LOCAL AI ANIMATION WORKSPACE</small>
            <h1>สร้างวิดีโอจากไอเดีย</h1>
          </div>
          {project && (
            <button className="primary export-top" onClick={renderProject} disabled={busy}>
              <Download size={17} /> ส่งออก MP4
            </button>
          )}
        </header>

        <section className="generator">
          <textarea
            value={idea}
            onChange={(event) => setIdea(event.target.value)}
            placeholder="พิมพ์ไอเดีย เช่น ทำไมดวงจันทร์ดูมีสีทอง?"
          />
          <button className="primary generate" onClick={createProject} disabled={!idea.trim() || busy}>
            <WandSparkles size={18} /> {busy ? 'กำลังสร้าง...' : 'สร้างอัตโนมัติ'}
          </button>

          <div className="preset-row">
            {presetIdeas.map((preset) => (
              <button key={preset} onClick={() => setIdea(preset)}>{preset}</button>
            ))}
          </div>

          <div className="options">
            <label>สไตล์
              <select value={style} onChange={(event) => setStyle(event.target.value)}>
                <option>Cinematic Documentary</option>
                <option>Educational Motion</option>
                <option>Minimal 2D</option>
                <option>Science Explainer</option>
              </select>
            </label>
            <label>อัตราส่วน
              <select value={aspectRatio} onChange={(event) => setAspectRatio(event.target.value as Project['aspectRatio'])}>
                <option value="16:9">16:9 Landscape</option>
                <option value="9:16">9:16 Vertical</option>
                <option value="1:1">1:1 Square</option>
              </select>
            </label>
            <label>ความยาว
              <select value={duration} onChange={(event) => setDuration(Number(event.target.value))}>
                <option value={18}>18 วินาที</option>
                <option value={30}>30 วินาที</option>
                <option value={45}>45 วินาที</option>
                <option value={60}>60 วินาที</option>
              </select>
            </label>
          </div>
        </section>

        {message && <div className="message">{message}</div>}

        {project && currentScene && (
          <>
            <section className="workspace">
              <div className="canvas-column">
                <div className={previewClass} style={{ '--accent': currentScene.accent, '--bg': currentScene.background } as React.CSSProperties}>
                  <div className="orb orb-one" />
                  <div className="orb orb-two" />
                  <div className={`scene-title motion-${currentScene.motion}`}>
                    <span>{currentScene.title}</span>
                    <h2>{currentScene.headline}</h2>
                    <p>{currentScene.subtitle}</p>
                  </div>
                  {playing && <div className="scanline" />}
                </div>
                <div className="player-controls">
                  <button className="icon-button" onClick={() => setActiveScene(Math.max(0, activeScene - 1))}>‹</button>
                  <button className="play-button" onClick={() => setPlaying((value) => !value)}>{playing ? 'Ⅱ' : <Play size={16} fill="currentColor" />}</button>
                  <button className="icon-button" onClick={() => setActiveScene(Math.min(project.scenes.length - 1, activeScene + 1))}>›</button>
                  <span>{String(activeScene + 1).padStart(2, '0')} / {String(project.scenes.length).padStart(2, '0')}</span>
                </div>
              </div>

              <aside className="inspector">
                <div className="panel-heading"><div><small>PROJECT</small><strong>{project.title}</strong></div><span>{project.quality.score}%</span></div>
                <div className="stats">
                  <div><strong>{project.scenes.length}</strong><span>ฉาก</span></div>
                  <div><strong>{project.duration}s</strong><span>เวลา</span></div>
                  <div><strong>{project.fps}</strong><span>FPS</span></div>
                </div>
                <div className="checks">
                  <h3>Quality Check</h3>
                  {project.quality.checks.map((check) => (
                    <div key={check.label}><span className={check.passed ? 'pass' : 'fail'}>{check.passed ? '✓' : '!'}</span>{check.label}</div>
                  ))}
                </div>
              </aside>
            </section>

            <section className="timeline">
              <div className="section-title"><div><small>TIMELINE</small><h2>Storyboard</h2></div></div>
              <div className="scene-list">
                {project.scenes.map((scene, index) => (
                  <button
                    key={scene.id}
                    className={index === activeScene ? 'scene-card active' : 'scene-card'}
                    onClick={() => setActiveScene(index)}
                  >
                    <div className="scene-thumb" style={{ background: `linear-gradient(135deg, ${scene.background}, ${scene.accent})` }}>
                      <span>{String(index + 1).padStart(2, '0')}</span>
                    </div>
                    <strong>{scene.title}</strong>
                    <small>{scene.duration}s · {scene.motion}</small>
                  </button>
                ))}
              </div>
            </section>

            <section className="command-box">
              <div className="section-title"><div><small>AI EDITOR</small><h2>แก้ไขด้วยคำสั่งภาษาธรรมชาติ</h2></div></div>
              <div className="command-row">
                <input
                  value={command}
                  onChange={(event) => setCommand(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && editProject()}
                  placeholder='เช่น "ทำวิดีโอให้ Cinematic มากขึ้น"'
                />
                <button className="secondary" onClick={editProject} disabled={!command.trim() || busy}>แก้ไข</button>
              </div>
              {renderUrl && (
                <a className="download-card" href={renderUrl} download>
                  <Download size={20} />
                  <div><strong>ดาวน์โหลด MP4</strong><span>พร้อมคำบรรยายและเสียงพากย์ภาษาไทย</span></div>
                </a>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
