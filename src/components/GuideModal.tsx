import React, { useEffect } from 'react';
import { HelpCircle, X } from 'lucide-react';
import type { YchaTierDef, YchaTierKey } from '@/types';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  tiers: Record<YchaTierKey, YchaTierDef>;
  tierOrder: YchaTierKey[];
  xrCount: number;
  guaranteeNewCost: number;
}

export const GuideModal: React.FC<GuideModalProps> = ({
  open,
  onClose,
  tiers,
  tierOrder,
  xrCount,
  guaranteeNewCost,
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
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-cyan-400/35 bg-[#0b1020] p-6 text-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">Y챠 (YCHA) 게임 방법 &amp; 완벽 가이드</h2>
              <p className="text-xs text-slate-400">가챠에서 얻은 SOL로 즐기는 트레이딩 카드 수집 게임</p>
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
          <section className="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-4">
            <h3 className="text-sm font-black text-cyan-300">1. 기본 플레이 흐름 &amp; 가챠 SOL 연동</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-300">
              <li>
                상단의 <strong className="text-white">플레이어 칩 버튼</strong>을 눌러 내 닉네임을 먼저 선택하세요.
              </li>
              <li>
                <strong className="text-cyan-200">가챠 보유 SOL</strong>은 기존 크레인 가챠·미니게임에서 획득해 아직
                가챠권으로 바꾸지 않은 잔액과 실시간으로 공유됩니다.
              </li>
              <li>
                SOL이 0이어도 매일 1회 <strong className="text-pink-300">오늘의 데일리 카드</strong>를 무료로 받을 수
                있고, <strong className="text-fuchsia-300">도전 모드</strong>를 무제한 무료로 즐길 수 있습니다!
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
            <h3 className="text-sm font-black text-white">2. 부스터 팩 개봉 &amp; 천장/할인</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-300">
              <li>
                <strong className="text-white">1팩 (3장)</strong>: <span className="text-cyan-300 font-bold">0.0001 SOL</span>
              </li>
              <li>
                <strong className="text-white">5팩 (15장)</strong>: <span className="text-cyan-300 font-bold">0.00045 SOL</span> (10% 할인 · 마지막 카드 <strong className="text-purple-300">SR 이상 1장 확정</strong>)
              </li>
              <li>
                <strong className="text-white">10팩 (30장)</strong>: <span className="text-cyan-300 font-bold">0.0008 SOL</span> (20% 할인 · 마지막 카드 <strong className="text-amber-300">SSR 이상 1장 확정</strong>)
              </li>
              <li>
                기본 <strong className="text-white">올스타 통합 팩</strong> 외에 AIAL 피규어 · 버튜버 · 게임 · 종합예능 · 먹방/지식 등 5가지 장르 팩을 Y포인트(80~100pt)로 해금해 원하는 테마를 저격할 수 있습니다.
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
            <h3 className="text-sm font-black text-white">3. 카드 등급 확률 &amp; 획득 Y포인트</h3>
            <div className="mt-2.5 overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-1.5 pr-2">등급</th>
                    <th className="py-1.5 pr-2">확률</th>
                    <th className="py-1.5 pr-2">신규 / 중복</th>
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
                        <td className="py-1.5 pr-2 font-bold text-cyan-300">{td.rate}%</td>
                        <td className="py-1.5 pr-2">
                          +{td.newPts} / +{td.dupPts} pt
                        </td>
                        <td className="py-1.5 pr-2 text-amber-300">{td.pickCost} pt</td>
                        <td className="py-1.5 text-slate-400">{td.visualDesc}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              * 카드 위에 마우스를 올리거나 손가락으로 문지르면 3D 홀로그램 각도와 포일 반사가 반응합니다.
            </p>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-yellow-400/30 bg-yellow-500/5 p-4">
              <h3 className="text-sm font-black text-yellow-300">4. 카드 강화 (+10강) &amp; XR 각성</h3>
              <p className="mt-1.5 text-slate-300">
                대장간에서 Y포인트로 카드를 최대 <strong className="text-white">+10강</strong>까지 강화할 수 있습니다(실패해도 파괴/하락 없음 + 확률 +10% 누적). 동일 카드 <strong className="text-white">{xrCount}장</strong> 누적 시 <strong className="text-yellow-300">XR 블랙골드</strong>(전투력 ×1.5)로 각성합니다!
              </p>
            </div>
            <div className="rounded-2xl border border-amber-400/30 bg-amber-500/5 p-4">
              <h3 className="text-sm font-black text-amber-300">5. 승급 합성 &amp; 초월 최강 [MR] 합체</h3>
              <p className="mt-1.5 text-slate-300">
                남는 <strong className="text-white">N→UR 카드 3~4장</strong>을 상위 등급으로 합성하거나, 지정 영웅과 +3강 핵심 카드를 제단에 바쳐 팩에서는 나오지 않는 최강의 카드 <strong className="text-amber-200">[MR] 5종</strong>을 탄생시킬 수 있습니다!
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/5 p-4">
              <h3 className="text-sm font-black text-emerald-300">6. Unity 3D 무대 &amp; 세트·칭호</h3>
              <p className="mt-1.5 text-slate-300">
                상단 Unity 6 3D 무대에서 홀로그램 카드 회전, 3D 팩 뜯기, 번개 강화, 합체 폭발 연출을 감상하고 12종 세트·칭호를 수집하세요!
              </p>
            </div>
            <div className="rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/5 p-4">
              <h3 className="text-sm font-black text-fuchsia-300">7. 포인트 상점 · 선반 · 도전 모드</h3>
              <p className="mt-1.5 text-slate-300">
                미보유 확정({guaranteeNewCost}pt) · 지명 교환 · PNG 최애 선반 저장 · 무료 10연×10R 스코어 어택까지 모두 즐길 수 있습니다!
              </p>
            </div>
          </section>
        </div>

        <div className="mt-5 flex justify-end border-t border-white/10 pt-4">
          <button
            onClick={onClose}
            className="rounded-xl bg-cyan-400 px-5 py-2 text-xs font-black text-slate-950 hover:bg-cyan-300"
          >
            확인했어요! 카드 뽑으러 가기
          </button>
        </div>
      </div>
    </div>
  );
};
