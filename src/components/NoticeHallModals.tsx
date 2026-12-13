import React from 'react';
import { Bell, Crown, Flame, Pin, Trophy, X } from 'lucide-react';
import type { YchaLogItem, YchaNotice, YchaRankingRow } from '@/types';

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
}

export const HallOfFameModal: React.FC<HallOfFameModalProps> = ({
  open,
  onClose,
  ranking,
  recentLogs,
  titleLabelMap,
  currentMember,
}) => {
  if (!open) return null;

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
              <p className="text-xs text-slate-400">12인 도감 컬렉션 · XR 각성 · 도전 스코어 TOP</p>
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
          {/* Top 3 Collection Podium */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {top3.map((r, idx) => (
              <div
                key={r.member}
                className={`rounded-2xl border p-4 text-center ${
                  idx === 0
                    ? 'border-amber-300 bg-gradient-to-b from-amber-500/20 to-slate-900'
                    : idx === 1
                    ? 'border-slate-300/40 bg-slate-900/90'
                    : 'border-orange-400/40 bg-slate-900/75'
                }`}
              >
                <div className="text-2xl">{idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}</div>
                <div className="mt-1 text-base font-black text-white">{r.member}</div>
                <div className="text-[11px] text-amber-300">
                  {r.equippedTitleId ? titleLabelMap.get(r.equippedTitleId) || '수집가' : '수집가'}
                </div>
                <div className="mt-2 text-sm font-black text-cyan-300">
                  {r.kinds} / {r.total}종 ({r.pct}%)
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  XR {r.xrCount} · LR {r.lrCount || 0} · UR {r.urCount || 0}
                </div>
              </div>
            ))}
          </div>

          {/* Challenge High Score TOP 3 */}
          <div className="rounded-2xl border border-fuchsia-400/30 bg-fuchsia-950/15 p-4">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-black text-fuchsia-300">
              <Flame className="h-4 w-4" /> 도전 모드 스코어 어택 TOP 3
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {topChallenge.map((r, i) => (
                <div key={r.member} className="flex items-center justify-between rounded-xl bg-black/35 px-3 py-2 text-xs">
                  <span className="font-bold text-white">
                    {i + 1}위 {r.member}
                  </span>
                  <span className="font-black text-fuchsia-300">{r.challengeBest.toLocaleString()}점</span>
                </div>
              ))}
            </div>
          </div>

          {/* Full 12 Ranking */}
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/70">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-black/40 text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">순위</th>
                  <th className="px-3 py-2.5">멤버</th>
                  <th className="px-3 py-2.5">수집 도감</th>
                  <th className="px-3 py-2.5">XR</th>
                  <th className="px-3 py-2.5">LR/UR</th>
                  <th className="px-3 py-2.5">개봉 팩</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {ranking.map((r, idx) => (
                  <tr key={r.member} className={r.member === currentMember ? 'bg-cyan-500/15' : ''}>
                    <td className="px-3 py-2 font-black text-amber-300">#{idx + 1}</td>
                    <td className="px-3 py-2 font-black text-white">{r.member}</td>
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
                  <div key={l.id} className="rounded-lg bg-black/35 px-3 py-1.5 text-slate-200">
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
