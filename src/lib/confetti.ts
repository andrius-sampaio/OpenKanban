/**
 * Confete leve em canvas (sem dependências) para comemorar metas cumpridas.
 * A origem do confete é configurável: fim da barra de progresso do checklist
 * ou o próprio card movido para a coluna de concluído.
 */
let activeCanvas: HTMLCanvasElement | null = null;

export interface ConfettiOrigin {
  x: number;
  y: number;
}

/**
 * Confete disparado a partir do card (após o React re-renderizar na nova
 * posição — double rAF garante que o rect capturado é o do card solto).
 */
export function burstConfettiOnCard(cardId: string, count = 110): void {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-card-id="${cardId}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        burstConfetti({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, count);
      } else {
        burstConfetti();
      }
    }),
  );
}

export function burstConfetti(origin?: ConfettiOrigin, count = 120): void {
  if (typeof document === "undefined") return;
  activeCanvas?.remove();
  const canvas = document.createElement("canvas");
  activeCanvas = canvas;
  canvas.style.cssText =
    "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999";
  document.body.appendChild(canvas);
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const originX = origin?.x ?? canvas.width / 2;
  const originY = origin?.y ?? canvas.height * 0.35;

  const COLORS = ["#0079BF", "#519839", "#D29034", "#B04632", "#89609E", "#CD5A91", "#F2D600", "#00AECC"];
  const pieces = Array.from({ length: count }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9;
    const speed = 5 + Math.random() * 11;
    return {
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 5 + Math.random() * 6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      shape: Math.random() > 0.5 ? "rect" : "circle",
    };
  });

  const start = performance.now();
  const DURATION = 1500;

  const frame = (now: number) => {
    const t = now - start;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pieces) {
      p.vy += 0.22;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.99;
      p.rot += p.vr;
      const alpha = t > DURATION - 400 ? Math.max(0, (DURATION - t) / 400) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === "rect") {
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (t < DURATION) {
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
      if (activeCanvas === canvas) activeCanvas = null;
    }
  };
  requestAnimationFrame(frame);
}
