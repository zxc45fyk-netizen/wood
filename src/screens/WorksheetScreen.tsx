import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Download, Eye, FileText, Minus, Plus, RefreshCw, Trash2, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useGame } from '../store';
import { useWorksheet } from '../worksheetStore';
import {
  COLOR_PALETTE,
  KIND_INFO,
  LEVEL_INFO,
  MONO_PALETTE,
  buildPages,
  downloadPdf,
  drawIso,
  generateBasic,
  isoHiddenCount,
  pageCanvas,
  paginate,
  totalBlocks,
  withChoices,
  type Palette,
  type WsItem,
  type WsKind,
  type WsLevel,
  type WsPage,
} from '../lib/worksheet';
import { LAYER_STYLE } from '../lib/textures';
import { uid } from '../lib/grid';
import { sfxBlocked, sfxClick, sfxPlace, sfxRemove, sfxStar } from '../lib/audio';

const KINDS: WsKind[] = ['count', 'topColor', 'topNumber', 'choose'];
const MAX_H = 4;

type PageList = { page: WsPage; startNum: number }[];

/** 파일 이름용 날짜 (한글 파일 이름은 일부 기기에서 'download'로 바뀌어 영문 사용) */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
};

/* ---------------- 공용 조각 ---------------- */

function Panel({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-[#fffaf0] border-[3px] border-[#3b2a1a] shadow-[0_4px_0_rgba(0,0,0,0.25)] p-3 text-stone-800 ${className}`}>
      {title && <h3 className="text-[17px] font-black mb-2">{title}</h3>}
      {children}
    </section>
  );
}

function Check({ on, label, onClick, sub }: { on: boolean; label: string; sub?: string; onClick: () => void }) {
  return (
    <button
      className={`mc-btn ${on ? 'mc-green mc-on' : 'mc-wood'} w-full min-h-[52px] justify-start !px-3 text-left`}
      onClick={() => {
        sfxClick();
        onClick();
      }}
      role="checkbox"
      aria-checked={on}
    >
      <span className={`w-7 h-7 shrink-0 rounded-md border-[3px] border-black flex items-center justify-center text-[18px] ${on ? 'bg-white text-[#2f6b18]' : 'bg-white/60'}`}>
        {on ? '✓' : ''}
      </span>
      <span className="leading-tight">
        <span className="block text-[16px]">{label}</span>
        {sub && <span className="block text-[12px] opacity-90">{sub}</span>}
      </span>
    </button>
  );
}

/** 쌓기나무 그림을 캔버스에 그리는 작은 미리보기 */
function IsoCanvas({ heights, size, w, h, front = false, palette = COLOR_PALETTE }: { heights: number[]; size: number; w: number; h: number; front?: boolean; palette?: Palette }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr;
    c.height = h * dpr;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    drawIso(ctx, heights, size, { x: 4, y: 4, w: w - 8, h: h - 8 }, { palette, front, maxL: Math.max(18, h / 4) });
  }, [heights, size, w, h, front, palette]);
  return <canvas ref={ref} style={{ width: w, height: h }} />;
}

