import { memo, useId, type ReactElement } from 'react';
import type { CropArt as Art } from '../db/types';

/**
 * Original, lightweight vector illustrations for crops. Each crop picks an
 * archetype (leafy, fruit, root, tree…) and its own colours, so the whole
 * library looks consistent, works offline and costs almost nothing to ship.
 */

function shade(hex: string, amt: number): string {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const n = parseInt(h, 16);
  const ch = (s: number) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * (1 + amt))));
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

const LEAF = 'M0 0 C -9 -10, -9 -28, 0 -38 C 9 -28, 9 -10, 0 0 Z';

function Leaf({ x, y, r, s = 1, fill }: { x: number; y: number; r: number; s?: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path d={LEAF} fill={fill} />
      <path d="M0 -2 L0 -34" stroke={shade(fill, -0.25)} strokeWidth={1.2} strokeLinecap="round" opacity={0.6} />
    </g>
  );
}

function Ground() {
  return <ellipse cx="60" cy="104" rx="38" ry="7" fill="#8B6848" opacity="0.28" />;
}

function SoilCut() {
  return (
    <g>
      <rect x="10" y="72" width="100" height="40" rx="10" fill="#8B6848" opacity="0.22" />
      <path d="M10 74 Q35 68 60 73 T110 72" stroke="#8B6848" strokeWidth="2" fill="none" opacity="0.45" />
    </g>
  );
}

