import React, { useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Scissors, Sparkles, X } from 'lucide-react';
import type { YchaDrawnCard, YchaPackDef } from '@/types';
import { HoloCard } from './HoloCard';

interface PackOpenStageProps {
  open: boolean;
  pack: YchaPackDef;
  bannerTitle: string;
  drawn: YchaDrawnCard[];
  xrCount: number;
  onClose: () => void;
}

export const PackOpenStage: React.FC<PackOpenStageProps> = ({
  open,
  pack,
  bannerTitle,
  drawn,
  xrCount,
  onClose,
}) => {
  const [stage, setStage] = useState<'sealed' | 'ripping' | 'reveal'>('sealed');
  const [tearPct, setTearPct] = useState(0);
  const [flipped, setFlipped] = useState<boolean[]>([]);
  const draggingRef = useRef(false);
  const stripRef = useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (open) {
      setStage('sealed');
      setTearPct(0);
      setFlipped(drawn.map(() => false));
    }
  }, [open, drawn]);

  const topTier = useMemo(() => {
    const order = ['LR', 'UR', 'SSR', 'SR', 'R', 'N'];
    return drawn.reduce((best, d) => (order.indexOf(d.card.tier) < order.indexOf(best) ? d.card.tier : best), 'N');
  }, [drawn]);

  if (!open || drawn.length === 0) return null;

  const triggerOpen = () => {
    if (stage !== 'sealed') return;
    setTearPct(100);
    setStage('ripping');
    setTimeout(() => {
      setStage('reveal');
      if (topTier === 'LR' || topTier === 'UR' || drawn.some((d) => d.justXr)) {
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.55 } });
      }
    }, 520);
  };

  const handlePointerProgress = (clientX: number) => {
    if (!draggingRef.current || stage !== 'sealed' || !stripRef.current) return;
    const rect = stripRef.current.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setTearPct((prev) => Math.max(prev, pct));
    if (pct >= 82) {
      draggingRef.current = false;
      triggerOpen();
    }
  };

  const flipCard = (idx: number) => {
    setFlipped((prev) => {
      if (prev[idx]) return prev;
      const next = [...prev];
      next[idx] = true;
      const d = drawn[idx];
      if (d && (d.card.tier === 'LR' || d.card.tier === 'UR' || d.justXr)) {
        confetti({ particleCount: 65, spread: 65, origin: { y: 0.6 } });
      }
      return next;
    });
  };

  const flipAll = () => {
    setFlipped(drawn.map(() => true));
    if (topTier === 'LR' || topTier === 'UR' || topTier === 'SSR') {
      confetti({ particleCount: 100, spread: 80, origin: { y: 0.55 } });
    }
  };

  const allFlipped = flipped.length > 0 && flipped.every(Boolean);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-cyan-400/35 bg-[#070b18] p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <div className="text-[11px] font-bold text-cyan-300">BOOSTER PACK OPENING</div>
            <h2 className="text-base font-black text-white sm:text-lg">{bannerTitle}</h2>
          </div>
          <div className="flex items-center gap-2">
            {stage === 'sealed' && (
              <button
                type="button"
                onClick={() => {
                  setStage('reveal');
                  setFlipped(drawn.map(() => true));
                }}
                className="rounded-xl border border-white/15 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white"
              >
                스킵하고 전체 보기
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
              aria-label="닫기"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* STAGE 1: SEALED / TEAR FOIL STRIP */}
        {stage !== 'reveal' && (
          <div className="flex flex-col items-center justify-center py-8">
            <div
              className={`relative w-64 select-none transition-all duration-500 ${
                stage === 'ripping' ? 'scale-110 brightness-150 opacity-0' : 'ycha-pack-opening'
              }`}
              style={{ animationIterationCount: stage === 'sealed' ? '1' : 'infinite' }}
            >
              {/* Top Tear Strip */}
              <div
                ref={stripRef}
                onMouseDown={(e) => {
                  draggingRef.current = true;
                  handlePointerProgress(e.clientX);
                }}
                onMouseMove={(e) => handlePointerProgress(e.clientX)}
                onMouseUp={() => {
                  draggingRef.current = false;
                }}
                onMouseLeave={() => {
                  draggingRef.current = false;
                }}
                onTouchStart={(e) => {
                  draggingRef.current = true;
                  if (e.touches[0]) handlePointerProgress(e.touches[0].clientX);
                }}
                onTouchMove={(e) => {
                  if (e.touches[0]) handlePointerProgress(e.touches[0].clientX);
                }}
                onTouchEnd={() => {
                  draggingRef.current = false;
                }}
                className={`relative z-20 flex h-12 cursor-grab items-center justify-between overflow-hidden rounded-t-2xl border-2 border-b-0 border-dashed border-cyan-300/70 bg-gradient-to-r from-slate-800 via-cyan-900/60 to-slate-800 px-3 transition-transform duration-300 ${
                  stage === 'ripping' ? '-translate-y-8 -rotate-6 opacity-0' : ''
                }`}
              >
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 bg-cyan-400/35"
                  style={{ width: `${tearPct}%` }}
                />
                <span className="relative z-10 inline-flex items-center gap-1 text-[11px] font-black text-cyan-200">
                  <Scissors className="h-3.5 w-3.5" /> 오른쪽으로 드래그해 뜯기
                </span>
                <span className="relative z-10 text-[10px] font-bold text-slate-300">{Math.round(tearPct)}%</span>
              </div>

              {/* Foil Body */}
              <div
                onClick={triggerOpen}
                className="relative flex h-72 cursor-pointer flex-col items-center justify-between overflow-hidden rounded-b-2xl border-2 border-cyan-300/50 p-5 shadow-[0_0_45px_rgba(34,211,238,0.35)]"
                style={{
                  background: `linear-gradient(145deg, #0b132b 0%, ${pack.accent}33 50%, #111827 100%)`,
                }}
              >
                <div className="text-[10px] font-black tracking-widest text-cyan-200/80">YCHA OFFICIAL BOOSTER</div>
                <div className="flex flex-col items-center text-center">
                  <div className="text-6xl drop-shadow-[0_6px_18px_rgba(0,0,0,0.7)]">{pack.icon}</div>
                  <div className="mt-3 text-base font-black text-white">{pack.title}</div>
                  <div className="mt-1 text-[11px] font-bold text-cyan-200">{drawn.length} CARDS INSIDE</div>
                </div>
                <div className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-black text-white">
                  클릭해도 바로 뜯어집니다!
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={triggerOpen}
              className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-400 px-6 py-3 text-sm font-black text-slate-950 shadow-lg hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" /> 팩 뜯어서 카드 꺼내기!
            </button>
          </div>
        )}

        {/* STAGE 2: REVEAL CARDS (FLIP ONE BY ONE OR ALL) */}
        {stage === 'reveal' && (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-300">
                카드를 한 장씩 클릭해 뒤집거나 오른쪽 버튼으로 한 번에 확인하세요!
              </p>
              <div className="flex items-center gap-2">
                {!allFlipped && (
                  <button
                    type="button"
                    onClick={flipAll}
                    className="rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2 text-xs font-black text-slate-950 hover:brightness-110"
                  >
                    전체 한 번에 뒤집기 ✨
                  </button>
                )}
                {allFlipped && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl bg-cyan-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-cyan-300"
                  >
                    확인 완료
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {drawn.map((d, idx) => {
                const isFlipped = flipped[idx];
                const highGlow =
                  d.card.tier === 'LR'
                    ? 'border-pink-400 shadow-[0_0_24px_rgba(244,114,182,0.55)]'
                    : d.card.tier === 'UR'
                    ? 'border-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.45)]'
                    : d.card.tier === 'SSR'
                    ? 'border-amber-400 shadow-[0_0_16px_rgba(250,204,21,0.35)]'
                    : 'border-cyan-400/35';

                return isFlipped ? (
                  <HoloCard
                    key={`${d.card.id}_${idx}`}
                    card={d.card}
                    count={d.newCount}
                    xrCount={xrCount}
                    isNew={d.isNew}
                    justXr={d.justXr}
                    gainedPts={d.gainedPts}
                    animDelayMs={0}
                  />
                ) : (
                  <button
                    key={`back_${idx}`}
                    type="button"
                    onClick={() => flipCard(idx)}
                    className={`flex h-60 flex-col items-center justify-center rounded-2xl border-2 bg-gradient-to-br from-slate-900 via-[#111936] to-slate-950 p-4 transition hover:scale-105 cursor-pointer ${highGlow}`}
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-400/15 text-xl font-black text-cyan-300 border border-cyan-400/30">
                      Y
                    </div>
                    <div className="mt-3 text-xs font-black tracking-widest text-slate-300">YCHA CARD</div>
                    <div className="mt-1 text-[10px] text-cyan-300">클릭해서 뒤집기</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
