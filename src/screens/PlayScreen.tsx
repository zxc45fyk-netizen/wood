import { useEffect, useMemo, type ReactNode } from 'react';
import { Landmark } from 'lucide-react';
import { MODE_INFO, boardFromHeights, useGame } from '../store';
import { VoxelBoard } from '../components/three/VoxelBoard';
import { BlockPalette, FREE_TYPES } from '../components/BlockPalette';
import {
  BlockCounter,
  CheckButton,
  EditButtons,
  HintButtons,
  NumberPad,
  TopBar,
  TopViewMap,
  ViewControls,
} from '../components/Controls';
import { speak } from '../lib/tts';
import { totalOf } from '../lib/grid';
import { stageParams } from '../lib/stages';
import { unlockAudio } from '../lib/audio';

export function BoardFrame({ label, children, overlay, accent = '#1b1b1b' }: { label: string; children: ReactNode; overlay?: ReactNode; accent?: string }) {
  return (
    <div
      className="relative flex-1 min-w-0 min-h-0 rounded-2xl border-4 overflow-hidden sky-bg shadow-[0_6px_0_rgba(0,0,0,0.3)]"
      style={{ borderColor: accent, touchAction: 'none' }}
    >
      <div className="absolute top-2 left-2 z-10 mc-panel px-3 py-1.5 text-[18px] font-extrabold pointer-events-none">{label}</div>
      <div className="absolute inset-0">{children}</div>
      {overlay}
    </div>
  );
}

export function PlayScreen() {
  const mode = useGame((s) => s.mode);
  const problem = useGame((s) => s.problem);
  const board = useGame((s) => s.board);
  const size = useGame((s) => s.boardSize);
  const maxH = useGame((s) => s.boardMaxH);
  const view = useGame((s) => s.view);
  const xray = useGame((s) => s.xray);
  const layerColors = useGame((s) => s.layerColors);
  const feedback = useGame((s) => s.feedback);
  const settings = useGame((s) => s.settings);
  const success = useGame((s) => s.success);
  const saveCreationToTown = useGame((s) => s.saveCreationToTown);

  const info = MODE_INFO[mode];
  const instruction = problem?.custom ? `선생님 문제! ${info.instruction}` : problem?.retryNoteId ? `다시 도전! ${info.instruction}` : info.instruction;

  // 문제가 바뀌면 지시문 자동 읽기
  useEffect(() => {
    if (useGame.getState().settings.autoRead) speak(instruction);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problem?.id, mode]);

  const targetBoard = useMemo(() => (problem ? boardFromHeights(problem.target) : null), [problem]);
  const target = problem?.target ?? null;

  const boardProps = { size, maxH, view, xray, layerColors };
  // 자유 건축: 높이 쌓을수록 카메라가 천천히 물러남
  const freeFitH = Math.min(maxH, Math.max(3, Math.max(0, ...board.map((c) => c.length)) + 1));

  let boards: ReactNode = null;
  let side: ReactNode = null;
  let bottom: ReactNode = <ViewControls />;

  if (mode === 1 && targetBoard && target) {
    boards = (
      <>
        <BoardFrame label="🎯 목표 모양" accent="#d9a514">
          <VoxelBoard id="target" board={targetBoard} {...boardProps} />
        </BoardFrame>
        <BoardFrame label="🛠️ 내 작업판" accent="#3c9a2a">
          <VoxelBoard id="work" board={board} {...boardProps} interactive showEffects feedbackTarget={feedback ? target : null} />
        </BoardFrame>
      </>
    );
    bottom = (
      <>
        <ViewControls compact />
        <BlockPalette types={['planks']} />
      </>
    );
    side = (
      <>
        <HintButtons />
        <div className="flex-1" />
        <BlockCounter />
        <EditButtons />
        <CheckButton />
      </>
    );
  } else if (mode === 2 && targetBoard && target) {
    const total = totalOf(target);
    // 정답이 숫자판의 마지막 숫자가 되지 않도록 넉넉하게 (5단위, 최대 25)
    const rangeMax = problem?.stage !== undefined ? stageParams(2, problem.stage).maxBlocks : settings.maxBlocks;
    const padMax = Math.min(25, Math.max(10, Math.ceil((Math.max(rangeMax, total) + 2) / 5) * 5));
    boards = (
      <BoardFrame label="🔍 블록은 모두 몇 개일까요?" accent="#d9a514">
        <VoxelBoard id="count" board={targetBoard} {...boardProps} />
      </BoardFrame>
    );
    side = (
      <>
        <HintButtons />
        <NumberPad max={padMax} correct={total} />
      </>
    );
  } else if (mode === 3 && target) {
    boards = (
      <BoardFrame
        label="🔢 바닥 숫자만큼 쌓아요"
        accent="#2c7fd6"
        overlay={
          <div className="absolute top-2 right-2 z-10">
            <TopViewMap target={target} size={size} />
          </div>
        }
      >
        <VoxelBoard
          id="work"
          board={board}
          {...boardProps}
          interactive
          showEffects
          floorNumbers={target}
          showComplete={settings.mode3InstantHint}
          feedbackTarget={feedback ? target : null}
        />
      </BoardFrame>
    );
    bottom = (
      <>
        <ViewControls />
        <BlockPalette types={['planks']} />
      </>
    );
    side = (
      <>
        <HintButtons />
        <div className="flex-1" />
        <BlockCounter />
        <EditButtons />
        <CheckButton />
      </>
    );
  } else if (mode === 4) {
    boards = (
      <BoardFrame label="🏡 나만의 자유 건축" accent="#7c4cc9">
        <VoxelBoard id="work" board={board} {...boardProps} interactive showEffects fitH={freeFitH} />
      </BoardFrame>
    );
    side = (
      <>
        <BlockPalette types={FREE_TYPES} grid />
        <div className="flex-1" />
        <BlockCounter />
        <EditButtons />
        <button
          className="mc-btn mc-purple w-full h-[72px] text-[19px]"
          onClick={() => {
            unlockAudio();
            saveCreationToTown();
          }}
        >
          <Landmark size={30} strokeWidth={3} /> 마을에 전시하기
        </button>
      </>
    );
  }

  return (
    <div className="h-full flex flex-col sky-bg" style={{ background: 'linear-gradient(180deg,#3d7f34 0%,#2e6328 100%)' }}>
      <TopBar
        title={
          mode === 4
            ? info.title
            : problem?.stage !== undefined
              ? `모드 ${mode} · ${info.title} · 스테이지 ${problem.stage + 1} (${problem.size}×${problem.size})`
              : `모드 ${mode} · ${info.title}${problem?.custom || problem?.retryNoteId ? '' : ' · 연습'}`
        }
        emoji={info.emoji}
        instruction={instruction}
      />
      <div className="flex-1 min-h-0 flex gap-3 p-3">
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <div className={`flex-1 min-h-0 flex gap-3 ${success ? 'pointer-events-none' : ''}`}>{boards}</div>
          <div className="flex items-stretch gap-3 shrink-0 min-w-0">{bottom}</div>
        </div>
        <div className={`${mode === 2 ? 'w-[340px]' : 'w-[250px]'} shrink-0 flex flex-col gap-2 min-h-0`}>{side}</div>
      </div>
    </div>
  );
}
