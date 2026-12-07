import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Star, ArrowRight, Home, BookOpen, LayoutGrid, RotateCcw } from 'lucide-react';
import { useGame } from '../store';
import { stageCount } from '../lib/stages';
import { BUILDINGS, titleFor } from '../lib/buildings';
import { sfxStar, unlockAudio } from '../lib/audio';

function fireConfetti() {
  const colors = ['#79c64f', '#ffd84a', '#5eb0ff', '#ff7a59', '#a97ff0'];
  confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 }, colors, shapes: ['square'], scalar: 1.4 });
  setTimeout(() => confetti({ particleCount: 70, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors, shapes: ['square'], scalar: 1.3 }), 250);
  setTimeout(() => confetti({ particleCount: 70, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors, shapes: ['square'], scalar: 1.3 }), 400);
}

export function SuccessModal() {
  const success = useGame((s) => s.success);
  const problem = useGame((s) => s.problem);
  const stars = useGame((s) => s.stars);
  const nextProblem = useGame((s) => s.nextProblem);
  const goLobby = useGame((s) => s.goLobby);
  const goNotes = useGame((s) => s.goNotes);
  const goStages = useGame((s) => s.goStages);
  const nextStage = useGame((s) => s.nextStage);

  useEffect(() => {
    if (!success) return;
    fireConfetti();
    const t = setTimeout(sfxStar, 900);
    return () => clearTimeout(t);
  }, [success]);

  if (!success) return null;
  const newB = success.newBuildings.map((id) => BUILDINGS.find((b) => b.id === id)!).filter(Boolean);
  const title = titleFor(stars);
  const prevTitle = titleFor(stars - success.stars);
  const titleUp = title.name !== prevTitle.name;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-6">
      <div className="mc-paper animate-pop w-[min(720px,94vw)] p-7 text-center relative">
        {success.stamped && (
          <div className="absolute -top-6 -right-6 animate-stamp">
            <div className="w-32 h-32 rounded-full border-[6px] border-red-600 text-red-600 flex flex-col items-center justify-center bg-white/90 font-black leading-tight shadow-lg">
              <span className="text-[22px]">해결</span>
              <span className="text-[30px]">도장!</span>
            </div>
          </div>
        )}
        <div className="text-[52px] font-black text-[#3c9a2a] leading-tight" style={{ textShadow: '0 3px 0 #1f5a14' }}>
          참 잘했어요!
        </div>
        {success.stage !== undefined && (
          <div className="text-[22px] font-black text-stone-600 -mt-1">스테이지 {success.stage + 1} 클리어!</div>
        )}
        <div className="flex justify-center gap-3 my-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="animate-pop" style={{ animationDelay: `${200 + i * 220}ms` }}>
              {i < success.stars ? (
                <Star size={80} fill="#ffd84a" color="#9a6b00" strokeWidth={2} />
              ) : (
                <Star size={80} fill="#e8dcc0" color="#bba98a" strokeWidth={2} />
              )}
            </div>
          ))}
        </div>
        <div className="text-[22px] font-extrabold text-stone-700">
          별 {success.stars}개를 받았어요! {success.firstTry ? '한 번에 맞혔어요 👏' : '끝까지 해냈어요 💪'}
          {success.stage !== undefined && success.stars < 3 && (
            <div className="text-[16px] font-bold text-stone-500 mt-1">한 번에 맞히면 별 3개! 다시 도전해도 좋아요.</div>
          )}
        </div>
        {newB.length > 0 && (
          <div className="mt-4 rounded-2xl bg-[#e3ffd9] border-4 border-[#3c9a2a] p-3 flex items-center justify-center gap-3">
            <span className="text-5xl animate-float">{newB[0].emoji}</span>
            <span className="text-[22px] font-black text-[#245c18]">
              마을에 새 건물 「{newB.map((b) => b.name).join(', ')}」이(가) 지어졌어요!
            </span>
          </div>
        )}
        {titleUp && (
          <div className="mt-3 rounded-2xl bg-[#fff1c2] border-4 border-[#d9a514] p-3 text-[22px] font-black text-[#7a5500]">
            {title.emoji} 새 칭호: {title.name}!
          </div>
        )}
        <div className="flex gap-3 mt-6 justify-center flex-wrap">
          <button
            className="mc-btn mc-wood h-[72px] px-5 text-[20px]"
            onClick={() => {
              unlockAudio();
              goLobby();
            }}
          >
            <Home size={28} strokeWidth={3} /> 마을 보기
          </button>
          {problem?.retryNoteId ? (
            <button className="mc-btn mc-blue h-[72px] px-6 text-[22px]" onClick={goNotes}>
              <BookOpen size={28} strokeWidth={3} /> 오답노트로
            </button>
          ) : problem?.stage !== undefined ? (
            <>
              <button className="mc-btn mc-wood h-[72px] px-4 text-[18px]" onClick={() => goStages(problem.mode)}>
                <LayoutGrid size={26} strokeWidth={3} /> 스테이지
              </button>
              {success.stars < 3 && (
                <button className="mc-btn mc-blue h-[72px] px-4 text-[18px]" onClick={nextProblem}>
                  <RotateCcw size={26} strokeWidth={3} /> 한 번 더
                </button>
              )}
              {problem.stage + 1 < stageCount(problem.mode) && (
                <button className="mc-btn mc-green h-[72px] px-6 text-[22px]" onClick={nextStage}>
                  다음 스테이지 <ArrowRight size={30} strokeWidth={3.5} />
                </button>
              )}
            </>
          ) : (
            <button className="mc-btn mc-green h-[72px] px-8 text-[24px]" onClick={nextProblem}>
              다음 문제 <ArrowRight size={30} strokeWidth={3.5} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
