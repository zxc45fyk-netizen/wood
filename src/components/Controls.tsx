import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Home,
  Volume2,
  VolumeX,
  Settings as Gear,
  RotateCcw,
  RotateCw,
  Eye,
  Undo2,
  Trash2,
  Check,
  ScanEye,
  Layers,
  Star,
} from 'lucide-react';
import { MODE_INFO, useGame } from '../store';
import { speak, stopSpeaking } from '../lib/tts';
import { sfxClick, unlockAudio } from '../lib/audio';
import { LAYER_STYLE } from '../lib/textures';
import { heightsOf, totalOf } from '../lib/grid';

const tap = (fn: () => void) => () => {
  unlockAudio();
  fn();
};

/* ---------------- 상단 바 ---------------- */

export function TopBar({ title, emoji, instruction, right }: { title: string; emoji: string; instruction?: string; right?: ReactNode }) {
  const goLobby = useGame((s) => s.goLobby);
  const stars = useGame((s) => s.stars);
  const autoRead = useGame((s) => s.settings.autoRead);
  const updateSettings = useGame((s) => s.updateSettings);
  const setTeacherOpen = useGame((s) => s.setTeacherOpen);
  return (
    <div className="flex items-center gap-3 px-3 pt-3 shrink-0">
      <button
        className="mc-btn mc-wood w-16 h-16"
        onClick={tap(() => {
          sfxClick();
          stopSpeaking();
          goLobby();
        })}
        aria-label="처음 화면으로"
      >
        <Home size={30} strokeWidth={3} />
      </button>
      <div className="mc-panel flex-1 flex items-center gap-3 px-4 h-16 min-w-0">
        <span className="text-3xl shrink-0">{emoji}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-bold text-amber-200 leading-tight">{title}</div>
          {instruction && <div className="text-[21px] font-extrabold leading-tight truncate">{instruction}</div>}
        </div>
        {instruction && (
          <button
            className="mc-btn mc-blue shrink-0 h-12 min-h-12 px-3"
            onClick={tap(() => speak(instruction))}
            aria-label="문제 읽어 주기"
          >
            <Volume2 size={28} strokeWidth={3} />
            <span className="text-[16px]">듣기</span>
          </button>
        )}
      </div>
      {right}
      <button
        className={`mc-btn ${autoRead ? 'mc-green' : ''} h-16 px-3 flex-col gap-0`}
        onClick={tap(() => {
          sfxClick();
          const on = !autoRead;
          updateSettings({ autoRead: on });
          if (on) speak('자동 읽기를 켰어요.');
          else stopSpeaking();
        })}
        aria-label="자동 읽기 켜기/끄기"
      >
        {autoRead ? <Volume2 size={24} strokeWidth={3} /> : <VolumeX size={24} strokeWidth={3} />}
        <span className="text-[12px] leading-none">자동읽기 {autoRead ? '켬' : '끔'}</span>
      </button>
      <div className="mc-panel h-16 px-4 flex items-center gap-2" aria-label={`별 ${stars}개`}>
        <Star size={30} fill="#ffd84a" color="#b8860b" strokeWidth={2.5} />
        <span className="text-[26px] font-black">{stars}</span>
      </div>
      <button
        className="mc-btn h-16 w-16"
        onClick={tap(() => {
          sfxClick();
          setTeacherOpen(true);
        })}
        aria-label="선생님 메뉴"
      >
        <Gear size={30} strokeWidth={3} />
      </button>
    </div>
  );
}

/* ---------------- 시점 회전 ---------------- */

