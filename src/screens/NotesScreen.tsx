import { useMemo, useState } from 'react';
import { ArrowLeft, X, Stamp, Trash2 } from 'lucide-react';
import { MODE_INFO, boardFromHeights, useGame } from '../store';
import type { WrongNote } from '../types';
import { isoThumbnail } from '../lib/textures';
import { DEFAULT_VIEW, approxCameraPos, computeHidden, totalOf } from '../lib/grid';
import { VoxelBoard } from '../components/three/VoxelBoard';
import { ViewControls } from '../components/Controls';
import { BoardFrame } from './PlayScreen';
import { sfxClick, unlockAudio } from '../lib/audio';
import { speak } from '../lib/tts';

const fmtDate = (t: number) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

function SolvedStamp({ small }: { small?: boolean }) {
  const s = small ? 76 : 110;
  return (
    <div
      className="rounded-full border-[5px] border-red-600 text-red-600 flex flex-col items-center justify-center bg-white/85 font-black leading-none -rotate-12"
      style={{ width: s, height: s }}
    >
      <span style={{ fontSize: s * 0.2 }}>해결</span>
      <span style={{ fontSize: s * 0.27 }}>도장!</span>
    </div>
  );
}

function NoteCard({ note, onOpen }: { note: WrongNote; onOpen: () => void }) {
  const img = useMemo(() => isoThumbnail(note.target, note.size), [note]);
  const info = MODE_INFO[note.mode];
  return (
    <button
      className="mc-paper relative p-3 flex flex-col items-stretch text-left active:translate-y-[3px] transition-transform"
      onClick={() => {
        sfxClick();
        onOpen();
      }}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="rounded-lg bg-[#2c7fd6] text-white px-2 py-0.5 text-[14px] font-extrabold">
          {info.emoji} {info.short}
        </span>
        <span className="text-[13px] font-bold text-stone-500">{fmtDate(note.createdAt)}</span>
      </div>
      <img src={img} alt="문제 모양" className="w-full aspect-[4/3] rounded-lg bg-[#e8f6ff]" style={{ imageRendering: 'auto' }} />
      <div className="text-[16px] font-extrabold text-stone-700 mt-2">
        {note.size}×{note.size} · 블록 {totalOf(note.target)}개
      </div>
      {note.solved && (
        <div className="absolute right-2 bottom-10">
          <SolvedStamp small />
        </div>
      )}
    </button>
  );
}

