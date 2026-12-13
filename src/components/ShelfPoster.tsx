import React, { useMemo, useState } from 'react';
import { Download, Save, Sparkles, X } from 'lucide-react';
import type { YchaCardDef, YchaProfile } from '@/types';
import { HoloCard } from './HoloCard';

interface ShelfPosterProps {
  member: string;
  equippedTitle: string | null;
  cards: YchaCardDef[];
  profile: YchaProfile;
  xrCount: number;
  onSaveShelf: (ids: string[]) => Promise<void>;
}

const TIER_STROKE: Record<string, string> = {
  LR: '#f472b6',
  UR: '#fb7185',
  SSR: '#facc15',
  SR: '#c084fc',
  R: '#60a5fa',
  N: '#94a3b8',
};

export const ShelfPoster: React.FC<ShelfPosterProps> = ({
  member,
  equippedTitle,
  cards,
  profile,
  xrCount,
  onSaveShelf,
}) => {
  const ownedCards = useMemo(
    () => cards.filter((c) => (profile.cards[c.id]?.count || 0) > 0),
    [cards, profile.cards]
  );

  const [shelfIds, setShelfIds] = useState<string[]>(() =>
    profile.favoriteShelf.length > 0
      ? profile.favoriteShelf
      : ownedCards.slice(0, 6).map((c) => c.id)
  );
  const [saving, setSaving] = useState(false);

  const shelfCards = useMemo(
    () => shelfIds.map((id) => cards.find((c) => c.id === id)).filter(Boolean) as YchaCardDef[],
    [shelfIds, cards]
  );

  const toggleCard = (id: string) => {
    setShelfIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 9) return prev;
      return [...prev, id];
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveShelf(shelfIds);
    } finally {
      setSaving(false);
    }
  };

  const exportPng = () => {
    const list = shelfCards.slice(0, 9);
    const cols = 3;
    const rows = Math.max(2, Math.ceil(list.length / cols));
    const cardW = 280;
    const cardH = 340;
    const gap = 24;
    const padX = 48;
    const headerH = 140;
    const footerH = 56;
    const W = padX * 2 + cols * cardW + (cols - 1) * gap;
    const H = headerH + rows * cardH + (rows - 1) * gap + footerH;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#070912');
    bg.addColorStop(0.5, '#0f172a');
    bg.addColorStop(1, '#1a0b24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Header
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('YCHA · AIAL COLLECTION SHELF', padX, 46);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px sans-serif';
    ctx.fillText(`${member}의 최애 카드 선반`, padX, 88);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 18px sans-serif';
    const sub = `${equippedTitle ? `칭호 [${equippedTitle}] · ` : ''}도감 ${ownedCards.length}/${cards.length}종 · ${profile.totalPacksOpened}팩 개봉`;
    ctx.fillText(sub, padX, 118);

    list.forEach((c, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = padX + col * (cardW + gap);
      const y = headerH + row * (cardH + gap);
      const count = profile.cards[c.id]?.count || 0;
      const isXr = count >= xrCount;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, cardW, cardH, 20);
      ctx.fillStyle = isXr ? '#09090b' : '#111827';
      ctx.fill();
      ctx.lineWidth = isXr ? 4 : 3;
      ctx.strokeStyle = isXr ? '#facc15' : TIER_STROKE[c.tier] || '#94a3b8';
      ctx.stroke();

      // Tier pill
      ctx.fillStyle = isXr ? '#facc15' : TIER_STROKE[c.tier] || '#94a3b8';
      ctx.beginPath();
      ctx.roundRect(x + 16, y + 16, isXr ? 84 : 58, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#070912';
      ctx.font = '900 15px sans-serif';
      ctx.fillText(isXr ? `${c.tier} XR` : c.tier, x + 26, y + 36);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`×${count}`, x + cardW - 18, y + 36);
      ctx.textAlign = 'left';

      // Center box
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.roundRect(x + 18, y + 58, cardW - 36, 154, 14);
      ctx.fill();

      ctx.font = '72px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.emoji, x + cardW / 2, y + 156);
      ctx.textAlign = 'left';

      // Text
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px sans-serif';
      ctx.fillText(c.name.slice(0, 14), x + 18, y + 246);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 15px sans-serif';
      ctx.fillText(`${c.handle} · ${c.subs}`, x + 18, y + 272);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '14px sans-serif';
      ctx.fillText(`“${c.quote.slice(0, 20)}”`, x + 18, y + 306);
      ctx.restore();
    });

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('ycha.silverruler.cloud', padX, H - 22);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `ycha-shelf-${member}-${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-500/25 bg-slate-900/70 p-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black text-white">
            <Sparkles className="h-5 w-5 text-cyan-400" /> 최애 선반 (6~9장)
          </h2>
          <p className="text-xs text-slate-400">
            보유 카드를 최대 9장까지 전시하고 서버에 저장하거나 PNG 포스터 이미지로 저장할 수 있습니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-black text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? '저장 중...' : `선반 저장 (${shelfCards.length}/9)`}
          </button>
          <button
            onClick={exportPng}
            disabled={shelfCards.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-400/15 px-3.5 py-2 text-xs font-black text-amber-200 hover:bg-amber-400/25 disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            PNG 포스터 내보내기
          </button>
        </div>
      </div>

      {/* Showcase Grid */}
      <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-slate-900/90 to-slate-950/90 p-5">
        {shelfCards.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">
            아래 보유 카드 목록에서 선반에 전시할 카드를 클릭해 추가하세요!
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {shelfCards.map((c) => (
              <div key={c.id} className="relative group">
                <HoloCard
                  card={c}
                  count={profile.cards[c.id]?.count || 0}
                  level={profile.cards[c.id]?.level || 0}
                  xrCount={xrCount}
                />
                <button
                  onClick={() => toggleCard(c.id)}
                  title="선반에서 빼기"
                  className="absolute -right-2 -top-2 z-20 rounded-full bg-rose-600 p-1 text-white shadow-lg opacity-90 hover:bg-rose-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Picker */}
      <div>
        <h3 className="mb-3 text-sm font-bold text-slate-300">
          보유 카드 선택 ({ownedCards.length}종 보유 중)
        </h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
          {ownedCards.map((c) => {
            const selected = shelfIds.includes(c.id);
            return (
              <HoloCard
                key={c.id}
                card={c}
                count={profile.cards[c.id]?.count || 0}
                level={profile.cards[c.id]?.level || 0}
                xrCount={xrCount}
                compact
                selected={selected}
                onClick={() => toggleCard(c.id)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
