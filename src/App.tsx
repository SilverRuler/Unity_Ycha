import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowDown,
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  CalendarHeart,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Flame,
  Hammer,
  HelpCircle,
  Lock,
  PackageOpen,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Swords,
  Trophy,
  Unlock,
  User,
  X,
} from 'lucide-react';
import type { YchaCardDef, YchaDrawnCard, YchaPackDef, YchaPackKey, YchaSolBundle, YchaStateResponse, YchaTierKey } from '@/types';
import { HoloCard } from '@/components/HoloCard';
import { ShelfPoster } from '@/components/ShelfPoster';
import { ChallengeMode } from '@/components/ChallengeMode';
import { GuideModal } from '@/components/GuideModal';
import { AdminModal } from '@/components/AdminModal';
import { HallOfFameModal, NoticesModal } from '@/components/NoticeHallModals';
import { PackOpenStage } from '@/components/PackOpenStage';
import { UnityStageCanvas, type UnityStageController } from '@/components/UnityStageCanvas';
import { calcCardPower, ForgeFusionLab } from '@/components/ForgeFusionLab';

type TabKey = 'open' | 'forge' | 'dex' | 'shop' | 'shelf' | 'challenge';

const CLIENT_ID = (() => {
  if (typeof window === 'undefined') return '';
  let id = localStorage.getItem('aial_client_id') || '';
  if (!/^[\w-]{8,64}$/.test(id)) {
    id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('aial_client_id', id);
  }
  return id;
})();

async function claimMemberApi(action: 'claim' | 'release', member: string) {
  const r = await fetch('/api/gacha/member-claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, member, cid: CLIENT_ID }),
  });
  return (await r.json().catch(() => ({}))) as { success?: boolean; ok?: boolean; message?: string };
}