export function ViewControls({ compact }: { compact?: boolean }) {
  const rotate = useGame((s) => s.rotate);
  const toggleTop = useGame((s) => s.toggleTop);
  const top = useGame((s) => s.view.el >= 80);
  return (
    <div className="mc-panel flex items-center gap-2 p-2 shrink-0">
      <button className="mc-btn mc-blue h-[72px] px-3 flex-col gap-0" onClick={tap(() => rotate(-1))} aria-label="왼쪽으로 돌리기">
        <RotateCcw size={30} strokeWidth={3} />
        <span className="text-[14px] leading-tight">{compact ? '◀ 왼쪽' : '◀ 왼쪽으로'}</span>
      </button>
      <button
        className={`mc-btn mc-purple h-[72px] px-3 flex-col gap-0 ${top ? 'mc-on' : ''}`}
        onClick={tap(toggleTop)}
        aria-label="위에서 보기"
      >
        <Eye size={30} strokeWidth={3} />
        <span className="text-[14px] leading-tight">{top ? '옆에서 보기' : '위에서 보기'}</span>
      </button>
      <button className="mc-btn mc-blue h-[72px] px-3 flex-col gap-0" onClick={tap(() => rotate(1))} aria-label="오른쪽으로 돌리기">
        <RotateCw size={30} strokeWidth={3} />
        <span className="text-[14px] leading-tight">{compact ? '오른쪽 ▶' : '오른쪽으로 ▶'}</span>
      </button>
    </div>
  );
}

/* ---------------- 마법 힌트 ---------------- */

export function HintButtons({ horizontal }: { horizontal?: boolean }) {
  const xray = useGame((s) => s.xray);
  const layer = useGame((s) => s.layerColors);
  const allowXray = useGame((s) => s.settings.allowXray);
  const toggleXray = useGame((s) => s.toggleXray);
  const toggleLayers = useGame((s) => s.toggleLayers);
  const pulse = useGame((s) => s.hintPulse);
  const [attn, setAttn] = useState(false);
  const firstPulse = useRef(pulse);
  useEffect(() => {
    // 처음 그려질 때가 아니라, 오답 후 새로 신호가 왔을 때만 흔들기
    if (pulse === firstPulse.current) return;
    setAttn(true);
    const t = setTimeout(() => setAttn(false), 1900);
    return () => clearTimeout(t);
  }, [pulse]);
  return (
    <div className={`flex ${horizontal ? 'flex-row' : 'flex-col'} gap-2`}>
      {allowXray && (
        <button
          className={`mc-btn mc-gold h-[68px] w-full justify-start px-3 ${xray ? 'mc-on' : ''} ${attn ? 'animate-attn' : ''}`}
          onClick={tap(toggleXray)}
          aria-pressed={xray}
        >
          <ScanEye size={32} strokeWidth={2.6} />
          <span className="flex flex-col items-start leading-tight">
            <span className="text-[17px]">🔍 엑스레이</span>
            <span className="text-[12px] opacity-80">{xray ? '켜짐 ✨' : '숨은 블록 보기'}</span>
          </span>
        </button>
      )}
      <button
        className={`mc-btn mc-green h-[68px] w-full justify-start px-3 ${layer ? 'mc-on' : ''}`}
        onClick={tap(toggleLayers)}
        aria-pressed={layer}
      >
        <Layers size={32} strokeWidth={2.6} />
        <span className="flex flex-col items-start leading-tight">
          <span className="text-[17px]">🌈 층별 색깔</span>
          <span className="text-[12px] opacity-90 flex gap-0.5">
            {layer
              ? LAYER_STYLE.slice(0, 4).map((l, i) => (
                  <span key={i} className="inline-block w-4 h-4 rounded-sm border border-black/50 text-[10px] text-black font-black text-center leading-4" style={{ background: l.color }}>
                    {i + 1}
                  </span>
                ))
              : '층마다 색 · 숫자'}
          </span>
        </span>
      </button>
    </div>
  );
}

/* ---------------- 되돌리기 / 지우기 / 정답 확인 ---------------- */

