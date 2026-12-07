import { Send } from 'lucide-react';
import { MODE_INFO, useGame } from '../store';
import { VoxelBoard } from '../components/three/VoxelBoard';
import { BlockPalette } from '../components/BlockPalette';
import { BlockCounter, EditButtons, TopBar, ViewControls } from '../components/Controls';
import { BoardFrame } from './PlayScreen';
import type { LearningMode } from '../types';
import { sfxClick, unlockAudio } from '../lib/audio';

/** 선생님이 직접 블록을 쌓아 문제를 만드는 화면 */
export function EditorScreen() {
  const board = useGame((s) => s.board);
  const size = useGame((s) => s.boardSize);
  const maxH = useGame((s) => s.boardMaxH);
  const view = useGame((s) => s.view);
  const editorMode = useGame((s) => s.editorMode);
  const setEditorMode = useGame((s) => s.setEditorMode);
  const publish = useGame((s) => s.publishCustom);

  return (
    <div className="h-full flex flex-col" style={{ background: 'linear-gradient(180deg,#8a5a2b 0%,#6b4420 100%)' }}>
      <TopBar title="선생님 · 맞춤 문제 만들기" emoji="✏️" instruction="블록을 쌓아 정답 모양을 만들어 주세요." />
      <div className="flex-1 min-h-0 flex gap-3 p-3">
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <div className="flex-1 min-h-0 flex">
            <BoardFrame label={`✏️ 정답 모양 만들기 (${size}×${size}, ${maxH}층까지)`} accent="#e07b12">
              <VoxelBoard id="work" board={board} size={size} maxH={maxH} view={view} interactive showEffects />
            </BoardFrame>
          </div>
          <div className="flex items-stretch gap-3 shrink-0">
            <ViewControls />
            <BlockPalette types={['planks']} />
          </div>
        </div>
        <div className="w-[270px] shrink-0 flex flex-col gap-2">
          <div className="mc-panel p-3">
            <div className="text-[16px] font-extrabold mb-2">어떤 문제로 낼까요?</div>
            <div className="flex flex-col gap-2">
              {([1, 2, 3] as LearningMode[]).map((m) => (
                <button
                  key={m}
                  className={`mc-btn ${editorMode === m ? 'mc-green mc-on' : 'mc-wood'} h-14 justify-start text-[16px]`}
                  onClick={() => {
                    sfxClick();
                    setEditorMode(m);
                  }}
                >
                  {MODE_INFO[m].emoji} 모드 {m}: {MODE_INFO[m].short}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1" />
          <BlockCounter />
          <EditButtons />
          <button
            className="mc-btn mc-orange w-full h-[92px] text-[21px] leading-tight"
            onClick={() => {
              unlockAudio();
              publish();
            }}
          >
            <Send size={30} strokeWidth={3} />
            이 문제로
            <br />
            학생에게 내기
          </button>
        </div>
      </div>
    </div>
  );
}
