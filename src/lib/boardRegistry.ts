/**
 * 화면에 떠 있는 '쌓을 수 있는' 3D 작업판 목록.
 * 블록 보관함에서 끌어온 손가락 좌표 → 어떤 판의 어느 칸인지 레이캐스트로 계산한다.
 */
export interface BoardHandle {
  el: HTMLElement;
  /** 화면 좌표 → 놓일 칸 index (없으면 null) */
  pickDrop: (clientX: number, clientY: number) => number | null;
}

const boards = new Map<string, BoardHandle>();

export function registerBoard(id: string, h: BoardHandle) {
  boards.set(id, h);
  return () => {
    if (boards.get(id) === h) boards.delete(id);
  };
}

export function findBoardAt(x: number, y: number): { id: string; handle: BoardHandle } | null {
  for (const [id, handle] of boards) {
    const r = handle.el.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return { id, handle };
  }
  return null;
}