export function EditButtons() {
  const undo = useGame((s) => s.undo);
  const clear = useGame((s) => s.clearBoard);
  const canUndo = useGame((s) => s.history.length > 0);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const t = setTimeout(() => setConfirm(false), 2500);
    return () => clearTimeout(t);
  }, [confirm]);
  return (
    <div className="flex gap-2">
      <button className="mc-btn mc-wood flex-1 h-[64px] flex-col gap-0 px-2" onClick={tap(undo)} disabled={!canUndo}>
        <Undo2 size={26} strokeWidth={3} />
        <span className="text-[14px] leading-tight">되돌리기</span>
      </button>
      <button
        className={`mc-btn ${confirm ? 'mc-red' : 'mc-wood'} flex-1 h-[64px] flex-col gap-0 px-2`}
        onClick={tap(() => {
          if (confirm) {
            clear();
            setConfirm(false);
          } else {
            sfxClick();
            setConfirm(true);
          }
        })}
      >
        <Trash2 size={26} strokeWidth={3} />
        <span className="text-[14px] leading-tight">{confirm ? '한 번 더!' : '전체 지우기'}</span>
      </button>
    </div>
  );
}

export function CheckButton() {
  const check = useGame((s) => s.check);
  return (
    <button className="mc-btn mc-green w-full h-[88px] text-[26px]" onClick={tap(check)}>
      <Check size={38} strokeWidth={4} />
      정답 확인!
    </button>
  );
}

/** 지금까지 쌓은 블록 개수 */
export function BlockCounter() {
  const board = useGame((s) => s.board);
  const n = totalOf(heightsOf(board));
  return (
    <div className="mc-panel px-3 py-2 flex items-center justify-between">
      <span className="text-[15px] font-bold text-amber-100">쌓은 블록</span>
      <span className="text-[26px] font-black">{n}개</span>
    </div>
  );
}

/* ---------------- 토스트 (따뜻한 안내) ---------------- */

export function Toast() {
  const toast = useGame((s) => s.toast);
  const clear = useGame((s) => s.clearToast);
  if (!toast) return null;
  const color =
    toast.tone === 'hint' ? 'bg-[#fff7d6] border-[#e0a100]' : toast.tone === 'good' ? 'bg-[#e3ffd9] border-[#3c9a2a]' : 'bg-white border-[#3b2a14]';
  return (
    <div className="fixed left-1/2 top-[92px] -translate-x-1/2 z-40 pointer-events-none w-[min(720px,90vw)]">
      <div
        key={toast.id}
        className={`animate-pop pointer-events-auto flex items-center gap-3 rounded-2xl border-4 ${color} px-5 py-3 shadow-[0_8px_0_rgba(0,0,0,0.25)]`}
        onClick={clear}
      >
        <span className="text-4xl shrink-0">{toast.tone === 'hint' ? '💡' : toast.tone === 'good' ? '🎉' : '🙂'}</span>
        <span className="text-[22px] font-extrabold text-stone-800 leading-snug flex-1">{toast.text}</span>
        <button
          className="mc-btn mc-blue shrink-0"
          onClick={(e) => {
            e.stopPropagation();
            speak(toast.text);
          }}
          aria-label="다시 듣기"
        >
          <Volume2 size={26} strokeWidth={3} />
        </button>
      </div>
    </div>
  );
}

/* ---------------- 모드 2 숫자 패드 ---------------- */