/** 쪽 미리보기 (큰 화면 + 쪽 목록) */
function PagePreview({ list, palette }: { list: PageList; palette: Palette }) {
  const [cur, setCur] = useState(0);
  const urls = useMemo(() => list.map(({ page, startNum }) => pageCanvas(page, palette, startNum, 0.5).toDataURL('image/png')), [list, palette]);
  useEffect(() => {
    if (cur >= urls.length) setCur(0);
  }, [urls.length, cur]);
  const i = Math.min(cur, Math.max(0, urls.length - 1));
  if (!urls.length)
    return (
      <div className="flex-1 flex items-center justify-center text-white/90 text-[20px] font-black text-center p-6">
        아직 문제가 없어요.
        <br />
        왼쪽에서 문제를 만들어 넣어 주세요.
      </div>
    );
  return (
    <div className="flex-1 min-w-0 min-h-0 flex gap-3">
      <div className="w-[96px] shrink-0 overflow-y-auto no-scrollbar flex flex-col gap-2 pr-1" style={{ touchAction: 'pan-y' }}>
        {urls.map((u, k) => (
          <button
            key={k}
            className={`relative shrink-0 rounded-md overflow-hidden border-[3px] ${k === i ? 'border-[#ffd84a]' : 'border-black/40'}`}
            onClick={() => {
              sfxClick();
              setCur(k);
            }}
            aria-label={`${k + 1}쪽`}
          >
            <img src={u} alt="" className="w-full block bg-white" />
            <span className="absolute bottom-0 right-0 bg-black/70 text-white text-[12px] font-black px-1.5 rounded-tl-md">
              {list[k].page.answer ? '정답 ' : ''}
              {k + 1}
            </span>
          </button>
        ))}
      </div>
      <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2">
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <img src={urls[i]} alt={`${i + 1}쪽 미리보기`} className="max-h-full max-w-full bg-white shadow-[0_6px_18px_rgba(0,0,0,0.35)] rounded-sm" />
        </div>
        <div className="shrink-0 flex items-center justify-center gap-3">
          <button className="mc-btn mc-wood w-14 h-12 !px-0" onClick={() => setCur((c) => (c - 1 + urls.length) % urls.length)} aria-label="앞 쪽">
            <ChevronLeft size={30} strokeWidth={3.5} />
          </button>
          <span className="mc-panel px-4 py-1.5 text-[16px] font-black min-w-[120px] text-center">
            {list[i].page.answer ? '정답 ' : ''}
            {i + 1} / {urls.length}쪽
          </span>
          <button className="mc-btn mc-wood w-14 h-12 !px-0" onClick={() => setCur((c) => (c + 1) % urls.length)} aria-label="다음 쪽">
            <ChevronRight size={30} strokeWidth={3.5} />
          </button>
        </div>
      </div>
    </div>
  );
}

function DownloadButton({ list, palette, fileName, className = '' }: { list: PageList; palette: Palette; fileName: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      className={`mc-btn mc-orange h-[68px] text-[20px] ${className}`}
      disabled={busy || !list.length}
      style={!list.length ? { filter: 'grayscale(1)', opacity: 0.6 } : undefined}
      onClick={async () => {
        if (!list.length) {
          sfxBlocked();
          return;
        }
        sfxClick();
        setBusy(true);
        try {
          await downloadPdf(fileName, list, palette);
          sfxStar();
        } finally {
          setBusy(false);
        }
      }}
    >
      <Download size={28} strokeWidth={3} /> {busy ? 'PDF 만드는 중…' : `PDF 다운로드 (${list.length}쪽)`}
    </button>
  );
}

/* ---------------- 기본 학습지 ---------------- */

