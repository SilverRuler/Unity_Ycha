import React, { useMemo, useState } from 'react';
import { Flame, RotateCcw, Target, Trophy } from 'lucide-react';
import type { YchaCardDef, YchaTierDef, YchaTierKey } from '@/types';
import { HoloCard } from './HoloCard';

interface ChallengeModeProps {
  cards: YchaCardDef[];
  tiers: Record<YchaTierKey, YchaTierDef>;
  tierOrder: YchaTierKey[];
  bestScore: number;
  totalRuns: number;
  onSaveScore: (score: number) => Promise<void>;
}

const SCORE_TABLE: Record<YchaTierKey, number> = {
  MR: 4000,
  LR: 1000,
  UR: 380,
  SSR: 140,
  SR: 45,
  R: 15,
  N: 5,
};

function clientRollCard(cards: YchaCardDef[], tiers: Record<YchaTierKey, YchaTierDef>, tierOrder: YchaTierKey[], minTier?: YchaTierKey): YchaCardDef {
  const packOrder = tierOrder.filter((t) => tiers[t].rate > 0);
  const packCards = cards.filter((c) => !c.fusionOnly);
  const minIdx = minTier ? packOrder.indexOf(minTier) : packOrder.length - 1;
  const r = Math.random() * 100;
  let acc = 0;
  let chosen: YchaTierKey = 'N';
  for (const t of packOrder) {
    acc += tiers[t].rate;
    if (r < acc) {
      chosen = t;
      break;
    }
  }
  if (packOrder.indexOf(chosen) > minIdx && minTier) chosen = minTier;
  const pool = packCards.filter((c) => c.tier === chosen);
  if (pool.length > 0) return pool[Math.floor(Math.random() * pool.length)];
  return packCards[Math.floor(Math.random() * packCards.length)];
}