export function NumberPad({ max, correct }: { max: number; correct: number }) {
  const answer = useGame((s) => s.answer);
  const last = useGame((s) => s.lastAnswer);
  const inputMode = useGame((s) => s.settings.answerInput);
  const updateSettings = useGame((s) => s.updateSettings);
  const problemId = useGame((s) => s.problem?.id);
  const tried = useTried(problemId, last);

  const choices = useChoices(problemId, correct, max);
  const nums = Array.from({ length: max }, (_, i) => i + 1);
  const cols = max <= 10 ? 4 : 5;

  return (
    <div className="mc-panel p-3 flex flex-col gap-2 min-h-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[18px] font-extrabold">모두 몇 개?</span>
        <div className="flex rounded-lg overflow-hidden border-2 border-black">
          {(['pad', 'choice'] as const).map((m) => (
            <button
              key={m}
              className={`px-3 min-h-11 text-[14px] font-bold ${inputMode === m ? 'bg-[#79c64f] text-white' : 'bg-stone-600 text-stone-200'}`}
              onClick={tap(() => {
                sfxClick();
                updateSettings({ answerInput: m });
              })}
            >
              {m === 'pad' ? '숫자판' : '골라요'}
            </button>
          ))}
        </div>
      </div>
      {inputMode === 'pad' ? (
        <div className="grid gap-2 overflow-y-auto no-scrollbar" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {nums.map((n) => (
            <button
              key={n}
              className={`mc-btn ${tried.includes(n) ? '' : 'mc-wood'} !px-0 h-[58px] text-[26px] ${last === n ? 'mc-on' : ''}`}
              style={tried.includes(n) ? { opacity: 0.55 } : undefined}
              onClick={tap(() => answer(n))}
            >
              {n}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3 py-2">
          {choices.map((n) => (
            <button
              key={n}
              className={`mc-btn ${tried.includes(n) ? '' : 'mc-blue'} h-[84px] text-[40px] ${last === n ? 'mc-on' : ''}`}
              style={tried.includes(n) ? { opacity: 0.55 } : undefined}
              onClick={tap(() => answer(n))}
            >
              {n}개
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function useTried(problemId: string | undefined, last: number | null) {
  const [tried, setTried] = useState<number[]>([]);
  const [pid, setPid] = useState(problemId);
  if (pid !== problemId) {
    setPid(problemId);
    setTried([]);
  }
  useEffect(() => {
    if (last !== null) setTried((t) => (t.includes(last) ? t : [...t, last]));
  }, [last]);
  return tried;
}

function useChoices(problemId: string | undefined, correct: number, max: number) {
  const [state, setState] = useState<{ id?: string; list: number[] }>({ list: [] });
  if (state.id !== problemId || !state.list.includes(correct)) {
    const set = new Set<number>([correct]);
    const deltas = [-2, -1, 1, 2, 3].sort(() => Math.random() - 0.5);
    for (const d of deltas) {
      if (set.size >= 3) break;
      const v = correct + d;
      if (v >= 1 && v <= Math.max(max, correct + 3)) set.add(v);
    }
    const list = [...set].sort((a, b) => a - b);
    setState({ id: problemId, list });
    return list;
  }
  return state.list;
}

/* ---------------- 모드 3 위에서 본 숫자 도면 ---------------- */

export function TopViewMap({ target, size }: { target: number[]; size: number }) {
  const board = useGame((s) => s.board);
  const instant = useGame((s) => s.settings.mode3InstantHint);
  const az = useGame((s) => s.view.az);
  const h = heightsOf(board);
  const cell = size <= 3 ? 34 : size === 4 ? 28 : 23;
  const gap = 3;
  const side = size * cell + (size - 1) * gap;
  const box = Math.ceil(side * 1.42);
  return (
    <div className="mc-paper p-2 pointer-events-none">
      <div className="text-[13px] font-extrabold text-stone-700 text-center">위에서 본 도면</div>
      <div className="relative flex items-center justify-center" style={{ width: box, height: box }}>
        {/* 3D 화면과 같은 방향으로 함께 돌아감 */}
        <div
          className="grid"
          style={{
            gap,
            gridTemplateColumns: `repeat(${size}, ${cell}px)`,
            transform: `rotate(${az}deg)`,
            transition: 'transform 450ms cubic-bezier(0.3, 0.8, 0.3, 1)',
          }}
        >
          {target.map((t, i) => {
            const done = instant && t > 0 && h[i] === t;
            return (
              <div
                key={i}
                className={`flex items-center justify-center rounded-md border-2 font-black ${
                  t === 0 ? 'bg-stone-200 border-stone-300 text-transparent' : done ? 'bg-[#34c759] border-[#167a32] text-white' : 'bg-white border-stone-700 text-blue-700'
                }`}
                style={{ width: cell, height: cell, fontSize: cell * 0.62 }}
              >
                <span style={{ transform: `rotate(${-az}deg)`, transition: 'transform 450ms cubic-bezier(0.3, 0.8, 0.3, 1)' }}>
                  {t === 0 ? '' : done ? '✓' : t}
                </span>
              </div>
            );
          })}
        </div>
        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 text-[11px] font-bold text-stone-500">▼ 내가 보는 쪽</span>
      </div>
    </div>
  );
}

export { MODE_INFO };