function DiffMap({ mine, target, size }: { mine: number[]; target: number[]; size: number }) {
  const az = useGame((s) => s.view.az);
  const cell = size <= 3 ? 48 : size === 4 ? 40 : 34;
  const side = size * cell + (size - 1) * 4;
  const box = Math.ceil(side * 1.42);
  const spin = { transform: `rotate(${-az}deg)`, transition: 'transform 450ms cubic-bezier(0.3, 0.8, 0.3, 1)' };
  return (
    <div className="mc-paper p-3">
      <div className="text-[16px] font-black text-stone-800 mb-1 text-center">위에서 본 비교</div>
      <div className="mx-auto flex items-center justify-center" style={{ width: box, height: box }}>
      <div
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${size}, ${cell}px)`, transform: `rotate(${az}deg)`, transition: spin.transition }}
      >
        {target.map((t, i) => {
          const m = mine[i] ?? 0;
          const diff = t - m;
          const cls =
            diff > 0
              ? 'bg-[#dbeeff] border-[#2c7fd6] text-[#1b5799]'
              : diff < 0
                ? 'bg-[#ffe7cc] border-[#e07b12] text-[#8a4a00]'
                : t === 0
                  ? 'bg-stone-100 border-stone-300 text-stone-300'
                  : 'bg-[#e3ffd9] border-[#3c9a2a] text-[#245c18]';
          return (
            <div key={i} className={`rounded-lg border-[3px] flex flex-col items-center justify-center font-black leading-none ${cls}`} style={{ width: cell, height: cell }}>
              <span className="flex flex-col items-center" style={spin}>
                {diff > 0 ? (
                  <>
                    <span style={{ fontSize: cell * 0.36 }}>⬆</span>
                    <span style={{ fontSize: cell * 0.28 }}>+{diff}</span>
                  </>
                ) : diff < 0 ? (
                  <>
                    <span style={{ fontSize: cell * 0.36 }}>⬇</span>
                    <span style={{ fontSize: cell * 0.28 }}>{diff}</span>
                  </>
                ) : (
                  <span style={{ fontSize: cell * 0.4 }}>{t === 0 ? '' : '✓'}</span>
                )}
              </span>
            </div>
          );
        })}
      </div>
      </div>
      <div className="text-center text-[12px] font-bold text-stone-500">▼ 내가 보는 쪽</div>
      <div className="flex flex-col gap-1 mt-3 text-[14px] font-bold">
        <span className="flex items-center gap-2 text-[#1b5799]">
          <span className="w-5 h-5 rounded bg-[#dbeeff] border-2 border-[#2c7fd6]" /> ⬆ 파란색: 더 쌓아야 해요
        </span>
        <span className="flex items-center gap-2 text-[#8a4a00]">
          <span className="w-5 h-5 rounded bg-[#ffe7cc] border-2 border-[#e07b12]" /> ⬇ 주황색: 빼야 해요
        </span>
        <span className="flex items-center gap-2 text-[#245c18]">
          <span className="w-5 h-5 rounded bg-[#e3ffd9] border-2 border-[#3c9a2a]" /> ✓ 초록색: 맞았어요
        </span>
      </div>
    </div>
  );
}

function NoteDetail({ note, onClose }: { note: WrongNote; onClose: () => void }) {
  const view = useGame((s) => s.view);
  const retryNote = useGame((s) => s.retryNote);
  const deleteNote = useGame((s) => s.deleteNote);
  const [askDelete, setAskDelete] = useState(false);
  const targetBoard = useMemo(() => boardFromHeights(note.target), [note]);
  const mineBoard = useMemo(() => (note.userHeights ? boardFromHeights(note.userHeights) : null), [note]);
  const total = totalOf(note.target);
  const hiddenCount = useMemo(
    () => computeHidden(note.target, note.size, approxCameraPos(DEFAULT_VIEW, note.size, note.maxHeight)).size,
    [note],
  );
  const common = { size: note.size, maxH: note.maxHeight, view };

  const explain =
    note.mode === 2
      ? `그때 나는 ${note.userAnswer}개라고 했어요. 정답은 ${total}개예요. 숨은 블록 ${hiddenCount}개가 반짝이고 있어요!`
      : '파란색은 더 쌓아야 하는 곳, 주황색은 빼야 하는 곳이에요.';

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
      <div className="mc-paper animate-fade w-full h-full max-w-[1280px] p-4 flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="text-[24px] font-black text-stone-800 flex-1">
            {MODE_INFO[note.mode].emoji} 무엇이 달랐을까요?
          </span>
          <button className="mc-btn mc-blue h-14" onClick={() => speak(explain)}>
            🔊 듣기
          </button>
          <button className="mc-btn mc-red w-14 h-14 !px-0" onClick={onClose} aria-label="닫기">
            <X size={30} strokeWidth={3.5} />
          </button>
        </div>
        <div className="text-[19px] font-bold text-stone-700 -mt-1">{explain}</div>
        <div className="flex-1 min-h-0 flex gap-3">
          {note.mode === 2 ? (
            <>
              <BoardFrame label={`🙋 내가 센 개수: ${note.userAnswer}개`} accent="#e07b12">
                <VoxelBoard id="note-a" board={targetBoard} {...common} />
              </BoardFrame>
              <BoardFrame label={`✨ 정답: ${total}개 (숨은 블록 ${hiddenCount}개)`} accent="#3c9a2a">
                <VoxelBoard id="note-b" board={targetBoard} {...common} xray layerColors />
              </BoardFrame>
            </>
          ) : (
            <>
              <BoardFrame label="🙋 그때 내가 만든 모양" accent="#e07b12">
                <VoxelBoard id="note-a" board={mineBoard ?? []} {...common} feedbackTarget={note.target} staticMarks />
              </BoardFrame>
              <BoardFrame label="✨ 정답 모양" accent="#3c9a2a">
                <VoxelBoard id="note-b" board={targetBoard} {...common} />
              </BoardFrame>
              <div className="shrink-0 overflow-y-auto no-scrollbar">
                <DiffMap mine={note.userHeights ?? []} target={note.target} size={note.size} />
              </div>
            </>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <ViewControls compact />
          <div className="flex-1" />
          {askDelete ? (
            <>
              <button
                className="mc-btn mc-red h-16"
                onClick={() => {
                  deleteNote(note.id);
                  onClose();
                }}
              >
                정말 지우기
              </button>
              <button className="mc-btn mc-wood h-16" onClick={() => setAskDelete(false)}>
                취소
              </button>
            </>
          ) : (
            <button className="mc-btn mc-wood h-16" onClick={() => setAskDelete(true)} aria-label="이 카드 지우기">
              <Trash2 size={24} strokeWidth={3} />
            </button>
          )}
          <button
            className="mc-btn mc-orange h-[80px] px-6 text-[22px]"
            onClick={() => {
              unlockAudio();
              retryNote(note.id);
            }}
          >
            <Stamp size={32} strokeWidth={3} />
            {note.solved ? '한 번 더 도전하기!' : '다시 도전해서 해결 도장 찍기!'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function NotesScreen() {
  const notes = useGame((s) => s.notes);
  const goLobby = useGame((s) => s.goLobby);
  const [tab, setTab] = useState<'todo' | 'done'>('todo');
  const [openId, setOpenId] = useState<string | null>(null);
  const list = notes.filter((n) => (tab === 'todo' ? !n.solved : n.solved));
  const open = notes.find((n) => n.id === openId) ?? null;
  const todoCount = notes.filter((n) => !n.solved).length;

  return (
    <div className="h-full flex flex-col" style={{ background: 'linear-gradient(180deg,#f3e3bd 0%,#e2c98f 100%)' }}>
      <div className="flex items-center gap-3 p-3 shrink-0">
        <button className="mc-btn mc-wood h-16 px-4 text-[18px]" onClick={goLobby}>
          <ArrowLeft size={28} strokeWidth={3} /> 마을로
        </button>
        <div className="mc-panel h-16 px-5 flex items-center gap-3 flex-1">
          <span className="text-3xl">📒</span>
          <div>
            <div className="text-[24px] font-black leading-tight">친절한 오답노트</div>
            <div className="text-[14px] text-amber-200 font-bold">틀려도 괜찮아요! 다시 도전해서 도장을 모아 봐요.</div>
          </div>
        </div>
        <div className="flex rounded-xl overflow-hidden border-[3px] border-black">
          {(
            [
              ['todo', `💪 다시 해 볼 문제 ${todoCount}`],
              ['done', `🏅 해결 완료 ${notes.length - todoCount}`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              className={`h-16 px-4 text-[17px] font-extrabold ${tab === k ? 'bg-[#79c64f] text-white' : 'bg-[#fdf6e3] text-stone-700'}`}
              onClick={() => {
                sfxClick();
                setTab(k);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-3 pt-1" style={{ touchAction: 'pan-y' }}>
        {list.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-3">
            <span className="text-7xl animate-float">{tab === 'todo' ? '🌟' : '📭'}</span>
            <span className="text-[26px] font-black text-stone-700">
              {tab === 'todo' ? '다시 해 볼 문제가 없어요. 멋져요!' : '아직 해결 도장이 없어요.'}
            </span>
            <span className="text-[18px] font-bold text-stone-500">
              {tab === 'todo' ? '어려웠던 문제는 여기에 자동으로 모여요.' : '오답노트 문제를 다시 풀면 도장을 받아요.'}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
            {list.map((n) => (
              <NoteCard key={n.id} note={n} onOpen={() => setOpenId(n.id)} />
            ))}
          </div>
        )}
      </div>
      {open && <NoteDetail note={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}
