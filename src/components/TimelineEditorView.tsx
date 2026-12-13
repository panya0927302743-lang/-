import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Lock,
  Plus,
  Scissors,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { buildTracksFromScenes } from '../data/presets';
import { getTotalDuration } from '../engine/NovaFrameEngine';
import { VideoPreviewPlayer } from './VideoPreviewPlayer';

export function TimelineEditorView() {
  const {
    activeProject,
    updateActiveProject,
    activeSceneId,
    setActiveSceneId,
    currentTime,
    setCurrentTime,
    setIsPlaying,
    addScene,
    deleteScene,
    reorderScenes,
    updateScene,
  } = useStudio();

  const [zoomPxPerSec, setZoomPxPerSec] = useState(28);
  const totalDuration = Math.max(10, getTotalDuration(activeProject.scenes));
  const timelineWidth = Math.max(720, Math.round(totalDuration * zoomPxPerSec));

  const selectedSceneIdx = useMemo(
    () => activeProject.scenes.findIndex((s) => s.id === activeSceneId),
    [activeProject.scenes, activeSceneId]
  );
  const selectedScene = activeProject.scenes[selectedSceneIdx] || activeProject.scenes[0];

  const handleSplitScene = (sceneId: string) => {
    updateActiveProject((prev) => {
      const idx = prev.scenes.findIndex((s) => s.id === sceneId);
      if (idx === -1) return prev;
      const target = prev.scenes[idx];
      if (target.duration < 2) return prev;
      const half = Number((target.duration / 2).toFixed(1));
      const secondHalf = Number((target.duration - half).toFixed(1));

      const cloneA = { ...structuredClone(target), duration: half };
      const cloneB = {
        ...structuredClone(target),
        id: `${target.id}_split_${Date.now()}`,
        title: `${target.title} (ส่วนที่ 2)`,
        duration: secondHalf,
      };
      const nextScenes = [...prev.scenes];
      nextScenes.splice(idx, 1, cloneA, cloneB);
      const reindexed = nextScenes.map((s, i) => ({ ...s, order: i + 1 }));
      return {
        ...prev,
        scenes: reindexed,
        tracks: buildTracksFromScenes(reindexed),
      };
    });
  };

  const toggleTrackMute = (trackId: string) => {
    updateActiveProject((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, muted: !t.muted } : t)),
    }));
  };

  const toggleTrackLock = (trackId: string) => {
    updateActiveProject((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, locked: !t.locked } : t)),
    }));
  };

  const changeTrackVolume = (trackId: string, volume: number) => {
    updateActiveProject((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, volume } : t)),
    }));
  };

  const handleAddTrackLayer = () => {
    updateActiveProject((prev) => ({
      ...prev,
      tracks: [
        ...prev.tracks,
        {
          id: `track_custom_${Date.now()}`,
          name: `Custom Layer ${prev.tracks.length + 1}`,
          type: 'effects',
          muted: false,
          locked: false,
          volume: 1,
          clips: [
            {
              id: `clip_custom_${Date.now()}`,
              label: 'Overlay Effect',
              startTime: Math.min(currentTime, totalDuration - 2),
              duration: 3,
              color: '#38BDF8',
            },
          ],
        },
      ],
    }));
  };

  const handleDeleteCustomTrack = (trackId: string) => {
    updateActiveProject((prev) => ({
      ...prev,
      tracks: prev.tracks.filter((t) => t.id !== trackId),
    }));
  };

  const handleShiftClip = (trackId: string, clipId: string, deltaSec: number) => {
    updateActiveProject((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => {
        if (t.id !== trackId || t.locked) return t;
        return {
          ...t,
          clips: t.clips.map((c) =>
            c.id === clipId
              ? { ...c, startTime: Math.max(0, Number((c.startTime + deltaSec).toFixed(1))) }
              : c
          ),
        };
      }),
    }));
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7">
          <VideoPreviewPlayer compact />
        </div>

        {/* Selected Scene Quick Inspector */}
        <div className="xl:col-span-5 bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">เครื่องมือจัดการฉากบน Timeline</h3>
              <p className="text-xs text-slate-400">
                ฉากที่เลือก: {selectedScene?.title || '-'}
              </p>
            </div>
            <button
              onClick={() => addScene()}
              className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มฉาก</span>
            </button>
          </div>

          {selectedScene && (
            <div className="space-y-3 pt-2 border-t border-white/10">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">ความยาวฉาก (วินาที)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={30}
                      step={0.5}
                      value={selectedScene.duration}
                      onChange={(e) =>
                        updateScene(selectedScene.id, (s) => ({
                          ...s,
                          duration: Math.max(1, Math.min(30, Number(e.target.value) || 4)),
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white font-mono tabular-nums"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">ระดับเสียงพากย์ฉาก</label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={selectedScene.audio.voiceVolume}
                    onChange={(e) =>
                      updateScene(selectedScene.id, (s) => ({
                        ...s,
                        audio: { ...s.audio, voiceVolume: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-sky-500 mt-2.5"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  disabled={selectedSceneIdx <= 0}
                  onClick={() => reorderScenes(selectedSceneIdx, selectedSceneIdx - 1)}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs text-slate-200 flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>ย้ายซ้าย</span>
                </button>
                <button
                  disabled={selectedSceneIdx >= activeProject.scenes.length - 1}
                  onClick={() => reorderScenes(selectedSceneIdx, selectedSceneIdx + 1)}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs text-slate-200 flex items-center gap-1"
                >
                  <span>ย้ายขวา</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleSplitScene(selectedScene.id)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-400/30 hover:bg-indigo-500/30 text-xs text-indigo-200 flex items-center gap-1"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>แยกฉาก (Split)</span>
                </button>
                <button
                  disabled={activeProject.scenes.length <= 1}
                  onClick={() => deleteScene(selectedScene.id)}
                  className="px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-400/30 hover:bg-red-500/25 disabled:opacity-40 text-xs text-red-300 flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ลบฉาก</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Multi-Track Timeline */}
      <div className="bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#0F172A]">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-semibold text-white">Multi-Track Timeline Editor</h3>
            <span className="text-xs text-slate-400 tabular-nums">
              {activeProject.tracks.length} แทร็ก · รวม {totalDuration.toFixed(1)}s
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>ซูม</span>
              <input
                type="range"
                min={16}
                max={64}
                value={zoomPxPerSec}
                onChange={(e) => setZoomPxPerSec(Number(e.target.value))}
                className="w-24 accent-sky-500"
              />
            </div>
            <button
              onClick={handleAddTrackLayer}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-200 flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่ม Track/Layer</span>
            </button>
          </div>
        </div>

        <div className="flex overflow-x-auto">
          {/* Left Track Headers */}
          <div className="w-56 shrink-0 border-r border-white/10 bg-[#0F172A]">
            <div className="h-8 border-b border-white/10 px-3 flex items-center text-[11px] font-medium text-slate-400">
              แทร็กและระดับเสียง
            </div>
            {activeProject.tracks.map((track) => (
              <div
                key={track.id}
                className="h-14 border-b border-white/10 px-3 flex flex-col justify-center gap-1"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-medium text-slate-200 truncate">{track.name}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => toggleTrackMute(track.id)}
                      className={`p-1 rounded ${
                        track.muted ? 'text-red-400 bg-red-500/10' : 'text-slate-400 hover:text-white'
                      }`}
                      title="ปิด/เปิดเสียงแทร็ก"
                    >
                      {track.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => toggleTrackLock(track.id)}
                      className={`p-1 rounded ${
                        track.locked ? 'text-amber-400 bg-amber-500/10' : 'text-slate-400 hover:text-white'
                      }`}
                      title="ล็อก/ปลดล็อกแทร็ก"
                    >
                      {track.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                    {track.id.startsWith('track_custom_') && (
                      <button
                        onClick={() => handleDeleteCustomTrack(track.id)}
                        className="p-1 rounded text-slate-400 hover:text-red-400"
                        title="ลบแทร็ก"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {(track.type === 'voice' || track.type === 'audio') && (
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={track.volume}
                    onChange={(e) => changeTrackVolume(track.id, Number(e.target.value))}
                    className="w-full h-1 accent-emerald-400"
                  />
                )}
              </div>
            ))}
          </div>

          {/* Right Timeline Grid & Playhead */}
          <div className="flex-1 overflow-x-auto bg-[#080C14]">
            <div className="relative" style={{ width: timelineWidth }}>
              {/* Time Ruler */}
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const clickX = e.clientX - rect.left;
                  const targetSec = Math.max(0, Math.min(totalDuration, clickX / zoomPxPerSec));
                  setIsPlaying(false);
                  setCurrentTime(targetSec);
                }}
                className="h-8 border-b border-white/10 relative cursor-pointer bg-[#0B0F17]"
              >
                {Array.from({ length: Math.ceil(totalDuration) + 1 }).map((_, sec) => (
                  <div
                    key={sec}
                    style={{ left: sec * zoomPxPerSec }}
                    className="absolute top-0 bottom-0 border-l border-white/10 pl-1 text-[10px] font-mono text-slate-500 tabular-nums flex items-center"
                  >
                    {sec % 2 === 0 ? `${sec}s` : ''}
                  </div>
                ))}
              </div>

              {/* Tracks */}
              {activeProject.tracks.map((track) => (
                <div
                  key={track.id}
                  className={`h-14 border-b border-white/10 relative ${
                    track.muted ? 'opacity-45' : ''
                  }`}
                >
                  {track.clips.map((clip) => {
                    const left = clip.startTime * zoomPxPerSec;
                    const width = Math.max(36, clip.duration * zoomPxPerSec - 2);
                    const isSelected = clip.sceneId && clip.sceneId === activeSceneId;
                    return (
                      <div
                        key={clip.id}
                        onClick={() => {
                          setIsPlaying(false);
                          setCurrentTime(clip.startTime + 0.05);
                          if (clip.sceneId) setActiveSceneId(clip.sceneId);
                        }}
                        style={{
                          left,
                          width,
                          backgroundColor: `${clip.color || '#0284C7'}28`,
                          borderColor: isSelected ? '#38BDF8' : `${clip.color || '#0284C7'}80`,
                        }}
                        className="absolute top-1.5 bottom-1.5 rounded-md border px-2 flex items-center justify-between gap-1 cursor-pointer hover:brightness-125 transition-all overflow-hidden"
                      >
                        <span className="text-[11px] font-medium text-slate-100 truncate">
                          {clip.label}
                        </span>
                        {track.id.startsWith('track_custom_') && !track.locked && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleShiftClip(track.id, clip.id, -0.5);
                              }}
                              className="px-1 text-[10px] bg-black/40 rounded text-slate-200"
                            >
                              -
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleShiftClip(track.id, clip.id, 0.5);
                              }}
                              className="px-1 text-[10px] bg-black/40 rounded text-slate-200"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}

              {/* Red/Cyan Playhead */}
              <div
                style={{ left: currentTime * zoomPxPerSec }}
                className="absolute top-0 bottom-0 w-0.5 bg-sky-400 pointer-events-none z-10"
              >
                <div className="w-3 h-3 -ml-[5px] bg-sky-400 rotate-45 -mt-1" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
