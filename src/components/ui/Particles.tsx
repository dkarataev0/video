// Медленно плавающие голубые точки на фоне. Чистый CSS — ноль JS на клиенте.
function rand(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

const DOTS = Array.from({ length: 24 }, (_, i) => {
  const r = (k: number) => rand(i * 7 + k);
  const size = 4 + Math.round(r(1) * 14);
  return {
    left: `${(r(2) * 100).toFixed(2)}%`,
    top: `${(r(3) * 100).toFixed(2)}%`,
    size,
    opacity: (0.12 + r(4) * 0.38).toFixed(2),
    d: `${18 + Math.round(r(5) * 22)}s`,
    delay: `-${Math.round(r(6) * 20)}s`,
    x: `${Math.round((r(7) - 0.5) * 80)}px`,
    y: `${Math.round(-30 - r(8) * 70)}px`,
    blur: size > 13 ? "blur(1px)" : undefined,
  };
});

export function Particles() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {DOTS.map((d, i) => (
        <span
          key={i}
          className="absolute animate-float rounded-full will-change-transform"
          style={{
            left: d.left,
            top: d.top,
            width: d.size,
            height: d.size,
            opacity: Number(d.opacity),
            background: i % 3 === 0 ? "#8EC5FF" : i % 3 === 1 ? "#A9D3FF" : "#6FB1F7",
            filter: d.blur,
            animationDelay: d.delay,
            ["--d" as string]: d.d,
            ["--x" as string]: d.x,
            ["--y" as string]: d.y,
          }}
        />
      ))}
    </div>
  );
}
