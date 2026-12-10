import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  Board,
  BlockType,
  Effect,
  LearningMode,
  Mode,
  Problem,
  Screen,
  Settings,
  SuccessInfo,
  ToastInfo,
  ViewState,
  WrongNote,
} from './types';
import {
  DEFAULT_VIEW,
  ELEV_MIN,
  ELEV_NORMAL,
  ELEV_TOP,
  cellCenter,
  diffHeights,
  generateCountProblem,
  generateHeights,
  heightsOf,
  totalOf,
  uid,
} from './lib/grid';
import { BUILDINGS } from './lib/buildings';
import { stageCount, stageParams, starsForAttempts } from './lib/stages';
import { sfxBlocked, sfxFanfare, sfxGentle, sfxPlace, sfxRemove, sfxWhoosh, sfxMagic } from './lib/audio';
import { speak } from './lib/tts';

export const FREE_SIZE = 5;
export const FREE_MAX_H = 6;

export const DEFAULT_SETTINGS: Settings = {
  size: 3,
  maxHeight: 3,
  minBlocks: 3,
  maxBlocks: 8,
  allowXray: true,
  layerColorsDefault: false,
  autoRead: true,
  mode3InstantHint: true,
  rotateStep: 45,
  answerInput: 'pad',
  dragRotate: true,
  unlockAllStages: false,
  blockOutline: true,
};

export type StageProgress = Record<'1' | '2' | '3', number[]>;
const emptyProgress = (): StageProgress => ({
  '1': Array(stageCount(1)).fill(0),
  '2': Array(stageCount(2)).fill(0),
  '3': Array(stageCount(3)).fill(0),
});

export const MODE_INFO: Record<Mode, { title: string; short: string; instruction: string; emoji: string }> = {
  1: {
    title: '똑같이 따라 쌓기',
    short: '따라 쌓기',
    instruction: '왼쪽 모양과 똑같이 블록을 쌓아 보세요.',
    emoji: '🧱',
  },
  2: {
    title: '숨은 블록 찾기',
    short: '개수 세기',
    instruction: '블록이 모두 몇 개인지 세어 보세요. 숨은 블록도 있어요!',
    emoji: '🔍',
  },
  3: {
    title: '바닥 숫자 보고 쌓기',
    short: '숫자 쌓기',
    instruction: '바닥의 숫자만큼 블록을 쌓아 보세요.',
    emoji: '🔢',
  },
  4: {
    title: '자유 건축',
    short: '자유 건축',
    instruction: '마음대로 멋진 건물을 지어 보세요!',
    emoji: '🏡',
  },
};

export const WRONG_MESSAGE = '거의 다 왔어요! 반짝이는 곳을 확인해 볼까요?';

const emptyBoard = (size: number): Board => Array.from({ length: size * size }, () => []);
const cloneBoard = (b: Board): Board => b.map((c) => [...c]);
const boardFromHeights = (h: number[], t: BlockType = 'planks'): Board => h.map((n) => Array(n).fill(t));

const MATERIAL_SOUND: Partial<Record<BlockType, 'wood' | 'stone' | 'glass'>> = {
  stone: 'stone',
  brick: 'stone',
  gold: 'stone',
  sand: 'stone',
  glass: 'glass',
  water: 'glass',
};

const EFFECT_COLOR: Partial<Record<BlockType, string>> = {
  planks: '#c9a26b',
  grass: '#7cc35a',
  stone: '#9a9a9a',
  brick: '#b05a45',
  glass: '#d8f2ff',
  log: '#7a5a34',
  sand: '#efdc9c',
  leaves: '#4f9a3a',
  gold: '#ffd84a',
  wool: '#ffffff',
  water: '#5aa8ee',
};

interface PersistedState {
  stars: number;
  built: string[];
  seenBuilt: number;
  notes: WrongNote[];
  settings: Settings;
  freeBoard: Board;
  townCreation: Board | null;
  solvedCount: number;
  /** 모드별 스테이지 최고 별 (0 = 아직 못 깸) */
  stageProgress: StageProgress;
}

interface SessionState {
  screen: Screen;
  stageMode: LearningMode;
  mode: Mode;
  problem: Problem | null;
  board: Board;
  boardSize: number;
  boardMaxH: number;
  history: Board[];
  view: ViewState;
  xray: boolean;
  layerColors: boolean;
  feedback: boolean;
  attempts: number;
  noteRecorded: boolean;
  lastAnswer: number | null;
  success: SuccessInfo | null;
  toast: ToastInfo | null;
  effects: Effect[];
  freeType: BlockType;
  editorMode: LearningMode;
  teacherOpen: boolean;
  hintPulse: number;
}