function BasicTab() {
  const ws = useWorksheet();
  const [seed, setSeed] = useState(0);
  const palette = ws.color ? COLOR_PALETTE : MONO_PALETTE;
  const pages = useMemo(
    () => generateBasic({ pages: ws.pages, level: ws.level, kinds: ws.kinds }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ws.pages, ws.level, ws.kinds.join(','), seed],
  );
  const list = useMemo(() => buildPages('쌓기나무 학습지', pages, ws.withAnswers), [pages, ws.withAnswers]);

  return (
    <div className="flex-1 min-h-0 flex gap-3 p-3 pt-0">
      <div className="w-[300px] shrink-0 flex flex-col gap-2 overflow-y-auto no-scrollbar" style={{ touchAction: 'pan-y' }}>
        <Panel title="📄 쪽 수">
          <div className="flex items-center gap-2">
            <button className="mc-btn mc-wood w-14 h-14 !px-0" onClick={() => ws.set({ pages: Math.max(1, ws.pages - 1) })} aria-label="한 쪽 줄이기">
              <Minus size={26} strokeWidth={3.5} />
            </button>
            <div className="flex-1 text-center text-[30px] font-black">{ws.pages}쪽</div>
            <button className="mc-btn mc-wood w-14 h-14 !px-0" onClick={() => ws.set({ pages: Math.min(20, ws.pages + 1) })} aria-label="한 쪽 늘리기">
              <Plus size={26} strokeWidth={3.5} />
            </button>
          </div>
          <div className="text-[12px] text-stone-500 mt-1 text-center">한 쪽에 4문제 (고르기 문제는 2문제)</div>
        </Panel>
        <Panel title="🎚️ 난이도">
          <div className="grid grid-cols-2 gap-2">
            {(['auto', 1, 2, 3] as (WsLevel | 'auto')[]).map((l) => (
              <button
                key={l}
                className={`mc-btn ${ws.level === l ? 'mc-green mc-on' : 'mc-wood'} h-[58px] flex-col gap-0 !px-1`}
                onClick={() => {
                  sfxClick();
                  ws.set({ level: l });
                }}
              >
                <span className="text-[16px]">{l === 'auto' ? '점점 어렵게' : LEVEL_INFO[l].name}</span>
                <span className="text-[11px] opacity-90">{l === 'auto' ? '쉬운 것부터 차례로' : LEVEL_INFO[l].desc}</span>
              </button>
            ))}
          </div>
        </Panel>
        <Panel title="🧩 문제 종류">
          <div className="flex flex-col gap-2">
            {KINDS.map((k) => (
              <Check
                key={k}
                on={ws.kinds.includes(k)}
                label={`${KIND_INFO[k].emoji} ${KIND_INFO[k].name}`}
                sub={KIND_INFO[k].desc}
                onClick={() => {
                  const on = ws.kinds.includes(k);
                  if (on && ws.kinds.length === 1) return;
                  ws.set({ kinds: on ? ws.kinds.filter((x) => x !== k) : KINDS.filter((x) => x === k || ws.kinds.includes(x)) });
                }}
              />
            ))}
          </div>
        </Panel>
        <Panel title="🖨️ 인쇄">
          <div className="flex flex-col gap-2">
            <Check on={ws.withAnswers} label="✅ 정답지도 함께 넣기" sub="문제 뒤에 빨간 글씨 정답 쪽" onClick={() => ws.set({ withAnswers: !ws.withAnswers })} />
            <Check on={ws.color} label="🎨 컬러로 인쇄" sub="끄면 흑백 프린터용 회색 그림" onClick={() => ws.set({ color: !ws.color })} />
          </div>
        </Panel>
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-3">
        <PagePreview list={list} palette={palette} />
        <div className="flex gap-3 shrink-0">
          <button
            className="mc-btn mc-blue h-[68px] px-5 text-[19px]"
            onClick={() => {
              sfxClick();
              setSeed((s) => s + 1);
            }}
          >
            <RefreshCw size={26} strokeWidth={3} /> 새 문제로 바꾸기
          </button>
          <DownloadButton list={list} palette={palette} fileName={`Voxel_Worksheet_${today()}`} className="flex-1" />
        </div>
      </div>
    </div>
  );
}

/* ---------------- 나만의 학습지 ---------------- */

function resize(h: number[], from: number, to: number) {
  const out = Array(to * to).fill(0);
  for (let z = 0; z < Math.min(from, to); z++) for (let x = 0; x < Math.min(from, to); x++) out[z * to + x] = h[z * from + x] ?? 0;
  return out;
}

