import type { PointerEvent as ReactPointerEvent } from 'react';
import { useDrag } from '../dragStore';
import { useGame } from '../store';
import { findBoardAt } from '../lib/boardRegistry';
import { blockIconURL } from '../lib/textures';
import { unlockAudio, sfxClick } from '../lib/audio';
import { speak } from '../lib/tts';
import type { BlockType } from '../types';

/** 손가락보다 살짝 위를 가리키도록 (손가락에 가려지지 않게) */
export const DRAG_OFFSET_Y = 46;

export const BLOCK_NAMES: Record<BlockType, string> = {
  planks: '나무',
  grass: '잔디',
  stone: '돌',
  brick: '벽돌',
  glass: '유리',
  log: '통나무',
  sand: '모래',
  leaves: '나뭇잎',
  gold: '금',
  wool: '양털',
  water: '물',
};

export const FREE_TYPES: BlockType[] = ['grass', 'planks', 'log', 'stone', 'brick', 'glass', 'sand', 'leaves', 'wool', 'gold', 'water'];

function beginDrag(e: ReactPointerEvent, type: BlockType) {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  e.preventDefault();
  unlockAudio();
  const pid = e.pointerId;
  const sx = e.clientX;
  const sy = e.clientY;
  let moved = false;
  useDrag.getState().start(type, sx, sy - DRAG_OFFSET_Y);

  const update = (x: number, y: number) => {
    const py = y - DRAG_OFFSET_Y;
    useDrag.getState().move(x, py);
    const found = findBoardAt(x, py);
    if (!found) return useDrag.getState().setGhost(null);
    const cell = found.handle.pickDrop(x, py);
    if (cell === null) return useDrag.getState().setGhost(null);
    const g = useGame.getState();
    const blocked = (g.board[cell]?.length ?? 0) >= g.boardMaxH;
    useDrag.getState().setGhost({ boardId: found.id, cell, blocked });
  };
  const onMove = (ev: PointerEvent) => {
    if (ev.pointerId !== pid) return;
    if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) moved = true;
    update(ev.clientX, ev.clientY);
  };
  const finish = (ev: PointerEvent, cancelled: boolean) => {
    if (ev.pointerId !== pid) return;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    const ghost = useDrag.getState().ghost;
    useDrag.getState().end();
    if (cancelled) return;
    if (ghost) {
      useGame.getState().place(ghost.cell, type);
    } else if (!moved) {
      // 그냥 톡 눌렀을 때: 사용법 안내
      const g = useGame.getState();
      if (g.mode === 4 || g.screen === 'editor') g.setFreeType(type);
      sfxClick();
      g.showToast('블록을 꾹 누른 채로 판 위로 끌어다 놓아요!', 'info', false);
      if (g.settings.autoRead) speak('블록을 꾹 누른 채로 판 위로 끌어다 놓아요.');
    }
  };
  const onUp = (ev: PointerEvent) => finish(ev, false);
  const onCancel = (ev: PointerEvent) => finish(ev, true);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
}

function PaletteItem({ type, big, small, selected }: { type: BlockType; big?: boolean; small?: boolean; selected?: boolean }) {
  const dragging = useDrag((s) => s.type === type);
  const size = big ? 88 : small ? 50 : 64;
  const w = big ? 132 : small ? '100%' : 84;
  const h = big ? 124 : small ? 76 : 92;
  return (
    <div
      onPointerDown={(e) => beginDrag(e, type)}
      className={`relative flex flex-col items-center justify-center rounded-xl border-[3px] border-[#1b1b1b] bg-gradient-to-b from-[#6b5436] to-[#4a3a25] shadow-[inset_0_3px_0_rgba(255,255,255,0.2),0_4px_0_rgba(0,0,0,0.35)] select-none ${
        selected ? 'outline outline-4 outline-[#fff36b]' : ''
      } ${dragging ? 'opacity-60' : ''}`}
      style={{ touchAction: 'none', width: w, height: h, cursor: 'grab' }}
      role="button"
      aria-label={`${BLOCK_NAMES[type]} 블록 끌어오기`}
    >
      <img src={blockIconURL(type)} width={size} height={size} alt="" draggable={false} style={{ imageRendering: 'pixelated' }} />
      <span className="text-[15px] font-extrabold text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.6)] leading-none -mt-0.5">
        {BLOCK_NAMES[type]}
      </span>
    </div>
  );
}

export function BlockPalette({ types, label = '블록 보관함', grid }: { types: BlockType[]; label?: string; grid?: boolean }) {
  const freeType = useGame((s) => s.freeType);
  const single = types.length === 1;
  if (grid)
    return (
      <div className="mc-panel p-2">
        <div className="text-[14px] font-bold text-amber-100 mb-1.5 px-1">🧰 블록 보관함 · 끌어서 쌓기 👆</div>
        <div className="grid grid-cols-3 gap-1.5">
          {types.map((t) => (
            <PaletteItem key={t} type={t} small />
          ))}
        </div>
      </div>
    );
  return (
    <div className="mc-panel flex items-center gap-3 px-3 py-2 min-w-0">
      <div className="flex flex-col items-center shrink-0 px-1">
        <span className="text-2xl leading-none">🧰</span>
        <span className="text-[13px] font-bold text-amber-100 mt-1 whitespace-nowrap">{label}</span>
        {single && <span className="text-[12px] text-amber-200/80 whitespace-nowrap">끌어서 쌓기 👆</span>}
      </div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar py-1 px-1" style={{ touchAction: 'pan-x' }}>
        {types.map((t) => (
          <PaletteItem key={t} type={t} big={single} selected={!single && freeType === t} />
        ))}
      </div>
    </div>
  );
}

/** 끌고 있는 블록을 손가락 위에 띄워 보여줌 */
export function DragLayer() {
  const type = useDrag((s) => s.type);
  const x = useDrag((s) => s.x);
  const y = useDrag((s) => s.y);
  const ghost = useDrag((s) => s.ghost);
  if (!type) return null;
  return (
    <div
      className="pointer-events-none fixed z-50"
      style={{ left: x, top: y, transform: `translate(-50%, -50%) scale(${ghost ? 0.55 : 1})`, transition: 'transform 120ms' }}
    >
      <img
        src={blockIconURL(type)}
        width={84}
        height={84}
        alt=""
        style={{ imageRendering: 'pixelated', filter: 'drop-shadow(0 10px 8px rgba(0,0,0,0.35))', opacity: ghost ? 0.35 : 1 }}
      />
      <div className="absolute left-1/2 top-full -translate-x-1/2 w-3 h-3 rounded-full bg-white border-2 border-black/50" />
    </div>
  );
}
