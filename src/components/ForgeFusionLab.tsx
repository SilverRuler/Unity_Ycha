import React, { useMemo, useState } from 'react';
import { Atom, Flame, Hammer, ShieldAlert, Sparkles, Swords, Wand2 } from 'lucide-react';
import type {
  YchaCardDef,
  YchaEnhanceStepDef,
  YchaMythicRecipeDef,
  YchaProfile,
  YchaTierKey,
  YchaTierSynthRule,
} from '@/types';
import type { UnityStageController } from './UnityStageCanvas';

interface ForgeFusionLabProps {
  member: string;
  cid: string;
  cards: YchaCardDef[];
  profile: YchaProfile;
  tierOrder: YchaTierKey[];
  xrCount: number;
  maxEnhance: number;
  enhanceSteps: YchaEnhanceStepDef[];
  shatterLimits?: Record<YchaTierKey, number | null>;
  tierSynthRules: YchaTierSynthRule[];
  mythicRecipes: YchaMythicRecipeDef[];
  unityCtrl: UnityStageController | null;
  onRefreshState: () => Promise<void>;
  onToast: (text: string, kind?: 'ok' | 'err') => void;
  ensureClaim: (m: string) => Promise<boolean>;
}

export function calcCardPower(card: YchaCardDef, level: number, count: number, xrCount: number, steps: YchaEnhanceStepDef[]) {
  const lv = Math.max(0, Math.min(10, level));
  const mult = lv === 0 ? 1 : (steps[lv - 1]?.powerMult ?? 1 + lv * 0.3);
  const xrMult = count >= xrCount ? 1.5 : 1.0;
  return Math.round(card.basePower * mult * xrMult);
}

const DEFAULT_SHATTER_LIMITS: Record<YchaTierKey, number | null> = {
  MR: 1,
  LR: 2,
  UR: 3,
  SSR: 4,
  SR: 5,
  R: null,
  N: null,
};

