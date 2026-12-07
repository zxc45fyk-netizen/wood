export type BlockType =
  | 'planks'
  | 'grass'
  | 'stone'
  | 'brick'
  | 'glass'
  | 'log'
  | 'sand'
  | 'leaves'
  | 'gold'
  | 'wool'
  | 'water';

/** 한 칸(기둥)에 아래에서부터 쌓인 블록들 */
export type Column = BlockType[];
/** 판 전체: index = z * size + x */
export type Board = Column[];

/** 1: 똑같이 따라 쌓기, 2: 개수 세기, 3: 바닥 숫자 보고 쌓기, 4: 자유 건축 */
export type Mode = 1 | 2 | 3 | 4;
export type LearningMode = 1 | 2 | 3;

export type Screen = 'lobby' | 'play' | 'notes' | 'editor';

export interface Settings {
  size: number; // 2~5
  maxHeight: number; // 2~4
  minBlocks: number;
  maxBlocks: number;
  allowXray: boolean;
  layerColorsDefault: boolean;
  autoRead: boolean;
  mode3InstantHint: boolean;
  rotateStep: 45 | 90;
  answerInput: 'pad' | 'choice';
}

export interface Problem {
  id: string;
  mode: LearningMode;
  size: number;
  maxHeight: number;
  /** 각 칸의 목표 높이 */
  target: number[];
  custom?: boolean;
  /** 오답노트에서 다시 도전 중이면 해당 노트 id */
  retryNoteId?: string;
}

export interface WrongNote {
  id: string;
  problemId: string;
  mode: LearningMode;
  size: number;
  maxHeight: number;
  target: number[];
  /** 모드 1, 3: 그때 내가 쌓은 높이 */
  userHeights?: number[];
  /** 모드 2: 그때 내가 고른 숫자 */
  userAnswer?: number;
  createdAt: number;
  solved: boolean;
  solvedAt?: number;
}

export interface ViewState {
  /** 누적 방위각(도). 래핑하지 않아 항상 짧은 방향으로 부드럽게 회전 */
  az: number;
  top: boolean;
}

export interface Effect {
  id: number;
  kind: 'dust' | 'pop';
  pos: [number, number, number];
  color: string;
}

export interface SuccessInfo {
  stars: number;
  firstTry: boolean;
  newBuildings: string[];
  stamped: boolean;
}

export interface ToastInfo {
  id: number;
  text: string;
  tone: 'hint' | 'info' | 'good';
}
