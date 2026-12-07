import { ArrowLeft, Lock, Star, Volume2 } from 'lucide-react';
import { MODE_INFO, isStageUnlocked, useGame } from '../store';
import { STAGES_PER_TIER, stageParams, tiersFor } from '../lib/stages';
import { LAYER_STYLE, blockIconURL } from '../lib/textures';
import { sfxClick, sfxBlocked, unlockAudio } from '../lib/audio';
import { speak } from '../lib/tts';
import type { LearningMode } from '../types';

const MODE_BG: Record<LearningMode, string> = {
  1: 'linear-gradient(180deg,#5aa53f 0%,#3a7a2a 100%)',
  2: 'linear-gradient(180deg,#d9a514 0%,#a77c08 100%)',
  3: 'linear-gradient(180deg,#3d8fe0 0%,#245fa8 100%)',
};

export function StageScreen() {
  const mode = useGame((s) => s.stageMode);
  const progress = useGame((s) => s.stageProgress);
  const unlockAll = useGame((s) => s.settings.unlockAllStages);
  const autoRead = useGame((s) => s.settings.autoRead);
  const goLobby = useGame((s) => s.goLobby);
  const startStage = useGame((s) => s.startStage);

  const info = MODE_INFO[mode];
  const tiers = tiersFor(mode);
  const list = progress[String(mode) as '1' | '2' | '3'] ?? [];
  const cleared = list.filter((v) => v > 0).length;
  const starSum = list.reduce((a, b) => a + b, 0);
  const total = tiers.length * STAGES_PER_TIER;
  // 다음에 도전할 스테이지 (처음 못 깬 것)
  const nextIdx = list.findIndex((v) => !v);
  const guide = `${info.title}. 반짝이는 스테이지를 눌러 시작해요!`;

  return (
    <div className="h-full flex flex-col" style={{ background: MODE_BG[mode] }}>
      <div className="flex items-center gap-3 p-3 shrink-0">
        <button
          className="mc-btn mc-wood h-16 px-4 text-[18px]"
          onClick={() => {
            sfxClick();
            goLobby();
          }}
        >
          <ArrowLeft size={28} strokeWidth={3} /> 마을로
        </button>
        <div className="mc-panel h-16 px-5 flex items-center gap-3 flex-1 min-w-0">
          <span className="text-3xl">{info.emoji}</span>
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-amber-200 leading-tight">모드 {mode} 스테이지</div>
            <div className="text-[24px] font-black leading-tight truncate">{info.title}</div>
          </div>
          <span className="flex-1" />
          <button className="mc-btn mc-blue h-12 min-h-12 px-3 shrink-0" onClick={() => speak(guide)} aria-label="안내 듣기">
            <Volume2 size={26} strokeWidth={3} />
          </button>
        </div>
        <div className="mc-panel h-16 px-4 flex flex-col justify-center">
          <span className="text-[13px] font-bold text-amber-200 leading-tight">깬 스테이지</span>
          <span className="text-[22px] font-black leading-tight">
            {cleared} / {total}
          </span>
        </div>
        <div className="mc-panel h-16 px-4 flex items-center gap-2">
          <Star size={28} fill="#ffd84a" color="#b8860b" strokeWidth={2.5} />
          <span className="text-[22px] font-black">
            {starSum}
            <span className="text-[15px] text-amber-200"> / {total * 3}</span>
          </span>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col gap-2 px-3 pb-3 overflow-y-auto no-scrollbar" style={{ touchAction: 'pan-y' }}>
        {tiers.map((t, ti) => (
          <div key={ti} className="flex-1 min-h-[86px] flex gap-2 items-stretch">
            <div className="mc-panel w-[150px] shrink-0 flex items-center gap-2 px-3">
              <img
                src={blockIconURL('layer', ti % LAYER_STYLE.length)}
                width={40}
                height={40}
                alt=""
                style={{ imageRendering: 'pixelated' }}
              />
              <div className="leading-tight">
                <div className="text-[19px] font-black">
                  {t.emoji} {t.name}
                </div>
                <div className="text-[13px] font-bold text-amber-200">
                  {t.size}×{t.size} · {t.maxH}층
                </div>
              </div>
            </div>
            {Array.from({ length: STAGES_PER_TIER }, (_, k) => {
              const idx = ti * STAGES_PER_TIER + k;
              const best = list[idx] ?? 0;
              const open = isStageUnlocked(progress, mode, idx, unlockAll);
              const isNext = idx === nextIdx && open;
              const sp = stageParams(mode, idx);
              return (
                <button
                  key={idx}
                  className={`mc-btn ${best ? 'mc-green' : open ? 'mc-wood' : ''} flex-1 !px-1 flex-col gap-0 ${isNext ? 'mc-on animate-float' : ''}`}
                  style={!open ? { filter: 'grayscale(1) brightness(0.7)' } : undefined}
                  onClick={() => {
                    unlockAudio();
                    if (!open) {
                      sfxBlocked();
                      if (autoRead) speak('앞 스테이지를 먼저 깨면 열려요.');
                      return;
                    }
                    sfxClick();
                    startStage(mode, idx);
                  }}
                  aria-label={`스테이지 ${idx + 1}${open ? '' : ' 잠김'}`}
                >
                  {open ? (
                    <>
                      <span className="text-[28px] leading-none">{idx + 1}</span>
                      <span className="flex gap-0.5 mt-1">
                        {[0, 1, 2].map((i) => (
                          <Star key={i} size={18} strokeWidth={2.5} fill={i < best ? '#ffd84a' : 'rgba(0,0,0,0.25)'} color={i < best ? '#7a5500' : 'rgba(0,0,0,0.35)'} />
                        ))}
                      </span>
                      <span className="text-[11px] leading-none mt-1 opacity-90">
                        블록 {sp.minBlocks === sp.maxBlocks ? sp.minBlocks : `${sp.minBlocks}~${sp.maxBlocks}`}개
                      </span>
                    </>
                  ) : (
                    <>
                      <Lock size={26} strokeWidth={3} />
                      <span className="text-[16px] leading-none mt-1">{idx + 1}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
