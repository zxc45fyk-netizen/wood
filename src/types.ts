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

export type Screen = 'lobby' | 'stages' | 'play' | 'notes' | 'editor' | 'worksheet';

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
  /** 손가락으로 화면을 끌어서 각도 바꾸기 */
  dragRotate: boolean;
  /** 선생님용: 모든 스테이지 열기 */
  unlockAllStages: boolean;
  /** 블록마다 검은 윤곽선 표시 */
  blockOutline: boolean;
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
  /** 스테이지 번호 (0부터). 없으면 연습 문제 */
  stage?: number;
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
  /** 높이각(도): 8 ~ 88, 80 이상이면 '위에서 보기' */
  el: number;
}

export interface Effect {
  id: number;
  kind: 'dust' | 'pop';
  pos: [number, number, number];
  color: string;
}

export interface SuccessInfo {
  stars: number;
  /** 스테이지 클리어였다면 번호 */
  stage?: number;
  newBest?: boolean;
  firstTry: boolean;
  newBuildings: string[];
  stamped: boolean;
}

export interface ToastInfo {
  id: number;
  text: string;
  tone: 'hint' | 'info' | 'good';
}