export const ForgeFusionLab: React.FC<ForgeFusionLabProps> = ({
  member,
  cid,
  cards,
  profile,
  tierOrder,
  xrCount,
  maxEnhance,
  enhanceSteps,
  shatterLimits,
  tierSynthRules,
  mythicRecipes,
  unityCtrl,
  onRefreshState,
  onToast,
  ensureClaim,
}) => {
  const [subTab, setSubTab] = useState<'enhance' | 'tier_up' | 'mythic'>('enhance');
  const [busy, setBusy] = useState(false);

  const ownedCards = useMemo(() => {
    return cards
      .filter((c) => (profile.cards[c.id]?.count || 0) > 0)
      .sort((a, b) => {
        const ta = tierOrder.indexOf(a.tier);
        const tb = tierOrder.indexOf(b.tier);
        if (ta !== tb) return ta - tb;
        const la = profile.cards[a.id]?.level || 0;
        const lb = profile.cards[b.id]?.level || 0;
        if (lb !== la) return lb - la;
        return b.basePower - a.basePower;
      });
  }, [cards, profile.cards, tierOrder]);

  const [selectedEnhanceId, setSelectedEnhanceId] = useState<string>(() => ownedCards[0]?.id || cards[0]?.id || '');
  const [useDup, setUseDup] = useState(false);

  const activeCard = useMemo(
    () => ownedCards.find((c) => c.id === selectedEnhanceId) || ownedCards[0] || null,
    [ownedCards, selectedEnhanceId]
  );

  const activeEntry = activeCard ? profile.cards[activeCard.id] : undefined;
  const activeLv = Math.max(0, Math.min(maxEnhance, activeEntry?.level || 0));
  const activeCount = activeEntry?.count || 0;
  const activeBonus = activeEntry?.failBonus || 0;
  const activeFailCount = activeEntry?.failCount || 0;
  const limitMap = shatterLimits || DEFAULT_SHATTER_LIMITS;
  const activeShatterLimit = activeCard ? (limitMap[activeCard.tier] ?? null) : null;
  const nextFailBreaks = activeShatterLimit !== null && activeFailCount + 1 >= activeShatterLimit;
  const step = activeLv < maxEnhance ? enhanceSteps[activeLv] : null;
  const canUseDup = activeCount >= 2;
  const effectiveUseDup = useDup && canUseDup;
  const enhancePtsCost = step ? (effectiveUseDup ? Math.ceil(step.ptsCost * 0.5) : step.ptsCost) : 0;
  const enhanceRate = step ? Math.min(100, step.successRate + (effectiveUseDup ? 25 : 0) + activeBonus) : 0;

  const currentPower = activeCard ? calcCardPower(activeCard, activeLv, activeCount, xrCount, enhanceSteps) : 0;
  const nextPower = activeCard && step ? calcCardPower(activeCard, activeLv + 1, activeCount - (effectiveUseDup ? 1 : 0), xrCount, enhanceSteps) : currentPower;

  const selectForEnhance = (c: YchaCardDef) => {
    setSelectedEnhanceId(c.id);
    const e = profile.cards[c.id];
    const lv = e?.level || 0;
    const cnt = e?.count || 1;
    unityCtrl?.showcase(c, lv, cnt, calcCardPower(c, lv, cnt, xrCount, enhanceSteps), xrCount);
  };

  const runEnhance = async () => {
    if (!activeCard || !step || busy) return;
    setBusy(true);
    try {
      await ensureClaim(member);
      const res = await fetch('/api/ycha/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ member, cid, cardId: activeCard.id, useDup: effectiveUseDup }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        onToast(json.message || '강화 실패', 'err');
        return;
      }
      unityCtrl?.enhance(
        activeCard,
        json.prevLevel,
        json.newLevel,
        Boolean(json.enhanced),
        json.count,
        json.newPower,
        xrCount,
        Boolean(json.destroyed)
      );
      onToast(json.message, json.enhanced ? 'ok' : 'err');
      await onRefreshState();
    } catch {
      onToast('네트워크 오류', 'err');
    } finally {
      setBusy(false);
    }
  };

  // Tier Up Synth state
  const [synthTier, setSynthTier] = useState<Exclude<YchaTierKey, 'MR' | 'LR'>>('N');
  const [selectedSynthIds, setSelectedSynthIds] = useState<string[]>([]);
  const activeRule = useMemo(
    () => tierSynthRules.find((r) => r.fromTier === synthTier) || tierSynthRules[0],
    [tierSynthRules, synthTier]
  );

  const synthPool = useMemo(
    () => ownedCards.filter((c) => c.tier === synthTier),
    [ownedCards, synthTier]
  );

  const countSelected = (id: string) => selectedSynthIds.filter((x) => x === id).length;

  const toggleSynthCard = (id: string) => {
    const owned = profile.cards[id]?.count || 0;
    const used = countSelected(id);
    if (used < owned && selectedSynthIds.length < activeRule.materialCount) {
      setSelectedSynthIds((prev) => [...prev, id]);
    } else if (used > 0) {
      setSelectedSynthIds((prev) => {
        const idx = prev.lastIndexOf(id);
        return idx >= 0 ? [...prev.slice(0, idx), ...prev.slice(idx + 1)] : prev;
      });
    }
  };

  const autoFillSynth = () => {
    const picked: string[] = [];
    // Prefer spares (count >= 2) first, then singletons if needed
    for (const c of synthPool) {
      const spare = Math.max(0, (profile.cards[c.id]?.count || 0) - 1);
      for (let i = 0; i < spare && picked.length < activeRule.materialCount; i++) picked.push(c.id);
    }
    if (picked.length < activeRule.materialCount) {
      for (const c of synthPool) {
        const used = picked.filter((x) => x === c.id).length;
        const left = (profile.cards[c.id]?.count || 0) - used;
        for (let i = 0; i < left && picked.length < activeRule.materialCount; i++) picked.push(c.id);
      }
    }
    setSelectedSynthIds(picked);
  };

  const runTierUpSynth = async () => {
    if (busy || selectedSynthIds.length !== activeRule.materialCount) return;
    setBusy(true);
    try {
      await ensureClaim(member);
      const mats = selectedSynthIds.map((id) => cards.find((c) => c.id === id)).filter(Boolean) as YchaCardDef[];
      const res = await fetch('/api/ycha/fuse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ member, cid, mode: 'tier_up', sourceIds: selectedSynthIds }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        onToast(json.message || '합성에 실패했습니다.', 'err');
        return;
      }
      const d = json.drawn?.[0];
      if (d?.card) {
        const pwr = calcCardPower(d.card, 0, d.newCount, xrCount, enhanceSteps);
        unityCtrl?.fuse('tier_up', d.card, mats, d.newCount, pwr, xrCount, json.message);
      }
      setSelectedSynthIds([]);
      onToast(json.message, 'ok');
      await onRefreshState();
    } catch {
      onToast('네트워크 오류', 'err');
    } finally {
      setBusy(false);
    }
  };

  const runMythicFuse = async (recipe: YchaMythicRecipeDef) => {
    if (busy) return;
    setBusy(true);
    try {
      await ensureClaim(member);
      const mats = recipe.materialCardIds.map((id) => cards.find((c) => c.id === id)).filter(Boolean) as YchaCardDef[];
      const res = await fetch('/api/ycha/fuse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ member, cid, mode: 'mythic', recipeId: recipe.id }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        onToast(json.message || '초월 합체 실패', 'err');
        return;
      }
      const d = json.drawn?.[0];
      if (d?.card) {
        const pwr = calcCardPower(d.card, 0, d.newCount, xrCount, enhanceSteps);
        unityCtrl?.fuse('mythic', d.card, mats, d.newCount, pwr, xrCount, json.message);
      }
      onToast(json.message, 'ok');
      await onRefreshState();
    } catch {
      onToast('네트워크 오류', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-mode switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('enhance')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition cursor-pointer ${
            subTab === 'enhance'
              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Hammer className="h-3.5 w-3.5" /> 카드 강화 (최대 +10강)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('tier_up')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition cursor-pointer ${
            subTab === 'tier_up'
              ? 'bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 shadow-lg'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Atom className="h-3.5 w-3.5" /> 승급 합성 (N → LR)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('mythic')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition cursor-pointer ${
            subTab === 'mythic'
              ? 'bg-gradient-to-r from-fuchsia-500 via-amber-400 to-cyan-400 text-slate-950 shadow-lg'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Wand2 className="h-3.5 w-3.5" /> 초월 합체 (최강 MR 5종)
        </button>
      </div>

      {/* SUBTAB 1: ENHANCE */}
      {subTab === 'enhance' && (
        <div className="grid gap-4 lg:grid-cols-5">
          {/* Anvil Control */}
          <div className="lg:col-span-2 rounded-3xl border border-amber-400/35 bg-slate-900/85 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-black text-white">
                <Hammer className="h-5 w-5 text-amber-400" /> +10강 모루
              </h2>
              <span className="text-xs font-bold text-amber-300">보유 {profile.points.toLocaleString()} pt</span>
            </div>

            {!activeCard ? (
              <div className="py-10 text-center text-xs text-slate-400">
                강화할 보유 카드가 없습니다. 먼저 카드 팩이나 데일리 카드를 수령하세요!
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-white/10 bg-black/45 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-black text-white">
                      {activeCard.tier}
                    </span>
                    <span className="text-xs font-black text-amber-300">
                      {activeLv >= maxEnhance ? '⚡ +10강 MAX' : `현재 +${activeLv}강 → 목표 +${activeLv + 1}강`}
                    </span>
                  </div>
                  <div className="ycha-swipe-text text-lg font-black text-white">{activeCard.name}</div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">보유 {activeCount}장</span>
                    <span className="inline-flex items-center gap-1 font-black text-cyan-300">
                      <Swords className="h-3.5 w-3.5" />
                      {currentPower.toLocaleString()}
                      {step && (
                        <span className="text-emerald-400"> → {nextPower.toLocaleString()}</span>
                      )}
                    </span>
                  </div>
                </div>

                {step ? (
                  <>
                    <div className="space-y-2 rounded-2xl border border-white/10 bg-slate-950/70 p-3.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-400">기본 성공 확률</span>
                        <span className="font-bold text-white">{step.successRate}%</span>
                      </div>
                      {activeBonus > 0 && (
                        <div className="flex justify-between text-emerald-300">
                          <span>장인의 기운 (실패 누적 보정)</span>
                          <span className="font-black">+{activeBonus}%</span>
                        </div>
                      )}
                      {effectiveUseDup && (
                        <div className="flex justify-between text-cyan-300">
                          <span>동일 여분 카드 투입 보너스</span>
                          <span className="font-black">+25% (비용 50%↓)</span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-white/10 pt-2 text-sm">
                        <span className="font-bold text-slate-200">최종 성공 확률</span>
                        <span className="font-black text-amber-300">{enhanceRate}%</span>
                      </div>
                      <div className="flex justify-between items-center border-t border-white/10 pt-2">
                        <span className="text-slate-300 font-bold">파괴 한계 (고레어도 위험)</span>
                        {activeShatterLimit === null ? (
                          <span className="font-black text-emerald-300">파괴 없음 (안전)</span>
                        ) : (
                          <span className={`font-black ${nextFailBreaks ? 'text-rose-400 animate-pulse' : 'text-amber-300'}`}>
                            누적 실패 {activeFailCount} / {activeShatterLimit}회
                          </span>
                        )}
                      </div>
                    </div>

                    {nextFailBreaks && enhanceRate < 100 && (
                      <div className="flex items-start gap-2 rounded-2xl border border-rose-500/60 bg-rose-950/50 px-3 py-2.5 text-[11px] font-bold text-rose-200">
                        <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                        <span>
                          ⚠️ 경고! 이번 강화에 실패하면 [{activeCard.tier}] {activeCard.name} 카드가 깨져서 영구 소멸합니다! (여분 카드 +25% 보너스 권장)
                        </span>
                      </div>
                    )}

                    <label
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs ${
                        canUseDup
                          ? 'border-cyan-400/35 bg-cyan-500/10 text-cyan-100 cursor-pointer'
                          : 'border-white/10 bg-slate-950/40 text-slate-500'
                      }`}
                    >
                      <span className="font-bold">여분 동일 카드 1장 소모 (+25% · 50% 할인)</span>
                      <input
                        type="checkbox"
                        disabled={!canUseDup}
                        checked={effectiveUseDup}
                        onChange={(e) => setUseDup(e.target.checked)}
                        className="accent-cyan-400"
                      />
                    </label>

                    <button
                      type="button"
                      disabled={busy || profile.points < enhancePtsCost}
                      onClick={() => void runEnhance()}
                      className="w-full rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500 py-3 text-sm font-black text-slate-950 shadow-lg hover:brightness-110 disabled:opacity-45"
                    >
                      {busy ? '강화 연성 중...' : `🔨 강화하기 (${enhancePtsCost} pt)`}
                    </button>
                    <p className="text-[11px] text-slate-400 text-center leading-relaxed">
                      * 실패 시 다음 확률 +10%가 누적되지만, <strong className="text-rose-300">고레어도(MR 1회 · LR 2회 · UR 3회 · SSR 4회 · SR 5회)</strong> 실패 누적 시 카드가 깨져 사라집니다! (R/N 안전)
                    </p>
                  </>
                ) : (
                  <div className="rounded-2xl border border-yellow-400/50 bg-yellow-400/10 p-4 text-center text-xs font-black text-yellow-200">
                    ⚡ 이미 최고 단계(+10강 MAX)에 도달한 완성 카드입니다!
                  </div>
                )}
              </>
            )}
          </div>

          {/* Owned Card Picker */}
          <div className="lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-black text-slate-300">강화할 보유 카드 선택 (클릭 시 3D 무대 미리보기)</h3>
            <div className="grid max-h-[430px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {ownedCards.map((c) => {
                const entry = profile.cards[c.id];
                const lv = entry?.level || 0;
                const cnt = entry?.count || 0;
                const fails = entry?.failCount || 0;
                const sLim = limitMap[c.tier] ?? null;
                const pwr = calcCardPower(c, lv, cnt, xrCount, enhanceSteps);
                const selected = activeCard?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectForEnhance(c)}
                    className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left transition cursor-pointer ${
                      selected
                        ? 'border-amber-400 bg-amber-500/15'
                        : 'border-white/10 bg-slate-900/70 hover:border-white/25'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="text-xl shrink-0">{c.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-black text-white">
                            {c.tier}
                          </span>
                          {lv > 0 && (
                            <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                              +{lv}
                            </span>
                          )}
                          <span className="ycha-swipe-text text-xs font-black text-white">{c.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          ⚔️ {pwr.toLocaleString()} · ×{cnt}
                          {sLim !== null && fails > 0 && (
                            <span className="ml-1.5 text-rose-300 font-bold">· 💥{fails}/{sLim}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: TIER UP SYNTHESIS */}
      {subTab === 'tier_up' && (
        <div className="space-y-4 rounded-3xl border border-cyan-400/30 bg-slate-900/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-black text-white">
                <Atom className="h-5 w-5 text-cyan-400" /> 등급 승급 합성
              </h2>
              <p className="text-xs text-slate-400">
                같은 등급의 남는 카드들을 융합해 상위 등급 카드 1장으로 진화시킵니다!
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tierSynthRules.map((r) => (
                <button
                  key={r.fromTier}
                  type="button"
                  onClick={() => {
                    setSynthTier(r.fromTier);
                    setSelectedSynthIds([]);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-black transition cursor-pointer ${
                    synthTier === r.fromTier
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {r.fromTier}×{r.materialCount} → {r.toTier}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/40 p-4">
            <div className="flex items-center gap-2">
              {Array.from({ length: activeRule.materialCount }).map((_, idx) => {
                const sid = selectedSynthIds[idx];
                const sc = sid ? cards.find((x) => x.id === sid) : null;
                return (
                  <div
                    key={idx}
                    onClick={() => sid && toggleSynthCard(sid)}
                    className={`flex h-16 w-14 flex-col items-center justify-center rounded-xl border text-center ${
                      sc
                        ? 'border-cyan-400 bg-cyan-500/15 cursor-pointer'
                        : 'border-dashed border-slate-700 bg-slate-950/60 text-slate-600'
                    }`}
                  >
                    {sc ? (
                      <>
                        <span className="text-xl">{sc.emoji}</span>
                        <span className="w-full truncate px-1 text-[9px] font-bold text-white">{sc.name}</span>
                      </>
                    ) : (
                      <span className="text-[10px] font-bold">슬롯 {idx + 1}</span>
                    )}
                  </div>
                );
              })}
              <span className="px-2 text-lg font-black text-cyan-300">→</span>
              <div className="flex h-16 w-20 flex-col items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/15">
                <Sparkles className="h-5 w-5 text-amber-300" />
                <span className="mt-1 text-xs font-black text-amber-200">{activeRule.toTier} 랜덤</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={autoFillSynth}
                className="rounded-xl border border-white/15 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                여분 자동 채우기
              </button>
              <button
                type="button"
                disabled={busy || selectedSynthIds.length !== activeRule.materialCount || profile.points < activeRule.ptsCost}
                onClick={() => void runTierUpSynth()}
                className="rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-4 py-2 text-xs font-black text-slate-950 hover:brightness-110 disabled:opacity-45"
              >
                {busy ? '합성 중...' : `🧬 승급 합성 (${activeRule.ptsCost} pt)`}
              </button>
            </div>
          </div>

          <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
            {synthPool.map((c) => {
              const cnt = profile.cards[c.id]?.count || 0;
              const used = countSelected(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleSynthCard(c.id)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition cursor-pointer ${
                    used > 0 ? 'border-cyan-400 bg-cyan-500/15' : 'border-white/10 bg-slate-950/70 hover:border-white/25'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span>{c.emoji}</span>
                    <span className="ycha-swipe-text font-bold text-white">{c.name}</span>
                  </div>
                  <span className="shrink-0 text-[10px] font-black text-cyan-300">
                    {used > 0 ? `${used}/${cnt}` : `×${cnt}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 3: MYTHIC FUSION (MR) */}
      {subTab === 'mythic' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-400/35 bg-gradient-to-r from-fuchsia-950/40 via-slate-900 to-amber-950/30 p-4 text-xs text-slate-300">
            <div className="flex items-center gap-2 text-sm font-black text-amber-300">
              <Flame className="h-4 w-4" /> 초월 합체 — 최강의 카드 [MR] 연성 제단
            </div>
            <p className="mt-1">
              MR 등급은 팩에서 절대 나오지 않으며, 지정된 영웅 카드 조합 + 핵심 카드 <strong>+3강 이상</strong> + Y포인트를 모아 제단에서 합체해야만 얻을 수 있는 최강의 카드입니다. (재료 카드는 각 1장씩 소모됩니다)
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {mythicRecipes.map((rec) => {
              const resCard = cards.find((c) => c.id === rec.resultCardId);
              if (!resCard) return null;
              const ownedRes = profile.cards[resCard.id]?.count || 0;
              const coreLv = profile.cards[rec.coreCardId]?.level || 0;
              const hasAllMats = rec.materialCardIds.every((id) => (profile.cards[id]?.count || 0) >= 1);
              const coreReady = coreLv >= rec.coreMinLevel;
              const ptsReady = profile.points >= rec.ptsCost;
              const canFuse = hasAllMats && coreReady && ptsReady && !busy;

              return (
                <div
                  key={rec.id}
                  onClick={() =>
                    unityCtrl?.showcase(
                      resCard,
                      profile.cards[resCard.id]?.level || 0,
                      Math.max(1, ownedRes),
                      calcCardPower(resCard, profile.cards[resCard.id]?.level || 0, Math.max(1, ownedRes), xrCount, enhanceSteps),
                      xrCount
                    )
                  }
                  className="cursor-pointer rounded-3xl border border-amber-400/40 bg-gradient-to-b from-slate-900/95 to-[#0b0718] p-5 space-y-3 hover:border-amber-300 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-3xl">{resCard.emoji}</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                            MR 최강
                          </span>
                          {ownedRes > 0 && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                              보유 ×{ownedRes}
                            </span>
                          )}
                        </div>
                        <div className="ycha-swipe-text mt-1 text-sm font-black text-white">{resCard.name}</div>
                        <div className="text-[11px] font-bold text-amber-300">
                          기본 전투력 ⚔️ {resCard.basePower.toLocaleString()} (10강 시 {(resCard.basePower * 4.2).toLocaleString()})
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Material checklist */}
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    {rec.materialCardIds.map((mid) => {
                      const mc = cards.find((c) => c.id === mid);
                      const cnt = profile.cards[mid]?.count || 0;
                      const lv = profile.cards[mid]?.level || 0;
                      const isCore = mid === rec.coreCardId;
                      const ok = cnt >= 1 && (!isCore || lv >= rec.coreMinLevel);
                      return (
                        <div
                          key={mid}
                          className={`flex items-center justify-between gap-1 rounded-xl border px-2.5 py-1.5 ${
                            ok
                              ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                              : 'border-white/10 bg-black/40 text-slate-400'
                          }`}
                        >
                          <span className="ycha-swipe-text font-bold">
                            {mc?.emoji} {mc?.name}
                          </span>
                          <span className="shrink-0 font-black">
                            {isCore ? `+${lv}/${rec.coreMinLevel}강` : cnt >= 1 ? '✓' : '미보유'}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {!coreReady && (profile.cards[rec.coreCardId]?.count || 0) > 0 ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEnhanceId(rec.coreCardId);
                          setSubTab('enhance');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-[11px] font-black text-amber-200 hover:bg-amber-500/25"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" /> 핵심 카드 +{rec.coreMinLevel}강 하러가기
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">비용: {rec.ptsCost} Y포인트</span>
                    )}

                    <button
                      type="button"
                      disabled={!canFuse}
                      onClick={(e) => {
                        e.stopPropagation();
                        void runMythicFuse(rec);
                      }}
                      className="rounded-xl bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300 px-4 py-2 text-xs font-black text-slate-950 shadow-lg hover:brightness-110 disabled:opacity-35"
                    >
                      🌌 초월 합체!
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
