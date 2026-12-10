import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WsItem, WsKind, WsLevel } from './lib/worksheet';

export interface WorksheetState {
  tab: 'basic' | 'custom';
  pages: number;
  level: WsLevel | 'auto';
  kinds: WsKind[];
  withAnswers: boolean;
  color: boolean;
  /** 나만의 학습지 */
  customTitle: string;
  customItems: WsItem[];
  editSize: number;
  editHeights: number[];
  editKind: WsKind;
  set: (p: Partial<WorksheetState>) => void;
}

export const useWorksheet = create<WorksheetState>()(
  persist(
    (set) => ({
      tab: 'basic',
      pages: 10,
      level: 'auto',
      kinds: ['count', 'topColor', 'topNumber', 'choose'],
      withAnswers: true,
      color: true,
      customTitle: '나만의 쌓기나무 학습지',
      customItems: [],
      editSize: 3,
      editHeights: Array(9).fill(0),
      editKind: 'count',
      set: (p) => set(p),
    }),
    {
      name: 'voxel-builders-worksheet-v1',
      partialize: ({ set: _s, ...rest }) => rest,
    },
  ),
);
