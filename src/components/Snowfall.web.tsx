import { useEffect, useRef, type CSSProperties } from 'react';

import { useSnowing } from '@/lib/useSnowing';
import { useTheme } from '@/theme/ThemeProvider';

/** 화면 넓이 이만큼(px²)에 눈송이 하나 · 최소 · 최대 */
const AREA_PER_FLAKE = 18000;
const MIN_FLAKES = 18;
const MAX_FLAKES = 70;
/** 미리 그려 두는 그림 한 변(px) — 줄여 그려서 가장자리가 매끈함 */
const SPRITE = 64;
/** 이보다 가까운 눈만 결정 모양 — 먼 눈은 작아서 뭉실한 눈송이로 */
const CRYSTAL_FROM = 0.45;

type Flake = {
  sprite: number;
  x: number;
  y: number;
  size: number;
  /** 0 멀리 ~ 1 가까이 */
  near: number;
  fall: number;
  sway: number;
  swaySpeed: number;
  phase: number;
  angle: number;
  spin: number;
  tumble: number;
};

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** 육각 결정 — 여섯 가지에 곁가지. 모양마다 곁가지 자리와 길이가 다름 */
const CRYSTALS: { at: number; length: number }[][] = [
  [
    { at: 0.5, length: 0.3 },
    { at: 0.76, length: 0.2 },
  ],
  [{ at: 0.6, length: 0.34 }],
  [
    { at: 0.32, length: 0.2 },
    { at: 0.56, length: 0.28 },
    { at: 0.8, length: 0.16 },
  ],
];

function drawSprite(color: string, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE;
  canvas.height = SPRITE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.translate(SPRITE / 2, SPRITE / 2);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = 'round';
    draw(ctx);
  }
  return canvas;
}

/** 0 은 뭉실한 눈송이, 1부터는 결정 */
function makeSprites(color: string) {
  const radius = SPRITE / 2 - 4;
  const puff = drawSprite(color, (ctx) => {
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.5, 0, Math.PI * 2);
    ctx.fill();
  });
  const crystals = CRYSTALS.map((branches) =>
    drawSprite(color, (ctx) => {
      ctx.lineWidth = 4;
      for (let arm = 0; arm < 6; arm++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -radius);
        for (const { at, length } of branches) {
          const y = -radius * at;
          const d = radius * length;
          ctx.moveTo(-d * 0.87, y - d * 0.5);
          ctx.lineTo(0, y);
          ctx.lineTo(d * 0.87, y - d * 0.5);
        }
        ctx.stroke();
        ctx.rotate(Math.PI / 3);
      }
    }),
  );
  return [puff, ...crystals];
}

function makeFlake(width: number, height: number): Flake {
  // 가까운 눈은 드물게, 크고 빠르고 크게 흔들리게
  const near = Math.random() ** 1.4;
  const crystal = near > CRYSTAL_FROM;
  return {
    sprite: crystal ? 1 + Math.floor(Math.random() * CRYSTALS.length) : 0,
    x: Math.random() * width,
    y: Math.random() * height,
    size: crystal ? 9 + near * 9 : 4 + near * 9,
    near,
    fall: 14 + near * 24,
    sway: 10 + near * 22,
    swaySpeed: between(0.5, 1.1),
    phase: between(0, Math.PI * 2),
    angle: between(0, Math.PI * 2),
    spin: between(-0.7, 0.7),
    tumble: between(0.5, 1.3),
  };
}

/** 불었다 잦아드는 바람(px/초) — 주기가 다른 물결을 겹쳐 되풀이가 눈에 띄지 않게 */
function windAt(t: number) {
  return 10 * Math.sin(t * 0.21) + 14 * Math.sin(t * 0.083 + 1.3) * Math.sin(t * 0.37);
}

/**
 * 연말 모든 웹 페이지의 바탕에 흩날리는 눈 — 화면들 뒤에 깔려 카드 · 표지 · 글자를 가리지 않음.
 * 내리는 동안 페이지 바탕(colors.page)이 투명해져 비침. 기간 · 동작 줄이기는 useSnowing.
 */
export function Snowfall() {
  return useSnowing() ? <SnowCanvas /> : null;
}

function SnowCanvas() {
  const { colors } = useTheme();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const sprites = makeSprites(colors.snow);
    let ratio = 1;
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = performance.now();

    const resize = () => {
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      const count = Math.round((width * height) / AREA_PER_FLAKE);
      const total = Math.min(MAX_FLAKES, Math.max(MIN_FLAKES, count));
      flakes = Array.from({ length: total }, () => makeFlake(width, height));
    };

    const draw = (now: number) => {
      // 다른 탭에 다녀와도 한꺼번에 떨어지지 않게
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;
      const wind = windAt(t);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const f of flakes) {
        const swing = Math.sin(t * f.swaySpeed + f.phase);
        // 좌우로 크게 휠 때 잠깐 떠 있다가 가운데를 지나며 떨어짐 — 나풀거리는 느낌
        f.y += f.fall * (1.15 - 0.5 * swing * swing) * dt;
        f.x +=
          (wind * (0.4 + f.near) + f.sway * Math.cos(t * f.swaySpeed + f.phase) * f.swaySpeed) * dt;
        f.angle += f.spin * dt;

        if (f.y > height + f.size) {
          f.y = -f.size;
          f.x = Math.random() * width;
        }
        if (f.x > width + f.size) f.x = -f.size;
        else if (f.x < -f.size) f.x = width + f.size;

        // 결정은 바람에 뒤집히며 납작해졌다 펴짐
        const flat = f.sprite ? 0.55 + 0.45 * Math.abs(Math.cos(t * f.tumble + f.phase)) : 1;
        const cos = Math.cos(f.angle) * ratio;
        const sin = Math.sin(f.angle) * ratio;
        ctx.setTransform(cos * flat, sin * flat, -sin, cos, f.x * ratio, f.y * ratio);
        // 읽는 데 방해되지 않게 옅게
        ctx.globalAlpha = 0.2 + f.near * 0.2;
        ctx.drawImage(sprites[f.sprite], -f.size / 2, -f.size / 2, f.size, f.size);
      }
      frame = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener('resize', resize);
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, [colors.snow]);

  return <canvas ref={ref} aria-hidden style={canvasStyle} />;
}

const canvasStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  pointerEvents: 'none',
};