const draw: Record<string, (a: Art) => ReactElement> = {
  leafy: (a) => (
    <g>
      <Ground />
      {[-58, -30, -8, 14, 36, 60].map((r, i) => (
        <Leaf key={i} x={60} y={100} r={r} s={i % 2 ? 1.15 : 1.35} fill={i % 2 ? shade(a.leaf, 0.12) : a.leaf} />
      ))}
      <ellipse cx="60" cy="99" rx="9" ry="4" fill={shade(a.leaf, -0.3)} opacity="0.5" />
    </g>
  ),
  herb: (a) => (
    <g>
      <Ground />
      <path d="M60 102 L60 30" stroke={shade(a.leaf, -0.25)} strokeWidth="3" strokeLinecap="round" />
      <path d="M60 80 L44 62 M60 64 L76 48" stroke={shade(a.leaf, -0.25)} strokeWidth="2.4" strokeLinecap="round" />
      {[
        [60, 90, -70, 0.7],
        [60, 90, 70, 0.7],
        [60, 74, -60, 0.65],
        [60, 70, 60, 0.75],
        [44, 62, -40, 0.6],
        [76, 48, 40, 0.6],
        [60, 50, -45, 0.6],
        [60, 46, 45, 0.6],
        [60, 34, 0, 0.55],
      ].map(([x, y, r, s], i) => (
        <Leaf key={i} x={x} y={y} r={r} s={s} fill={i % 2 ? a.leaf : shade(a.leaf, 0.15)} />
      ))}
    </g>
  ),
  grass: (a) => (
    <g>
      <Ground />
      {[-22, -12, -4, 4, 12, 22].map((dx, i) => (
        <path key={i} d={`M${60 + dx / 3} 102 Q ${60 + dx} 60 ${60 + dx * 1.9} ${22 + (i % 3) * 6}`} stroke={i % 2 ? a.leaf : a.color} strokeWidth="5" strokeLinecap="round" fill="none" />
      ))}
      <rect x="52" y="86" width="16" height="16" rx="5" fill={shade(a.color, 0.25)} opacity="0.9" />
    </g>
  ),
  fruit: (a) => (
    <g>
      <Ground />
      <Leaf x={60} y={70} r={-55} s={0.9} fill={a.leaf} />
      <Leaf x={60} y={70} r={50} s={0.9} fill={shade(a.leaf, 0.12)} />
      <Leaf x={60} y={66} r={-5} s={0.7} fill={a.leaf} />
      <circle cx="44" cy="82" r="17" fill={a.color} />
      <circle cx="76" cy="84" r="15" fill={shade(a.color, -0.1)} />
      <circle cx="61" cy="66" r="13" fill={shade(a.color, 0.08)} />
      <circle cx="39" cy="76" r="5" fill="#fff" opacity="0.35" />
      <circle cx="71" cy="79" r="4" fill="#fff" opacity="0.3" />
      <path d="M44 65 l-4 -4 m4 4 l4 -4 m-4 4 v-5" stroke={a.leaf} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M61 53 l-3 -3 m3 3 l3 -3" stroke={a.leaf} strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  pineapple: (a) => (
    <g>
      <Ground />
      {[-60, -35, -15, 15, 35, 60].map((r, i) => (
        <path key={i} transform={`translate(60 100) rotate(${r})`} d="M-3 0 L0 -40 L3 0Z" fill={i % 2 ? a.leaf : shade(a.leaf, 0.15)} />
      ))}
      <ellipse cx="60" cy="64" rx="15" ry="20" fill={a.color} />
      <path d="M48 52 L72 76 M48 64 L66 82 M54 46 L72 64 M72 52 L48 76 M72 64 L54 82 M66 46 L48 64" stroke={shade(a.color, -0.25)} strokeWidth="1.4" opacity="0.6" />
      {[-30, -12, 0, 12, 30].map((r, i) => (
        <path key={i} transform={`translate(60 46) rotate(${r})`} d="M-3 0 L0 -22 L3 0Z" fill={a.leaf} />
      ))}
    </g>
  ),
  chili: (a) => (
    <g>
      <Ground />
      <path d="M60 102 L60 40 M60 62 L42 46 M60 56 L80 40" stroke={shade(a.leaf, -0.25)} strokeWidth="3" strokeLinecap="round" fill="none" />
      <Leaf x={42} y={46} r={-40} s={0.6} fill={a.leaf} />
      <Leaf x={80} y={40} r={40} s={0.6} fill={a.leaf} />
      <Leaf x={60} y={40} r={0} s={0.6} fill={shade(a.leaf, 0.15)} />
      <Leaf x={60} y={80} r={-75} s={0.6} fill={a.leaf} />
      {[
        [46, 52, 18],
        [70, 48, -14],
        [58, 64, 6],
      ].map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path d="M0 0 C 6 2, 6 18, 2 34 C 0 38, -2 36, -2 32 C -3 18, -5 6, 0 0Z" fill={i === 2 ? shade(a.color, 0.1) : a.color} />
          <path d="M-1 1 l2 -5" stroke={a.leaf} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ))}
    </g>
  ),
  long: (a) => (
    <g>
      <Ground />
      <Leaf x={60} y={62} r={-60} s={0.95} fill={a.leaf} />
      <Leaf x={60} y={62} r={55} s={0.95} fill={shade(a.leaf, 0.12)} />
      <g transform="translate(48 50) rotate(12)">
        <path d="M0 0 C 12 0, 14 20, 13 34 C 12 50, -8 52, -9 36 C -10 22, -10 2, 0 0Z" fill={a.color} />
        <path d="M-6 6 C -2 -2, 6 -2, 10 6 L 6 2 L 2 8 L -2 2 Z" fill={a.leaf} />
        <ellipse cx="-3" cy="22" rx="2.5" ry="8" fill="#fff" opacity="0.25" />
      </g>
      <g transform="translate(78 56) rotate(-10) scale(0.8)">
        <path d="M0 0 C 12 0, 14 20, 13 34 C 12 50, -8 52, -9 36 C -10 22, -10 2, 0 0Z" fill={shade(a.color, 0.12)} />
        <path d="M-6 6 C -2 -2, 6 -2, 10 6 L 6 2 L 2 8 L -2 2 Z" fill={a.leaf} />
      </g>
    </g>
  ),
  vine: (a) => (
    <g>
      <Ground />
      <path d="M30 104 L36 20 M90 104 L84 20 M33 50 L87 50 M34 34 L86 34" stroke="#8B6848" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
      <path d="M60 104 C 40 86, 80 74, 56 58 S 70 30, 58 22" stroke={shade(a.leaf, -0.2)} strokeWidth="2.5" fill="none" />
      {[
        [50, 82, -60],
        [70, 70, 50],
        [54, 52, -50],
        [66, 36, 40],
      ].map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path d="M0 0 C -12 -6, -14 -20, -4 -22 C 0 -22, 0 -18, 0 -16 C 0 -18, 0 -22, 4 -22 C 14 -20, 12 -6, 0 0Z" fill={i % 2 ? a.leaf : shade(a.leaf, 0.12)} />
        </g>
      ))}
      <rect x="64" y="52" width="9" height="34" rx="4.5" fill={a.color} />
      <rect x="44" y="60" width="8" height="28" rx="4" fill={shade(a.color, -0.12)} />
      <circle cx="66.5" cy="58" r="1.4" fill="#fff" opacity="0.5" />
    </g>
  ),
  root: (a) => (
    <g>
      <SoilCut />
      {[-40, -15, 10, 35].map((r, i) => (
        <Leaf key={i} x={60} y={72} r={r} s={i % 2 ? 1 : 1.15} fill={i % 2 ? shade(a.leaf, 0.12) : a.leaf} />
      ))}
      <path d="M60 74 C 74 76, 78 86, 70 96 C 64 104, 56 104, 50 96 C 42 86, 46 76, 60 74Z" fill={a.color} />
      <path d="M44 84 C 36 86, 30 92, 34 98 C 38 102, 46 98, 48 92Z" fill={shade(a.color, -0.1)} />
      <path d="M76 82 C 86 84, 92 92, 86 98 C 82 101, 76 96, 74 90Z" fill={shade(a.color, 0.08)} />
      <path d="M54 82 q4 2 8 0 M52 90 q5 2 10 0" stroke={shade(a.color, -0.3)} strokeWidth="1.2" fill="none" opacity="0.6" />
    </g>
  ),
  bulb: (a) => (
    <g>
      <Ground />
      {[-12, -4, 4, 12].map((dx, i) => (
        <path key={i} d={`M${60 + dx / 4} 66 Q ${60 + dx} 40 ${60 + dx * 2.2} ${16 + i * 3}`} stroke={i % 2 ? a.leaf : shade(a.leaf, 0.15)} strokeWidth="5" strokeLinecap="round" fill="none" />
      ))}
      <path d="M60 62 C 82 66, 88 92, 70 100 C 64 103, 56 103, 50 100 C 32 92, 38 66, 60 62Z" fill={a.color} stroke={shade(a.color, -0.2)} strokeWidth="1" />
      <path d="M60 64 C 52 74, 52 92, 58 101 M60 64 C 68 74, 68 92, 62 101" stroke={shade(a.color, -0.25)} strokeWidth="1.3" fill="none" opacity="0.6" />
      <path d="M54 102 l-3 4 m9 -4 v5 m6 -5 l3 4" stroke="#8B6848" strokeWidth="1.5" strokeLinecap="round" />
    </g>
  ),
  tree: (a) => (
    <g>
      <Ground />
      <path d="M57 104 L56 64 Q60 58 64 64 L63 104Z" fill="#8B6848" />
      <path d="M60 74 L44 60 M60 70 L76 58" stroke="#8B6848" strokeWidth="3" strokeLinecap="round" />
      <circle cx="60" cy="44" r="26" fill={a.leaf} />
      <circle cx="40" cy="54" r="16" fill={shade(a.leaf, 0.1)} />
      <circle cx="80" cy="52" r="17" fill={shade(a.leaf, -0.06)} />
      <circle cx="58" cy="30" r="14" fill={shade(a.leaf, 0.14)} />
      {[
        [48, 56],
        [70, 62],
        [62, 46],
        [80, 46],
        [38, 46],
      ].map(([x, y], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y} rx="5.5" ry="7" fill={i % 2 ? shade(a.color, -0.08) : a.color} />
          <circle cx={x - 2} cy={y - 2} r="1.6" fill="#fff" opacity="0.4" />
        </g>
      ))}
    </g>
  ),
  banana: (a) => (
    <g>
      <Ground />
      <path d="M56 104 L57 50 L63 50 L64 104Z" fill={shade(a.leaf, -0.2)} />
      <path d="M60 52 C 40 40, 22 44, 12 58 C 30 52, 44 52, 60 56Z" fill={a.leaf} />
      <path d="M60 50 C 78 36, 98 40, 108 54 C 92 48, 76 50, 60 54Z" fill={shade(a.leaf, 0.12)} />
      <path d="M60 50 C 56 30, 62 16, 74 10 C 68 24, 66 38, 62 50Z" fill={shade(a.leaf, 0.05)} />
      <path d="M60 50 C 50 34, 40 26, 28 26 C 40 34, 48 42, 58 52Z" fill={shade(a.leaf, -0.05)} />
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((i) => (
          <path
            key={`${row}-${i}`}
            transform={`translate(${52 + i * 6} ${62 + row * 9}) rotate(${-20 + i * 10})`}
            d="M0 0 C 6 -2, 12 2, 14 10 C 10 6, 4 4, 0 4Z"
            fill={(row + i) % 2 ? a.color : shade(a.color, -0.08)}
          />
        )),
      )}
      <path d="M62 58 L62 92" stroke={shade(a.leaf, -0.3)} strokeWidth="2" />
      <ellipse cx="62" cy="96" rx="4" ry="6" fill="#7B2D4E" />
    </g>
  ),
  grain: (a) => (
    <g>
      <Ground />
      {[-16, -6, 4, 14].map((dx, i) => (
        <g key={i}>
          <path d={`M${60 + dx / 2} 104 Q ${60 + dx} 60 ${60 + dx * 1.3} 30`} stroke={a.leaf} strokeWidth="2.5" fill="none" />
          <path d={`M${60 + dx / 2} 104 Q ${60 + dx - 18} 80 ${60 + dx - 26} 70`} stroke={shade(a.leaf, 0.12)} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d={`M${60 + dx * 1.3} 30 Q ${60 + dx * 1.3 + 14} 34 ${60 + dx * 1.3 + 16} 56`} stroke={shade(a.color, -0.2)} strokeWidth="1.5" fill="none" />
          {[0, 1, 2, 3, 4].map((k) => (
            <ellipse key={k} cx={60 + dx * 1.3 + 4 + k * 2.6} cy={32 + k * 5} rx="2.4" ry="3.6" fill={k % 2 ? a.color : shade(a.color, 0.1)} />
          ))}
        </g>
      ))}
    </g>
  ),
  corn: (a) => (
    <g>
      <Ground />
      <path d="M60 104 L60 16" stroke={a.leaf} strokeWidth="5" strokeLinecap="round" />
      <path d="M60 86 C 40 76, 30 70, 18 74 M60 70 C 80 58, 92 58, 104 64 M60 52 C 42 42, 34 36, 26 38 M60 36 C 74 28, 82 26, 90 30" stroke={shade(a.leaf, 0.1)} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M60 18 l-6 -8 m6 8 l6 -8 m-6 8 v-10" stroke={shade(a.color, -0.2)} strokeWidth="2" strokeLinecap="round" />
      <g transform="translate(66 60) rotate(18)">
        <ellipse cx="0" cy="0" rx="8" ry="18" fill={a.color} />
        {[-12, -6, 0, 6, 12].map((y) => (
          <path key={y} d={`M-7 ${y} H7`} stroke={shade(a.color, -0.2)} strokeWidth="1" opacity="0.5" />
        ))}
        <path d="M-9 4 C -12 14, -6 22, 0 20 C -6 14, -6 8, -9 4Z M9 4 C 12 14, 6 22, 0 20 C 6 14, 6 8, 9 4Z" fill={a.leaf} />
        <path d="M0 -18 C 2 -24, 6 -26, 8 -28" stroke="#A0714B" strokeWidth="1.5" fill="none" />
      </g>
    </g>
  ),
  flower: (a) => (
    <g>
      <Ground />
      <path d="M60 104 C 58 80, 62 66, 60 50" stroke={shade(a.leaf, -0.2)} strokeWidth="3" fill="none" />
      <Leaf x={60} y={88} r={-60} s={0.7} fill={a.leaf} />
      <Leaf x={60} y={78} r={55} s={0.7} fill={shade(a.leaf, 0.12)} />
      <g transform="translate(60 40)">
        {Array.from({ length: 10 }).map((_, i) => (
          <ellipse key={i} cx="0" cy="-13" rx="6" ry="12" transform={`rotate(${i * 36})`} fill={i % 2 ? a.color : shade(a.color, -0.06)} stroke={shade(a.color, -0.18)} strokeWidth="0.8" />
        ))}
        <circle r="8" fill={a.color === '#FFFFFF' ? '#F2D16B' : shade(a.color, -0.45)} />
        <circle r="3" cx="-2" cy="-2" fill="#fff" opacity="0.25" />
      </g>
    </g>
  ),
  mushroom: (a) => (
    <g>
      <rect x="30" y="64" width="60" height="42" rx="12" fill="#F4ECDD" stroke="#D9CBB2" />
      <path d="M30 76 H90" stroke="#D9CBB2" strokeWidth="1.5" />
      {[
        [44, 64, -25, 1],
        [62, 58, 0, 1.2],
        [80, 64, 25, 1],
        [54, 46, -12, 0.85],
        [72, 46, 14, 0.85],
      ].map(([x, y, r, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
          <path d="M-2 0 L-2 10 L2 10 L2 0Z" fill="#EFE6D6" />
          <path d="M-16 0 C -14 -12, 14 -12, 16 0 C 8 4, -8 4, -16 0Z" fill={i % 2 ? a.color : shade(a.color, -0.06)} />
          <path d="M-10 -1 L-6 -6 M0 -1 L0 -7 M10 -1 L6 -6" stroke={shade(a.color, -0.22)} strokeWidth="0.8" />
        </g>
      ))}
    </g>
  ),
  succulent: (a) => (
    <g>
      <Ground />
      {[-62, -40, -18, 0, 18, 40, 62].map((r, i) => (
        <g key={i} transform={`translate(60 100) rotate(${r})`}>
          <path d="M-6 0 C -6 -20, -2 -40, 0 -52 C 2 -40, 6 -20, 6 0Z" fill={i % 2 ? a.leaf : a.color} />
          <path d="M-5 -10 l-2 -1 M-4 -24 l-2 -1 M5 -16 l2 -1 M4 -30 l2 -1" stroke="#fff" strokeWidth="1" opacity="0.6" />
        </g>
      ))}
    </g>
  ),
};

function CropArtImpl({ art, className, rounded = true, label }: { art: Art; className?: string; rounded?: boolean; label?: string }) {
  const id = useId().replace(/:/g, '');
  const kind = draw[art.kind] ? art.kind : 'leafy';
  return (
    <svg viewBox="0 0 120 120" className={className} role="img" aria-label={label ?? 'Crop illustration'} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`bg${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={art.bg[0]} />
          <stop offset="1" stopColor={art.bg[1]} />
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx={rounded ? 22 : 0} fill={`url(#bg${id})`} />
      <circle cx="92" cy="26" r="16" fill="#fff" opacity="0.35" />
      {draw[kind](art)}
    </svg>
  );
}

export const CropArt = memo(CropArtImpl);

export const DEFAULT_ART: Art = { kind: 'leafy', color: '#72B85A', leaf: '#72B85A', bg: ['#EAF5E8', '#F8F7EF'] };
