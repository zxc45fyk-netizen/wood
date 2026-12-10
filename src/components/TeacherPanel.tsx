import { useState, type ReactNode } from 'react';
import { X, Hammer, RotateCcw, FileText } from 'lucide-react';
import { MODE_INFO, useGame } from '../store';
import type { Mode } from '../types';
import { sfxClick } from '../lib/audio';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl bg-white/70 border-2 border-[#d9c79b] p-4">
      <h3 className="text-[18px] font-black text-stone-800 mb-3">{title}</h3>
      {children}
    </section>
  );
}

function Toggle({ label, desc, value, onChange }: { label: string; desc?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      className="w-full flex items-center justify-between gap-4 py-2 min-h-[56px] text-left"
      onClick={() => {
        sfxClick();
        onChange(!value);
      }}
      role="switch"
      aria-checked={value}
    >
      <span>
        <span className="block text-[17px] font-bold text-stone-800">{label}</span>
        {desc && <span className="block text-[13px] text-stone-500">{desc}</span>}
      </span>
      <span
        className={`relative shrink-0 w-[72px] h-[40px] rounded-full border-[3px] border-black transition-colors ${value ? 'bg-[#79c64f]' : 'bg-stone-400'}`}
      >
        <span
          className="absolute top-[3px] w-[28px] h-[28px] rounded-md bg-white border-2 border-black transition-all"
          style={{ left: value ? 36 : 4 }}
        />
      </span>
    </button>
  );
}

