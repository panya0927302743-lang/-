import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Film,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import type {
  AnimationPreset,
  BackgroundType,
  EasingType,
  SceneEffects,
  TransitionType,
  VisualElement,
  VisualElementType,
} from '../types/studio';
import { VideoPreviewPlayer } from './VideoPreviewPlayer';

export function AnimationStudioView({ initialTab = 'animation' }: { initialTab?: 'storyboard' | 'animation' | 'character' | 'background' | 'vfx' | 'transitions' | 'subtitles' }) {
  const {
    activeProject,
    activeSceneId,
    setActiveSceneId,
    updateScene,
    addScene,
    deleteScene,
    reorderScenes,
    setCurrentTime,
    setIsPlaying,
  } = useStudio();

  const [tab, setTab] = useState(initialTab);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  const sceneIdx = useMemo(
    () => Math.max(0, activeProject.scenes.findIndex((s) => s.id === activeSceneId)),
    [activeProject.scenes, activeSceneId]
  );
  const scene = activeProject.scenes[sceneIdx] || activeProject.scenes[0];
  const selectedEl =
    scene?.elements.find((e) => e.id === selectedElementId) || scene?.elements[0] || null;

  const jumpToScene = (idx: number) => {
    const s = activeProject.scenes[idx];
    if (!s) return;
    setActiveSceneId(s.id);
    const startSec = activeProject.scenes
      .slice(0, idx)
      .reduce((sum, item) => sum + item.duration, 0);
    setIsPlaying(false);
    setCurrentTime(startSec + 0.1);
  };

  const addVisualElement = (type: VisualElementType) => {
    if (!scene) return;
    const id = `el_${Date.now()}`;
    const defaults: Record<VisualElementType, Partial<VisualElement>> = {
      kinetic_text: { name: 'ข้อความเคลื่อนไหว', text: 'ข้อความใหม่', fontSize: 40, y: 42, width: 80, height: 18 },
      chart_bar: {
        name: 'กราฟแท่งแอนิเมชัน',
        y: 55,
        width: 74,
        height: 44,
        chartData: [
          { label: 'A', value: 25, color: '#64748B' },
          { label: 'B', value: 60, color: '#38BDF8' },
          { label: 'C', value: 92, color: '#10B981' },
        ],
      },
      chart_line: {
        name: 'กราฟเส้นแอนิเมชัน',
        y: 55,
        width: 74,
        height: 44,
        chartData: [
          { label: '0s', value: 15, color: '#38BDF8' },
          { label: '3s', value: 55, color: '#38BDF8' },
          { label: '6s', value: 95, color: '#38BDF8' },
        ],
      },
      shape_orb: { name: 'แสงวงกลม Orb', width: 32, height: 32, opacity: 0.6 },
      shape_ring: { name: 'วงแหวนหมุน Orbit', width: 30, height: 30, opacity: 0.8 },
      light_ray: { name: 'ลำแสงสเปกตรัมปริซึม', width: 80, height: 44 },
      water_molecule: { name: 'โมเลกุลน้ำ H2O', width: 70, height: 42 },
      glass_vs_ocean: { name: 'เปรียบเทียบแก้ว vs มหาสมุทร', width: 80, height: 44 },
      character_presenter: { name: 'ตัวละครผู้บรรยาย 2D', x: 24, y: 58, width: 26, height: 36 },
      image_layer: { name: 'เลเยอร์รูปภาพ', width: 50, height: 50 },
    };

    const base = defaults[type] || {};
    const newEl: VisualElement = {
      id,
      name: base.name || type,
      type,
      layerOrder: scene.elements.length + 1,
      visible: true,
      x: base.x ?? 50,
      y: base.y ?? 50,
      width: base.width ?? 60,
      height: base.height ?? 30,
      rotation: 0,
      scale: 1,
      opacity: base.opacity ?? 1,
      color: '#38BDF8',
      secondaryColor: '#0EA5E9',
      text: base.text,
      fontSize: base.fontSize,
      chartData: base.chartData,
      animationPreset: type === 'chart_bar' ? 'chart_grow' : 'kinetic_pop',
      keyframes: [
        { timeOffset: 0, x: base.x ?? 50, y: (base.y ?? 50) + 6, scale: 0.88, rotation: 0, opacity: 0, easing: 'power2.out' },
        { timeOffset: 0.3, x: base.x ?? 50, y: base.y ?? 50, scale: 1, rotation: 0, opacity: base.opacity ?? 1, easing: 'power2.out' },
        { timeOffset: 1, x: base.x ?? 50, y: base.y ?? 50, scale: 1.03, rotation: 0, opacity: base.opacity ?? 1, easing: 'linear' },
      ],
    };

    updateScene(scene.id, (prev) => ({
      ...prev,
      elements: [...prev.elements, newEl],
    }));
    setSelectedElementId(id);
  };

  const updateElement = (elId: string, updater: (el: VisualElement) => VisualElement) => {
    if (!scene) return;
    updateScene(scene.id, (prev) => ({
      ...prev,
      elements: prev.elements.map((el) => (el.id === elId ? updater(el) : el)),
    }));
  };

  if (!scene) return null;

  return (
    <div className="space-y-5">
      {/* Scene Strip */}
      <div className="bg-[#111827] border border-white/10 rounded-xl p-3 flex items-center gap-2 overflow-x-auto">
        {activeProject.scenes.map((s, idx) => (
          <button
            key={s.id}
            onClick={() => jumpToScene(idx)}
            className={`px-3.5 py-2 rounded-lg border text-left transition-colors shrink-0 min-w-[165px] ${
              s.id === scene.id
                ? 'bg-sky-500/15 border-sky-400 text-white'
                : 'bg-[#0B0F17] border-white/10 text-slate-400 hover:text-slate-100'
            }`}
          >
            <div className="text-xs font-semibold truncate">{s.title}</div>
            <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
              {s.duration}s · {s.elements.length} เลเยอร์ · {s.transition.type}
            </div>
          </button>
        ))}
        <button
          onClick={() => addScene()}
          className="px-3.5 py-2 rounded-lg border border-dashed border-white/20 hover:border-sky-400 text-xs text-sky-400 flex items-center gap-1 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มฉาก</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-6">
          <VideoPreviewPlayer />
        </div>

        {/* Studio Controls */}
        <div className="xl:col-span-6 bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
          {/* Mode Tabs */}
          <div className="px-3 py-2 border-b border-white/10 bg-[#0F172A] flex items-center gap-1 overflow-x-auto">
            {(
              [
                ['animation', 'เลเยอร์และคีย์เฟรม'],
                ['storyboard', 'Storyboard & ฉาก'],
                ['background', 'พื้นหลังและกล้อง'],
                ['character', 'ตัวละคร 2D'],
                ['transitions', 'Transition'],
                ['subtitles', 'คำบรรยาย'],
                ['vfx', 'VFX & สี'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === id ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-5 space-y-4 max-h-[560px] overflow-y-auto">
            {tab === 'storyboard' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">ชื่อฉาก</label>
                    <input
                      type="text"
                      value={scene.title}
                      onChange={(e) => updateScene(scene.id, (s) => ({ ...s, title: e.target.value }))}
                      className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">ความยาวฉาก (วินาที)</label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      step={0.5}
                      value={scene.duration}
                      onChange={(e) =>
                        updateScene(scene.id, (s) => ({
                          ...s,
                          duration: Math.max(1, Number(e.target.value) || 5),
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white font-mono"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={sceneIdx <= 0}
                    onClick={() => reorderScenes(sceneIdx, sceneIdx - 1)}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs text-slate-200 flex items-center gap-1"
                  >
                    <ArrowUp className="w-3.5 h-3.5" /> ย้ายขึ้น
                  </button>
                  <button
                    disabled={sceneIdx >= activeProject.scenes.length - 1}
                    onClick={() => reorderScenes(sceneIdx, sceneIdx + 1)}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs text-slate-200 flex items-center gap-1"
                  >
                    <ArrowDown className="w-3.5 h-3.5" /> ย้ายลง
                  </button>
                  <button
                    disabled={activeProject.scenes.length <= 1}
                    onClick={() => deleteScene(scene.id)}
                    className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-300 text-xs flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> ลบฉากนี้
                  </button>
                </div>
              </div>
            )}

            {tab === 'animation' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-sky-400" /> เลเยอร์ในฉาก ({scene.elements.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['kinetic_text', '+ ข้อความ'],
                        ['chart_bar', '+ กราฟแท่ง'],
                        ['chart_line', '+ กราฟเส้น'],
                        ['light_ray', '+ ปริซึมแสง'],
                        ['water_molecule', '+ โมเลกุลน้ำ'],
                        ['shape_ring', '+ วงแหวน'],
                      ] as Array<[VisualElementType, string]>
                    ).map(([type, lbl]) => (
                      <button
                        key={type}
                        onClick={() => addVisualElement(type)}
                        className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-sky-500/20 text-[11px] text-slate-200"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Layer list */}
                <div className="space-y-1.5">
                  {scene.elements.map((el) => (
                    <div
                      key={el.id}
                      onClick={() => setSelectedElementId(el.id)}
                      className={`px-3 py-2 rounded-lg border flex items-center justify-between cursor-pointer ${
                        selectedEl?.id === el.id
                          ? 'bg-sky-500/15 border-sky-400'
                          : 'bg-[#0B0F17] border-white/10'
                      }`}
                    >
                      <div className="text-xs text-white truncate">
                        {el.name} <span className="text-slate-500">· {el.type}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            updateElement(el.id, (prev) => ({ ...prev, visible: !prev.visible }));
                          }}
                          className="p-1 text-slate-400 hover:text-white"
                        >
                          {el.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            updateScene(scene.id, (s) => ({
                              ...s,
                              elements: s.elements.filter((item) => item.id !== el.id),
                            }));
                          }}
                          className="p-1 text-slate-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Selected Element Keyframe Properties */}
                {selectedEl && (
                  <div className="pt-3 border-t border-white/10 space-y-3">
                    <div className="text-xs font-semibold text-sky-300">
                      ปรับแต่งแอนิเมชัน & Keyframe: {selectedEl.name}
                    </div>
                    {selectedEl.type === 'kinetic_text' && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] text-slate-400 mb-1">ข้อความ</label>
                          <input
                            type="text"
                            value={selectedEl.text || ''}
                            onChange={(e) =>
                              updateElement(selectedEl.id, (el) => ({ ...el, text: e.target.value }))
                            }
                            className="w-full px-3 py-1.5 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">ขนาดฟอนต์</label>
                          <input
                            type="number"
                            min={16}
                            max={96}
                            value={selectedEl.fontSize || 40}
                            onChange={(e) =>
                              updateElement(selectedEl.id, (el) => ({
                                ...el,
                                fontSize: Number(e.target.value) || 40,
                              }))
                            }
                            className="w-full px-3 py-1.5 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white font-mono"
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">สีหลัก</label>
                        <input
                          type="color"
                          value={selectedEl.color || '#38BDF8'}
                          onChange={(e) =>
                            updateElement(selectedEl.id, (el) => ({ ...el, color: e.target.value }))
                          }
                          className="w-full h-9 bg-[#0B0F17] border border-white/10 rounded-lg cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Preset</label>
                        <select
                          value={selectedEl.animationPreset}
                          onChange={(e) =>
                            updateElement(selectedEl.id, (el) => ({
                              ...el,
                              animationPreset: e.target.value as AnimationPreset,
                            }))
                          }
                          className="w-full px-2 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-xs text-white"
                        >
                          <option value="kinetic_pop">Kinetic Pop</option>
                          <option value="fade_slide_up">Fade Slide Up</option>
                          <option value="float_wave">Float Wave</option>
                          <option value="chart_grow">Chart Grow</option>
                          <option value="orbit">Orbit</option>
                          <option value="pulse_glow">Pulse Glow</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Easing (GSAP)</label>
                        <select
                          value={selectedEl.keyframes[1]?.easing || 'power2.out'}
                          onChange={(e) =>
                            updateElement(selectedEl.id, (el) => ({
                              ...el,
                              keyframes: el.keyframes.map((kf) => ({
                                ...kf,
                                easing: e.target.value as EasingType,
                              })),
                            }))
                          }
                          className="w-full px-2 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-xs text-white"
                        >
                          <option value="power2.out">power2.out</option>
                          <option value="power3.inOut">power3.inOut</option>
                          <option value="back.out">back.out</option>
                          <option value="sine.inOut">sine.inOut</option>
                          <option value="linear">linear</option>
                        </select>
                      </div>
                    </div>

                    {/* Keyframe Start & End Position */}
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-2.5 rounded-lg bg-[#0B0F17] border border-white/10 space-y-2">
                        <div className="text-slate-400 font-medium">Keyframe เริ่มต้น (0%)</div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] text-slate-400">
                            X%
                            <input
                              type="number"
                              value={selectedEl.keyframes[0]?.x ?? selectedEl.x}
                              onChange={(e) =>
                                updateElement(selectedEl.id, (el) => {
                                  const next = [...el.keyframes];
                                  if (next[0]) next[0] = { ...next[0], x: Number(e.target.value) };
                                  return { ...el, keyframes: next };
                                })
                              }
                              className="w-full mt-0.5 px-2 py-1 bg-[#111827] border border-white/10 rounded text-white font-mono"
                            />
                          </label>
                          <label className="text-[11px] text-slate-400">
                            Y%
                            <input
                              type="number"
                              value={selectedEl.keyframes[0]?.y ?? selectedEl.y}
                              onChange={(e) =>
                                updateElement(selectedEl.id, (el) => {
                                  const next = [...el.keyframes];
                                  if (next[0]) next[0] = { ...next[0], y: Number(e.target.value) };
                                  return { ...el, keyframes: next };
                                })
                              }
                              className="w-full mt-0.5 px-2 py-1 bg-[#111827] border border-white/10 rounded text-white font-mono"
                            />
                          </label>
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#0B0F17] border border-white/10 space-y-2">
                        <div className="text-slate-400 font-medium">Keyframe สิ้นสุด (100%)</div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] text-slate-400">
                            X%
                            <input
                              type="number"
                              value={selectedEl.keyframes[selectedEl.keyframes.length - 1]?.x ?? selectedEl.x}
                              onChange={(e) =>
                                updateElement(selectedEl.id, (el) => {
                                  const next = [...el.keyframes];
                                  const last = next.length - 1;
                                  if (last >= 0) next[last] = { ...next[last], x: Number(e.target.value) };
                                  return { ...el, keyframes: next };
                                })
                              }
                              className="w-full mt-0.5 px-2 py-1 bg-[#111827] border border-white/10 rounded text-white font-mono"
                            />
                          </label>
                          <label className="text-[11px] text-slate-400">
                            Y%
                            <input
                              type="number"
                              value={selectedEl.keyframes[selectedEl.keyframes.length - 1]?.y ?? selectedEl.y}
                              onChange={(e) =>
                                updateElement(selectedEl.id, (el) => {
                                  const next = [...el.keyframes];
                                  const last = next.length - 1;
                                  if (last >= 0) next[last] = { ...next[last], y: Number(e.target.value) };
                                  return { ...el, keyframes: next };
                                })
                              }
                              className="w-full mt-0.5 px-2 py-1 bg-[#111827] border border-white/10 rounded text-white font-mono"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'background' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">รูปแบบพื้นหลังเคลื่อนไหว</label>
                    <select
                      value={scene.background.type}
                      onChange={(e) =>
                        updateScene(scene.id, (s) => ({
                          ...s,
                          background: { ...s.background, type: e.target.value as BackgroundType },
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-xs text-white"
                    >
                      <option value="ocean_caustics">คลื่นแสงใต้น้ำ (Ocean Caustics)</option>
                      <option value="prism_light">แสงปริซึม (Prism Light)</option>
                      <option value="deep_gradient">ไล่เฉดลึก (Deep Gradient)</option>
                      <option value="starfield">อวกาศและดาว (Starfield)</option>
                      <option value="grid_tech">ตารางเทค (Grid Tech)</option>
                      <option value="sunset_cinema">โทนภาพยนตร์อบอุ่น (Cinema)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">สีหลัก</label>
                    <input
                      type="color"
                      value={scene.background.primaryColor}
                      onChange={(e) =>
                        updateScene(scene.id, (s) => ({
                          ...s,
                          background: { ...s.background, primaryColor: e.target.value },
                        }))
                      }
                      className="w-full h-9 bg-[#0B0F17] border border-white/10 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">สีรอง</label>
                    <input
                      type="color"
                      value={scene.background.secondaryColor}
                      onChange={(e) =>
                        updateScene(scene.id, (s) => ({
                          ...s,
                          background: { ...s.background, secondaryColor: e.target.value },
                        }))
                      }
                      className="w-full h-9 bg-[#0B0F17] border border-white/10 rounded-lg"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 space-y-2">
                  <div className="text-xs font-semibold text-white">Camera Pan & Zoom</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <label className="text-slate-400">
                      Zoom เริ่ม
                      <input
                        type="number"
                        step={0.05}
                        min={0.8}
                        max={2}
                        value={scene.camera.startZoom}
                        onChange={(e) =>
                          updateScene(scene.id, (s) => ({
                            ...s,
                            camera: { ...s.camera, startZoom: Number(e.target.value) || 1 },
                          }))
                        }
                        className="w-full mt-1 px-2 py-1.5 bg-[#0B0F17] border border-white/10 rounded text-white font-mono"
                      />
                    </label>
                    <label className="text-slate-400">
                      Zoom จบ
                      <input
                        type="number"
                        step={0.05}
                        min={0.8}
                        max={2}
                        value={scene.camera.endZoom}
                        onChange={(e) =>
                          updateScene(scene.id, (s) => ({
                            ...s,
                            camera: { ...s.camera, endZoom: Number(e.target.value) || 1 },
                          }))
                        }
                        className="w-full mt-1 px-2 py-1.5 bg-[#0B0F17] border border-white/10 rounded text-white font-mono"
                      />
                    </label>
                    <label className="text-slate-400">
                      Pan X เริ่ม (%)
                      <input
                        type="number"
                        min={-25}
                        max={25}
                        value={scene.camera.startX}
                        onChange={(e) =>
                          updateScene(scene.id, (s) => ({
                            ...s,
                            camera: { ...s.camera, startX: Number(e.target.value) || 0 },
                          }))
                        }
                        className="w-full mt-1 px-2 py-1.5 bg-[#0B0F17] border border-white/10 rounded text-white font-mono"
                      />
                    </label>
                    <label className="text-slate-400">
                      Pan X จบ (%)
                      <input
                        type="number"
                        min={-25}
                        max={25}
                        value={scene.camera.endX}
                        onChange={(e) =>
                          updateScene(scene.id, (s) => ({
                            ...s,
                            camera: { ...s.camera, endX: Number(e.target.value) || 0 },
                          }))
                        }
                        className="w-full mt-1 px-2 py-1.5 bg-[#0B0F17] border border-white/10 rounded text-white font-mono"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {tab === 'character' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-300">
                  เพิ่มตัวละครผู้บรรยาย 2D แบบเคลื่อนไหว (หายใจและขยับตามจังหวะ) ลงในฉากปัจจุบันเพื่อทำคลิปอธิบายหรือสารคดี
                </p>
                <button
                  onClick={() => addVisualElement('character_presenter')}
                  className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>เพิ่มตัวละครผู้บรรยาย 2D ลงในฉากนี้</span>
                </button>
              </div>
            )}

            {tab === 'transitions' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">รูปแบบการเปลี่ยนฉาก</label>
                  <select
                    value={scene.transition.type}
                    onChange={(e) =>
                      updateScene(scene.id, (s) => ({
                        ...s,
                        transition: { ...s.transition, type: e.target.value as TransitionType },
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
                  >
                    <option value="crossfade">Crossfade (ละลายซ้อน)</option>
                    <option value="wipe_left">Wipe Left (ปาดซ้าย)</option>
                    <option value="zoom_cut">Zoom Cut (ซูมเข้าเปลี่ยนฉาก)</option>
                    <option value="slide_up">Slide Up (เลื่อนขึ้น)</option>
                    <option value="none">None (ตัดตรง)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">ระยะเวลา Transition (วินาที)</label>
                  <input
                    type="number"
                    min={0.2}
                    max={1.5}
                    step={0.1}
                    value={scene.transition.duration}
                    onChange={(e) =>
                      updateScene(scene.id, (s) => ({
                        ...s,
                        transition: {
                          ...s.transition,
                          duration: Math.max(0.2, Math.min(1.5, Number(e.target.value) || 0.5)),
                        },
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white font-mono"
                  />
                </div>
              </div>
            )}

            {tab === 'subtitles' && (
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scene.subtitle.enabled}
                    onChange={(e) =>
                      updateScene(scene.id, (s) => ({
                        ...s,
                        subtitle: { ...s.subtitle, enabled: e.target.checked },
                      }))
                    }
                    className="accent-sky-500"
                  />
                  <span>แสดงคำบรรยายในฉากนี้</span>
                </label>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">ข้อความคำบรรยาย (ภาษาไทย/อังกฤษ)</label>
                  <textarea
                    rows={3}
                    value={scene.subtitle.text}
                    onChange={(e) =>
                      updateScene(scene.id, (s) => ({
                        ...s,
                        subtitle: { ...s.subtitle, text: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">ตำแหน่ง</label>
                  <select
                    value={scene.subtitle.position}
                    onChange={(e) =>
                      updateScene(scene.id, (s) => ({
                        ...s,
                        subtitle: {
                          ...s.subtitle,
                          position: e.target.value as 'bottom' | 'center' | 'top',
                        },
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
                  >
                    <option value="bottom">ด้านล่าง (แนะนำสำหรับสารคดี)</option>
                    <option value="center">กลางจอ (แนะนำสำหรับ Shorts)</option>
                    <option value="top">ด้านบน</option>
                  </select>
                </div>
              </div>
            )}

            {tab === 'vfx' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">โทนสีภาพ (Color Grade)</label>
                  <select
                    value={scene.effects.colorGrade}
                    onChange={(e) =>
                      updateScene(scene.id, (s) => ({
                        ...s,
                        effects: {
                          ...s.effects,
                          colorGrade: e.target.value as SceneEffects['colorGrade'],
                        },
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
                  >
                    <option value="natural">Natural (ธรรมชาติ)</option>
                    <option value="cinematic_teal">Cinematic Teal (สารคดีทะเลลึก)</option>
                    <option value="warm_doc">Warm Documentary (อบอุ่น)</option>
                    <option value="high_contrast">High Contrast</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="text-slate-400">
                    Vignette ({Math.round(scene.effects.vignette * 100)}%)
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={scene.effects.vignette}
                      onChange={(e) =>
                        updateScene(scene.id, (s) => ({
                          ...s,
                          effects: { ...s.effects, vignette: Number(e.target.value) },
                        }))
                      }
                      className="w-full mt-1 accent-sky-500"
                    />
                  </label>
                  <label className="text-slate-400">
                    Particles ({Math.round(scene.effects.particles * 100)}%)
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={scene.effects.particles}
                      onChange={(e) =>
                        updateScene(scene.id, (s) => ({
                          ...s,
                          effects: { ...s.effects, particles: Number(e.target.value) },
                        }))
                      }
                      className="w-full mt-1 accent-sky-500"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
