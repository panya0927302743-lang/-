import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Film,
  GripVertical,
  Link2,
  Plus,
  Search,
  Share2,
  Trash2,
  Users,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import {
  createBoardCard,
  deleteBoardCard,
  getOrCreateBoard,
  moveBoardCard,
  subscribeBoardCards,
  updateBoardSharing,
} from '../lib/firebase';
import type { AspectRatio, Board, BoardCard, BoardColumnId } from '../types/studio';

const COLUMNS: Array<{ id: BoardColumnId; label: string; sub: string }> = [
  { id: 'todo', label: 'รอดำเนินการ', sub: 'สคริปต์ / เตรียมฉาก' },
  { id: 'in_progress', label: 'กำลังผลิต', sub: 'แอนิเมชัน / เสียงพากย์' },
  { id: 'done', label: 'เสร็จสมบูรณ์', sub: 'เรนเดอร์ MP4 แล้ว' },
];

const LOCAL_BOARD_CARDS_KEY = 'nova_local_board_cards_v1';

const INITIAL_LOCAL_CARDS: BoardCard[] = [
  {
    id: 'card_ocean_doc',
    boardId: 'local_board',
    ownerId: 'local',
    title: 'สารคดี: ทำไมทะเลถึงเป็นสีฟ้า?',
    description: '6 ฉากแอนิเมชัน · กราฟดูดกลืนแสง + เสียงพากย์ไทย 36 วินาที',
    column: 'in_progress',
    priority: 'high',
    aspectRatio: '16:9',
    assigneeName: 'NOVA Lead',
    linkedProjectId: 'proj_ocean_blue_doc',
    order: 1,
  },
  {
    id: 'card_shorts_ocean',
    boardId: 'local_board',
    ownerId: 'local',
    title: 'เวอร์ชันแนวตั้ง YouTube Shorts 9:16',
    description: 'Repurpose จากสารคดีทะเลเป็น 9:16 พร้อมซับไตเติลใหญ่กลางจอ',
    column: 'todo',
    priority: 'medium',
    aspectRatio: '9:16',
    assigneeName: 'ทีมตัดต่อ',
    order: 2,
  },
  {
    id: 'card_brand_intro',
    boardId: 'local_board',
    ownerId: 'local',
    title: 'NOVA Brand Kit & Intro Preset',
    description: 'ตั้งค่าฟอนต์ Noto Sans Thai และสีประจำแบรนด์เรียบร้อย',
    column: 'done',
    priority: 'low',
    aspectRatio: '16:9',
    assigneeName: 'Art Director',
    order: 3,
  },
];