interface Actions {
  goLobby: () => void;
  goNotes: () => void;
  goWorksheet: () => void;
  goStages: (mode: LearningMode) => void;
  startStage: (mode: LearningMode, stage: number) => void;
  nextStage: () => void;
  setView: (v: Partial<ViewState>) => void;
  startMode: (mode: Mode) => void;
  loadProblem: (p: Problem) => void;
  nextProblem: () => void;
  place: (cell: number, type?: BlockType) => boolean;
  removeTop: (cell: number) => void;
  undo: () => void;
  clearBoard: () => void;
  rotate: (dir: -1 | 1) => void;
  toggleTop: () => void;
  toggleXray: () => void;
  toggleLayers: () => void;
  check: () => void;
  answer: (n: number) => void;
  dismissSuccess: () => void;
  showToast: (text: string, tone?: ToastInfo['tone'], read?: boolean) => void;
  clearToast: () => void;
  updateSettings: (p: Partial<Settings>) => void;
  setTeacherOpen: (o: boolean) => void;
  openEditor: () => void;
  setEditorMode: (m: LearningMode) => void;
  publishCustom: () => boolean;
  retryNote: (id: string) => void;
  deleteNote: (id: string) => void;
  setFreeType: (t: BlockType) => void;
  saveCreationToTown: () => void;
  markBuiltSeen: () => void;
  resetProgress: () => void;
}

export type GameState = PersistedState & SessionState & Actions;

let effectSeq = 1;
let toastSeq = 1;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function makeProblem(mode: LearningMode, s: Settings): Problem {
  const target =
    mode === 2
      ? generateCountProblem(s.size, s.maxHeight, s.minBlocks, s.maxBlocks)
      : generateHeights(s.size, s.maxHeight, s.minBlocks, s.maxBlocks);
  return { id: uid(), mode, size: s.size, maxHeight: s.maxHeight, target };
}

function makeStageProblem(mode: LearningMode, stage: number): Problem {
  const sp = stageParams(mode, stage);
  const target =
    mode === 2
      ? generateCountProblem(sp.size, sp.maxH, sp.minBlocks, sp.maxBlocks, sp.minHidden)
      : generateHeights(sp.size, sp.maxH, sp.minBlocks, sp.maxBlocks);
  return { id: uid(), mode, size: sp.size, maxHeight: sp.maxH, target, stage };
}

