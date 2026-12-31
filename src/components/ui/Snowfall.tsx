import { useContext, useEffect, useRef } from "react";
import { ThemeContext } from "../../contexts/themeContext";

type Flake = {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
  sway: number;
  phase: number;
  angle: number;
  spin: number;
  crystal: boolean;
};

const SPRITE = 64;

/** One flake per this many square pixels, capped so large screens stay cheap. */
const AREA_PER_FLAKE = 8000;
const MAX_FLAKES = 220;

function makeSprite(color: string, crystal: boolean): HTMLCanvasElement {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = SPRITE;
  const ctx = sprite.getContext("2d");
  if (!ctx) return sprite;
  const c = SPRITE / 2;
  ctx.translate(c, c);

  if (!crystal) {
    // Soft round flake: solid core fading out.
    ctx.fillStyle = color;
    for (const [radius, alpha] of [[c, 0.08], [c * 0.7, 0.18], [c * 0.45, 0.45], [c * 0.28, 1]]) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    return sprite;
  }

  // Six-armed crystal with two pairs of side branches.
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = 4;
  for (let arm = 0; arm < 6; arm++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -27);
    for (const [at, length] of [[-12, 8], [-20, 5]]) {
      ctx.moveTo(-length, at - length * 0.7);
      ctx.lineTo(0, at);
      ctx.lineTo(length, at - length * 0.7);
    }
    ctx.stroke();
    ctx.rotate(Math.PI / 3);
  }
  return sprite;
}

function makeFlake(width: number, height: number): Flake {
  // Depth drives size, speed and brightness together, which reads as parallax.
  const depth = Math.random() ** 2;
  const crystal = depth > 0.6 && Math.random() < 0.55;
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    size: crystal ? 9 + depth * 11 : 3 + depth * 7,
    speed: 14 + depth * 42,
    alpha: 0.3 + depth * 0.5,
    sway: 8 + Math.random() * 22,
    phase: Math.random() * Math.PI * 2,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.7,
    crystal,
  };
}

/** Falling snow behind the content of the nearest isolated ancestor. Purely decorative. */
export function Snowfall({ className }: { className?: string }) {
  // Read the context directly: pages are also rendered without a provider, and then there is no snow.
  const context = useContext(ThemeContext);
  const theme = context?.theme;
  const newYear = context?.newYear;
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const color = getComputedStyle(canvas).getPropertyValue("--winter-snow").trim() || "#d3faff";
    const dot = makeSprite(color, false);
    const star = makeSprite(color, true);

    let flakes: Flake[] = [];
    let width = 0;
    let height = 0;
    let last = 0;
    let frame = 0;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.min(Math.round((width * height) / AREA_PER_FLAKE), MAX_FLAKES);
      flakes = Array.from({ length: count }, () => makeFlake(width, height));
    };

    const draw = (time: number) => {
      if (canvas.clientWidth !== width || canvas.clientHeight !== height) resize();
      // Clamped so a tab coming back from the background does not jump.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      const wind = Math.sin(time / 9000) * 12;
      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.y += f.speed * dt;
        f.x += wind * (f.speed / 56) * dt;
        f.angle += f.spin * dt;
        if (f.y > height + f.size) {
          f.y = -f.size;
          f.x = Math.random() * width;
        }
        if (f.x > width + 30) f.x = -30;
        if (f.x < -30) f.x = width + 30;

        const x = f.x + Math.sin(time / 1400 + f.phase) * f.sway;
        ctx.globalAlpha = f.alpha;
        if (f.crystal) {
          ctx.save();
          ctx.translate(x, f.y);
          ctx.rotate(f.angle);
          ctx.drawImage(star, -f.size / 2, -f.size / 2, f.size, f.size);
          ctx.restore();
        } else {
          ctx.drawImage(dot, x - f.size / 2, f.y - f.size / 2, f.size, f.size);
        }
      }
      frame = window.requestAnimationFrame(draw);
    };

    frame = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(frame);
  }, [theme, newYear]);

  if (!newYear) return null;
  return <canvas ref={ref} className={className ? `snowfall ${className}` : "snowfall"} aria-hidden="true" />;
}
