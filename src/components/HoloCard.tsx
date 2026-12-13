import React, { useRef } from 'react';
import type { YchaCardDef, YchaTierKey } from '@/types';

const TIER_BADGE: Record<YchaTierKey, string> = {
  MR: 'bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300 text-slate-950 font-black shadow-[0_0_16px_rgba(251,191,36,0.9)]',
  LR: 'bg-gradient-to-r from-pink-500 via-amber-300 to-cyan-400 text-slate-950 font-black shadow-[0_0_12px_rgba(244,114,182,0.8)]',
  UR: 'bg-gradient-to-r from-rose-500 to-amber-300 text-slate-950 font-black',
  SSR: 'bg-gradient-to-r from-amber-400 to-yellow-200 text-slate-950 font-black',
  SR: 'bg-gradient-to-r from-purple-500 to-fuchsia-400 text-white font-bold',
  R: 'bg-gradient-to-r from-sky-500 to-blue-400 text-slate-950 font-bold',
  N: 'bg-slate-600/80 text-slate-100 font-semibold',
};

interface HoloCardProps {
  card: YchaCardDef;
  count?: number;
  level?: number;
  power?: number;
  xrCount?: number;
  isNew?: boolean;
  justXr?: boolean;
  gainedPts?: number;
  locked?: boolean;
  compact?: boolean;
  selected?: boolean;
  animDelayMs?: number;
  onClick?: () => void;
}

export const HoloCard: React.FC<HoloCardProps> = ({
  card,
  count = 0,
  level = 0,
  power,
  xrCount = 10,
  isNew,
  justXr,
  gainedPts,
  locked = false,
  compact = false,
  selected = false,
  animDelayMs,
  onClick,
}) => {
  const innerRef = useRef<HTMLDivElement>(null);
  const isXr = count >= xrCount;

  const handleMove = (clientX: number, clientY: number) => {
    const el = innerRef.current;
    if (!el || locked) return;
    const rect = el.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const rx = (0.5 - py) * 18;
    const ry = (px - 0.5) * 20;
    el.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(1.03)`;
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    el.style.setProperty('--rx', `${rx.toFixed(1)}deg`);
  };

  const resetTilt = () => {
    const el = innerRef.current;
    if (!el) return;
    el.style.transform = '';
    el.style.setProperty('--mx', '50%');
    el.style.setProperty('--my', '50%');
  };

  return (
    <div
      className={`ycha-card-scene select-none ${animDelayMs !== undefined ? 'ycha-card-pop' : ''}`}
      style={animDelayMs !== undefined ? { animationDelay: `${animDelayMs}ms` } : undefined}
    >
      <div
        ref={innerRef}
        onMouseMove={(e) => handleMove(e.clientX, e.clientY)}
        onMouseLeave={resetTilt}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (t) handleMove(t.clientX, t.clientY);
        }}
        onTouchEnd={resetTilt}
        onClick={onClick}
        className={[
          'ycha-card-inner relative overflow-hidden rounded-2xl border transition-all',
          compact ? 'p-2.5' : 'p-3.5',
          locked
            ? 'border-slate-800/80 bg-slate-900/50 opacity-50 grayscale'
            : isXr
            ? 'ycha-xr-frame'
            : `ycha-tier-${card.tier}`,
          onClick ? 'cursor-pointer hover:brightness-110' : '',
          selected ? 'ring-2 ring-cyan-400 ring-offset-2 ring-offset-[#070912]' : '',
        ].join(' ')}
      >
        {!locked && <div className="ycha-holo-foil ycha-card-sheen" />}

        {/* Top Bar: Tier + Badges */}
        <div className="relative z-10 flex items-center justify-between gap-1">
          <div className="flex flex-wrap items-center gap-1">
            <span className={`rounded-md px-1.5 py-0.5 text-[10px] tracking-wider ${TIER_BADGE[card.tier]}`}>
              {card.tier}
            </span>
            {level > 0 && !locked && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                  level >= 10
                    ? 'bg-gradient-to-r from-yellow-300 to-amber-500 text-black shadow-[0_0_10px_rgba(250,204,21,0.85)]'
                    : level >= 7
                    ? 'bg-amber-400/90 text-slate-950'
                    : 'bg-cyan-400/85 text-slate-950'
                }`}
              >
                +{level}강
              </span>
            )}
            {isXr && (
              <span className="rounded-md bg-gradient-to-r from-yellow-400 to-amber-200 px-1.5 py-0.5 text-[10px] font-black text-black shadow">
                XR
              </span>
            )}
            {isNew && (
              <span className="rounded-md bg-emerald-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                NEW
              </span>
            )}
            {justXr && (
              <span className="rounded-md bg-amber-300 px-1.5 py-0.5 text-[10px] font-black text-black animate-pulse">
                각성!
              </span>
            )}
          </div>
          {count > 0 && (
            <span className="rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-slate-200 border border-white/15">
              ×{count}
            </span>
          )}
        </div>

        {/* Center Visual */}
        <div
          className={`relative z-10 mt-2 flex flex-col items-center justify-center rounded-xl border border-white/10 bg-black/35 ${
            compact ? 'h-20' : 'h-28'
          }`}
          style={!locked ? { boxShadow: `inset 0 0 24px ${card.color}33` } : undefined}
        >
          {card.img ? (
            <img
              src={card.img}
              alt={card.name}
              className="h-full w-full rounded-xl object-contain p-1.5 drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          ) : (
            <div className={compact ? 'text-3xl' : 'text-5xl'} style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.6))' }}>
              {card.emoji}
            </div>
          )}
          <span className="absolute bottom-1 right-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[9px] font-semibold text-slate-300">
            {card.subs}
          </span>
        </div>

        {/* Name & Handle (horizontally swipeable on touch) */}
        <div
          className="relative z-10 mt-2"
          onTouchMove={(e) => e.stopPropagation()}
        >
          <div className="ycha-swipe-text text-sm font-extrabold text-white">
            {locked ? '??? (미보유)' : card.name}
          </div>
          <div className="ycha-swipe-text text-[11px] text-slate-300/80">
            {power !== undefined && !locked ? `⚔️ ${power.toLocaleString()} · ${card.handle}` : card.handle}
          </div>
          {!compact && !locked && (
            <p className="ycha-swipe-text mt-1 text-[11px] leading-snug text-slate-300/90">
              “{card.quote}”
            </p>
          )}
        </div>

        {/* Bottom Progress / Points */}
        {!compact && (
          <div className="relative z-10 mt-2 flex items-center justify-between border-t border-white/10 pt-1.5 text-[10px]">
            {gainedPts !== undefined ? (
              <span className="font-bold text-cyan-300">+{gainedPts} pt</span>
            ) : (
              <span className="text-slate-400">
                {isXr ? 'XR 블랙골드 완전체' : `XR ${Math.min(count, xrCount)}/${xrCount}`}
              </span>
            )}
            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full ${isXr ? 'bg-yellow-400' : 'bg-cyan-400'}`}
                style={{ width: `${Math.min(100, Math.round((count / xrCount) * 100))}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
