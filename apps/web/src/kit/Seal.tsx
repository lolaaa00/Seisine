import s from './Seal.module.css';

export type SealLevel = 'none' | 'verified' | 'transferred' | 'closed' | 'limited' | 'unknown';

const COLORS: Record<SealLevel, { stroke: string; fill: string }> = {
  none:        { stroke: 'var(--ink-soft)', fill: 'none' },
  verified:    { stroke: 'var(--verdigris)', fill: 'none' },
  transferred: { stroke: 'var(--ink)', fill: 'none' },
  closed:      { stroke: 'var(--wax)', fill: 'var(--wax)' },
  limited:     { stroke: 'var(--ochre)', fill: 'none' },
  unknown:     { stroke: 'var(--ink-soft)', fill: 'none' },
};

export function Seal({ level = 'none', size = 80 }: { level?: SealLevel; size?: number }) {
  const c = COLORS[level];
  const dashed = level === 'unknown';
  const filled = level === 'closed';

  return (
    <svg
      className={s.seal}
      width={size}
      height={size}
      viewBox="0 0 80 80"
      xmlns="http://www.w3.org/2000/svg"
      aria-label={`Seal: ${level}`}
      role="img"
    >
      {/* Outer circle */}
      <circle
        cx="40" cy="40" r="37"
        fill={filled ? c.fill : 'none'}
        stroke={c.stroke}
        strokeWidth="2"
        strokeDasharray={dashed ? '4 3' : 'none'}
        opacity={filled ? 0.12 : 1}
      />
      <circle
        cx="40" cy="40" r="37"
        fill="none"
        stroke={c.stroke}
        strokeWidth="2"
        strokeDasharray={dashed ? '4 3' : 'none'}
      />
      {/* Inner ring */}
      <circle
        cx="40" cy="40" r="30"
        fill="none"
        stroke={c.stroke}
        strokeWidth="1"
        strokeDasharray={dashed ? '3 2' : 'none'}
        opacity="0.5"
      />
      {/* Key-and-gable glyph */}
      <g stroke={c.stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Gable (roof) */}
        <path d="M28 42 L40 28 L52 42" />
        {/* Walls */}
        <line x1="31" y1="42" x2="31" y2="52" />
        <line x1="49" y1="42" x2="49" y2="52" />
        {/* Base */}
        <line x1="28" y1="52" x2="52" y2="52" />
        {/* Key (centered below gable) */}
        <circle cx="40" cy="40" r="3" />
        <line x1="40" y1="43" x2="40" y2="50" />
        <line x1="38" y1="46" x2="42" y2="46" />
        <line x1="38" y1="48" x2="42" y2="48" />
      </g>
    </svg>
  );
}