export default function App() {
  const [member, setMember] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const qm = new URLSearchParams(window.location.search).get('member')?.trim();
      if (qm) return qm;
    }
    return localStorage.getItem('aial_gacha_member') || '옥형';
  });
  const [data, setData] = useState<YchaStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>('open');
  const [selectedPack, setSelectedPack] = useState<YchaPackKey>('all');
  const [opening, setOpening] = useState(false);
  const [lastDrawn, setLastDrawn] = useState<YchaDrawnCard[] | null>(null);
  const [lastBanner, setLastBanner] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);
  const [claimErr, setClaimErr] = useState<string | null>(null);
  const [showHowTo, setShowHowTo] = useState(false);
  const [showRateBanner, setShowRateBanner] = useState(false);
  const [showBoosterPanel, setShowBoosterPanel] = useState(false);
  const [pendingOpenConfirm, setPendingOpenConfirm] = useState<{ pack: YchaPackDef; bundle: YchaSolBundle } | null>(null);
  const [showMemberPicker, setShowMemberPicker] = useState(false);
  const [showNotices, setShowNotices] = useState(false);
  const [showHallOfFame, setShowHallOfFame] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showPackStage, setShowPackStage] = useState(false);
  const packOpenSectionRef = useRef<HTMLDivElement>(null);
  const unityCtrlRef = useRef<UnityStageController | null>(null);
  const [unityReady, setUnityReady] = useState(false);
  const showcasedMemberRef = useRef<string>('');
  const lastAutoCardIdRef = useRef<string>('');
  const handleUnityControllerReady = useCallback((c: UnityStageController) => {
    unityCtrlRef.current = c;
    setUnityReady(c.ready);
  }, []);

  // 끌어당겨 새로고침 (Pull to Refresh)
  const [pullDistance, setPullDistance] = useState(0);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [pullState, setPullState] = useState<'pull' | 'ready' | 'refreshing' | 'complete'>('pull');
  const touchStartRef = useRef<{ y: number; x: number; active: boolean }>({ y: 0, x: 0, active: false });
  const mouseStartRef = useRef<{ y: number; active: boolean }>({ y: 0, active: false });
  const isDraggingPullRef = useRef(false);
  const pullDistanceRef = useRef(0);
  useEffect(() => {
    pullDistanceRef.current = pullDistance;
  }, [pullDistance]);
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem('aial_is_admin') === 'true' || localStorage.getItem('aial_is_admin') === 'true';
  });

  // Dex filters
  const [dexSub, setDexSub] = useState<'cards' | 'sets' | 'ach' | 'rank'>('cards');
  const [searchQ, setSearchQ] = useState('');
  const [tierFilter, setTierFilter] = useState<'ALL' | YchaTierKey>('ALL');
  const [packFilter, setPackFilter] = useState<'all' | Exclude<YchaPackKey, 'all'>>('all');
  const [ownFilter, setOwnFilter] = useState<'all' | 'owned' | 'missing' | 'xr'>('all');

  // Shop search
  const [shopQ, setShopQ] = useState('');
  const [shopTier, setShopTier] = useState<'ALL' | YchaTierKey>('ALL');

  const showToast = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ text, kind });
    setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 3800);
  }, []);

  const fetchState = useCallback(async (targetMember: string) => {
    try {
      const res = await fetch(`/api/ycha/state?member=${encodeURIComponent(targetMember)}&_t=${Date.now()}`, {
        cache: 'no-store',
      });
      const json = (await res.json()) as YchaStateResponse;
      if (json?.success) {
        setData(json);
      }
    } catch {
      // keep existing state on transient error
    } finally {
      setLoading(false);
    }
  }, []);

  const ensureClaim = useCallback(async (targetMember: string) => {
    try {
      const r = await claimMemberApi('claim', targetMember);
      if (r && r.ok === false) {
        setClaimErr(r.message || `${targetMember}님은 다른 기기에서 사용 중입니다.`);
        return false;
      }
      setClaimErr(null);
      return true;
    } catch {
      return true;
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('aial_gacha_member', member);
    void ensureClaim(member);
    void fetchState(member);
  }, [member, ensureClaim, fetchState]);

  const handleSelectMember = async (next: string) => {
    if (next === member) return;
    const prev = member;
    const ok = await ensureClaim(next);
    if (!ok) {
      showToast(`${next}님은 다른 기기에서 접속 중입니다.`, 'err');
    } else if (prev) {
      claimMemberApi('release', prev).catch(() => {});
    }
    setLastDrawn(null);
    setLastBanner(null);
    setSelectedPack('all');
    setMember(next);
  };

  const titleLabelMap = useMemo(() => {
    const m = new Map<string, string>();
    if (!data) return m;
    for (const a of data.catalog.achievements) m.set(a.id, `${a.badge} ${a.title}`);
    for (const s of data.catalog.sets) m.set(`set:${s.id}`, `🏅 ${s.titleReward}`);
    return m;
  }, [data]);

  const equippedTitleLabel = data?.profile.equippedTitleId
    ? titleLabelMap.get(data.profile.equippedTitleId) || null
    : null;

  const fireCelebration = (drawn: YchaDrawnCard[]) => {
    const hasLegend = drawn.some((d) => d.card.tier === 'LR' || d.card.tier === 'UR' || d.justXr);
    const hasSsr = drawn.some((d) => d.card.tier === 'SSR');
    if (hasLegend) {
      confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } });
    } else if (hasSsr) {
      confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
    }
  };

  const callOpen = async (payload: Record<string, unknown>, bannerTitle: string) => {
    if (opening) return;
    setOpening(true);
    try {
      await ensureClaim(member);
      const res = await fetch('/api/ycha/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ member, cid: CLIENT_ID, ...payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.message || '카드 개봉에 실패했습니다.', 'err');
        return;
      }
      const drawn: YchaDrawnCard[] = json.drawn || [];
      setLastDrawn(drawn);
      const setMsg =
        Array.isArray(json.newlyCompletedSets) && json.newlyCompletedSets.length > 0
          ? ` · 🎉 세트 완성 (+${json.newlyCompletedSets.reduce((a: number, b: any) => a + b.rewardPts, 0)}pt)`
          : '';
      setLastBanner(`${bannerTitle} · +${json.gainedPts || 0} pt${setMsg}`);
      if (payload.mode === 'sol_pack') {
        const packForStage = data?.catalog.packs.find((p) => p.key === selectedPack) || data?.catalog.packs[0];
        if (unityCtrlRef.current?.ready && packForStage) {
          unityCtrlRef.current.openPack(packForStage, drawn, `${bannerTitle} · +${json.gainedPts || 0} pt${setMsg}`, xrCount);
        } else {
          setShowPackStage(true);
        }
      } else {
        fireCelebration(drawn);
        if (drawn[0]?.card && unityCtrlRef.current?.ready) {
          const d0 = drawn[0];
          const steps = data?.catalog.enhanceSteps || [];
          const pwr = calcCardPower(d0.card, 0, d0.newCount, xrCount, steps);
          unityCtrlRef.current.showcase(d0.card, 0, d0.newCount, pwr, xrCount);
        }
      }
      await fetchState(member);
    } catch {
      showToast('네트워크 오류가 발생했습니다.', 'err');
    } finally {
      setOpening(false);
    }
  };

  const callAction = async (payload: Record<string, unknown>, okMsg?: string) => {
    await ensureClaim(member);
    const res = await fetch('/api/ycha/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ member, cid: CLIENT_ID, ...payload }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      showToast(json.message || '요청 처리 실패', 'err');
      return false;
    }
    if (json.message || okMsg) showToast(json.message || okMsg || '완료되었습니다!', 'ok');
    await fetchState(member);
    return true;
  };

  const profile = data?.profile;
  const cards = data?.catalog.cards || [];
  const tiers = data?.catalog.tiers;
  const tierOrder = data?.catalog.tierOrder || ['MR', 'LR', 'UR', 'SSR', 'SR', 'R', 'N'];
  const xrCount = data?.catalog.xrCount || 10;
  const maxEnhance = data?.catalog.maxEnhance || 10;
  const enhanceSteps = data?.catalog.enhanceSteps || [];
  const tierSynthRules = data?.catalog.tierSynthRules || [];
  const mythicRecipes = data?.catalog.mythicRecipes || [];

  const showcaseCard = useCallback(
    (card: YchaCardDef) => {
      const entry = profile?.cards[card.id];
      const lv = entry?.level || 0;
      const cnt = entry?.count || 0;
      const pwr = calcCardPower(card, lv, Math.max(1, cnt), xrCount, enhanceSteps);
      unityCtrlRef.current?.showcase(card, lv, Math.max(1, cnt), pwr, xrCount);
    },
    [profile, xrCount, enhanceSteps]
  );

  // Unity 준비 완료, 멤버 전환, 또는 당겨서 새로고침 시 보유 중인 고레어도 카드 중 무작위 표시
  const pickRandomOwnedHighCard = useCallback(
    (cardList: YchaCardDef[], profCards: Record<string, { count: number }>, fallback: YchaCardDef) => {
      const owned = cardList.filter((c) => (profCards[c.id]?.count || 0) > 0);
      const topHigh = owned.filter((c) => c.tier === 'MR' || c.tier === 'LR' || c.tier === 'UR');
      const midHigh = owned.filter((c) => c.tier === 'SSR' || c.tier === 'SR');
      const basePool = topHigh.length > 0 ? topHigh : midHigh.length > 0 ? midHigh : owned;
      const diffPool = basePool.filter((c) => c.id !== lastAutoCardIdRef.current);
      const pool = diffPool.length > 0 ? diffPool : basePool;
      const picked = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : fallback;
      lastAutoCardIdRef.current = picked.id;
      return picked;
    },
    []
  );

  useEffect(() => {
    if (!unityReady || !data || !profile || data.member !== member) return;
    if (showcasedMemberRef.current === data.member) return;
    showcasedMemberRef.current = data.member;

    const picked = pickRandomOwnedHighCard(cards, profile.cards, data.dailyCard);
    showcaseCard(picked);
  }, [unityReady, data, profile, cards, member, pickRandomOwnedHighCard, showcaseCard]);

  const triggerPullRefresh = useCallback(async () => {
    setIsPullRefreshing(true);
    setPullState('refreshing');
    setPullDistance(52);
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(25);
    } catch {
      // ignore vibrate failure
    }
    const t0 = Date.now();
    showcasedMemberRef.current = '';
    await fetchState(member);
    const elapsed = Date.now() - t0;
    if (elapsed < 450) await new Promise((r) => setTimeout(r, 450 - elapsed));
    setPullState('complete');
    await new Promise((r) => setTimeout(r, 600));
    pullDistanceRef.current = 0;
    setPullDistance(0);
    setIsPullRefreshing(false);
    setPullState('pull');
  }, [fetchState, member]);

  useEffect(() => {
    const anyModal = showHowTo || showMemberPicker || showNotices || showHallOfFame || showAdmin || showPackStage;
    if (anyModal) return;

    const PULL_THRESHOLD = 65;
    const MAX_PULL = 90;

    const onTouchStart = (e: TouchEvent) => {
      if (window.scrollY > 5 || isPullRefreshing) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('#ycha-unity-canvas')) return;
      const t = e.touches[0];
      touchStartRef.current = { y: t.clientY, x: t.clientX, active: true };
      isDraggingPullRef.current = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!touchStartRef.current.active || isPullRefreshing) return;
      if (window.scrollY > 0) {
        touchStartRef.current.active = false;
        isDraggingPullRef.current = false;
        setPullDistance(0);
        return;
      }
      const t = e.touches[0];
      const dy = t.clientY - touchStartRef.current.y;
      const dx = t.clientX - touchStartRef.current.x;
      if (Math.abs(dx) > dy && !isDraggingPullRef.current) {
        touchStartRef.current.active = false;
        return;
      }
      if (dy > 0) {
        isDraggingPullRef.current = true;
        if (e.cancelable) e.preventDefault();
        const damped = Math.min(Math.pow(dy, 0.82) * 1.6, MAX_PULL);
        pullDistanceRef.current = damped;
        setPullDistance(damped);
        setPullState(damped >= PULL_THRESHOLD ? 'ready' : 'pull');
      } else {
        pullDistanceRef.current = 0;
        setPullDistance(0);
        setPullState('pull');
      }
    };

    const onTouchEnd = async () => {
      if (!touchStartRef.current.active && !isDraggingPullRef.current) return;
      touchStartRef.current.active = false;
      const dist = pullDistanceRef.current;
      if (isDraggingPullRef.current && dist >= PULL_THRESHOLD) {
        isDraggingPullRef.current = false;
        await triggerPullRefresh();
      } else {
        isDraggingPullRef.current = false;
        setPullDistance(0);
        setPullState('pull');
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (window.scrollY > 5 || isPullRefreshing) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, input, textarea, select, a, [role="button"], #ycha-unity-canvas')) return;
      if (e.clientY > 220) return;
      mouseStartRef.current = { y: e.clientY, active: true };
      isDraggingPullRef.current = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!mouseStartRef.current.active || isPullRefreshing) return;
      if (window.scrollY > 0) {
        mouseStartRef.current.active = false;
        isDraggingPullRef.current = false;
        setPullDistance(0);
        return;
      }
      const dy = e.clientY - mouseStartRef.current.y;
      if (dy > 8) {
        isDraggingPullRef.current = true;
        const damped = Math.min(Math.pow(dy, 0.82) * 1.6, MAX_PULL);
        pullDistanceRef.current = damped;
        setPullDistance(damped);
        setPullState(damped >= PULL_THRESHOLD ? 'ready' : 'pull');
      }
    };

    const onMouseUp = async () => {
      if (!mouseStartRef.current.active) return;
      mouseStartRef.current.active = false;
      const dist = pullDistanceRef.current;
      if (isDraggingPullRef.current && dist >= PULL_THRESHOLD) {
        isDraggingPullRef.current = false;
        await triggerPullRefresh();
      } else {
        isDraggingPullRef.current = false;
        setPullDistance(0);
        setPullState('pull');
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [showHowTo, showMemberPicker, showNotices, showHallOfFame, showAdmin, showPackStage, isPullRefreshing, triggerPullRefresh]);

  const ownedKinds = useMemo(() => {
    if (!profile) return 0;
    return Object.values(profile.cards).filter((c) => (c?.count || 0) > 0).length;
  }, [profile]);

  const xrKinds = useMemo(() => {
    if (!profile) return 0;
    return Object.values(profile.cards).filter((c) => (c?.count || 0) >= xrCount).length;
  }, [profile, xrCount]);

  const filteredDexCards = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return cards.filter((c) => {
      const cnt = profile?.cards[c.id]?.count || 0;
      if (tierFilter !== 'ALL' && c.tier !== tierFilter) return false;
      if (packFilter !== 'all' && c.pack !== packFilter) return false;
      if (ownFilter === 'owned' && cnt === 0) return false;
      if (ownFilter === 'missing' && cnt > 0) return false;
      if (ownFilter === 'xr' && cnt < xrCount) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.handle.toLowerCase().includes(q) && !c.quote.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [cards, profile, searchQ, tierFilter, packFilter, ownFilter, xrCount]);

  const filteredShopCards = useMemo(() => {
    const q = shopQ.trim().toLowerCase();
    return cards.filter((c) => {
      if (c.fusionOnly) return false;
      if (shopTier !== 'ALL' && c.tier !== shopTier) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.handle.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [cards, shopQ, shopTier]);

  if (loading || !data || !profile || !tiers) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#070912] text-slate-200">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-cyan-400 border-t-transparent" />
        <p className="text-sm font-bold text-cyan-300">Y챠 카드 유니버스 불러오는 중...</p>
      </div>
    );
  }

  const activePackDef = data.catalog.packs.find((p) => p.key === selectedPack) || data.catalog.packs[0];
  const isPackUnlocked = activePackDef.unlockCost === 0 || profile.unlockedPacks.includes(activePackDef.key);

  return (
    <div className="min-h-screen pb-16">
      {/* 상단 끌어당겨 새로고침 (Pull to Refresh) 플로팅 뱃지 */}
      {(pullDistance > 0 || isPullRefreshing) && (
        <div
          className="fixed top-2.5 left-0 right-0 z-50 flex justify-center pointer-events-none select-none transition-all duration-150"
          style={{
            transform: `translateY(${Math.max(pullDistance - 50, 0)}px)`,
            opacity: pullDistance > 10 ? Math.min((pullDistance - 10) / 25, 1) : 0,
          }}
        >
          <div
            className={`px-4 py-2 rounded-full backdrop-blur-md shadow-2xl flex items-center space-x-2 text-xs font-bold border transition-all ${
              pullState === 'complete'
                ? 'bg-emerald-950/95 border-emerald-500 text-emerald-300 shadow-emerald-500/30'
                : pullState === 'ready'
                ? 'bg-amber-950/95 border-amber-400 text-amber-200 shadow-amber-500/40 scale-105 ring-2 ring-amber-400/30'
                : pullState === 'refreshing'
                ? 'bg-slate-900/95 border-cyan-500/80 text-cyan-300 shadow-cyan-500/30'
                : 'bg-slate-900/90 border-slate-700 text-slate-300 shadow-slate-950/80'
            }`}
          >
            {pullState === 'complete' ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 animate-bounce" />
                <span>새로고침 완료!</span>
              </>
            ) : pullState === 'refreshing' ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
                <span>최신 카드 데이터 갱신 중...</span>
              </>
            ) : pullState === 'ready' ? (
              <>
                <ArrowDown className="w-4 h-4 text-amber-300 -rotate-180 transition-transform duration-200" />
                <span className="text-amber-200 font-extrabold">손을 놓으면 새로고침</span>
              </>
            ) : (
              <>
                <ArrowDown
                  className="w-4 h-4 text-slate-400 transition-transform duration-100"
                  style={{
                    transform: `rotate(${Math.min((pullDistance / 65) * 180, 180)}deg)`,
                  }}
                />
                <span className="text-slate-300">당겨서 새로고침</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Top Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070912]/88 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3">
          <div className="flex w-full lg:w-auto flex-nowrap items-center gap-1.5 sm:gap-2.5 overflow-x-auto no-scrollbar">
            <a
              href="https://win.silverruler.cloud"
              className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg sm:rounded-xl border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] sm:px-3 sm:py-1.5 sm:text-xs font-bold text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
            >
              <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
              <span>식사배틀로 복귀</span>
            </a>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <div className="flex h-7 w-7 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-fuchsia-500 text-sm sm:text-lg font-black text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.4)]">
                Y
              </div>
              <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 whitespace-nowrap">
                <h1 className="whitespace-nowrap text-sm sm:text-lg font-black tracking-tight text-white">Y챠</h1>
                <span className="whitespace-nowrap rounded bg-cyan-500/15 px-1 sm:px-1.5 py-0.5 text-[8.5px] sm:text-[10px] font-black text-cyan-300 border border-cyan-400/30">
                  SOL CARD GACHA
                </span>
                <button
                  type="button"
                  onClick={() => setShowAdmin(true)}
                  className={`inline-flex shrink-0 whitespace-nowrap items-center gap-0.5 sm:gap-1 rounded border px-1.5 py-0.5 text-[9.5px] sm:text-[10px] font-black transition cursor-pointer ${
                    isAdmin
                      ? 'border-amber-400/60 bg-amber-400/20 text-amber-200 hover:bg-amber-400/30'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                  }`}
                  title="Y챠 관리자 로그인 및 콘솔"
                >
                  {isAdmin ? <ShieldCheck className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-amber-300" /> : <Lock className="h-2.5 w-2.5" />}
                  <span>관리자</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex w-full lg:w-auto flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Hall of Fame button (left of 공지사항) */}
              <button
                type="button"
                onClick={() => setShowHallOfFame(true)}
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-xl border border-amber-500/35 bg-slate-900 px-2.5 py-1.5 text-[11px] sm:text-xs font-black text-amber-300 hover:border-amber-400/70 hover:bg-amber-500/10 transition cursor-pointer"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                <span>명예의 전당</span>
              </button>

              {/* Notices button (left of 사용방법) */}
              <button
                type="button"
                onClick={() => setShowNotices(true)}
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-xl border border-sky-500/35 bg-slate-900 px-2.5 py-1.5 text-[11px] sm:text-xs font-black text-sky-200 hover:border-sky-400/70 hover:bg-sky-500/10 transition cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5 text-sky-400" />
                <span>공지사항</span>
                {(data.notices?.length || 0) > 0 && (
                  <span className="rounded-full bg-sky-500/25 px-1.5 py-0.2 text-[10px] font-bold text-sky-200">
                    {data.notices?.length}
                  </span>
                )}
              </button>

              {/* How-to Guide button (left of player selector) */}
              <button
                type="button"
                onClick={() => setShowHowTo(true)}
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] sm:text-xs font-black text-slate-200 hover:border-cyan-400/60 hover:bg-slate-800 hover:text-white transition cursor-pointer"
              >
                <HelpCircle className="h-3.5 w-3.5 text-orange-400" />
                <span>사용방법</span>
              </button>
            </div>

            {/* Player + SOL + Y Points: Always single horizontal row on mobile */}
            <div className="grid grid-cols-3 sm:flex sm:flex-nowrap items-stretch sm:items-center gap-1.5 w-full sm:w-auto">
              {/* Member Chip Picker Trigger */}
              <button
                type="button"
                onClick={() => setShowMemberPicker((v) => !v)}
                className="inline-flex min-w-0 items-center justify-center sm:justify-start gap-1 sm:gap-1.5 rounded-xl border border-white/15 bg-slate-900/90 px-1.5 py-1 sm:px-2.5 sm:py-1.5 hover:border-cyan-400/60 transition cursor-pointer whitespace-nowrap"
              >
                <User className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-cyan-300" />
                <span className="hidden sm:inline text-[10px] font-bold text-slate-400">플레이어</span>
                <span className="ycha-swipe-text text-[11px] sm:text-sm font-black text-white">{member}</span>
                {equippedTitleLabel && (
                  <span className="hidden rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 md:inline">
                    {equippedTitleLabel}
                  </span>
                )}
                <ChevronDown className={`h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-slate-400 transition-transform ${showMemberPicker ? 'rotate-180' : ''}`} />
              </button>

              {/* Available Gacha SOL */}
              <div className="flex min-w-0 items-center justify-center sm:justify-start gap-1 sm:gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-1.5 py-1 sm:px-2.5 sm:py-1.5 whitespace-nowrap">
                <Coins className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                <div className="min-w-0">
                  <div className="text-[8px] sm:text-[9px] font-bold uppercase leading-tight text-cyan-300/80">가챠 보유 SOL</div>
                  <div className="text-[10px] sm:text-xs font-black leading-tight text-white">{data.availableSol.toFixed(5)} SOL</div>
                </div>
              </div>

              {/* Y Points */}
              <div className="flex min-w-0 items-center justify-center sm:justify-start gap-1 sm:gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-1.5 py-1 sm:px-2.5 sm:py-1.5 whitespace-nowrap">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <div className="min-w-0">
                  <div className="text-[8px] sm:text-[9px] font-bold uppercase leading-tight text-amber-300/80">Y 포인트</div>
                  <div className="text-[10px] sm:text-xs font-black leading-tight text-amber-200">{profile.points.toLocaleString()} pt</div>
                </div>
              </div>
            </div>

            {/* Dex progress */}
            <div className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 px-3 py-1.5 xl:flex">
              <BookOpen className="h-4 w-4 text-fuchsia-300" />
              <div>
                <div className="text-[9px] font-bold text-slate-400">도감 · XR</div>
                <div className="text-xs font-black text-white">
                  {ownedKinds}/{cards.length} · <span className="text-yellow-300">XR {xrKinds}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-6xl gap-1.5 overflow-x-auto px-4 pb-2.5">
          {[
            { id: 'open', label: '카드 팩 뽑기', icon: PackageOpen },
            { id: 'forge', label: '강화 · 합성 (10강/MR)', icon: Hammer },
            { id: 'dex', label: '도감 · 세트 · 랭킹', icon: BookOpen },
            { id: 'shop', label: '포인트 상점', icon: Store },
            { id: 'shelf', label: '최애 선반 (PNG)', icon: Crown },
            { id: 'challenge', label: '도전 모드 (무료)', icon: Flame },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as TabKey)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition ${
                  active
                    ? 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.35)]'
                    : 'bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Toast & Alerts */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border px-4 py-3 text-sm font-bold shadow-2xl backdrop-blur-md transition-all animate-bounce bg-slate-900/95 border-cyan-400/50 text-white">
          <span className={toast.kind === 'err' ? 'text-rose-400' : 'text-cyan-300'}>{toast.text}</span>
        </div>
      )}

      <main className="mx-auto mt-5 max-w-6xl space-y-6 px-4">
        {/* Persistent Unity 6 3D Hologram / Pack / Forge Stage */}
        <UnityStageCanvas
          onControllerReady={handleUnityControllerReady}
          onCloseStage={(prevMode) => {
            if ((prevMode === 'pack_reveal' || prevMode === 'pack_sealed') && lastDrawn && lastDrawn.length > 0) {
              const sorted = [...lastDrawn].sort(
                (a, b) =>
                  tierOrder.indexOf(a.card.tier) - tierOrder.indexOf(b.card.tier) ||
                  b.card.basePower - a.card.basePower
              );
              const top = sorted[0];
              if (top?.card) {
                const lv = profile?.cards[top.card.id]?.level || 0;
                const cnt = Math.max(1, top.newCount, profile?.cards[top.card.id]?.count || 1);
                const pwr = calcCardPower(top.card, lv, cnt, xrCount, enhanceSteps);
                unityCtrlRef.current?.showcase(top.card, lv, cnt, pwr, xrCount);
              }
            }
          }}
        />

        {claimErr && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-bold text-amber-200">
            <span>⚠️ {claimErr} (다른 브라우저/기기에서 먼저 접속 해제하거나 아래 버튼으로 재클레임하세요)</span>
            <button
              onClick={() => void ensureClaim(member)}
              className="rounded-lg bg-amber-400 px-3 py-1 text-slate-950 font-black"
            >
              내 기기로 연결
            </button>
          </div>
        )}

        {/* TAB 1: PACK OPENING */}
        {tab === 'open' && (
          <div className="space-y-4">
            {/* 1. 가챠에서 딴 SOL로 트레이딩 카드 팩을 개봉하세요! (기본으로 접기 상태) */}
            <div className="rounded-3xl border border-cyan-500/25 bg-gradient-to-br from-slate-900/90 via-slate-900/75 to-cyan-950/35 p-4">
              <button
                type="button"
                onClick={() => setShowRateBanner((v) => !v)}
                className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300">
                    크레인 가챠 SOL 연동 부스터
                  </span>
                  <h2 className="mt-1.5 text-base font-black text-white sm:text-xl">
                    가챠에서 딴 SOL로 트레이딩 카드 팩을 개봉하세요!
                  </h2>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-black text-cyan-200">
                  {showRateBanner ? (
                    <>
                      접기 <ChevronUp className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      확률 보기 <ChevronDown className="h-4 w-4" />
                    </>
                  )}
                </span>
              </button>

              {showRateBanner && (
                <div className="mt-3 border-t border-white/10 pt-3">
                  <p className="text-xs text-slate-300">
                    동일 카드를 <strong className="text-yellow-300">{xrCount}장</strong> 모으면 자동{' '}
                    <strong className="text-yellow-300">XR 블랙골드 3D 홀로</strong>로 각성합니다. 세트 완성 시 보너스 포인트 + 칭호 지급!
                  </p>
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-7">
                    {tierOrder.map((t) => {
                      const td = tiers[t];
                      return (
                        <div key={t} className="rounded-xl border border-white/10 bg-black/35 px-2 py-2 text-center">
                          <div className="text-xs font-black text-white">{td.label}</div>
                          <div className="text-[11px] font-bold text-cyan-300">
                            {td.rate > 0 ? `${td.rate}%` : '합성전용'}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {td.rate > 0 ? `+${td.newPts}/${td.dupPts}pt` : `⚔️ ${td.basePower.toLocaleString()}`}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 2. 오늘의 데일리 카드 */}
            <div className="flex flex-col justify-between rounded-3xl border border-pink-500/30 bg-gradient-to-br from-pink-950/35 via-slate-900/90 to-slate-950 p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-pink-300">
                  <CalendarHeart className="h-4 w-4" /> 오늘의 데일리 카드 ({data.today})
                </span>
                <span className="rounded-md bg-pink-500/20 px-2 py-0.5 text-[10px] font-black text-pink-200">
                  1일 1회 무료
                </span>
              </div>

              <div className="my-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-black/40 p-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800 text-2xl">
                  {data.dailyCard.emoji}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-black text-white">
                      {data.dailyCard.tier}
                    </span>
                    <span className="ycha-swipe-text block text-sm font-black text-white">{data.dailyCard.name}</span>
                  </div>
                  <div className="ycha-swipe-text text-[11px] text-slate-400">
                    {data.dailyCard.handle} · {data.dailyCard.subs}
                  </div>
                </div>
              </div>

              <button
                onClick={() => void callOpen({ mode: 'daily' }, `📅 오늘의 데일리 카드 [${data.dailyCard.name}]`)}
                disabled={data.dailyClaimed || opening}
                className="w-full rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 py-2.5 text-xs font-black text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {data.dailyClaimed ? '오늘 데일리 카드 수령 완료 ✓' : 'SOL 소모 없이 무료 수령하기!'}
              </button>
            </div>

            {/* 3. 부스터 팩 (기본으로 접기 상태 · 팩 개봉하기 위) */}
            <div className="rounded-3xl border border-white/15 bg-slate-900/75 p-4">
              <button
                type="button"
                onClick={() => setShowBoosterPanel((v) => !v)}
                className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <h3 className="text-sm font-black text-white">부스터 팩</h3>
                  <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
                    {activePackDef.icon} {activePackDef.title}
                  </span>
                  <span className="text-[11px] text-slate-400 hidden sm:inline">
                    장르 팩을 해금해 특정 카테고리를 저격할 수 있습니다
                  </span>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-black text-slate-200">
                  {showBoosterPanel ? (
                    <>
                      접기 <ChevronUp className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      팩 변경 · 해금 <ChevronDown className="h-4 w-4" />
                    </>
                  )}
                </span>
              </button>

              {showBoosterPanel && (
                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.catalog.packs.map((pack) => {
                    const unlocked = pack.unlockCost === 0 || profile.unlockedPacks.includes(pack.key);
                    const active = selectedPack === pack.key;
                    const packCardsCount =
                      pack.key === 'all' ? cards.length : cards.filter((c) => c.pack === pack.key).length;
                    const packOwnedCount = cards.filter(
                      (c) => (pack.key === 'all' || c.pack === pack.key) && (profile.cards[c.id]?.count || 0) > 0
                    ).length;

                    return (
                      <div
                        key={pack.key}
                        onClick={() => setSelectedPack(pack.key)}
                        className={`relative cursor-pointer rounded-2xl border p-4 transition-all ${
                          active
                            ? 'border-cyan-400 bg-slate-900 shadow-[0_0_24px_rgba(34,211,238,0.22)]'
                            : 'border-white/10 bg-slate-900/55 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="flex h-11 w-11 items-center justify-center rounded-xl text-2xl"
                              style={{ backgroundColor: `${pack.accent}22`, border: `1px solid ${pack.accent}55` }}
                            >
                              {pack.icon}
                            </div>
                            <div>
                              <div className="text-sm font-black text-white">{pack.title}</div>
                              <div className="text-[11px] text-slate-400">{pack.subtitle}</div>
                            </div>
                          </div>
                          {unlocked ? (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                              <Unlock className="h-3 w-3" /> {packOwnedCount}/{packCardsCount}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                              <Lock className="h-3 w-3" /> {pack.unlockCost} pt
                            </span>
                          )}
                        </div>

                        {!unlocked && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              void callAction({ action: 'unlock_pack', packId: pack.key });
                            }}
                            className="mt-3 w-full rounded-xl bg-amber-400/20 py-1.5 text-xs font-black text-amber-200 border border-amber-400/40 hover:bg-amber-400/30"
                          >
                            🔓 {pack.unlockCost} Y포인트로 팩 해금
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4. 팩 개봉하기 */}
            <div ref={packOpenSectionRef} className="rounded-3xl border border-white/15 bg-slate-900/80 p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{activePackDef.icon}</span>
                  <div>
                    <h3 className="text-base font-black text-white">팩 개봉하기 · [{activePackDef.title}]</h3>
                    <p className="text-xs text-slate-400">
                      현재 가챠 보유 SOL: <strong className="text-cyan-300">{data.availableSol.toFixed(5)} SOL</strong> ·
                      1팩 = 카드 3장 (즉시 도감 반영 및 포인트 지급)
                    </p>
                  </div>
                </div>
                {opening && (
                  <div className="ycha-pack-opening rounded-xl bg-cyan-500/20 px-3 py-1.5 text-xs font-black text-cyan-200 border border-cyan-400/40">
                    ✨ 카드 팩 개봉 중...
                  </div>
                )}
              </div>

              {!isPackUnlocked ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 py-6 text-center">
                  <p className="text-sm font-bold text-amber-200">
                    [{activePackDef.title}] 팩은 먼저 {activePackDef.unlockCost} Y포인트로 해금해야 뽑을 수 있습니다.
                  </p>
                  <button
                    onClick={() => void callAction({ action: 'unlock_pack', packId: activePackDef.key })}
                    className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-black text-slate-950 hover:bg-amber-300"
                  >
                    🔓 지금 {activePackDef.unlockCost} pt로 해금하기 (보유 {profile.points} pt)
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {data.pricing.bundles.map((b) => {
                    const affordable = data.availableSol + 1e-9 >= b.solCost;
                    return (
                      <button
                        key={b.count}
                        disabled={opening || !affordable}
                        onClick={() => setPendingOpenConfirm({ pack: activePackDef, bundle: b })}
                        className={`group relative flex flex-col items-start justify-between rounded-2xl border p-4 text-left transition-all ${
                          b.count === 10
                            ? 'border-amber-400/50 bg-gradient-to-br from-amber-500/15 to-fuchsia-500/15 hover:brightness-110'
                            : b.count === 5
                            ? 'border-purple-400/40 bg-gradient-to-br from-purple-500/15 to-cyan-500/10 hover:brightness-110'
                            : 'border-cyan-400/40 bg-slate-950/70 hover:border-cyan-300'
                        } disabled:cursor-not-allowed disabled:opacity-45`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="text-base font-black text-white">{b.label}</span>
                          <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
                            {b.badge}
                          </span>
                        </div>
                        <div className="mt-3 flex w-full items-center justify-between">
                          <span className="text-sm font-black text-cyan-300">{b.solCost} SOL</span>
                          <span className="text-[11px] font-bold text-slate-300 group-hover:text-white">
                            {affordable ? '개봉하기 →' : 'SOL 부족'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Revealed Cards Showcase */}
            {lastDrawn && lastDrawn.length > 0 && (
              <div className="rounded-3xl border border-cyan-400/35 bg-gradient-to-b from-slate-900/95 to-slate-950 p-5 shadow-2xl">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-cyan-300">개봉 결과 (클릭하면 상단 3D 무대에 표시됩니다)</div>
                    <h3 className="text-lg font-black text-white">{lastBanner}</h3>
                  </div>
                  <button
                    onClick={() => setLastDrawn(null)}
                    className="rounded-xl border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white"
                  >
                    접기
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                  {lastDrawn.map((d, idx) => {
                    const lv = profile.cards[d.card.id]?.level || 0;
                    const pwr = calcCardPower(d.card, lv, d.newCount, xrCount, enhanceSteps);
                    return (
                      <HoloCard
                        key={`${d.card.id}_${idx}`}
                        card={d.card}
                        count={d.newCount}
                        level={lv}
                        power={pwr}
                        xrCount={xrCount}
                        isNew={d.isNew}
                        justXr={d.justXr}
                        gainedPts={d.gainedPts}
                        animDelayMs={Math.min(idx * 45, 700)}
                        onClick={() => showcaseCard(d.card)}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* 뽑기 결과 맨 마지막 카드 바로 밑 ~ 실시간 히스토리 바로 위: 팩 개봉 바로 이동 */}
            {lastDrawn && lastDrawn.length > 0 && (
              <button
                type="button"
                onClick={() => packOpenSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                className="w-full rounded-2xl border border-cyan-400/50 bg-gradient-to-r from-cyan-500/20 via-sky-500/20 to-indigo-500/20 px-4 py-3.5 text-sm font-black text-cyan-100 shadow-[0_0_20px_rgba(34,211,238,0.18)] transition hover:border-cyan-300 hover:brightness-110 active:scale-[0.99] cursor-pointer"
              >
                ⬆️ 팩 개봉으로 바로 이동
              </button>
            )}

            {/* 5. 실시간 Y챠 뽑기 히스토리 */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
              <h3 className="mb-2.5 text-xs font-black uppercase tracking-wider text-slate-400">실시간 Y챠 뽑기 히스토리</h3>
              <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {data.recentLogs.length === 0 ? (
                  <p className="text-slate-500">아직 기록이 없습니다. 첫 카드 팩의 주인공이 되어보세요!</p>
                ) : (
                  data.recentLogs.map((l) => (
                    <div key={l.id} className="flex items-center justify-between gap-2 rounded-lg bg-black/30 px-3 py-1.5">
                      <span className="text-slate-200">{l.text}</span>
                      <span className="shrink-0 text-[10px] text-slate-500">
                        {new Date(l.createdAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB: FORGE & FUSION */}
        {tab === 'forge' && (
          <ForgeFusionLab
            member={member}
            cid={CLIENT_ID}
            cards={cards}
            profile={profile}
            tierOrder={tierOrder}
            xrCount={xrCount}
            maxEnhance={maxEnhance}
            enhanceSteps={enhanceSteps}
            shatterLimits={data.catalog.shatterLimits}
            tierSynthRules={tierSynthRules}
            mythicRecipes={mythicRecipes}
            unityCtrl={unityCtrlRef.current}
            onRefreshState={() => fetchState(member)}
            onToast={showToast}
            ensureClaim={ensureClaim}
          />
        )}

        {/* TAB 2: DEX / SETS / ACHIEVEMENTS / RANKING */}
        {tab === 'dex' && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'cards', label: `전체 도감 (${ownedKinds}/${cards.length})` },
                { id: 'sets', label: `세트 도감 (${data.sets.filter((s) => s.completed).length}/${data.sets.length})` },
                { id: 'ach', label: `업적 & 칭호 (${data.unlockedAchIds.length}/${data.catalog.achievements.length})` },
                { id: 'rank', label: '12인 수집 랭킹' },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => setDexSub(s.id as any)}
                  className={`rounded-xl px-4 py-2 text-xs font-black transition ${
                    dexSub === s.id ? 'bg-cyan-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {dexSub === 'cards' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/70 p-3">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      value={searchQ}
                      onChange={(e) => setSearchQ(e.target.value)}
                      placeholder="크리에이터명, @핸들, 대사 검색..."
                      className="w-full rounded-xl border border-white/10 bg-slate-950 py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-cyan-400"
                    />
                  </div>
                  <select
                    value={tierFilter}
                    onChange={(e) => setTierFilter(e.target.value as any)}
                    className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                  >
                    <option value="ALL">모든 등급</option>
                    {tierOrder.map((t) => (
                      <option key={t} value={t}>
                        {t} 등급
                      </option>
                    ))}
                  </select>
                  <select
                    value={packFilter}
                    onChange={(e) => setPackFilter(e.target.value as any)}
                    className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                  >
                    {data.catalog.packs.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.icon} {p.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={ownFilter}
                    onChange={(e) => setOwnFilter(e.target.value as any)}
                    className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
                  >
                    <option value="all">보유/미보유 전체</option>
                    <option value="owned">보유만</option>
                    <option value="missing">미보유만</option>
                    <option value="xr">XR 각성만 (10장+)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {filteredDexCards.map((c) => {
                    const entry = profile.cards[c.id];
                    const cnt = entry?.count || 0;
                    const lv = entry?.level || 0;
                    const pwr = calcCardPower(c, lv, cnt, xrCount, enhanceSteps);
                    return (
                      <HoloCard
                        key={c.id}
                        card={c}
                        count={cnt}
                        level={lv}
                        power={cnt > 0 ? pwr : undefined}
                        xrCount={xrCount}
                        locked={cnt === 0}
                        onClick={cnt > 0 ? () => showcaseCard(c) : undefined}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {dexSub === 'sets' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {data.sets.map((s) => {
                  const pct = Math.round((s.ownedCount / Math.max(1, s.totalCount)) * 100);
                  return (
                    <div
                      key={s.id}
                      className={`rounded-2xl border p-4 ${
                        s.completed ? 'border-emerald-400/50 bg-emerald-950/20' : 'border-white/10 bg-slate-900/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-black text-white">{s.name}</h3>
                            {s.completed && (
                              <span className="rounded bg-emerald-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                                완성!
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400">{s.desc}</p>
                        </div>
                        <div className="text-right text-xs">
                          <div className="font-black text-amber-300">+{s.rewardPts} pt</div>
                          <div className="text-[10px] text-slate-400">칭호 [{s.titleReward}]</div>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                          <div className="h-full bg-cyan-400" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs font-bold text-slate-300">
                          {s.ownedCount}/{s.totalCount}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {s.cardIds.map((cid) => {
                          const card = cards.find((x) => x.id === cid);
                          const has = (profile.cards[cid]?.count || 0) > 0;
                          if (!card) return null;
                          return (
                            <span
                              key={cid}
                              className={`rounded-lg px-2 py-1 text-[11px] font-bold border ${
                                has
                                  ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-100'
                                  : 'border-white/10 bg-slate-950/60 text-slate-500'
                              }`}
                            >
                              {card.emoji} {card.name}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {dexSub === 'ach' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {data.catalog.achievements.map((a) => {
                    const unlocked = data.unlockedAchIds.includes(a.id);
                    const equipped = profile.equippedTitleId === a.id;
                    return (
                      <div
                        key={a.id}
                        className={`flex items-center justify-between gap-3 rounded-2xl border p-4 ${
                          unlocked ? 'border-amber-400/45 bg-amber-500/10' : 'border-white/10 bg-slate-900/50 opacity-55'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{a.badge}</span>
                          <div>
                            <div className="text-sm font-black text-white">{a.title}</div>
                            <div className="text-xs text-slate-400">{a.desc}</div>
                          </div>
                        </div>
                        {unlocked && (
                          <button
                            onClick={() => void callAction({ action: 'equip_title', titleId: equipped ? null : a.id }, '칭호 변경 완료!')}
                            className={`shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-black ${
                              equipped ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                            }`}
                          >
                            {equipped ? '장착 중' : '칭호 장착'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Set Titles */}
                <div>
                  <h3 className="mb-2 text-xs font-black text-slate-300">세트 완성 전용 칭호</h3>
                  <div className="flex flex-wrap gap-2">
                    {data.sets
                      .filter((s) => s.completed)
                      .map((s) => {
                        const tid = `set:${s.id}`;
                        const equipped = profile.equippedTitleId === tid;
                        return (
                          <button
                            key={tid}
                            onClick={() => void callAction({ action: 'equip_title', titleId: equipped ? null : tid })}
                            className={`rounded-xl border px-3 py-2 text-xs font-black ${
                              equipped
                                ? 'border-amber-300 bg-amber-400 text-slate-950'
                                : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                            }`}
                          >
                            🏅 {s.titleReward} {equipped ? '(장착 중)' : '장착하기'}
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {dexSub === 'rank' && (
              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/75">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-black/40 text-slate-400">
                    <tr>
                      <th className="px-4 py-3">순위</th>
                      <th className="px-4 py-3">멤버</th>
                      <th className="px-4 py-3">칭호</th>
                      <th className="px-4 py-3">덱 전투력</th>
                      <th className="px-4 py-3">도감 수집률</th>
                      <th className="px-4 py-3">XR/MR</th>
                      <th className="px-4 py-3">개봉 팩</th>
                      <th className="px-4 py-3">도전 스코어</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {data.ranking.map((r, i) => (
                      <tr key={r.member} className={r.member === member ? 'bg-cyan-500/10' : ''}>
                        <td className="px-4 py-3 font-black text-amber-300">#{i + 1}</td>
                        <td className="px-4 py-3 font-black text-white">{r.member}</td>
                        <td className="px-4 py-3 text-slate-300">
                          {r.equippedTitleId ? titleLabelMap.get(r.equippedTitleId) || '-' : '-'}
                        </td>
                        <td className="px-4 py-3 font-black text-amber-300">
                          ⚔️ {(r.deckPower || 0).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 font-bold text-cyan-300">
                          {r.kinds} / {r.total} ({r.pct}%)
                        </td>
                        <td className="px-4 py-3 font-bold text-yellow-300">
                          {r.xrCount} / {r.mrCount || 0}
                        </td>
                        <td className="px-4 py-3 text-slate-300">{r.packs}팩</td>
                        <td className="px-4 py-3 font-bold text-fuchsia-300">{r.challengeBest.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: POINT SHOP */}
        {tab === 'shop' && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              {/* Guarantee Unowned */}
              <div className="rounded-3xl border border-amber-400/40 bg-gradient-to-br from-amber-950/35 to-slate-900 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-black text-white">
                    <Trophy className="h-5 w-5 text-amber-300" /> 미보유 확정 뽑기
                  </h2>
                  <span className="rounded-lg bg-amber-400/20 px-2.5 py-1 text-xs font-black text-amber-200">
                    {data.pricing.guaranteeNewCost} pt
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-300">
                  아직 도감에 없는 카드 중 1장을 확률 가중치에 따라 확정 획득합니다! (현재 미보유{' '}
                  {cards.length - ownedKinds}종)
                </p>
                <button
                  disabled={opening || profile.points < data.pricing.guaranteeNewCost || ownedKinds >= cards.length}
                  onClick={() => void callOpen({ mode: 'guarantee_new' }, '🎯 미보유 확정 뽑기')}
                  className="mt-4 w-full rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 py-2.5 text-xs font-black text-slate-950 hover:brightness-110 disabled:opacity-45"
                >
                  {ownedKinds >= cards.length
                    ? '올컬렉트 달성! 미보유 카드가 없습니다'
                    : `${data.pricing.guaranteeNewCost} Y포인트로 미보유 1장 확정 뽑기`}
                </button>
              </div>

              {/* Pack Unlock summary */}
              <div className="rounded-3xl border border-cyan-400/30 bg-slate-900/80 p-5">
                <h2 className="flex items-center gap-2 text-lg font-black text-white">
                  <Award className="h-5 w-5 text-cyan-300" /> 장르 특화 팩 해금
                </h2>
                <p className="mt-1 text-xs text-slate-400">보유 Y포인트: {profile.points.toLocaleString()} pt</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {data.catalog.packs
                    .filter((p) => p.unlockCost > 0)
                    .map((p) => {
                      const unlocked = profile.unlockedPacks.includes(p.key);
                      return (
                        <button
                          key={p.key}
                          disabled={unlocked || profile.points < p.unlockCost}
                          onClick={() => void callAction({ action: 'unlock_pack', packId: p.key })}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-bold ${
                            unlocked
                              ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-white/15 bg-slate-950 text-white hover:border-amber-400/50 disabled:opacity-45'
                          }`}
                        >
                          <span className="truncate">
                            {p.icon} {p.title.split(' ')[0]}
                          </span>
                          <span className="shrink-0">{unlocked ? '해금✓' : `${p.unlockCost}pt`}</span>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Pick Specific Card (최애 지명 교환) */}
            <div className="space-y-4 rounded-3xl border border-white/10 bg-slate-900/70 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-black text-white">💎 최애 지명 교환</h3>
                  <p className="text-xs text-slate-400">
                    원하는 카드를 Y포인트로 직접 영입해 미보유 도감을 채우거나 XR 10장 각성을 완성하세요.
                  </p>
                </div>
                <div className="flex gap-2">
                  <input
                    value={shopQ}
                    onChange={(e) => setShopQ(e.target.value)}
                    placeholder="카드 이름 검색..."
                    className="rounded-xl border border-white/10 bg-slate-950 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                  />
                  <select
                    value={shopTier}
                    onChange={(e) => setShopTier(e.target.value as any)}
                    className="rounded-xl border border-white/10 bg-slate-950 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <option value="ALL">전체 등급</option>
                    {tierOrder
                      .filter((t) => tiers[t].pickCost > 0)
                      .map((t) => (
                        <option key={t} value={t}>
                          {t} ({tiers[t].pickCost}pt)
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredShopCards.map((c) => {
                  const cost = tiers[c.tier].pickCost;
                  const cnt = profile.cards[c.id]?.count || 0;
                  const canBuy = profile.points >= cost;
                  return (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-950/75 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-2xl">{c.emoji}</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-black text-white">
                              {c.tier}
                            </span>
                            <span className="ycha-swipe-text block text-xs font-black text-white">{c.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            보유 {cnt}장 · {c.subs}
                          </div>
                        </div>
                      </div>
                      <button
                        disabled={opening || !canBuy}
                        onClick={() => void callOpen({ mode: 'pick_card', cardId: c.id }, `💎 지명 교환 [${c.name}]`)}
                        className="shrink-0 rounded-xl bg-cyan-500 px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500"
                      >
                        {cost} pt
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: SHELF */}
        {tab === 'shelf' && (
          <ShelfPoster
            member={member}
            equippedTitle={equippedTitleLabel}
            cards={cards}
            profile={profile}
            xrCount={xrCount}
            onSaveShelf={async (ids) => {
              await callAction({ action: 'save_shelf', shelfIds: ids }, '최애 선반이 서버에 저장되었습니다!');
            }}
          />
        )}

        {/* TAB 5: CHALLENGE */}
        {tab === 'challenge' && (
          <ChallengeMode
            cards={cards}
            tiers={tiers}
            tierOrder={tierOrder}
            bestScore={profile.challengeBestScore}
            totalRuns={profile.challengeTotalRuns}
            onSaveScore={async (score) => {
              await callAction({ action: 'challenge_score', score }, `도전 스코어 ${score.toLocaleString()}점 기록 완료!`);
            }}
          />
        )}
      </main>

      {/* Pack Open Confirmation Modal */}
      {pendingOpenConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setPendingOpenConfirm(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-cyan-400/40 bg-[#0b1020] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{pendingOpenConfirm.pack.icon}</span>
                <div>
                  <h2 className="text-base font-black text-white">카드 팩 구매 · 개봉 확인</h2>
                  <p className="text-[11px] text-slate-400">SOL 차감 후 즉시 카드가 개봉됩니다.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingOpenConfirm(null)}
                className="rounded-xl border border-white/10 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">선택 부스터 팩</span>
                <span className="font-black text-white">
                  {pendingOpenConfirm.pack.icon} {pendingOpenConfirm.pack.title}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">개봉 수량</span>
                <span className="font-black text-cyan-300">
                  {pendingOpenConfirm.bundle.label} ({pendingOpenConfirm.bundle.badge})
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-white/10 pt-2">
                <span className="text-slate-300 font-bold">차감 SOL</span>
                <span className="text-sm font-black text-amber-300">{pendingOpenConfirm.bundle.solCost} SOL</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">개봉 후 잔여 SOL</span>
                <span className="font-bold text-slate-200">
                  {Math.max(0, data.availableSol - pendingOpenConfirm.bundle.solCost).toFixed(5)} SOL
                </span>
              </div>
            </div>

            <p className="text-center text-xs font-bold text-slate-200">
              정말 <span className="text-cyan-300">{pendingOpenConfirm.bundle.solCost} SOL</span>을 사용해{' '}
              <span className="text-white">{pendingOpenConfirm.bundle.label}</span>을 구매 · 개봉하시겠습니까?
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPendingOpenConfirm(null)}
                className="rounded-2xl border border-white/15 bg-slate-900 py-2.5 text-xs font-black text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                취소
              </button>
              <button
                type="button"
                disabled={opening}
                onClick={() => {
                  const chosen = pendingOpenConfirm;
                  setPendingOpenConfirm(null);
                  void callOpen(
                    { mode: 'sol_pack', packId: chosen.pack.key, count: chosen.bundle.count },
                    `${chosen.pack.icon} ${chosen.pack.title} ${chosen.bundle.label}`
                  );
                }}
                className="rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-400 py-2.5 text-xs font-black text-slate-950 shadow-lg hover:brightness-110 disabled:opacity-50"
              >
                확인 · 개봉하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Player Chip Picker Modal */}
      {showMemberPicker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowMemberPicker(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-cyan-400/35 bg-[#0b1020] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="text-base font-black text-white">플레이어 선택</h2>
                <p className="text-[11px] text-slate-400">본인 닉네임 칩을 눌러 전환하세요.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowMemberPicker(false)}
                className="rounded-xl border border-white/10 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {data.members.map((m) => {
                const active = m === member;
                const rk = data.ranking.find((r) => r.member === m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setShowMemberPicker(false);
                      void handleSelectMember(m);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-black transition cursor-pointer ${
                      active
                        ? 'border-cyan-300 bg-cyan-400 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.45)]'
                        : 'border-white/15 bg-slate-900 text-slate-200 hover:border-cyan-400/50 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    <span>{m}</span>
                    {rk && rk.kinds > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          active ? 'bg-slate-950/20 text-slate-950' : 'bg-white/10 text-cyan-300'
                        }`}
                      >
                        {rk.kinds}종
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* How-to Guide Modal */}
      <GuideModal
        open={showHowTo}
        onClose={() => setShowHowTo(false)}
        tiers={tiers}
        tierOrder={tierOrder}
        xrCount={xrCount}
        maxEnhance={maxEnhance}
        guaranteeNewCost={data.pricing.guaranteeNewCost}
        enhanceSteps={enhanceSteps}
        shatterLimits={data.catalog.shatterLimits}
        tierSynthRules={tierSynthRules}
        mythicRecipes={mythicRecipes}
        cards={cards}
      />

      {/* Notices Modal */}
      <NoticesModal
        open={showNotices}
        onClose={() => setShowNotices(false)}
        notices={data.notices || []}
        isAdmin={isAdmin}
        onOpenAdmin={() => setShowAdmin(true)}
      />

      {/* Hall of Fame Modal */}
      <HallOfFameModal
        open={showHallOfFame}
        onClose={() => setShowHallOfFame(false)}
        ranking={data.ranking}
        recentLogs={data.recentLogs}
        titleLabelMap={titleLabelMap}
        currentMember={member}
        cards={cards}
        tierOrder={tierOrder}
        xrCount={xrCount}
      />

      {/* Admin Login / Console Modal */}
      <AdminModal
        open={showAdmin}
        onClose={() => setShowAdmin(false)}
        isAdmin={isAdmin}
        members={data.members}
        notices={data.notices || []}
        onAuthChange={setIsAdmin}
        onRefreshState={() => fetchState(member)}
        onToast={showToast}
      />

      {/* Pack Tear & Card Flip Opening Stage */}
      <PackOpenStage
        open={showPackStage}
        pack={activePackDef}
        bannerTitle={lastBanner || `${activePackDef.title} 개봉`}
        drawn={lastDrawn || []}
        xrCount={xrCount}
        onClose={() => setShowPackStage(false)}
      />
    </div>
  );
}
