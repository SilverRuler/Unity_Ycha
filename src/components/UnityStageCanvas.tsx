import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ChevronLeft, ChevronRight, Sparkles, Maximize2, Minimize2, X } from 'lucide-react';
import { loadYchaUnity, type UnityInstance } from '@/lib/unity';
import { resolveCardTextureUrl } from '@/lib/cardArt';
import { ychaSfx } from '@/lib/sfx';
import type { YchaCardDef, YchaDrawnCard, YchaPackDef } from '@/types';

export interface UnityStageController {
  ready: boolean;
  showcase: (card: YchaCardDef, level: number, count: number, power: number, xrCount: number) => void;
  openPack: (pack: YchaPackDef, drawn: YchaDrawnCard[], bannerTitle: string, xrCount: number) => void;
  enhance: (card: YchaCardDef, prevLevel: number, newLevel: number, success: boolean, count: number, power: number, xrCount: number, destroyed?: boolean) => void;
  fuse: (mode: 'tier_up' | 'mythic', resultCard: YchaCardDef, materials: YchaCardDef[], count: number, power: number, xrCount: number, msg: string) => void;
}

interface UnityStageCanvasProps {
  onControllerReady: (ctrl: UnityStageController) => void;
  onCloseStage?: (prevMode: OverlayMode) => void;
}

type OverlayMode = 'idle' | 'pack_sealed' | 'pack_reveal' | 'enhance' | 'fuse';

