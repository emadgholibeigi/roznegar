import { useRef, useState, type MouseEvent, type ReactNode } from 'react';

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  onClick?: () => void;
  asButton?: boolean;
  ariaLabel?: string;
}

export function TiltCard({
  children,
  className = '',
  maxTilt = 2.2,
  onClick,
  asButton = false,
  ariaLabel,
}: TiltCardProps) {
  const ref = useRef<HTMLDivElement & HTMLButtonElement>(null);
  const [transform, setTransform] = useState(
    'perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)'
  );
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });

  function handleMove(e: MouseEvent<HTMLElement>) {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * maxTilt * 2;
    const rotateX = (0.5 - py) * maxTilt * 2;
    setTransform(
      `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-1.5px)`
    );
    setGlare({ x: px * 100, y: py * 100, opacity: 1 });
  }

  function handleLeave() {
    setTransform('perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)');
    setGlare((g) => ({ ...g, opacity: 0 }));
  }

  const sharedStyle = {
    transform,
    transition:
      glare.opacity === 1
        ? 'transform 110ms ease-out'
        : 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)',
    willChange: 'transform',
  } as const;

  const glareOverlay = (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-200"
      style={{
        opacity: glare.opacity * 0.32,
        background: `radial-gradient(circle 160px at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.48), transparent 72%)`,
      }}
    />
  );

  if (asButton) {
    return (
      <button
        ref={ref}
        type="button"
        aria-label={ariaLabel}
        onClick={onClick}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        style={sharedStyle}
        className={`relative overflow-hidden ${className}`}
      >
        {glareOverlay}
        {children}
      </button>
    );
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={sharedStyle}
      className={`relative overflow-hidden ${className}`}
    >
      {glareOverlay}
      {children}
    </div>
  );
}
