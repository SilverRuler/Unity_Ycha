import React, { useEffect } from 'react';
import { Atom, Flame, Hammer, HelpCircle, Sparkles, Swords, Wand2, X } from 'lucide-react';
import type {
  YchaCardDef,
  YchaEnhanceStepDef,
  YchaMythicRecipeDef,
  YchaTierDef,
  YchaTierKey,
  YchaTierSynthRule,
} from '@/types';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  tiers: Record<YchaTierKey, YchaTierDef>;
  tierOrder: YchaTierKey[];
  xrCount: number;
  maxEnhance: number;
  guaranteeNewCost: number;
  enhanceSteps: YchaEnhanceStepDef[];
  shatterLimits?: Record<YchaTierKey, number | null>;
  tierSynthRules: YchaTierSynthRule[];
  mythicRecipes: YchaMythicRecipeDef[];
  cards: YchaCardDef[];
}

export const GuideModal: React.FC<GuideModalProps> = ({
  open,
  onClose,
  tiers,
  tierOrder,
  xrCount,
  maxEnhance,
  guaranteeNewCost,
  enhanceSteps,
  shatterLimits,
  tierSynthRules,
  mythicRecipes,
  cards,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-cyan-400/35 bg-[#0b1020] p-5 sm:p-6 text-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">Y챠 (YCHA) Unity 3D · 강화 · 합성 완벽 가이드</h2>
              <p className="text-xs text-slate-400">
                가챠 보유 SOL로 카드를 수집하고, 최대 +10강 강화 및 초월 합체로 최강의 카드 [MR]을 완성하세요!
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-xs leading-relaxed">
          {/* 1. 기본 흐름 & SOL 연동 */}
          <section className="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-4">
            <h3 className="flex items-center gap-1.5 text-sm font-black text-cyan-300">
              <Sparkles className="h-4 w-4" /> 1. 기본 플레이 &amp; 가챠 SOL 연동
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-300">
              <li>
                상단 <strong className="text-white">플레이어 칩 버튼</strong>을 눌러 닉네임을 먼저 선택하세요.
              </li>
              <li>
                <strong className="text-cyan-200">가챠 보유 SOL</strong>은 기존 크레인 가챠·미니게임에서 얻은 잔액과 실시간 공유됩니다.
              </li>
              <li>
                SOL이 0이어도 매일 1회 <strong className="text-pink-300">오늘의 데일리 카드</strong>를 무료 수령할 수 있고, <strong className="text-fuchsia-300">도전 모드</strong>를 무료 무제한으로 즐길 수 있습니다.
              </li>
              <li>
                <strong className="text-white">카드 이름 좌우 드래그</strong>: 모바일에서 긴 카드 명칭이 잘리면 손가락으로 글자를 좌우로 밀어 전체 이름을 볼 수 있습니다.
              </li>
            </ul>
          </section>

          {/* 2. Unity 6 3D 무대 */}
          <section className="rounded-2xl border border-indigo-400/35 bg-indigo-950/20 p-4">
            <h3 className="flex items-center gap-1.5 text-sm font-black text-indigo-300">
              <Flame className="h-4 w-4" /> 2. Unity 6 WebGL 3D 카드 무대 (4대 연출)
            </h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 text-slate-300">
              <div className="rounded-xl bg-black/35 p-3">
                <div className="font-black text-white">🌀 3D 홀로그램 쇼케이스</div>
                <p className="mt-1 text-[11px] text-slate-400">
                  도감·뽑기·대장간에서 카드를 클릭하면 3D 무대에 소환됩니다. 화면을 드래그해 카드를 360° 회전시키며 무지개 회절·레이저 스캔·강화 오라·빛기둥을 감상하세요.
                </p>
              </div>
              <div className="rounded-xl bg-black/35 p-3">
                <div className="font-black text-white">✂️ 3D 부스터 팩 뜯기</div>
                <p className="mt-1 text-[11px] text-slate-400">
                  1/5/10팩 개봉 시 3D 메탈릭 팩이 등장합니다. 팩을 클릭하거나 뜯기 버튼을 누르면 상단이 찢어지며 폭발 후 3D 카드들이 팬 형태로 펼쳐져 하나씩/전체 뒤집기가 됩니다.
                </p>
              </div>
              <div className="rounded-xl bg-black/35 p-3">
                <div className="font-black text-white">⚡ 벼락 강화 의식</div>
                <p className="mt-1 text-[11px] text-slate-400">
                  강화 시 4방향 에너지 빔이 카드로 충전된 뒤 벼락 타격 + 카메라 셰이크 + 폭발 파티클과 함께 +강화 수치가 즉시 각인됩니다.
                </p>
              </div>
              <div className="rounded-xl bg-black/35 p-3">
                <div className="font-black text-white">🌌 초신성 합체 제단</div>
                <p className="mt-1 text-[11px] text-slate-400">
                  합성 재료 카드들이 궤도를 돌며 중심으로 빨려 들어간 뒤 초신성 폭발과 함께 상위 카드 또는 최강 [MR] 카드가 강림합니다.
                </p>
              </div>
            </div>
          </section>

          {/* 3. 부스터 팩 & 등급/전투력 표 */}
          <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
            <h3 className="text-sm font-black text-white">3. 부스터 팩 개봉 &amp; 7등급(N~MR) 리어레인지</h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-300">
              <li>
                <strong className="text-white">1팩 (3장)</strong>: <span className="text-cyan-300 font-bold">0.0001 SOL</span> ·{' '}
                <strong className="text-white">5팩 (15장)</strong>: <span className="text-cyan-300 font-bold">0.00045 SOL</span> (10%↓, <strong className="text-purple-300">SR↑ 1장 확정</strong>) ·{' '}
                <strong className="text-white">10팩 (30장)</strong>: <span className="text-cyan-300 font-bold">0.0008 SOL</span> (20%↓, <strong className="text-amber-300">SSR↑ 1장 확정</strong>)
              </li>
              <li>
                기존 카드들이 채널 규모·화제성에 맞춰 재배치되었으며, 최상위 <strong className="text-amber-300">MR 등급</strong>은 팩/상점에서 나오지 않는 <strong>합성 전용 최강 등급</strong>입니다.
              </li>
            </ul>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-1.5 pr-2">등급</th>
                    <th className="py-1.5 pr-2">배출 확률</th>
                    <th className="py-1.5 pr-2">기본 전투력</th>
                    <th className="py-1.5 pr-2">신규/중복 pt</th>
                    <th className="py-1.5 pr-2">지명 교환</th>
                    <th className="py-1.5">홀로 비주얼</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-200">
                  {tierOrder.map((t) => {
                    const td = tiers[t];
                    return (
                      <tr key={t}>
                        <td className="py-1.5 pr-2 font-black text-white">{td.label}</td>
                        <td className="py-1.5 pr-2 font-bold text-cyan-300">
                          {td.rate > 0 ? `${td.rate}%` : '합성 전용'}
                        </td>
                        <td className="py-1.5 pr-2 font-bold text-amber-200">
                          ⚔️ {td.basePower.toLocaleString()}~
                        </td>
                        <td className="py-1.5 pr-2">
                          +{td.newPts} / +{td.dupPts}
                        </td>
                        <td className="py-1.5 pr-2 text-amber-300">
                          {td.pickCost > 0 ? `${td.pickCost} pt` : '불가'}
                        </td>
                        <td className="py-1.5 text-slate-400">{td.visualDesc}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. 카드 강화 (+10강) & XR 각성 */}
          <section className="rounded-2xl border border-amber-400/35 bg-amber-950/15 p-4">
            <h3 className="flex items-center gap-1.5 text-sm font-black text-amber-300">
              <Hammer className="h-4 w-4" /> 4. 카드 강화 (최대 +10강) &amp; XR 한계돌파
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-300">
              <li>
                <strong className="text-white">전투력 배율</strong>: +10강 달성 시 기본 전투력의 <strong className="text-amber-300">4.2배</strong>! 동일 카드 <strong className="text-yellow-300">{xrCount}장</strong> 누적 시 자동 각성하는 <strong className="text-yellow-300">XR 블랙골드(×1.5배)</strong>와 중첩되면 최대 <strong className="text-cyan-300">6.3배</strong>까지 폭증합니다.
              </li>
              <li>
                <strong className="text-white">고레어도 파괴 리스크 &amp; 장인의 기운</strong>: 강화에 실패하면 다음 성공률이 <strong className="text-emerald-300">+10%씩 누적(장인의 기운)</strong>되지만, 높은 등급일수록 실패 누적 시 카드가 산산조각 깨져 사라집니다!
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded-lg border border-rose-500/50 bg-rose-500/15 px-2 py-0.5 font-black text-rose-200">MR: {shatterLimits?.MR ?? 1}회 실패 시 파괴</span>
                  <span className="rounded-lg border border-fuchsia-400/50 bg-fuchsia-500/15 px-2 py-0.5 font-black text-fuchsia-200">LR: {shatterLimits?.LR ?? 2}회 실패 시 파괴</span>
                  <span className="rounded-lg border border-red-400/40 bg-red-500/15 px-2 py-0.5 font-black text-red-200">UR: {shatterLimits?.UR ?? 3}회</span>
                  <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-black text-amber-200">SSR: {shatterLimits?.SSR ?? 4}회</span>
                  <span className="rounded-lg border border-purple-400/40 bg-purple-500/15 px-2 py-0.5 font-black text-purple-200">SR: {shatterLimits?.SR ?? 5}회</span>
                  <span className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-black text-emerald-200">R · N: 파괴 없음 (안전)</span>
                </div>
              </li>
              <li>
                <strong className="text-white">여분 카드 부스트</strong>: 동일 카드를 2장 이상 보유 중일 때 여분 1장을 함께 소모하면 <strong className="text-cyan-300">성공 확률 +25% · 포인트 비용 50% 할인</strong>이 적용됩니다. (+{maxEnhance}강 MAX 달성 시 텔레그램 알림!)
              </li>
            </ul>

            {enhanceSteps.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-5 text-[10px]">
                {enhanceSteps.map((s) => (
                  <div key={s.toLevel} className="rounded-xl border border-white/10 bg-black/40 px-2.5 py-1.5">
                    <div className="font-black text-amber-300">
                      +{s.fromLevel} → +{s.toLevel}강
                    </div>
                    <div className="text-slate-300">
                      {s.successRate}% · {s.ptsCost}pt
                    </div>
                    <div className="text-cyan-300 font-bold">전투력 ×{s.powerMult}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5. 승급 합성 & 초월 합체 (MR) */}
          <section className="rounded-2xl border border-fuchsia-400/35 bg-fuchsia-950/15 p-4 space-y-3">
            <h3 className="flex items-center gap-1.5 text-sm font-black text-fuchsia-300">
              <Atom className="h-4 w-4" /> 5. 승급 합성 (N → LR) &amp; <Wand2 className="h-4 w-4 inline" /> 초월 합체 (최강 MR 5종)
            </h3>

            {tierSynthRules.length > 0 && (
              <div>
                <div className="font-bold text-white mb-1.5">🧬 등급 승급 합성 (남는 카드 상위 진화)</div>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {tierSynthRules.map((r) => (
                    <span
                      key={r.fromTier}
                      className="rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1 font-bold text-cyan-200"
                    >
                      {r.fromTier} × {r.materialCount}장 ({r.ptsCost}pt) → {r.toTier} 랜덤
                    </span>
                  ))}
                </div>
              </div>
            )}

            {mythicRecipes.length > 0 && (
              <div>
                <div className="font-bold text-amber-300 mb-1.5">
                  🌌 초월 합체 레시피 — 최강의 카드 [MR] 5종 (재료 각 1장 · 핵심 카드 +3강 이상 필요)
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {mythicRecipes.map((rec) => {
                    const res = cards.find((c) => c.id === rec.resultCardId);
                    const core = cards.find((c) => c.id === rec.coreCardId);
                    return (
                      <div key={rec.id} className="rounded-xl border border-amber-400/30 bg-black/45 p-2.5 text-[11px]">
                        <div className="font-black text-white">
                          {res?.emoji} {res?.name || rec.name}
                          {res && <span className="ml-1.5 text-amber-300">⚔️ {res.basePower.toLocaleString()}</span>}
                        </div>
                        <div className="mt-1 text-slate-400">{rec.desc}</div>
                        <div className="mt-0.5 text-[10px] text-cyan-300">
                          핵심: {core?.name} (+{rec.coreMinLevel}강↑) · {rec.ptsCost} pt
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* 6. 덱 전투력 · 명예의 전당 · 상점/선반/도전 */}
          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/5 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-black text-emerald-300">
                <Swords className="h-4 w-4" /> 6. 덱 전투력 &amp; 명예의 전당
              </h3>
              <p className="mt-1.5 text-slate-300">
                보유 카드 중 가장 강력한 <strong className="text-white">상위 6장의 전투력 합계</strong>가 내 <strong className="text-emerald-200">덱 전투력</strong>으로 랭킹에 집계됩니다. 명예의 전당에서 다른 멤버 닉네임을 누르면 <strong className="text-white">보유 카드(레어도 순)</strong>와 <strong className="text-amber-300">최애 선반</strong>을 구경할 수 있습니다.
              </p>
            </div>
            <div className="rounded-2xl border border-sky-400/30 bg-sky-500/5 p-4">
              <h3 className="text-sm font-black text-sky-300">7. 상점 · 세트 · 최애 선반 · 도전 모드</h3>
              <p className="mt-1.5 text-slate-300">
                Y포인트로 <strong className="text-white">장르 팩 해금 · 미보유 확정({guaranteeNewCost}pt) · 지명 교환</strong>을 이용하고, 12종 세트 완성으로 칭호 보상을 받으세요. 최애 선반은 <strong className="text-white">PNG 포스터</strong>로 저장되며, 도전 모드는 SOL 소모 없이 10연×10R 스코어 어택을 즐길 수 있습니다.
              </p>
            </div>
          </section>
        </div>

        <div className="mt-5 flex justify-end border-t border-white/10 pt-4">
          <button
            onClick={onClose}
            className="rounded-xl bg-cyan-400 px-5 py-2 text-xs font-black text-slate-950 hover:bg-cyan-300"
          >
            확인했어요! 카드 뽑고 강화하러 가기
          </button>
        </div>
      </div>
    </div>
  );
};