function CustomTab({ onPreview }: { onPreview: () => void }) {
  const ws = useWorksheet();
  const [tool, setTool] = useState<'add' | 'sub'>('add');
  const [msg, setMsg] = useState<string | null>(null);
  const size = ws.editSize;
  const heights = ws.editHeights.length === size * size ? ws.editHeights : Array(size * size).fill(0);
  const total = totalBlocks(heights);
  const hidden = useMemo(() => isoHiddenCount(heights, size), [heights, size]);
  const pagesCount = paginate(ws.customItems).length;
  const needVisible = ws.editKind !== 'count';
  const blocked = total === 0 ? '칸을 눌러 쌓기나무를 쌓아 주세요.' : needVisible && hidden > 0 ? '숨은 블록이 있으면 학생이 알 수 없어요. 숨은 블록을 없애거나 「개수 세기」로 내 주세요.' : null;

  const tap = (i: number) => {
    const h = [...heights];
    if (tool === 'add') {
      if (h[i] >= MAX_H) {
        sfxBlocked();
        return;
      }
      h[i]++;
      sfxPlace();
    } else {
      if (h[i] <= 0) {
        sfxBlocked();
        return;
      }
      h[i]--;
      sfxRemove();
    }
    setMsg(null);
    ws.set({ editHeights: h });
  };

  const add = () => {
    if (blocked) {
      sfxBlocked();
      setMsg(blocked);
      return;
    }
    let item: WsItem = { id: uid(), kind: ws.editKind, size, heights: [...heights] };
    if (item.kind === 'choose') {
      item = withChoices(item);
      if ((item.choices?.length ?? 0) < 3) {
        sfxBlocked();
        setMsg('이 모양으로는 헷갈리는 보기를 만들기 어려워요. 블록을 조금 더 쌓아 주세요.');
        return;
      }
    }
    sfxStar();
    setMsg(`${ws.customItems.length + 1}번 문제로 넣었어요!`);
    ws.set({ customItems: [...ws.customItems, item] });
  };

  const cell = Math.min(76, Math.floor(300 / size));

  return (
    <div className="flex-1 min-h-0 flex gap-3 p-3 pt-0">
      {/* 칸 색칠 판 */}
      <Panel className="w-[330px] shrink-0 flex flex-col gap-2">
        <h3 className="text-[17px] font-black">① 칸을 눌러 쌓기나무 쌓기</h3>
        <div className="grid grid-cols-4 gap-1.5">
          {[2, 3, 4, 5].map((n) => (
            <button
              key={n}
              className={`mc-btn ${size === n ? 'mc-green mc-on' : 'mc-wood'} h-11 text-[16px] !px-0`}
              onClick={() => {
                sfxClick();
                ws.set({ editSize: n, editHeights: resize(heights, size, n) });
              }}
            >
              {n}×{n}
            </button>
          ))}
        </div>
        <div className="flex justify-center py-1">
          <div className="grid border-[3px] border-black bg-black gap-[2px]" style={{ gridTemplateColumns: `repeat(${size}, ${cell}px)` }}>
            {heights.map((v, i) => (
              <button
                key={i}
                className="flex items-center justify-center font-black active:brightness-90"
                style={{
                  width: cell,
                  height: cell,
                  background: v > 0 ? LAYER_STYLE[v - 1].color : '#ffffff',
                  fontSize: cell * 0.48,
                  color: v > 0 ? '#1b1b1b' : '#bbb',
                }}
                onClick={() => tap(i)}
                aria-label={`${Math.floor(i / size) + 1}째 줄 ${(i % size) + 1}째 칸, ${v}층`}
              >
                {v > 0 ? v : ''}
              </button>
            ))}
          </div>
        </div>
        <div className="text-center text-[13px] font-bold text-stone-500 -mt-1">▲ 앞 (그림에서 왼쪽 아래 면)</div>
        <div className="grid grid-cols-2 gap-2">
          <button className={`mc-btn ${tool === 'add' ? 'mc-green mc-on' : 'mc-wood'} h-14 text-[17px]`} onClick={() => setTool('add')}>
            <Plus size={24} strokeWidth={3.5} /> 쌓기
          </button>
          <button className={`mc-btn ${tool === 'sub' ? 'mc-orange mc-on' : 'mc-wood'} h-14 text-[17px]`} onClick={() => setTool('sub')}>
            <Minus size={24} strokeWidth={3.5} /> 빼기
          </button>
        </div>
        <button
          className="mc-btn mc-wood h-12 text-[15px]"
          onClick={() => {
            sfxRemove();
            ws.set({ editHeights: Array(size * size).fill(0) });
          }}
        >
          <Trash2 size={20} strokeWidth={3} /> 모두 지우기
        </button>
        <div className="text-[12px] text-stone-500 leading-snug">칸을 누를 때마다 한 층씩 올라가요 (4층까지). 색은 층마다 달라요: 1층 노랑, 2층 초록, 3층 파랑, 4층 보라.</div>
      </Panel>

      {/* 미리보기 + 문제 종류 */}
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        <Panel className="flex-1 min-h-0 flex flex-col">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-[17px] font-black">② 그림 미리보기</h3>
            <span className="text-[14px] font-black">
              쌓기나무 {total}개{hidden > 0 && <span className="text-[#b26b00]"> · 숨은 블록 {hidden}개</span>}
            </span>
          </div>
          <AutoIso heights={heights} size={size} />
        </Panel>
        <Panel title="③ 어떤 문제로 낼까요?">
          <div className="grid grid-cols-2 gap-2">
            {KINDS.map((k) => (
              <button
                key={k}
                className={`mc-btn ${ws.editKind === k ? 'mc-green mc-on' : 'mc-wood'} h-[56px] !px-2 text-[15px] leading-tight`}
                onClick={() => {
                  sfxClick();
                  setMsg(null);
                  ws.set({ editKind: k });
                }}
                title={KIND_INFO[k].desc}
              >
                <span className="text-[20px]">{KIND_INFO[k].emoji}</span>
                <span className="min-w-0">{KIND_INFO[k].name}</span>
              </button>
            ))}
          </div>
        </Panel>
        <div className={`rounded-xl px-3 py-2 text-[14px] font-bold min-h-[40px] ${msg && !msg.includes('넣었어요') ? 'bg-[#fff1c2] text-[#7a5500]' : 'bg-black/25 text-white'}`}>
          {msg ?? (blocked && total > 0 ? blocked : '모양을 만들고 문제 종류를 고른 다음 아래 버튼을 눌러요.')}
        </div>
        <button className={`mc-btn mc-green h-[64px] text-[20px] ${blocked ? 'opacity-60' : ''}`} onClick={add}>
          <Plus size={28} strokeWidth={3.5} /> 학습지에 문제 넣기
        </button>
      </div>

      {/* 내 학습지 목록 */}
      <Panel className="w-[300px] shrink-0 flex flex-col gap-2 min-h-0">
        <h3 className="text-[17px] font-black">📒 내 학습지</h3>
        <input
          className="w-full h-11 rounded-lg border-[3px] border-[#3b2a1a] px-2 text-[16px] font-bold bg-white"
          style={{ userSelect: 'text', WebkitUserSelect: 'text', touchAction: 'auto' }}
          value={ws.customTitle}
          maxLength={30}
          onChange={(e) => ws.set({ customTitle: e.target.value })}
          placeholder="학습지 제목"
          aria-label="학습지 제목"
        />
        <div className="text-[13px] font-bold text-stone-600">
          문제 {ws.customItems.length}개 · {pagesCount}쪽 <span className="font-normal text-stone-500">(그림을 누르면 판에 다시 불러와요)</span>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col gap-1.5" style={{ touchAction: 'pan-y' }}>
          {ws.customItems.length === 0 && <div className="text-[14px] text-stone-500 py-6 text-center">아직 넣은 문제가 없어요.</div>}
          {ws.customItems.map((it, k) => (
            <div key={it.id} className="flex items-center gap-2 rounded-lg bg-white border-2 border-[#d9c79b] p-1">
              <span className="w-6 text-center text-[16px] font-black text-[#3c9a2a]">{k + 1}</span>
              <button
                className="shrink-0 rounded-md active:bg-black/10"
                onClick={() => {
                  sfxClick();
                  ws.set({ editSize: it.size, editHeights: [...it.heights], editKind: it.kind });
                  setMsg(`${k + 1}번 모양을 판에 불러왔어요.`);
                }}
                aria-label={`${k + 1}번 모양 불러오기`}
              >
                <IsoCanvas heights={it.heights} size={it.size} w={56} h={48} />
              </button>
              <span className="flex-1 min-w-0 leading-tight">
                <span className="block text-[13px] font-black">
                  {KIND_INFO[it.kind].emoji} {KIND_INFO[it.kind].name}
                </span>
                <span className="block text-[11px] text-stone-500">
                  {it.size}×{it.size} · {totalBlocks(it.heights)}개
                </span>
              </span>
              <button
                className="mc-btn mc-red w-10 h-10 !px-0 !min-h-0"
                onClick={() => {
                  sfxRemove();
                  ws.set({ customItems: ws.customItems.filter((x) => x.id !== it.id) });
                }}
                aria-label={`${k + 1}번 문제 지우기`}
              >
                <X size={20} strokeWidth={3.5} />
              </button>
            </div>
          ))}
        </div>
        <Check on={ws.withAnswers} label="✅ 정답지도 넣기" onClick={() => ws.set({ withAnswers: !ws.withAnswers })} />
        <button
          className="mc-btn mc-blue h-[60px] text-[19px]"
          onClick={() => {
            if (!ws.customItems.length) {
              sfxBlocked();
              setMsg('먼저 문제를 하나 이상 넣어 주세요.');
              return;
            }
            sfxClick();
            onPreview();
          }}
        >
          <Eye size={26} strokeWidth={3} /> 미리보기 · PDF
        </button>
      </Panel>
    </div>
  );
}

