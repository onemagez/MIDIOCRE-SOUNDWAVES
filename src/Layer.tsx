import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  LockKeyholeOpen,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { clamp, names, patterns, sounds, type Layer, type Song } from "./music";
export function PresetSelector({
  label,
  options,
  value,
  onChange,
  children,
  cls = "",
}: {
  label: string;
  options: string[];
  value: number;
  onChange: (n: number) => void;
  children?: ReactNode;
  cls?: string;
}) {
  return (
    <label className={"select " + cls}>
      {children}
      {options[value]}
      <ChevronDown size={15} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
      >
        {options.map((o, j) => (
          <option key={o} value={j}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
function VolumeControl({
  name,
  value,
  set,
}: {
  name: string;
  value: number;
  set: (v: number) => void;
}) {
  const start = useRef([0, 0, 0]),
    [active, show] = useState(false);
  return (
    <div
      className="volume"
      role="slider"
      aria-label={name + " volume"}
      tabIndex={0}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      title={`Volume ${value}% · Drag up or down`}
      onKeyDown={(e) => {
        if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          set(
            clamp(
              value + (["ArrowUp", "ArrowRight"].includes(e.key) ? 2 : -2),
              0,
              100,
            ),
          );
        }
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = [e.clientX, e.clientY, value];
        show(true);
      }}
      onLostPointerCapture={() => show(false)}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          const [x, y, v] = start.current;
          set(clamp(Math.round(v + y - e.clientY + e.clientX - x), 0, 100));
        }
      }}
    >
      <svg viewBox="0 0 100 100">
        {Array.from({ length: 31 }, (_, j) => (
          <path
            key={j}
            d="M50 1v3"
            transform={`rotate(${j * 9 - 135} 50 50)`}
            stroke="#736d7c"
          />
        ))}
        {["#c5c1ca", "currentColor"].map((c, j) => (
          <circle
            key={j}
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke={c}
            strokeWidth="3.3"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={`${j ? value * 0.75 : 75} 100`}
            transform="rotate(135 50 50)"
          />
        ))}
      </svg>
      <div className="dial">
        <i style={{ transform: `rotate(${value * 2.7 - 135}deg)` }} />
      </div>
      <b>{active ? value + "%" : "VOL"}</b>
    </div>
  );
}
const ridges = [
  [
    "M0 158 C110 154 130 131 191 107 S258 31 316 79 S418 143 469 99 S551 37 610 88",
    "M0 157 Q117 154 200 116 T315 94 C361 121 387 65 441 80 S526 124 610 76",
    "M0 170 C125 157 176 142 228 100 S335 154 407 117 S505 70 610 132",
    "M0 157 C108 157 150 145 200 130 S261 111 329 141 S418 121 455 119 S538 164 610 132",
    "M0 177 Q128 153 188 157 C269 162 300 111 358 126 S459 180 515 146 S584 131 610 135",
  ],
  [
    "M0 165 Q124 142 192 106 C264 68 264 109 316 66 S396 98 450 103 S542 34 610 85",
    "M0 156 Q116 158 205 120 C262 94 292 145 354 94 S422 65 469 95 S546 83 610 102",
    "M0 157 C96 168 166 133 225 94 S324 103 370 132 S454 98 506 107 S555 146 610 110",
    "M0 158 C113 162 130 131 218 132 S290 163 349 130 S427 105 494 131 S555 106 610 124",
    "M0 175 C106 170 161 127 234 149 S326 123 385 146 S465 166 513 137 S560 160 610 139",
  ],
];
function Waves({ s, i }: { s: Song; i: number }) {
  const l = s.layers[i],
    colors = i
      ? ["#ffc37d", "#ff997f", "#dc7999", "#ff765d", "#cc5268"]
      : ["#c1a6f4", "#eda9c8", "#9784de", "#b279cb", "#7453b5"];
  const lo = Math.min(...l.notes.map((n) => n.p)),
    hi = Math.max(...l.notes.map((n) => n.p));
  return (
    <svg
      className="waves"
      viewBox="0 0 600 190"
      preserveAspectRatio="none"
      style={{ opacity: l.mute ? 0.32 : 0.68 + l.volume * 0.004 }}
    >
      <defs>
        <linearGradient id={"fade" + i}>
          <stop stopColor="white" stopOpacity="0" />
          <stop offset=".33" stopColor="white" stopOpacity=".78" />
          <stop offset="1" stopColor="white" />
        </linearGradient>
        <mask id={"mask" + i}>
          <rect width="600" height="190" fill={`url(#fade${i})`} />
        </mask>
      </defs>
      <g mask={`url(#mask${i})`}>
        {ridges[i].map((d, j) => (
          <g key={j}>
            <path
              d={d + "V200H0Z"}
              fill={colors[j]}
              opacity={0.36 + j * 0.026}
            />
            {Array.from({ length: 17 }, (_, k) => (
              <path
                d={d}
                key={k}
                fill="none"
                stroke="white"
                opacity=".42"
                strokeWidth=".72"
                transform={`translate(0 ${k * 3}) skewY(${(j % 2 ? 1 : -1) * k * 0.095})`}
              />
            ))}
          </g>
        ))}
      </g>
      <g fill={i ? "#59273a" : "#33254f"}>
        {l.notes.map((n, k) => (
          <rect
            key={k}
            x={138 + (n.t * 452) / (16 * s.bars)}
            y={118 - ((n.p - lo) / (hi - lo || 1) - 0.5) * (i ? 42 : 32)}
            width={Math.max(2, (n.d * 452) / (16 * s.bars) - (i ? 2 : 5))}
            height={i ? 4 : 3.6}
            rx="1"
          />
        ))}
      </g>
    </svg>
  );
}
export function LayerCard({
  s,
  i,
  update,
}: {
  s: Song;
  i: number;
  update: (patch: Partial<Layer>) => void;
}) {
  const l = s.layers[i],
    name = names[i],
    cycle = (d: number) =>
      update({ sound: (l.sound + d + sounds[i].length) % sounds[i].length });
  return (
    <section className={"card layer" + i}>
      <Waves s={s} i={i} />
      <div className="cardHead">
        <svg className="notch" viewBox="0 0 72 48">
          <path fill="var(--body)" d="M0 0H72C52 0 45 46 26 46H0Z" />
        </svg>
        <button
          className={"led " + (l.mute ? "muted" : "")}
          title={(l.mute ? "Unmute " : "Mute ") + name}
          aria-pressed={!l.mute}
          onClick={() => update({ mute: !l.mute })}
        >
          <i />
        </button>
        <h2>{name}</h2>
        <PresetSelector
          label={name + " pattern"}
          options={patterns[i]}
          value={l.pattern}
          onChange={(pattern) => update({ pattern })}
        />
        <button
          title={(l.locked ? "Unlock " : "Lock ") + name}
          aria-pressed={l.locked}
          className={"lock " + (l.locked ? "locked" : "")}
          onClick={() => update({ locked: !l.locked })}
        >
          {l.locked ? <LockKeyhole /> : <LockKeyholeOpen />}
        </button>
      </div>
      <VolumeControl
        name={name}
        value={l.volume}
        set={(volume) => update({ volume })}
      />
      <div className="sound">
        <button title={"Previous " + name + " sound"} onClick={() => cycle(-1)}>
          <ChevronLeft />
        </button>
        <PresetSelector
          label={name + " sound"}
          value={l.sound}
          options={sounds[i]}
          onChange={(sound) => update({ sound })}
        />
        <button title={"Next " + name + " sound"} onClick={() => cycle(1)}>
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}
