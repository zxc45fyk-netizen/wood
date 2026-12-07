import { create } from 'zustand';
import type { BlockType } from './types';

/** 드래그 상태는 매 프레임 바뀌므로 메인 store와 분리 */
interface DragState {
  type: BlockType | null;
  x: number;
  y: number;
  /** 고스트 블록이 표시될 칸 (boardId별) */
  ghost: { boardId: string; cell: number; blocked: boolean } | null;
  start: (type: BlockType, x: number, y: number) => void;
  move: (x: number, y: number) => void;
  setGhost: (g: DragState['ghost']) => void;
  end: () => void;
}

export const useDrag = create<DragState>()((set) => ({
  type: null,
  x: 0,
  y: 0,
  ghost: null,
  start: (type, x, y) => set({ type, x, y, ghost: null }),
  move: (x, y) => set({ x, y }),
  setGhost: (ghost) =>
    set((s) =>
      s.ghost?.cell === ghost?.cell && s.ghost?.boardId === ghost?.boardId && s.ghost?.blocked === ghost?.blocked
        ? s
        : { ghost },
    ),
  end: () => set({ type: null, ghost: null }),
}));