/** 부모 크기에 맞춰 큰 쌓기나무 그림 */
function AutoIso({ heights, size }: { heights: number[]; size: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [dim, setDim] = useState({ w: 300, h: 200 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setDim({ w: Math.max(100, el.clientWidth), h: Math.max(80, el.clientHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="flex-1 min-h-0 relative">
      <div className="absolute inset-0 flex items-center justify-center">
        <IsoCanvas heights={heights} size={size} w={dim.w} h={dim.h} front />
      </div>
    </div>
  );
}

function CustomPreview({ onClose }: { onClose: () => void }) {
  const ws = useWorksheet();
  const palette = ws.color ? COLOR_PALETTE : MONO_PALETTE;
  const title = ws.customTitle.trim() || '나만의 쌓기나무 학습지';
  const list = useMemo(() => buildPages(title, paginate(ws.customItems), ws.withAnswers), [title, ws.customItems, ws.withAnswers]);
  return (
    <div className="fixed inset-0 z-[55] flex flex-col bg-[#2e3b2a]/95 p-3 gap-3">
      <div className="flex items-center gap-3 shrink-0">
        <div className="mc-panel h-14 px-4 flex items-center text-[20px] font-black flex-1 min-w-0 truncate">👀 {title} 미리보기</div>
        <button
          className={`mc-btn ${ws.color ? 'mc-green mc-on' : 'mc-wood'} h-14 px-4 text-[16px]`}
          onClick={() => {
            sfxClick();
            ws.set({ color: !ws.color });
          }}
        >
          🎨 {ws.color ? '컬러' : '흑백'}
        </button>
        <button className="mc-btn mc-red w-14 h-14 !px-0" onClick={onClose} aria-label="닫기">
          <X size={30} strokeWidth={3.5} />
        </button>
      </div>
      <PagePreview list={list} palette={palette} />
      <DownloadButton list={list} palette={palette} fileName={`Voxel_MyWorksheet_${today()}`} className="shrink-0" />
    </div>
  );
}

/* ---------------- 화면 ---------------- */

export function WorksheetScreen() {
  const goLobby = useGame((s) => s.goLobby);
  const tab = useWorksheet((s) => s.tab);
  const set = useWorksheet((s) => s.set);
  const [preview, setPreview] = useState(false);

  return (
    <div className="h-full flex flex-col" style={{ background: 'linear-gradient(180deg,#6b8f4e 0%,#4a6b36 100%)' }}>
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
        <div className="mc-panel h-16 px-4 flex items-center gap-3 shrink-0">
          <FileText size={30} strokeWidth={2.6} />
          <div className="leading-tight">
            <div className="text-[13px] font-bold text-amber-200">선생님용 · 인쇄해서 쓰는</div>
            <div className="text-[22px] font-black">쌓기나무 학습지</div>
          </div>
        </div>
        <div className="flex-1" />
        {(
          [
            ['basic', '📄 기본 학습지'],
            ['custom', '✏️ 나만의 학습지 만들기'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            className={`mc-btn ${tab === k ? 'mc-gold mc-on' : 'mc-wood'} h-16 px-5 text-[18px]`}
            onClick={() => {
              sfxClick();
              set({ tab: k });
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'basic' ? <BasicTab /> : <CustomTab onPreview={() => setPreview(true)} />}
      {preview && <CustomPreview onClose={() => setPreview(false)} />}
    </div>
  );
}