/** 스테이지가 열려 있는지 (앞 스테이지를 깨면 열림) */
export function isStageUnlocked(progress: StageProgress, mode: LearningMode, stage: number, unlockAll: boolean) {
  if (unlockAll || stage === 0) return true;
  return (progress[String(mode) as '1' | '2' | '3']?.[stage - 1] ?? 0) > 0;
}

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      /* persisted */
      stars: 0,
      built: [],
      seenBuilt: 0,
      notes: [],
      settings: DEFAULT_SETTINGS,
      freeBoard: emptyBoard(FREE_SIZE),
      townCreation: null,
      solvedCount: 0,
      stageProgress: emptyProgress(),

      /* session */
      screen: 'lobby',
      stageMode: 1,
      mode: 1,
      problem: null,
      board: emptyBoard(3),
      boardSize: 3,
      boardMaxH: 3,
      history: [],
      view: DEFAULT_VIEW,
      xray: false,
      layerColors: false,
      feedback: false,
      attempts: 0,
      noteRecorded: false,
      lastAnswer: null,
      success: null,
      toast: null,
      effects: [],
      freeType: 'grass',
      editorMode: 1,
      teacherOpen: false,
      hintPulse: 0,

      goLobby: () => set({ screen: 'lobby', success: null, toast: null, teacherOpen: false }),
      goNotes: () => set({ screen: 'notes', success: null, toast: null, teacherOpen: false }),
      goWorksheet: () => set({ screen: 'worksheet', success: null, toast: null, teacherOpen: false }),
      goStages: (mode) => set({ screen: 'stages', stageMode: mode, success: null, toast: null, teacherOpen: false }),
      startStage: (mode, stage) => get().loadProblem(makeStageProblem(mode, stage)),
      nextStage: () => {
        const p = get().problem;
        if (!p || p.stage === undefined) return get().nextProblem();
        const next = p.stage + 1;
        if (next >= stageCount(p.mode)) return get().goStages(p.mode);
        get().loadProblem(makeStageProblem(p.mode, next));
      },
      setView: (v) =>
        set((s) => ({
          view: {
            az: v.az ?? s.view.az,
            el: Math.max(ELEV_MIN, Math.min(ELEV_TOP, v.el ?? s.view.el)),
          },
        })),

      startMode: (mode) => {
        const s = get().settings;
        if (mode === 4) {
          set({
            screen: 'play',
            mode: 4,
            problem: null,
            board: cloneBoard(get().freeBoard),
            boardSize: FREE_SIZE,
            boardMaxH: FREE_MAX_H,
            history: [],
            view: DEFAULT_VIEW,
            xray: false,
            layerColors: false,
            feedback: false,
            success: null,
            toast: null,
            teacherOpen: false,
          });
          return;
        }
        get().loadProblem(makeProblem(mode, s));
      },

      loadProblem: (p) => {
        set({
          screen: 'play',
          mode: p.mode,
          problem: p,
          board: emptyBoard(p.size),
          boardSize: p.size,
          boardMaxH: p.maxHeight,
          history: [],
          view: DEFAULT_VIEW,
          xray: false,
          layerColors: get().settings.layerColorsDefault,
          feedback: false,
          attempts: 0,
          noteRecorded: false,
          lastAnswer: null,
          success: null,
          toast: null,
          effects: [],
          teacherOpen: false,
        });
      },

      nextProblem: () => {
        const { mode, settings, problem } = get();
        if (mode === 4) return;
        // 스테이지 문제면 같은 스테이지의 새 모양, 아니면 선생님 설정 연습 문제
        if (problem?.stage !== undefined) get().loadProblem(makeStageProblem(problem.mode, problem.stage));
        else get().loadProblem(makeProblem(mode as LearningMode, settings));
      },

      place: (cell, type) => {
        const st = get();
        const t = type ?? (st.mode === 4 || st.screen === 'editor' ? st.freeType : 'planks');
        const col = st.board[cell];
        if (!col) return false;
        if (col.length >= st.boardMaxH) {
          sfxBlocked();
          st.showToast(`${st.boardMaxH}층까지만 쌓을 수 있어요.`, 'info', false);
          return false;
        }
        const board = cloneBoard(st.board);
        board[cell].push(t);
        const x = cell % st.boardSize;
        const z = Math.floor(cell / st.boardSize);
        const pos = cellCenter(x, z, col.length, st.boardSize);
        const eff: Effect = { id: effectSeq++, kind: 'dust', pos: [pos[0], pos[1] - 0.45, pos[2]], color: EFFECT_COLOR[t] ?? '#ccc' };
        set({
          board,
          history: [...st.history.slice(-49), st.board],
          effects: [...st.effects.slice(-8), eff],
          ...(st.mode === 4 && st.screen === 'play' ? { freeBoard: board } : {}),
        });
        sfxPlace(MATERIAL_SOUND[t] ?? 'wood');
        setTimeout(() => set((s) => ({ effects: s.effects.filter((e) => e.id !== eff.id) })), 900);
        return true;
      },

      removeTop: (cell) => {
        const st = get();
        const col = st.board[cell];
        if (!col || col.length === 0) return;
        const board = cloneBoard(st.board);
        const t = board[cell].pop()!;
        const x = cell % st.boardSize;
        const z = Math.floor(cell / st.boardSize);
        const pos = cellCenter(x, z, col.length - 1, st.boardSize);
        const eff: Effect = { id: effectSeq++, kind: 'pop', pos, color: EFFECT_COLOR[t] ?? '#ccc' };
        set({
          board,
          history: [...st.history.slice(-49), st.board],
          effects: [...st.effects.slice(-8), eff],
          ...(st.mode === 4 && st.screen === 'play' ? { freeBoard: board } : {}),
        });
        sfxRemove();
        setTimeout(() => set((s) => ({ effects: s.effects.filter((e) => e.id !== eff.id) })), 700);
      },

      undo: () => {
        const st = get();
        if (!st.history.length) return;
        const prev = st.history[st.history.length - 1];
        set({
          board: prev,
          history: st.history.slice(0, -1),
          ...(st.mode === 4 && st.screen === 'play' ? { freeBoard: prev } : {}),
        });
        sfxRemove();
      },

      clearBoard: () => {
        const st = get();
        if (st.board.every((c) => c.length === 0)) return;
        const board = emptyBoard(st.boardSize);
        set({
          board,
          history: [...st.history.slice(-49), st.board],
          ...(st.mode === 4 && st.screen === 'play' ? { freeBoard: board } : {}),
        });
        sfxRemove();
      },

      rotate: (dir) => {
        const st = get();
        set({ view: { ...st.view, az: st.view.az + dir * st.settings.rotateStep } });
        sfxWhoosh();
      },
      toggleTop: () => {
        set((s) => ({ view: { ...s.view, el: s.view.el >= 80 ? ELEV_NORMAL : ELEV_TOP } }));
        sfxWhoosh();
      },
      toggleXray: () => {
        const on = !get().xray;
        set({ xray: on });
        sfxMagic();
        if (on && get().settings.autoRead) speak('엑스레이! 숨은 블록이 반짝반짝 빛나요.');
      },
      toggleLayers: () => {
        const on = !get().layerColors;
        set({ layerColors: on });
        sfxMagic();
        if (on && get().settings.autoRead) speak('층마다 색깔이 달라요. 숫자를 보고 세어 봐요.');
      },

      check: () => {
        const st = get();
        const p = st.problem;
        if (!p || p.mode === 2) return;
        const cur = heightsOf(st.board);
        const d = diffHeights(cur, p.target, p.size);
        if (d.ok) {
          solved();
          return;
        }
        sfxGentle();
        let msg = WRONG_MESSAGE;
        if (totalOf(cur) === 0) msg = '블록을 끌어다 놓아서 쌓아 볼까요?';
        set({ feedback: true, attempts: st.attempts + 1 });
        st.showToast(msg, 'hint');
        recordNote({ userHeights: cur });
      },

      answer: (n) => {
        const st = get();
        const p = st.problem;
        if (!p || p.mode !== 2 || st.success) return;
        const correct = totalOf(p.target);
        set({ lastAnswer: n });
        if (n === correct) {
          solved();
          return;
        }
        sfxGentle();
        set({ attempts: st.attempts + 1, hintPulse: st.hintPulse + 1 });
        const dir = n < correct ? '정답은 그것보다 조금 더 많아요.' : '정답은 그것보다 조금 더 적어요.';
        const xr = st.settings.allowXray ? ' 엑스레이로 숨은 블록을 찾아볼까요?' : ' 돌려 보면서 다시 세어 볼까요?';
        st.showToast(`거의 다 왔어요! ${dir}${xr}`, 'hint');
        recordNote({ userAnswer: n });
      },

      dismissSuccess: () => set({ success: null }),

      showToast: (text, tone = 'info', read = true) => {
        if (toastTimer) clearTimeout(toastTimer);
        set({ toast: { id: toastSeq++, text, tone } });
        if (read && get().settings.autoRead) speak(text);
        toastTimer = setTimeout(() => set({ toast: null }), tone === 'hint' ? 6000 : 2600);
      },
      clearToast: () => set({ toast: null }),

      updateSettings: (patch) => {
        const prev = get().settings;
        const next: Settings = { ...prev, ...patch };
        next.size = Math.max(2, Math.min(5, next.size));
        next.maxHeight = Math.max(2, Math.min(4, next.maxHeight));
        const cap = next.size * next.size * next.maxHeight;
        next.maxBlocks = Math.max(1, Math.min(cap, next.maxBlocks));
        next.minBlocks = Math.max(1, Math.min(next.maxBlocks, next.minBlocks));
        set({ settings: next });
        const st = get();
        const shapeChanged =
          prev.size !== next.size ||
          prev.maxHeight !== next.maxHeight ||
          prev.minBlocks !== next.minBlocks ||
          prev.maxBlocks !== next.maxBlocks;
        if (shapeChanged && st.screen === 'play' && st.mode !== 4) {
          const keepOpen = st.teacherOpen;
          st.loadProblem(makeProblem(st.mode as LearningMode, next));
          set({ teacherOpen: keepOpen });
        }
        if (shapeChanged && st.screen === 'editor') {
          set({ board: emptyBoard(next.size), boardSize: next.size, boardMaxH: next.maxHeight, history: [] });
        }
        if (patch.allowXray === false) set({ xray: false });
        if (patch.layerColorsDefault !== undefined) set({ layerColors: patch.layerColorsDefault });
      },

      setTeacherOpen: (o) => set({ teacherOpen: o }),

      openEditor: () => {
        const s = get().settings;
        set({
          screen: 'editor',
          teacherOpen: false,
          problem: null,
          board: emptyBoard(s.size),
          boardSize: s.size,
          boardMaxH: s.maxHeight,
          history: [],
          view: DEFAULT_VIEW,
          xray: false,
          layerColors: false,
          feedback: false,
          success: null,
          toast: null,
          freeType: 'planks',
        });
      },
      setEditorMode: (m) => set({ editorMode: m }),

      publishCustom: () => {
        const st = get();
        const target = heightsOf(st.board);
        const total = totalOf(target);
        if (total === 0) {
          st.showToast('블록을 1개 이상 쌓아 주세요.', 'info', false);
          return false;
        }
        if (st.editorMode === 2 && total > 25) {
          st.showToast('개수 세기 문제는 25개까지 만들 수 있어요.', 'info', false);
          return false;
        }
        st.loadProblem({
          id: uid(),
          mode: st.editorMode,
          size: st.boardSize,
          maxHeight: st.boardMaxH,
          target,
          custom: true,
        });
        return true;
      },

      retryNote: (id) => {
        const n = get().notes.find((x) => x.id === id);
        if (!n) return;
        get().loadProblem({
          id: uid(),
          mode: n.mode,
          size: n.size,
          maxHeight: n.maxHeight,
          target: [...n.target],
          retryNoteId: n.id,
        });
      },
      deleteNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),

      setFreeType: (t) => set({ freeType: t }),

      saveCreationToTown: () => {
        const st = get();
        if (st.board.every((c) => c.length === 0)) {
          st.showToast('먼저 블록을 쌓아 주세요!', 'info');
          return;
        }
        set({ townCreation: cloneBoard(st.board) });
        sfxFanfare();
        st.showToast('내 작품이 마을 광장에 전시되었어요!', 'good');
      },

      markBuiltSeen: () => set((s) => ({ seenBuilt: s.built.length })),

      resetProgress: () =>
        set({
          stars: 0,
          built: [],
          seenBuilt: 0,
          notes: [],
          solvedCount: 0,
          freeBoard: emptyBoard(FREE_SIZE),
          townCreation: null,
          stageProgress: emptyProgress(),
        }),
    }),
    {
      name: 'voxel-builders-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (s): PersistedState => ({
        stars: s.stars,
        built: s.built,
        seenBuilt: s.seenBuilt,
        notes: s.notes,
        settings: s.settings,
        freeBoard: s.freeBoard,
        townCreation: s.townCreation,
        solvedCount: s.solvedCount,
        stageProgress: s.stageProgress,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PersistedState>;
        return {
          ...current,
          ...p,
          settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) },
          stageProgress: { ...emptyProgress(), ...(p.stageProgress ?? {}) },
          freeBoard: p.freeBoard && p.freeBoard.length === FREE_SIZE * FREE_SIZE ? p.freeBoard : current.freeBoard,
        };
      },
    },
  ),
);

