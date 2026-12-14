import type { YchaCardDef, YchaTierKey } from '@/types';

const cache = new Map<string, string>();
const inFlight = new Map<string, Promise<string>>();

const TIER_ACCENT: Record<YchaTierKey, [string, string]> = {
  MR: ['#fbbf24', '#c026d3'],
  LR: ['#f472b6', '#38bdf8'],
  UR: ['#fb7185', '#fbbf24'],
  SSR: ['#facc15', '#f59e0b'],
  SR: ['#c084fc', '#6366f1'],
  R: ['#60a5fa', '#2563eb'],
  N: ['#94a3b8', '#475569'],
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderCardEmblemSync(card: YchaCardDef): Promise<string> {
  const W = 512;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve('');

  const [c1, c2] = TIER_ACCENT[card.tier] || ['#38bdf8', '#1e293b'];
  const accent = card.color || c1;

  // Transparent background lets YchaHoloCard.shader (tier gradient / XR gold / MR nebula) shine through.
  ctx.clearRect(0, 0, W, H);

  // Soft radial aura behind the emblem
  const aura = ctx.createRadialGradient(W / 2, H * 0.4, 24, W / 2, H * 0.4, 225);
  aura.addColorStop(0, `${accent}cc`);
  aura.addColorStop(0.5, `${c2}55`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, W, H);

  // Circular portrait medallion
  ctx.save();
  ctx.fillStyle = 'rgba(10, 15, 34, 0.72)';
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.4, 158, 0, Math.PI * 2);
  ctx.fill();

  const rimGrad = ctx.createLinearGradient(96, 120, 416, 440);
  rimGrad.addColorStop(0, '#ffffff');
  rimGrad.addColorStop(0.45, accent);
  rimGrad.addColorStop(1, c2);
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.4, 158, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.4, 176, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Giant crisp emoji emblem
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = `${accent}cc`;
  ctx.shadowBlur = 24;
  ctx.font = '184px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.fillText(card.emoji || '🃏', W / 2, H * 0.41);
  ctx.restore();

  // Bottom frosted nameplate panel
  ctx.save();
  drawRoundedRect(ctx, 26, 488, W - 52, 200, 26);
  const panelGrad = ctx.createLinearGradient(0, 488, 0, 688);
  panelGrad.addColorStop(0, 'rgba(10, 15, 34, 0.82)');
  panelGrad.addColorStop(1, 'rgba(6, 9, 22, 0.94)');
  ctx.fillStyle = panelGrad;
  ctx.fill();
  ctx.strokeStyle = `${accent}99`;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Card Name (shrinks cleanly for long names)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  let fontSize = 40;
  ctx.font = `900 ${fontSize}px "Noto Sans KR", sans-serif`;
  while (ctx.measureText(card.name).width > W - 96 && fontSize > 24) {
    fontSize -= 2;
    ctx.font = `900 ${fontSize}px "Noto Sans KR", sans-serif`;
  }
  ctx.fillText(card.name, W / 2, 560);

  // Handle + Subs
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 21px "Noto Sans KR", sans-serif';
  ctx.fillText(`${card.handle} · ${card.subs}`, W / 2, 606);

  // Quote
  ctx.fillStyle = accent;
  ctx.font = '600 19px "Noto Sans KR", sans-serif';
  const q = card.quote.length > 21 ? `${card.quote.slice(0, 20)}…` : card.quote;
  ctx.fillText(`“${q}”`, W / 2, 650);
  ctx.restore();

  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(URL.createObjectURL(blob));
        } else {
          resolve(canvas.toDataURL('image/png'));
        }
      }, 'image/png');
    } else {
      resolve(canvas.toDataURL('image/png'));
    }
  });
}

/**
 * Unity 3D 카드 앞면 텍스처 URL을 반환합니다.
 * PNG 이미지가 있는 카드는 원본 PNG 경로를 유지하고,
 * 이모지 기반 크리에이터 카드는 512x720 투명 엠블럼 PNG(blob URL)를 생성합니다.
 */
export async function resolveCardTextureUrl(card: YchaCardDef): Promise<string> {
  if (card.img) return card.img;
  const key = `${card.id}:${card.emoji}:${card.tier}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const existing = inFlight.get(key);
  if (existing) return existing;

  const job = renderCardEmblemSync(card)
    .then((url) => {
      if (url) cache.set(key, url);
      inFlight.delete(key);
      return url;
    })
    .catch(() => {
      inFlight.delete(key);
      return '';
    });
  inFlight.set(key, job);
  return job;
}
