import { useEffect } from 'react';
import { useGame } from './store';
import { LobbyScreen } from './screens/LobbyScreen';
import { PlayScreen } from './screens/PlayScreen';
import { NotesScreen } from './screens/NotesScreen';
import { StageScreen } from './screens/StageScreen';
import { EditorScreen } from './screens/EditorScreen';
import { WorksheetScreen } from './screens/WorksheetScreen';
import { DragLayer } from './components/BlockPalette';
import { Toast } from './components/Controls';
import { SuccessModal } from './components/SuccessModal';
import { TeacherPanel } from './components/TeacherPanel';
import { unlockAudio } from './lib/audio';

export default function App() {
  const screen = useGame((s) => s.screen);

  useEffect(() => {
    // 첫 터치에서 오디오 잠금 해제, 길게 누르기 메뉴·더블탭 확대 방지
    const unlock = () => unlockAudio();
    const noMenu = (e: Event) => e.preventDefault();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('contextmenu', noMenu);
    const noGesture = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', noGesture);
    return () => {
      window.removeEventListener('contextmenu', noMenu);
      document.removeEventListener('gesturestart', noGesture);
    };
  }, []);

  return (
    <div className="h-[100dvh] w-full select-none overflow-hidden">
      {screen === 'lobby' && <LobbyScreen />}
      {screen === 'stages' && <StageScreen />}
      {screen === 'play' && <PlayScreen />}
      {screen === 'notes' && <NotesScreen />}
      {screen === 'editor' && <EditorScreen />}
      {screen === 'worksheet' && <WorksheetScreen />}
      <Toast />
      <SuccessModal />
      <TeacherPanel />
      <DragLayer />
      <RotateHint />
    </div>
  );
}

/** 세로 모드일 때 가로로 돌려 달라는 안내 */
function RotateHint() {
  return (
    <div className="portrait-only fixed inset-0 z-[100] hidden items-center justify-center bg-[#2e6328] text-white text-center p-8">
      <div>
        <div className="text-7xl mb-4">📱↻</div>
        <div className="text-[28px] font-black">태블릿을 가로로 돌려 주세요!</div>
      </div>
    </div>
  );
}