export const ChallengeMode: React.FC<ChallengeModeProps> = ({
  cards,
  tiers,
  tierOrder,
  bestScore,
  totalRuns,
  onSaveScore,
}) => {
  const [subMode, setSubMode] = useState<'attack' | 'snipe'>('attack');

  // Mode A: 10연 x 10R 스코어 어택 (무료 샌드박스)
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [roundCards, setRoundCards] = useState<YchaCardDef[]>([]);
  const [counts, setCounts] = useState<Record<YchaTierKey, number>>({ MR: 0, LR: 0, UR: 0, SSR: 0, SR: 0, R: 0, N: 0 });
  const [saving, setSaving] = useState(false);

  // Mode B: 최애(LR/UR) 저격 내구
  const highCards = useMemo(() => cards.filter((c) => c.tier === 'LR' || c.tier === 'UR'), [cards]);
  const [targetId, setTargetId] = useState<string>(highCards[0]?.id || cards[0]?.id || '');
  const [snipePacks, setSnipePacks] = useState(0);
  const [snipeFound, setSnipeFound] = useState(false);
  const [snipeLast, setSnipeLast] = useState<YchaCardDef[]>([]);

  const runNextRound = async () => {
    if (round >= 10) return;
    const drawn: YchaCardDef[] = [];
    let delta = 0;
    const nextCounts = { ...counts };
    for (let i = 0; i < 10; i++) {
      const c = clientRollCard(cards, tiers, tierOrder, i === 9 ? 'SR' : undefined);
      drawn.push(c);
      delta += SCORE_TABLE[c.tier];
      nextCounts[c.tier] += 1;
    }
    const nextRound = round + 1;
    const nextScore = score + delta;
    setRound(nextRound);
    setScore(nextScore);
    setCounts(nextCounts);
    setRoundCards(drawn);

    if (nextRound === 10) {
      setSaving(true);
      try {
        await onSaveScore(nextScore);
      } finally {
        setSaving(false);
      }
    }
  };

  const resetAttack = () => {
    setRound(0);
    setScore(0);
    setRoundCards([]);
    setCounts({ MR: 0, LR: 0, UR: 0, SSR: 0, SR: 0, R: 0, N: 0 });
  };

  const runSnipeBatch = (packsCount: number) => {
    if (snipeFound) return;
    let used = snipePacks;
    let found = false;
    let lastBatch: YchaCardDef[] = [];
    for (let p = 0; p < packsCount; p++) {
      used += 1;
      const batch: YchaCardDef[] = [];
      for (let i = 0; i < 3; i++) {
        const c = clientRollCard(cards, tiers, tierOrder);
        batch.push(c);
        if (c.id === targetId) found = true;
      }
      lastBatch = batch;
      if (found) break;
    }
    setSnipePacks(used);
    setSnipeLast(lastBatch);
    if (found) setSnipeFound(true);
  };

  const resetSnipe = () => {
    setSnipePacks(0);
    setSnipeFound(false);
    setSnipeLast([]);
  };

  const targetCard = cards.find((c) => c.id === targetId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-fuchsia-500/30 bg-slate-900/75 p-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black text-white">
            <Flame className="h-5 w-5 text-fuchsia-400" /> 도전 모드 (SOL·도감 영향 없음)
          </h2>
          <p className="text-xs text-slate-400">
            가챠 SOL 소모 없이 운을 시험하는 샌드박스! 스코어 어택 최고 점수는 랭킹에 기록됩니다.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs">
            <span className="text-amber-300/80">내 최고 기록: </span>
            <span className="font-black text-amber-200">{bestScore.toLocaleString()}점</span>
            <span className="ml-2 text-slate-400">({totalRuns}회 도전)</span>
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => setSubMode('attack')}
          className={`rounded-xl px-4 py-2 text-xs font-black transition ${
            subMode === 'attack' ? 'bg-fuchsia-500 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          ⚡ 10연 × 10R 스코어 어택
        </button>
        <button
          onClick={() => setSubMode('snipe')}
          className={`rounded-xl px-4 py-2 text-xs font-black transition ${
            subMode === 'snipe' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          🎯 최애(LR/UR) 저격 내구
        </button>
      </div>

      {subMode === 'attack' ? (
        <div className="space-y-4 rounded-2xl border border-white/10 bg-slate-900/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <div>
                <div className="text-[11px] text-slate-400">진행 라운드</div>
                <div className="text-xl font-black text-white">{round} / 10 R</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">누적 점수</div>
                <div className="text-xl font-black text-fuchsia-300">{score.toLocaleString()} pt</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {round < 10 ? (
                <button
                  onClick={runNextRound}
                  className="rounded-xl bg-gradient-to-r from-fuchsia-500 to-pink-500 px-5 py-2.5 text-sm font-black text-white shadow-lg hover:brightness-110"
                >
                  {round === 0 ? '1R 시작 (10연 무료!)' : `${round + 1}R 돌리기 (10연)`}
                </button>
              ) : (
                <div className="flex items-center gap-2 text-xs font-black text-emerald-300">
                  <Trophy className="h-4 w-4" />
                  {saving ? '최고 기록 저장 중...' : '10R 완주 완료!'}
                </div>
              )}
              <button
                onClick={resetAttack}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" /> 초기화
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            {tierOrder.map((t) => (
              <span key={t} className="rounded-lg border border-white/10 bg-slate-950/60 px-2.5 py-1 text-slate-300">
                <strong className="text-white">{t}</strong> {counts[t]}장 ({SCORE_TABLE[t]}점)
              </span>
            ))}
          </div>

          {roundCards.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {roundCards.map((c, idx) => (
                <HoloCard key={`${round}_${idx}_${c.id}`} card={c} count={1} compact animDelayMs={idx * 40} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border border-white/10 bg-slate-900/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Target className="h-5 w-5 text-cyan-400" />
              <select
                value={targetId}
                onChange={(e) => {
                  setTargetId(e.target.value);
                  resetSnipe();
                }}
                className="rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm font-bold text-white"
              >
                {highCards.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.tier}] {c.name} ({c.handle})
                  </option>
                ))}
              </select>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">
                사용 팩: <strong className="text-white">{snipePacks}팩</strong> (가상{' '}
                {(snipePacks * 0.0001).toFixed(4)} SOL)
              </div>
              {snipeFound && targetCard && (
                <div className="text-sm font-black text-emerald-400">
                  🎉 {snipePacks}팩 만에 [{targetCard.tier}] {targetCard.name} 저격 성공!
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => runSnipeBatch(1)}
              disabled={snipeFound}
              className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-40"
            >
              +1팩 (3장)
            </button>
            <button
              onClick={() => runSnipeBatch(10)}
              disabled={snipeFound}
              className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-black text-white disabled:opacity-40"
            >
              +10팩 (30장)
            </button>
            <button
              onClick={() => runSnipeBatch(100)}
              disabled={snipeFound}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-40"
            >
              나올 때까지 최대 100팩!
            </button>
            <button
              onClick={resetSnipe}
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" /> 다시 하기
            </button>
          </div>

          {snipeLast.length > 0 && (
            <div>
              <div className="mb-2 text-xs text-slate-400">마지막 개봉 팩 (3장)</div>
              <div className="grid grid-cols-3 gap-3 max-w-xl">
                {snipeLast.map((c, idx) => (
                  <HoloCard key={`${snipePacks}_${idx}`} card={c} count={1} isNew={c.id === targetId} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