/* ---------- 내부 도우미 (store 바깥에서 get/set 사용) ---------- */

function solved() {
  const st = useGame.getState();
  const p = st.problem;
  if (!p) return;
  const firstTry = st.attempts === 0;
  const earned = starsForAttempts(st.attempts);
  const stars = st.stars + earned;
  let stageProgress = st.stageProgress;
  let newBest = false;
  if (p.stage !== undefined) {
    const key = String(p.mode) as '1' | '2' | '3';
    const list = [...(stageProgress[key] ?? [])];
    if (earned > (list[p.stage] ?? 0)) {
      list[p.stage] = earned;
      newBest = true;
    }
    stageProgress = { ...stageProgress, [key]: list };
  }
  const newly = BUILDINGS.filter((b) => b.stars <= stars && !st.built.includes(b.id)).map((b) => b.id);
  let notes = st.notes;
  let stamped = false;
  if (p.retryNoteId) {
    notes = notes.map((n) => (n.id === p.retryNoteId ? { ...n, solved: true, solvedAt: Date.now() } : n));
    stamped = true;
  }
  useGame.setState({
    stars,
    built: [...st.built, ...newly],
    notes,
    solvedCount: st.solvedCount + 1,
    stageProgress,
    feedback: false,
    toast: null,
    success: { stars: earned, firstTry, newBuildings: newly, stamped, stage: p.stage, newBest },
  });
  sfxFanfare();
  if (st.settings.autoRead) {
    const b = newly.length ? ` 새 건물 ${BUILDINGS.find((x) => x.id === newly[0])?.name}이 지어졌어요!` : '';
    speak(`참 잘했어요! 별을 ${earned}개 받았어요.${stamped ? ' 해결 도장 쾅!' : ''}${b}`);
  }
}

function recordNote(data: { userHeights?: number[]; userAnswer?: number }) {
  const st = useGame.getState();
  const p = st.problem;
  if (!p || st.noteRecorded || p.retryNoteId) return;
  const note: WrongNote = {
    id: uid(),
    problemId: p.id,
    mode: p.mode,
    size: p.size,
    maxHeight: p.maxHeight,
    target: [...p.target],
    createdAt: Date.now(),
    solved: false,
    ...data,
  };
  useGame.setState({ notes: [note, ...st.notes].slice(0, 60), noteRecorded: true });
}

export { boardFromHeights, emptyBoard };