export function ProjectBoardView() {
  const {
    user,
    authReady,
    loginWithGoogle,
    sharedBoardIdFromUrl,
    projects,
    setActiveProjectId,
    setRoute,
    createNewProject,
  } = useStudio();

  const [board, setBoard] = useState<Board | null>(null);
  const [cards, setCards] = useState<BoardCard[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_BOARD_CARDS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return INITIAL_LOCAL_CARDS;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [ratioFilter, setRatioFilter] = useState<'all' | AspectRatio>('all');
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<BoardColumnId | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // New card form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPriority, setNewPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [newRatio, setNewRatio] = useState<AspectRatio>('16:9');
  const [newAssignee, setNewAssignee] = useState('');

  const activeBoardId = useMemo(() => {
    if (sharedBoardIdFromUrl) return sharedBoardIdFromUrl;
    if (user) return `board_${user.uid.slice(0, 20)}`;
    return 'local_board';
  }, [sharedBoardIdFromUrl, user]);

  // Persist local fallback when not signed in
  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_BOARD_CARDS_KEY, JSON.stringify(cards));
    }
  }, [cards, user]);

  // Real-time Firestore board sync when authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    let unsub: (() => void) | undefined;
    let cancelled = false;

    (async () => {
      try {
        const b = await getOrCreateBoard(activeBoardId, user.uid, user.displayName || 'NOVA Creator');
        if (cancelled) return;
        setBoard(b);

        unsub = subscribeBoardCards(activeBoardId, async (remoteCards) => {
          if (remoteCards.length === 0 && !sharedBoardIdFromUrl) {
            // Seed initial cards once for the owner's brand new board
            for (const c of INITIAL_LOCAL_CARDS) {
              await createBoardCard(
                activeBoardId,
                { ...c, boardId: activeBoardId, ownerId: user.uid },
                user.uid
              );
            }
          } else {
            setCards(remoteCards);
          }
        });
      } catch (err) {
        console.error('Board sync error:', err);
      }
    })();

    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, [authReady, user, activeBoardId, sharedBoardIdFromUrl]);

  const filteredCards = useMemo(() => {
    return cards.filter((c) => {
      if (priorityFilter !== 'all' && c.priority !== priorityFilter) return false;
      if (ratioFilter !== 'all' && c.aspectRatio !== ratioFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${c.title} ${c.description || ''} ${c.assigneeName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cards, priorityFilter, ratioFilter, searchQuery]);

  const shareUrl = useMemo(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('board', activeBoardId);
    return url.toString();
  }, [activeBoardId]);

  const handleCopyShareLink = async () => {
    try {
      if (user && board && !board.isShared && board.ownerId === user.uid) {
        await updateBoardSharing(board.id, board.title, true);
        setBoard({ ...board, isShared: true });
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleMoveCard = async (cardId: string, targetCol: BoardColumnId) => {
    const card = cards.find((c) => c.id === cardId);
    if (!card || card.column === targetCol) return;
    const nextOrder = cards.filter((c) => c.column === targetCol).length + 1;

    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, column: targetCol, order: nextOrder } : c))
    );

    if (user) {
      await moveBoardCard(
        activeBoardId,
        cardId,
        targetCol,
        nextOrder,
        user.displayName || card.assigneeName || 'Teammate'
      );
    }
  };

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const id = `card_${Date.now()}`;
    const card: BoardCard = {
      id,
      boardId: activeBoardId,
      ownerId: user?.uid || 'local',
      title: newTitle.trim(),
      description: newDesc.trim() || undefined,
      column: 'todo',
      priority: newPriority,
      aspectRatio: newRatio,
      assigneeName: newAssignee.trim() || user?.displayName || 'ทีมงาน NOVA',
      order: cards.length + 1,
    };

    setCards((prev) => [...prev, card]);
    setNewTitle('');
    setNewDesc('');
    setShowAddForm(false);

    if (user) {
      await createBoardCard(activeBoardId, card, user.uid);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    setCards((prev) => prev.filter((c) => c.id !== cardId));
    if (user) {
      await deleteBoardCard(activeBoardId, cardId);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Shareable Link Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#111827] border border-white/10 rounded-xl p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-semibold text-white">
              {board?.title || 'กระดานงานผลิตวิดีโอและโปรเจกต์ของฉัน'}
            </h2>
            {sharedBoardIdFromUrl && (
              <span className="text-xs font-medium text-sky-400">· เชื่อมต่อผ่านลิงก์ทีม</span>
            )}
          </div>
          <p className="text-sm text-slate-400">
            ลากการ์ดข้ามคอลัมน์เพื่ออัปเดตสถานะงานร่วมกับทีมแบบเรียลไทม์ หรือเปิดการ์ดเข้าสู่สตูดิโอแอนิเมชันทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!user ? (
            <button
              onClick={loginWithGoogle}
              className="px-4 py-2 rounded-lg bg-white text-slate-900 font-medium text-xs hover:bg-slate-200 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Users className="w-4 h-4" />
              <span>เข้าสู่ระบบ Google เพื่อซิงก์ทีม</span>
            </button>
          ) : (
            <button
              onClick={handleCopyShareLink}
              className="px-4 py-2 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-300 hover:bg-sky-500/25 font-medium text-xs flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              <span>{copiedLink ? 'คัดลอกลิงก์แชร์ทีมแล้ว' : 'คัดลอกลิงก์แชร์บอร์ด'}</span>
            </button>
          )}
          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่มงานใหม่</span>
          </button>
        </div>
      </div>

      {/* Shareable URL display */}
      {user && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#0F172A] border border-white/10 text-xs">
          <div className="flex items-center gap-2 text-slate-300 min-w-0">
            <Link2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="truncate font-mono text-slate-400">{shareUrl}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={board?.isShared ?? true}
                onChange={async (e) => {
                  if (board && board.ownerId === user.uid) {
                    const next = e.target.checked;
                    setBoard({ ...board, isShared: next });
                    await updateBoardSharing(board.id, board.title, next);
                  }
                }}
                className="accent-sky-500"
              />
              <span>เปิดให้เพื่อนร่วมทีมอัปเดตสถานะได้</span>
            </label>
            <button
              onClick={handleCopyShareLink}
              className="text-sky-400 hover:text-sky-300 font-medium flex items-center gap-1 whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>คัดลอก</span>
            </button>
          </div>
        </div>
      )}

      {/* Quick Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#111827] border border-white/10 rounded-xl p-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหางาน โปรเจกต์ หรือผู้รับผิดชอบ..."
            className="w-full pl-9 pr-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-white/10">
            {(['all', 'high', 'medium', 'low'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPriorityFilter(p)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  priorityFilter === p
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {p === 'all' ? 'ทุกความสำคัญ' : p === 'high' ? 'ด่วนมาก' : p === 'medium' ? 'ปกติ' : 'ทั่วไป'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-white/10">
            {(['all', '16:9', '9:16', '1:1'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRatioFilter(r)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  ratioFilter === r
                    ? 'bg-slate-200 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {r === 'all' ? 'ทุกสัดส่วน' : r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Add Card Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddCard}
          className="bg-[#111827] border border-sky-500/30 rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="ชื่องาน / หัวข้อวิดีโอ"
            className="px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="รายละเอียดสั้นๆ"
            className="px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
          />
          <div className="flex gap-2">
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as 'low' | 'medium' | 'high')}
              className="flex-1 px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
            >
              <option value="high">ด่วนมาก</option>
              <option value="medium">ปกติ</option>
              <option value="low">ทั่วไป</option>
            </select>
            <select
              value={newRatio}
              onChange={(e) => setNewRatio(e.target.value as AspectRatio)}
              className="w-24 px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
            </select>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newAssignee}
              onChange={(e) => setNewAssignee(e.target.value)}
              placeholder="ผู้รับผิดชอบ"
              className="flex-1 px-3 py-2 bg-[#0B0F17] border border-white/10 rounded-lg text-sm text-white min-w-0"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs whitespace-nowrap"
            >
              บันทึก
            </button>
          </div>
        </form>
      )}

      {/* Three Draggable Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {COLUMNS.map((col) => {
          const colCards = filteredCards.filter((c) => c.column === col.id);
          const isOver = dragOverCol === col.id;
          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol(col.id);
              }}
              onDragLeave={() => setDragOverCol(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverCol(null);
                const cid = e.dataTransfer.getData('text/plain') || draggedCardId;
                if (cid) handleMoveCard(cid, col.id);
                setDraggedCardId(null);
              }}
              className={`bg-[#111827] border rounded-xl p-4 min-h-[380px] flex flex-col transition-colors ${
                isOver ? 'border-sky-400 bg-sky-950/20' : 'border-white/10'
              }`}
            >
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
                <div>
                  <h3 className="text-sm font-semibold text-white">{col.label}</h3>
                  <p className="text-xs text-slate-400">{col.sub}</p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-300">
                  {colCards.length}
                </span>
              </div>

              <div className="space-y-3 flex-1">
                {colCards.length === 0 ? (
                  <div className="h-32 border border-dashed border-white/10 rounded-lg flex items-center justify-center text-xs text-slate-500">
                    ลากการ์ดมาวางในคอลัมน์นี้
                  </div>
                ) : (
                  colCards.map((card) => (
                    <div
                      key={card.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedCardId(card.id);
                        e.dataTransfer.setData('text/plain', card.id);
                      }}
                      onDragEnd={() => {
                        setDraggedCardId(null);
                        setDragOverCol(null);
                      }}
                      className="bg-[#0B0F17] border border-white/10 hover:border-sky-500/40 rounded-lg p-3.5 cursor-grab active:cursor-grabbing space-y-2.5 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          <GripVertical className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          <h4 className="text-sm font-medium text-slate-100 leading-snug">
                            {card.title}
                          </h4>
                        </div>
                        <button
                          onClick={() => handleDeleteCard(card.id)}
                          className="text-slate-500 hover:text-red-400 p-1 rounded"
                          title="ลบการ์ด"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {card.description && (
                        <p className="text-xs text-slate-400 leading-relaxed pl-6">
                          {card.description}
                        </p>
                      )}

                      {/* Unboxed typographic metadata (Zero-Pill Rule) */}
                      <div className="pl-6 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span
                          className={
                            card.priority === 'high'
                              ? 'text-amber-400 font-medium'
                              : card.priority === 'medium'
                              ? 'text-sky-400'
                              : 'text-slate-400'
                          }
                        >
                          {card.priority === 'high' ? 'ด่วนมาก' : card.priority === 'medium' ? 'ปกติ' : 'ทั่วไป'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{card.aspectRatio}</span>
                        {card.assigneeName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{card.assigneeName}</span>
                          </>
                        )}
                      </div>

                      {/* Mobile-friendly move & Studio link actions */}
                      <div className="pl-6 pt-2 border-t border-white/5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          {COLUMNS.filter((c) => c.id !== card.column).map((target) => (
                            <button
                              key={target.id}
                              onClick={() => handleMoveCard(card.id, target.id)}
                              className="px-2 py-1 text-[11px] rounded bg-white/5 hover:bg-white/10 text-slate-300 transition-colors"
                            >
                              → {target.label}
                            </button>
                          ))}
                        </div>

                        <button
                          onClick={() => {
                            if (card.linkedProjectId && projects.some((p) => p.id === card.linkedProjectId)) {
                              setActiveProjectId(card.linkedProjectId);
                              setRoute('preview');
                            } else {
                              createNewProject(card.title, card.aspectRatio, 'From Board');
                            }
                          }}
                          className="text-xs text-sky-400 hover:text-sky-300 font-medium flex items-center gap-1"
                        >
                          <Film className="w-3.5 h-3.5" />
                          <span>เปิดใน Studio</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Saved Studio Projects List */}
      <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">โปรเจกต์แอนิเมชันทั้งหมด ({projects.length})</h3>
          <button
            onClick={() => setRoute('templates')}
            className="text-xs text-sky-400 hover:text-sky-300 font-medium"
          >
            + สร้างจากเทมเพลต
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {projects.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setActiveProjectId(p.id);
                setRoute('preview');
              }}
              className="text-left p-4 rounded-lg bg-[#0B0F17] border border-white/10 hover:border-sky-500/40 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-white truncate">{p.title}</span>
                <span className="text-xs font-mono text-sky-400 shrink-0">{p.aspectRatio}</span>
              </div>
              <div className="text-xs text-slate-400 flex items-center gap-2 tabular-nums">
                <span>{p.category}</span>
                <span>·</span>
                <span>{p.scenes.length} ฉาก</span>
                <span>·</span>
                <span>{p.scenes.reduce((a, s) => a + s.duration, 0)} วินาที</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
