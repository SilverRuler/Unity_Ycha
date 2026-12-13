import React, { useState } from 'react';
import { Bell, ChevronRight, Crown, Flame, Pin, Trophy, X } from 'lucide-react';
import type { YchaCardDef, YchaLogItem, YchaNotice, YchaRankingRow, YchaTierKey } from '@/types';

interface NoticesModalProps {
  open: boolean;
  onClose: () => void;
  notices: YchaNotice[];
  isAdmin: boolean;
  onOpenAdmin: () => void;
}

export const NoticesModal: React.FC<NoticesModalProps> = ({
  open,
  onClose,
  notices,
  isAdmin,
  onOpenAdmin,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-sky-400/35 bg-[#0b1020] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">Y챠 공지사항</h2>
              <p className="text-xs text-slate-400">업데이트 · 이벤트 · 운영 공지 안내</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdmin();
                }}
                className="rounded-xl bg-amber-400/20 px-2.5 py-1.5 text-[11px] font-black text-amber-300 border border-amber-400/40 hover:bg-amber-400/30"
              >
                + 공지 작성
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          {notices.length === 0 ? (
            <div className="rounded-2xl border border-cyan-400/30 bg-cyan-500/10 p-4">
              <div className="flex items-center gap-1.5 text-sm font-black text-cyan-200">
                <Pin className="h-4 w-4 text-cyan-300" /> [안내] Y챠 SOL 트레이딩 카드 오픈!
              </div>
              <p className="mt-2 leading-relaxed text-slate-300">
                크레인 가챠에서 획득한 SOL로 6개 장르 부스터 팩을 개봉하고, 동일 카드 10장을 모아 XR 블랙골드 3D 홀로 프레임을 완성해 보세요! 팩 개봉 결과는 실시간으로 텔레그램에도 공유됩니다.
              </p>
            </div>
          ) : (
            notices.map((n) => (
              <div
                key={n.id}
                className={`rounded-2xl border p-4 ${
                  n.pinned ? 'border-cyan-400/40 bg-cyan-500/10' : 'border-white/10 bg-slate-900/75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-black text-white">
                    {n.pinned && <Pin className="h-3.5 w-3.5 text-cyan-300" />}
                    <span>{n.title}</span>
                  </div>
                  <span className="shrink-0 text-[10px] text-slate-400">
                    {n.createdAt ? new Date(n.createdAt).toLocaleDateString('ko-KR') : ''}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-slate-300">{n.body}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface HallOfFameModalProps {
  open: boolean;
  onClose: () => void;
  ranking: YchaRankingRow[];
  recentLogs: YchaLogItem[];
  titleLabelMap: Map<string, string>;
  currentMember: string;
  cards: YchaCardDef[];
  tierOrder: YchaTierKey[];
  xrCount: number;
}

const TIER_PILL: Record<YchaTierKey, string> = {
  MR: 'bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300 text-slate-950 font-black',
  LR: 'bg-gradient-to-r from-pink-500 via-amber-300 to-cyan-400 text-slate-950 font-black',
  UR: 'bg-gradient-to-r from-rose-500 to-amber-300 text-slate-950 font-black',
  SSR: 'bg-gradient-to-r from-amber-400 to-yellow-200 text-slate-950 font-black',
  SR: 'bg-purple-500 text-white font-bold',
  R: 'bg-sky-500 text-slate-950 font-bold',
  N: 'bg-slate-600 text-slate-100 font-semibold',
};

export const HallOfFameModal: React.FC<HallOfFameModalProps> = ({
  open,
  onClose,
  ranking,
  recentLogs,
  titleLabelMap,
  currentMember,
  cards,
  tierOrder,
  xrCount,
}) => {
  const [inspectTarget, setInspectTarget] = useState<string | null>(null);
  const [inspectTab, setInspectTab] = useState<'cards' | 'shelf'>('cards');
  const [inspectCards, setInspectCards] = useState<Array<{ card: YchaCardDef; count: number; level: number }>>([]);
  const [inspectShelf, setInspectShelf] = useState<Array<{ card: YchaCardDef; count: number; level: number }>>([]);
  const [inspectLoading, setInspectLoading] = useState(false);

  if (!open) return null;

  const inspectMember = async (memberName: string) => {
    setInspectTarget(memberName);
    setInspectTab('cards');
    setInspectLoading(true);
    try {
      const res = await fetch(`/api/ycha/state?member=${encodeURIComponent(memberName)}&_t=${Date.now()}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      const cardMap: Record<string, { count?: number; level?: number }> = json?.profile?.cards || {};
      const byId = new Map(cards.map((c) => [c.id, c]));
      const owned = cards
        .map((c) => ({ card: c, count: Number(cardMap[c.id]?.count) || 0, level: Number(cardMap[c.id]?.level) || 0 }))
        .filter((x) => x.count > 0)
        .sort((a, b) => {
          const ta = tierOrder.indexOf(a.card.tier);
          const tb = tierOrder.indexOf(b.card.tier);
          if (ta !== tb) return ta - tb;
          if (b.level !== a.level) return b.level - a.level;
          if (b.count !== a.count) return b.count - a.count;
          return a.card.name.localeCompare(b.card.name, 'ko');
        });
      setInspectCards(owned);

      const shelfIds: string[] = Array.isArray(json?.profile?.favoriteShelf) ? json.profile.favoriteShelf : [];
      const shelfItems = shelfIds
        .map((id) => {
          const card = byId.get(id);
          if (!card) return null;
          return { card, count: Number(cardMap[id]?.count) || 0, level: Number(cardMap[id]?.level) || 0 };
        })
        .filter((x): x is { card: YchaCardDef; count: number; level: number } => x !== null);
      setInspectShelf(shelfItems);
    } catch {
      setInspectCards([]);
      setInspectShelf([]);
    } finally {
      setInspectLoading(false);
    }
  };

  const top3 = ranking.slice(0, 3);
  const topChallenge = [...ranking].sort((a, b) => b.challengeBest - a.challengeBest).slice(0, 3);
  const rareLogs = recentLogs.filter((l) => l.tier === 'LR' || l.tier === 'UR' || l.text.includes('XR')).slice(0, 8);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-amber-400/40 bg-[#0b1020] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">Y챠 명예의 전당</h2>
              <p className="text-xs text-slate-400">닉네임을 누르면 해당 멤버의 보유 카드와 최애 선반을 볼 수 있습니다.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* Selected Member Owned Cards & Favorite Shelf Viewer */}
          {inspectTarget && (
            <div className="rounded-2xl border border-cyan-400/45 bg-cyan-950/20 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-white">
                    🃏 <span className="text-cyan-300">{inspectTarget}</span>님의 컬렉션
                  </h3>
                  <p className="text-[11px] text-slate-400">카드 이름이 짤릴 경우 좌우로 드래그해 확인하세요.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectTarget(null)}
                  className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-300 hover:text-white"
                >
                  닫기
                </button>
              </div>

              <div className="mb-3 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setInspectTab('cards')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-black transition ${
                    inspectTab === 'cards'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'border border-white/10 bg-slate-900/80 text-slate-300 hover:text-white'
                  }`}
                >
                  🃏 보유 카드 ({inspectCards.length}종)
                </button>
                <button
                  type="button"
                  onClick={() => setInspectTab('shelf')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-black transition ${
                    inspectTab === 'shelf'
                      ? 'bg-amber-400 text-slate-950'
                      : 'border border-white/10 bg-slate-900/80 text-slate-300 hover:text-white'
                  }`}
                >
                  ⭐ 최애 선반 ({inspectShelf.length}장)
                </button>
              </div>

              {inspectLoading ? (
                <div className="py-6 text-center text-xs font-bold text-cyan-300">컬렉션 불러오는 중...</div>
              ) : inspectTab === 'cards' ? (
                inspectCards.length === 0 ? (
                  <div className="py-5 text-center text-xs text-slate-400">아직 보유한 카드가 없습니다.</div>
                ) : (
                  <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {inspectCards.map(({ card, count, level }) => (
                      <div
                        key={card.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                          card.tier === 'MR'
                            ? 'border-fuchsia-400/70 bg-fuchsia-950/35'
                            : count >= xrCount
                            ? 'border-yellow-400/60 bg-black/70'
                            : 'border-white/10 bg-slate-950/75'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] ${TIER_PILL[card.tier]}`}>
                            {card.tier}
                          </span>
                          {level > 0 && (
                            <span className="shrink-0 rounded bg-amber-400 px-1 py-0.5 text-[9px] font-black text-black">
                              +{level}
                            </span>
                          )}
                          {count >= xrCount && (
                            <span className="shrink-0 rounded bg-yellow-400 px-1 py-0.5 text-[9px] font-black text-black">
                              XR
                            </span>
                          )}
                          <span className="shrink-0 text-base">{card.emoji}</span>
                          <div className="ycha-swipe-text min-w-0 flex-1 font-bold text-white">
                            {card.name} <span className="text-[10px] font-normal text-slate-400">({card.subs})</span>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-black text-cyan-300">
                          ×{count}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              ) : inspectShelf.length === 0 ? (
                <div className="py-5 text-center text-xs text-slate-400">아직 설정한 최애 선반이 없습니다.</div>
              ) : (
                <div className="grid max-h-72 grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
                  {inspectShelf.map(({ card, count, level }, idx) => (
                    <div
                      key={`${card.id}-${idx}`}
                      className={`flex flex-col items-center rounded-2xl border p-3 text-center ${
                        card.tier === 'MR'
                          ? 'border-fuchsia-400/70 bg-fuchsia-950/35'
                          : count >= xrCount
                          ? 'border-yellow-400/70 bg-gradient-to-b from-amber-500/20 to-black/80'
                          : 'border-amber-400/30 bg-slate-950/85'
                      }`}
                    >
                      <div className="mb-1.5 flex w-full items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          <span className={`rounded px-1.5 py-0.5 text-[10px] ${TIER_PILL[card.tier]}`}>
                            {card.tier}
                          </span>
                          {level > 0 && (
                            <span className="rounded bg-amber-400 px-1 py-0.5 text-[9px] font-black text-black">
                              +{level}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-bold text-slate-400">#{idx + 1}</span>
                      </div>
                      {card.img ? (
                        <img
                          src={card.img}
                          alt={card.name}
                          className="mb-2 h-16 w-16 rounded-xl border border-white/10 bg-slate-900 object-contain p-1"
                        />
                      ) : (
                        <div className="mb-2 flex h-16 w-16 items-center justify-center rounded-xl border border-white/10 bg-slate-900 text-3xl">
                          {card.emoji}
                        </div>
                      )}
                      <div className="ycha-swipe-text w-full text-xs font-black text-white">{card.name}</div>
                      <div className="ycha-swipe-text w-full text-[10px] text-slate-400">{card.subs}</div>
                      {count >= xrCount && (
                        <span className="mt-1 rounded bg-yellow-400 px-1.5 py-0.5 text-[9px] font-black text-black">
                          XR 각성
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Top 3 Collection Podium */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {top3.map((r, idx) => (
              <button
                key={r.member}
                type="button"
                onClick={() => void inspectMember(r.member)}
                className={`rounded-2xl border p-4 text-center transition hover:brightness-110 cursor-pointer ${
                  idx === 0
                    ? 'border-amber-300 bg-gradient-to-b from-amber-500/20 to-slate-900'
                    : idx === 1
                    ? 'border-slate-300/40 bg-slate-900/90'
                    : 'border-orange-400/40 bg-slate-900/75'
                }`}
              >
                <div className="text-2xl">{idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}</div>
                <div className="mt-1 inline-flex items-center gap-1 text-base font-black text-white underline decoration-white/25 underline-offset-4">
                  {r.member} <ChevronRight className="h-3.5 w-3.5 text-cyan-300" />
                </div>
                <div className="text-[11px] text-amber-300">
                  {r.equippedTitleId ? titleLabelMap.get(r.equippedTitleId) || '수집가' : '수집가'}
                </div>
                <div className="mt-2 text-sm font-black text-cyan-300">
                  {r.kinds} / {r.total}종 ({r.pct}%)
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  XR {r.xrCount} · LR {r.lrCount || 0} · UR {r.urCount || 0}
                </div>
              </button>
            ))}
          </div>

          {/* Challenge High Score TOP 3 */}
          <div className="rounded-2xl border border-fuchsia-400/30 bg-fuchsia-950/15 p-4">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-black text-fuchsia-300">
              <Flame className="h-4 w-4" /> 도전 모드 스코어 어택 TOP 3
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {topChallenge.map((r, i) => (
                <button
                  key={r.member}
                  type="button"
                  onClick={() => void inspectMember(r.member)}
                  className="flex items-center justify-between rounded-xl bg-black/35 px-3 py-2 text-xs hover:bg-black/55 cursor-pointer"
                >
                  <span className="font-bold text-white">
                    {i + 1}위 {r.member}
                  </span>
                  <span className="font-black text-fuchsia-300">{r.challengeBest.toLocaleString()}점</span>
                </button>
              ))}
            </div>
          </div>

          {/* Full 12 Ranking */}
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/70">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-black/40 text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">순위</th>
                  <th className="px-3 py-2.5">멤버 (클릭)</th>
                  <th className="px-3 py-2.5">수집 도감</th>
                  <th className="px-3 py-2.5">XR</th>
                  <th className="px-3 py-2.5">LR/UR</th>
                  <th className="px-3 py-2.5">개봉 팩</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {ranking.map((r, idx) => (
                  <tr
                    key={r.member}
                    onClick={() => void inspectMember(r.member)}
                    className={`cursor-pointer transition hover:bg-cyan-500/10 ${
                      inspectTarget === r.member
                        ? 'bg-cyan-500/20'
                        : r.member === currentMember
                        ? 'bg-cyan-500/10'
                        : ''
                    }`}
                  >
                    <td className="px-3 py-2 font-black text-amber-300">#{idx + 1}</td>
                    <td className="px-3 py-2 font-black text-white">
                      <span className="inline-flex items-center gap-1 underline decoration-cyan-400/40 underline-offset-2">
                        {r.member}
                        <ChevronRight className="h-3 w-3 text-cyan-400" />
                      </span>
                    </td>
                    <td className="px-3 py-2 font-bold text-cyan-300">
                      {r.kinds}/{r.total} ({r.pct}%)
                    </td>
                    <td className="px-3 py-2 font-bold text-yellow-300">{r.xrCount}</td>
                    <td className="px-3 py-2 text-pink-300">
                      {r.lrCount || 0}/{r.urCount || 0}
                    </td>
                    <td className="px-3 py-2 text-slate-300">{r.packs}팩</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Rare Pull Highlights */}
          {rareLogs.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-black text-amber-300">
                <Crown className="h-4 w-4" /> 최근 전설(LR/UR) · XR 각성 명예 기록
              </h3>
              <div className="space-y-1.5 text-xs">
                {rareLogs.map((l) => (
                  <div key={l.id} className="ycha-swipe-text rounded-lg bg-black/35 px-3 py-1.5 text-slate-200">
                    {l.text}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