export const UnityStageCanvas: React.FC<UnityStageCanvasProps> = ({ onControllerReady, onCloseStage }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const unityRef = useRef<UnityInstance | null>(null);
  const pendingSendRef = useRef<Array<{ obj: string; method: string; arg: string }>>([]);
  const opSeqRef = useRef(0);
  const packPreparedRef = useRef(true);
  const pendingTearRef = useRef(false);

  const sendToUnity = (obj: string, method: string, arg: string) => {
    if (unityRef.current) {
      unityRef.current.SendMessage(obj, method, arg);
    } else {
      pendingSendRef.current.push({ obj, method, arg });
    }
  };
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const [overlayMode, setOverlayMode] = useState<OverlayMode>('idle');
  const [bannerTitle, setBannerTitle] = useState('');
  const [packCards, setPackCards] = useState<YchaDrawnCard[]>([]);
  const [packPage, setPackPage] = useState(0);
  const [flippedCount, setFlippedCount] = useState(0);
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [resultText, setResultText] = useState('');
  const [heroHud, setHeroHud] = useState<{
    name: string;
    tier: string;
    level: number;
    power: number;
    subs: string;
  } | null>(null);

  useEffect(() => {
    let alive = true;
    const canvas = canvasRef.current;
    if (!canvas) return;

    loadYchaUnity(
      canvas,
      (p) => {
        if (alive) setProgress(Math.round(p * 100));
      },
      (type, data) => {
        if (!alive) return;
        if (type === 'ready') {
          if (unityRef.current) setReady(true);
        } else if (type === 'card_flipped') {
          ychaSfx.flip(String(data?.tier || 'N'));
          setFlippedCount((c) => c + 1);
          const fIdx = Number(data?.index);
          if (Number.isFinite(fIdx)) setFlippedIndices((prev) => (prev.includes(fIdx) ? prev : [...prev, fIdx]));
          if (data?.tier === 'LR' || data?.tier === 'UR' || data?.tier === 'MR') {
            confetti({ particleCount: 75, spread: 70, origin: { y: 0.55 } });
          }
        } else if (type === 'enhance_done') {
          ychaSfx.enhanceResult(Boolean(data?.success));
          if (data?.success) confetti({ particleCount: 95, spread: 75, origin: { y: 0.55 } });
        } else if (type === 'fuse_done') {
          ychaSfx.fuseMythic();
          confetti({ particleCount: 140, spread: 90, origin: { y: 0.52 } });
        }
      }
    )
      .then((inst) => {
        if (!alive) return;
        unityRef.current = inst;
        const queued = pendingSendRef.current.splice(0);
        for (const msg of queued) {
          inst.SendMessage(msg.obj, msg.method, msg.arg);
        }
        setReady(true);
      })
      .catch((e) => {
        if (alive) setLoadErr(String(e?.message || e));
      });

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const toPayload = async (
      c: YchaCardDef,
      level = 0,
      count = 1,
      power = c.basePower,
      xrCount = 10,
      extra?: Record<string, unknown>
    ) => {
      const imgUrl = await resolveCardTextureUrl(c);
      return {
        id: c.id,
        name: c.name,
        tier: c.tier,
        subs: c.subs,
        color: c.color,
        img: imgUrl || c.img || '',
        level,
        count,
        power,
        isXr: count >= xrCount,
        ...extra,
      };
    };

    onControllerReady({
      ready,
      showcase(card, level, count, power, xrCount) {
        const seq = ++opSeqRef.current;
        setHeroHud({ name: card.name, tier: card.tier, level, power, subs: card.subs });
        void toPayload(card, level, count, power, xrCount).then((payload) => {
          if (seq !== opSeqRef.current) return;
          sendToUnity('Game', 'JsShowcase', JSON.stringify(payload));
        });
      },
      openPack(pack, drawn, title, xrCount) {
        const seq = ++opSeqRef.current;
        packPreparedRef.current = false;
        pendingTearRef.current = false;
        setBannerTitle(title);
        setPackCards(drawn);
        setPackPage(0);
        setFlippedCount(0);
        setFlippedIndices([]);
        setResultText('');
        setOverlayMode('pack_sealed');
        setExpanded(true);
        void Promise.all(
          drawn.map((d) =>
            toPayload(d.card, 0, d.newCount, d.card.basePower, xrCount, { isNew: d.isNew, justXr: d.justXr })
          )
        ).then((cardsPayload) => {
          if (seq !== opSeqRef.current) return;
          unityRef.current?.SendMessage(
            'Game',
            'JsOpenPack',
            JSON.stringify({
              packTitle: pack.title,
              packAccent: pack.accent,
              cards: cardsPayload,
            })
          );
          packPreparedRef.current = true;
          if (pendingTearRef.current) {
            pendingTearRef.current = false;
            unityRef.current?.SendMessage('Game', 'JsTearPack', '');
          }
        });
      },
      enhance(card, prevLevel, newLevel, success, count, power, xrCount, destroyed = false) {
        const seq = ++opSeqRef.current;
        setHeroHud({ name: card.name, tier: card.tier, level: destroyed ? 0 : newLevel, power: destroyed ? 0 : power, subs: card.subs });
        setBannerTitle(
          destroyed
            ? `💥 카드 파괴! [${card.tier}] ${card.name} (+${prevLevel}강)`
            : `🔨 카드 강화 (+${prevLevel} → +${newLevel}강)`
        );
        setResultText(
          destroyed
            ? `💥 강화 실패 누적으로 카드가 산산조각 파괴되어 사라졌습니다!`
            : success
              ? `⚡ +${newLevel}강 강화 성공! 전투력 ${power.toLocaleString()}`
              : `💥 강화 실패 (장인의 기운 +10% 누적)`
        );
        setOverlayMode('enhance');
        setExpanded(true);
        ychaSfx.enhanceCharge();
        void toPayload(card, prevLevel, count, power, xrCount).then((cardPayload) => {
          if (seq !== opSeqRef.current) return;
          unityRef.current?.SendMessage(
            'Game',
            'JsEnhance',
            JSON.stringify({
              card: cardPayload,
              prevLevel,
              newLevel,
              success,
              destroyed,
            })
          );
        });
      },
      fuse(mode, resultCard, materials, count, power, xrCount, msg) {
        const seq = ++opSeqRef.current;
        setHeroHud({ name: resultCard.name, tier: resultCard.tier, level: 0, power, subs: resultCard.subs });
        setBannerTitle(mode === 'mythic' ? '🌌 초월 최강 합체 의식' : '🧬 카드 승급 합성');
        setResultText(msg);
        setOverlayMode('fuse');
        setExpanded(true);
        ychaSfx.enhanceCharge();
        void Promise.all([
          toPayload(resultCard, 0, count, power, xrCount),
          Promise.all(materials.map((m) => toPayload(m))),
        ]).then(([resPayload, matPayloads]) => {
          if (seq !== opSeqRef.current) return;
          unityRef.current?.SendMessage(
            'Game',
            'JsFuse',
            JSON.stringify({
              mode,
              resultCard: resPayload,
              materials: matPayloads,
            })
          );
        });
      },
    });
  }, [ready, onControllerReady]);

  const totalPages = Math.max(1, Math.ceil(packCards.length / 5));

  const tearPack = () => {
    if (overlayMode !== 'pack_sealed') return;
    ychaSfx.tear();
    setOverlayMode('pack_reveal');
    if (packPreparedRef.current) {
      unityRef.current?.SendMessage('Game', 'JsTearPack', '');
    } else {
      pendingTearRef.current = true;
    }
  };

  const flipAll = () => {
    unityRef.current?.SendMessage('Game', 'JsFlipAll', '');
  };

  const changePage = (next: number) => {
    const p = Math.max(0, Math.min(totalPages - 1, next));
    setPackPage(p);
    unityRef.current?.SendMessage('Game', 'JsPackPage', String(p));
  };

  const scrollPack = (delta: number) => {
    unityRef.current?.SendMessage('Game', 'JsScrollPack', String(delta));
  };

  const focusPackCard = (idx: number) => {
    setPackPage(Math.floor(idx / 5));
    unityRef.current?.SendMessage('Game', 'JsFocusPackCard', String(idx));
  };

  const closeOverlay = () => {
    const prev = overlayMode;
    setOverlayMode('idle');
    setExpanded(false);
    onCloseStage?.(prev);
  };

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-50 flex flex-col bg-[#050712]/95 p-3 sm:p-6 backdrop-blur-md'
          : 'relative overflow-hidden rounded-3xl border border-cyan-400/30 bg-[#050712] shadow-[0_0_40px_rgba(34,211,238,0.16)]'
      }
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-black/50 px-4 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <span className="text-xs font-black tracking-wide text-cyan-300 shrink-0">UNITY 3D STAGE</span>
          {bannerTitle && overlayMode !== 'idle' ? (
            <span className="ycha-swipe-text text-xs font-bold text-white">{bannerTitle}</span>
          ) : (
            heroHud && (
              <span className="ycha-swipe-text text-xs font-bold text-slate-200">
                [{heroHud.tier}] {heroHud.name} {heroHud.level > 0 ? `+${heroHud.level}강` : ''} · ⚔️{' '}
                {heroHud.power.toLocaleString()}
              </span>
            )
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => (overlayMode !== 'idle' ? closeOverlay() : setExpanded((v) => !v))}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:text-white"
          >
            {overlayMode !== 'idle' ? (
              <>
                <X className="h-3.5 w-3.5" /> 닫기
              </>
            ) : expanded ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" /> 축소
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" /> 크게 보기
              </>
            )}
          </button>
        </div>
      </div>

      {/* Unity WebGL Viewport */}
      <div className={`relative w-full ${expanded ? 'flex-1 min-h-[380px]' : 'h-64 sm:h-80'}`}>
        <canvas ref={canvasRef} id="ycha-unity-canvas" className="h-full w-full block cursor-grab active:cursor-grabbing touch-none" />

        {/* Loading Progress Overlay */}
        {!ready && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#050712]/90 px-4 text-center">
            <div className="text-sm font-black text-cyan-300">
              {loadErr ? `Unity 3D 로드 실패: ${loadErr}` : `Unity 6 3D 카드 엔진 로딩 중... ${progress}%`}
            </div>
            {!loadErr && (
              <div className="h-2 w-56 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-500 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Interactive Overlay Controls */}
        {ready && overlayMode === 'pack_sealed' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-2 px-4">
            <button
              type="button"
              onClick={tearPack}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-fuchsia-400 px-6 py-3 text-sm font-black text-slate-950 shadow-[0_0_25px_rgba(34,211,238,0.6)] hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" /> 3D 팩 뜯어서 개봉하기!
            </button>
            <span className="text-[11px] font-bold text-slate-300 bg-black/50 px-3 py-0.5 rounded-full">
              화면의 3D 팩을 직접 클릭해도 뜯어집니다
            </span>
          </div>
        )}

        {ready && overlayMode === 'pack_reveal' && (
          <>
            {/* Mobile Left/Right 3D Carousel Scroll Arrows */}
            <button
              type="button"
              onClick={() => scrollPack(-1.85)}
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-black/65 p-2 text-white shadow-lg backdrop-blur-sm hover:bg-black/85 md:hidden"
              aria-label="왼쪽 카드 보기"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollPack(1.85)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-black/65 p-2 text-white shadow-lg backdrop-blur-sm hover:bg-black/85 md:hidden"
              aria-label="오른쪽 카드 보기"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 px-3">
              {/* Quick swipe/tap card focus strip */}
              <div className="pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto no-scrollbar rounded-xl border border-white/10 bg-black/70 px-2 py-1">
                {packCards
                  .slice(packPage * 5, packPage * 5 + 5)
                  .map((d, localIdx) => {
                    const globalIdx = packPage * 5 + localIdx;
                    const isFlipped = flippedIndices.includes(globalIdx);
                    return (
                      <button
                        key={`${d.card.id}_${globalIdx}`}
                        type="button"
                        onClick={() => focusPackCard(globalIdx)}
                        className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                          isFlipped
                            ? 'border-cyan-400/50 bg-cyan-500/15 text-white'
                            : 'border-white/15 bg-slate-900/90 text-slate-300 hover:border-cyan-400 hover:text-white'
                        }`}
                      >
                        {isFlipped ? `#${globalIdx + 1} [${d.card.tier}] ${d.card.name}` : `🃏 카드 #${globalIdx + 1}`}
                      </button>
                    );
                  })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {totalPages > 1 && (
                  <div className="pointer-events-auto inline-flex items-center gap-1 rounded-xl border border-white/15 bg-black/70 px-2 py-1 text-xs font-bold text-white">
                    <button
                      type="button"
                      disabled={packPage === 0}
                      onClick={() => changePage(packPage - 1)}
                      className="p-1 disabled:opacity-30"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span>
                      {packPage + 1} / {totalPages} 페이지
                    </span>
                    <button
                      type="button"
                      disabled={packPage >= totalPages - 1}
                      onClick={() => changePage(packPage + 1)}
                      className="p-1 disabled:opacity-30"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
                {flippedCount < packCards.length ? (
                  <button
                    type="button"
                    onClick={flipAll}
                    className="pointer-events-auto rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2 text-xs font-black text-slate-950 shadow-lg hover:brightness-110"
                  >
                    전체 카드 뒤집기 ✨
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={closeOverlay}
                    className="pointer-events-auto rounded-xl bg-cyan-400 px-5 py-2 text-xs font-black text-slate-950 hover:bg-cyan-300"
                  >
                    개봉 완료 (도감에서 보기)
                  </button>
                )}
              </div>
              <span className="text-[10px] font-bold text-slate-300 bg-black/55 px-2.5 py-0.5 rounded-full md:hidden">
                ◀ 화면을 좌우로 드래그하거나 버튼을 눌러 다른 카드를 보세요 ▶
              </span>
            </div>
          </>
        )}

        {ready && (overlayMode === 'enhance' || overlayMode === 'fuse') && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-2 px-4 text-center">
            {resultText && (
              <div className="rounded-2xl border border-amber-400/50 bg-black/80 px-5 py-2.5 text-sm font-black text-amber-200 shadow-2xl">
                {resultText}
              </div>
            )}
            <button
              type="button"
              onClick={closeOverlay}
              className="pointer-events-auto rounded-xl bg-white/90 px-5 py-2 text-xs font-black text-slate-950 hover:bg-white"
            >
              확인
            </button>
          </div>
        )}

        {ready && overlayMode === 'idle' && (
          <div className="pointer-events-none absolute bottom-2 right-3 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-bold text-slate-300">
            카드를 드래그해서 3D 홀로그램 회전 ✨
          </div>
        )}
      </div>
    </div>
  );
};