function Slider({ label, value, min, max, onChange, unit }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; unit: string }) {
  return (
    <label className="block py-2">
      <span className="flex justify-between text-[16px] font-bold text-stone-800 mb-2">
        <span>{label}</span>
        <span className="text-[20px] font-black text-[#2f6b18]">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        className="big-range w-full"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function TeacherPanel() {
  const open = useGame((s) => s.teacherOpen);
  const setOpen = useGame((s) => s.setTeacherOpen);
  const s = useGame((st) => st.settings);
  const update = useGame((st) => st.updateSettings);
  const startMode = useGame((st) => st.startMode);
  const openEditor = useGame((st) => st.openEditor);
  const goWorksheet = useGame((st) => st.goWorksheet);
  const resetProgress = useGame((st) => st.resetProgress);
  const mode = useGame((st) => st.mode);
  const screen = useGame((st) => st.screen);
  const [resetAsk, setResetAsk] = useState(false);

  if (!open) return null;
  const cap = s.size * s.size * s.maxHeight;

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-stretch justify-end" onPointerDown={() => setOpen(false)}>
      <div
        className="mc-paper !rounded-r-none w-[min(560px,96vw)] h-full overflow-y-auto p-5 flex flex-col gap-4 animate-pop"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[26px] font-black text-stone-800">⚙️ 선생님 메뉴</h2>
          <button className="mc-btn mc-red w-14 h-14 !px-0" onClick={() => setOpen(false)} aria-label="닫기">
            <X size={30} strokeWidth={3.5} />
          </button>
        </div>

        <Section title="📚 연습 문제 바로 시작 (아래 난이도 설정 사용)">
          <div className="grid grid-cols-2 gap-2">
            {([1, 2, 3, 4] as Mode[]).map((m) => (
              <button
                key={m}
                className={`mc-btn ${m === 4 ? 'mc-purple' : 'mc-blue'} h-16 text-[17px] ${screen === 'play' && mode === m ? 'mc-on' : ''}`}
                onClick={() => {
                  sfxClick();
                  startMode(m);
                }}
              >
                {MODE_INFO[m].emoji} {m < 4 ? `모드 ${m}: ` : ''}
                {MODE_INFO[m].short}
              </button>
            ))}
          </div>
        </Section>

        <Section title="🟩 판 크기 (격자)">
          <div className="grid grid-cols-4 gap-2">
            {[
              [2, '입문'],
              [3, '기초'],
              [4, '심화'],
              [5, '도전'],
            ].map(([n, label]) => (
              <button
                key={n}
                className={`mc-btn ${s.size === n ? 'mc-green mc-on' : 'mc-wood'} h-[72px] flex-col gap-0 !px-1`}
                onClick={() => {
                  sfxClick();
                  update({ size: n as number });
                }}
              >
                <span className="text-[22px]">
                  {n}×{n}
                </span>
                <span className="text-[13px]">{label}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section title="🎚️ 연습 문제 난이도 (스테이지는 자동 난이도)">
          <Slider label="최대 층수" value={s.maxHeight} min={2} max={4} unit="층" onChange={(v) => update({ maxHeight: v })} />
          <Slider
            label="블록 개수 (최소)"
            value={s.minBlocks}
            min={1}
            max={cap}
            unit="개"
            onChange={(v) => update({ minBlocks: v, maxBlocks: Math.max(v, s.maxBlocks) })}
          />
          <Slider
            label="블록 개수 (최대)"
            value={s.maxBlocks}
            min={1}
            max={cap}
            unit="개"
            onChange={(v) => update({ maxBlocks: v, minBlocks: Math.min(v, s.minBlocks) })}
          />
          <p className="text-[13px] text-stone-500">
            지금 문제는 블록 {s.minBlocks}~{s.maxBlocks}개로 나와요. (개수 세기는 최대 25개)
          </p>
          <div className="mt-2">
            <span className="block text-[16px] font-bold text-stone-800 mb-2">한 번에 돌리는 각도</span>
            <div className="grid grid-cols-2 gap-2">
              {([45, 90] as const).map((d) => (
                <button
                  key={d}
                  className={`mc-btn ${s.rotateStep === d ? 'mc-green mc-on' : 'mc-wood'} h-14`}
                  onClick={() => update({ rotateStep: d })}
                >
                  {d}도씩
                </button>
              ))}
            </div>
          </div>
        </Section>

        <Section title="🪄 보조 기능 기본값">
          <Toggle label="🔍 엑스레이 힌트 허용" desc="숨은 블록을 반짝이게 보여 줘요" value={s.allowXray} onChange={(v) => update({ allowXray: v })} />
          <Toggle
            label="🌈 층별 색깔·숫자 기본 켜짐"
            desc="문제를 시작할 때 층별 색깔로 보여 줘요"
            value={s.layerColorsDefault}
            onChange={(v) => update({ layerColorsDefault: v })}
          />
          <Toggle
            label="🔲 블록 윤곽선 보이기"
            desc="블록마다 검은 테두리를 그려 한 개씩 세기 쉬워요"
            value={s.blockOutline}
            onChange={(v) => update({ blockOutline: v })}
          />
          <Toggle
            label="👆 손가락으로 끌어서 화면 돌리기"
            desc="끄면 회전 버튼으로만 돌릴 수 있어요"
            value={s.dragRotate}
            onChange={(v) => update({ dragRotate: v })}
          />
          <Toggle
            label="🔓 모든 스테이지 열기"
            desc="앞 스테이지를 안 깨도 원하는 단계로 바로 갈 수 있어요"
            value={s.unlockAllStages}
            onChange={(v) => update({ unlockAllStages: v })}
          />
          <Toggle label="🔊 음성 자동 읽기" desc="문제와 안내를 자동으로 읽어 줘요" value={s.autoRead} onChange={(v) => update({ autoRead: v })} />
          <Toggle
            label="✅ 숫자 쌓기 즉시 힌트"
            desc="모드 3에서 숫자만큼 쌓으면 바로 초록색으로 알려 줘요"
            value={s.mode3InstantHint}
            onChange={(v) => update({ mode3InstantHint: v })}
          />
          <div className="mt-2">
            <span className="block text-[16px] font-bold text-stone-800 mb-2">개수 세기 답 입력 방식</span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['pad', '숫자판 (직접 입력)'],
                  ['choice', '객관식 (3개 중 고르기)'],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  className={`mc-btn ${s.answerInput === v ? 'mc-green mc-on' : 'mc-wood'} h-14 text-[15px]`}
                  onClick={() => update({ answerInput: v })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </Section>

        <Section title="✏️ 맞춤 문제 직접 출제">
          <p className="text-[15px] text-stone-600 mb-3">태블릿에서 직접 블록을 쌓아 문제를 만들고, 바로 학생에게 낼 수 있어요.</p>
          <button className="mc-btn mc-orange w-full h-16 text-[20px]" onClick={openEditor}>
            <Hammer size={28} strokeWidth={3} /> 문제 만들기 시작
          </button>
        </Section>

        <Section title="📄 쌓기나무 학습지 (PDF)">
          <p className="text-[15px] text-stone-600 mb-3">인쇄해서 쓰는 학습지를 만들어요. 기본 10쪽 학습지와, 칸을 색칠해 직접 만드는 나만의 학습지가 있어요.</p>
          <button className="mc-btn mc-gold w-full h-16 text-[20px]" onClick={goWorksheet}>
            <FileText size={28} strokeWidth={3} /> 학습지 만들기
          </button>
        </Section>

        <Section title="🗂️ 학습 기록">
          {resetAsk ? (
            <div className="flex gap-2">
              <button
                className="mc-btn mc-red flex-1 h-14"
                onClick={() => {
                  resetProgress();
                  setResetAsk(false);
                }}
              >
                정말 지우기
              </button>
              <button className="mc-btn mc-wood flex-1 h-14" onClick={() => setResetAsk(false)}>
                취소
              </button>
            </div>
          ) : (
            <button className="mc-btn mc-wood w-full h-14" onClick={() => setResetAsk(true)}>
              <RotateCcw size={24} strokeWidth={3} /> 별·마을·오답노트 처음부터 다시
            </button>
          )}
        </Section>
      </div>
    </div>
  );
}
