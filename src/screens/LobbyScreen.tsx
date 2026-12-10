import { useEffect, useRef } from 'react';
import { Star, Settings as Gear, BookOpen, Volume2, FileText } from 'lucide-react';
import { MODE_INFO, useGame } from '../store';
import { stageCount } from '../lib/stages';
import { TownScene } from '../components/three/TownScene';
import { BUILDINGS, nextBuilding, titleFor } from '../lib/buildings';
import { blockIconURL } from '../lib/textures';
import type { BlockType, LearningMode, Mode } from '../types';
import { sfxClick, unlockAudio } from '../lib/audio';
import { speak } from '../lib/tts';

const MODE_CARD: Record<Mode, { color: string; icon: BlockType | 'layer'; layer?: number; desc: string }> = {
  1: { color: 'mc-green', icon: 'planks', desc: '똑같이 쌓아요' },
  2: { color: 'mc-gold', icon: 'gold', desc: '몇 개인지 세요' },
  3: { color: 'mc-blue', icon: 'layer', layer: 2, desc: '숫자만큼 쌓아요' },
  4: { color: 'mc-purple', icon: 'grass', desc: '마음대로 지어요' },
};

export function LobbyScreen() {
  const stars = useGame((s) => s.stars);
  const built = useGame((s) => s.built);
  const seenBuilt = useGame((s) => s.seenBuilt);
  const creation = useGame((s) => s.townCreation);
  const notes = useGame((s) => s.notes);
  const startMode = useGame((s) => s.startMode);
  const goStages = useGame((s) => s.goStages);
  const stageProgress = useGame((s) => s.stageProgress);
  const goNotes = useGame((s) => s.goNotes);
  const goWorksheet = useGame((s) => s.goWorksheet);
  const setTeacherOpen = useGame((s) => s.setTeacherOpen);
  const markBuiltSeen = useGame((s) => s.markBuiltSeen);
  const autoRead = useGame((s) => s.settings.autoRead);

  // 새로 지어진 건물은 이번에 한 번 '쑥쑥 올라오는' 애니메이션
  const growFrom = useRef(seenBuilt).current;
  useEffect(() => {
    markBuiltSeen();
  }, [markBuiltSeen]);

  const title = titleFor(stars);
  const next = nextBuilding(stars);
  const prevStars = [...BUILDINGS].reverse().find((b) => b.stars <= stars)?.stars ?? 0;
  const progress = next ? (stars - prevStars) / (next.stars - prevStars) : 1;
  const todo = notes.filter((n) => !n.solved).length;

  const welcome = next
    ? `나의 복셀 타운에 온 걸 환영해요! 별을 ${next.stars - stars}개 더 모으면 ${next.name}을 지을 수 있어요.`
    : '나의 복셀 타운에 온 걸 환영해요! 모든 건물을 다 지었어요. 정말 대단해요!';

  return (
    <div className="relative h-full sky-bg overflow-hidden">
      <div className="absolute inset-0">
        <TownScene built={built} growFrom={growFrom} creation={creation} nextId={next?.id} />
      </div>

      {/* 상단 */}
      <div className="absolute top-0 left-0 right-0 p-4 flex items-start gap-3 pointer-events-none">
        <div className="pointer-events-auto">
          <h1 className="title-text text-[46px] leading-none">복셀 빌더즈</h1>
          <div className="mt-2 inline-flex items-center gap-2 mc-panel px-3 py-1.5">
            <span className="text-2xl">{title.emoji}</span>
            <span className="text-[20px] font-black">{title.name}</span>
          </div>
        </div>
        <div className="flex-1" />
        <div className="mc-panel px-4 py-2 pointer-events-auto min-w-[300px]">
          <div className="flex items-center gap-2">
            <Star size={34} fill="#ffd84a" color="#b8860b" strokeWidth={2.5} />
            <span className="text-[32px] font-black">{stars}</span>
            <span className="flex-1" />
            {next && (
              <span className="text-[15px] font-bold text-amber-100">
                다음: {next.emoji} {next.name}
              </span>
            )}
          </div>
          <div className="mt-1.5 h-5 rounded-md bg-black/50 border-2 border-black overflow-hidden">
            <div className="h-full bg-gradient-to-r from-[#ffd84a] to-[#ffae45] transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <div className="text-[13px] text-amber-100/90 font-bold mt-1">
            {next ? `별 ${next.stars - stars}개 더 모으면 지어져요!` : '모든 건물을 다 지었어요! 👑'} · 건물 {built.length}/{BUILDINGS.length}
          </div>
        </div>
        <button
          className="mc-btn mc-gold h-16 px-4 pointer-events-auto flex-col gap-0 !py-1"
          onClick={() => {
            unlockAudio();
            sfxClick();
            goWorksheet();
            if (autoRead) speak('쌓기나무 학습지');
          }}
          aria-label="학습지"
        >
          <FileText size={26} strokeWidth={3} />
          <span className="text-[14px] leading-none">학습지</span>
        </button>
        <button
          className="mc-btn mc-blue w-16 h-16 pointer-events-auto"
          onClick={() => {
            unlockAudio();
            speak(welcome);
          }}
          aria-label="안내 듣기"
        >
          <Volume2 size={30} strokeWidth={3} />
        </button>
        <button
          className="mc-btn w-16 h-16 pointer-events-auto"
          onClick={() => {
            unlockAudio();
            sfxClick();
            setTeacherOpen(true);
          }}
          aria-label="선생님 메뉴"
        >
          <Gear size={30} strokeWidth={3} />
        </button>
      </div>

      {/* 마을 돌리기 안내 */}
      <div className="absolute left-4 bottom-[172px] mc-panel px-3 py-1.5 text-[14px] font-bold pointer-events-none opacity-90">
        👆 마을을 끌어서 돌려 보고, 두 손가락으로 크게 볼 수 있어요
      </div>

      {/* 하단 모드 카드 */}
      <div className="absolute left-0 right-0 bottom-0 p-4 flex gap-3 items-end">
        {([1, 2, 3, 4] as Mode[]).map((m) => {
          const c = MODE_CARD[m];
          const list = m < 4 ? stageProgress[String(m) as '1' | '2' | '3'] ?? [] : [];
          const cleared = list.filter((v) => v > 0).length;
          return (
            <button
              key={m}
              className={`mc-btn ${c.color} relative flex-1 min-w-0 h-[150px] flex-col justify-center gap-1 !px-2 !py-2 overflow-hidden`}
              onClick={() => {
                unlockAudio();
                sfxClick();
                if (m === 4) startMode(4);
                else goStages(m as LearningMode);
                if (autoRead) speak(MODE_INFO[m].title);
              }}
            >
              <span className="absolute top-1.5 left-2 rounded-md bg-black/30 px-1.5 py-0.5 text-[12px] leading-none">
                {m < 4 ? `모드 ${m}` : '쉬어 가기'}
              </span>
              {m < 4 && (
                <span className="absolute top-1.5 right-2 rounded-md bg-black/30 px-1.5 py-0.5 text-[12px] leading-none">
                  ⭐ {cleared}/{stageCount(m as LearningMode)}
                </span>
              )}
              <img src={blockIconURL(c.icon, c.layer)} width={54} height={54} alt="" style={{ imageRendering: 'pixelated' }} className="mt-3" />
              <span className="text-[21px] leading-tight whitespace-nowrap">
                {MODE_INFO[m].emoji} {MODE_INFO[m].short}
              </span>
              <span className="text-[14px] leading-tight opacity-90 whitespace-nowrap">{c.desc}</span>
            </button>
          );
        })}
        <button
          className="mc-btn mc-orange w-[170px] shrink-0 h-[150px] flex-col justify-center gap-1 !px-2 !py-2 relative"
          onClick={() => {
            unlockAudio();
            sfxClick();
            goNotes();
            if (autoRead) speak('친절한 오답노트');
          }}
        >
          <BookOpen size={46} strokeWidth={2.6} />
          <span className="text-[22px] leading-tight">📒 오답노트</span>
          <span className="text-[14px] leading-none opacity-90">다시 도전해요</span>
          {todo > 0 && (
            <span className="absolute -top-3 -right-3 w-11 h-11 rounded-full bg-red-500 border-[3px] border-white text-white text-[20px] font-black flex items-center justify-center">
              {todo}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
