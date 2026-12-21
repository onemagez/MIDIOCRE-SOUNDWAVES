import {
  useRef,
  useState,
  type MouseEvent,
  type CSSProperties,
  type RefObject,
} from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { names, keys, pitch, clamp, type Song, type Note } from "./music";
function Tempo({ bpm, set }: { bpm: number; set: (n: number) => void }) {
  const [input, write] = useState<string | null>(null);
  return (
    <div className="tempo">
      <input
        aria-label="BPM"
        inputMode="numeric"
        value={input ?? bpm}
        onChange={(e) => write(e.target.value.replace(/\D/g, "").slice(0, 3))}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={() => {
          if (input) set(clamp(+input, 40, 240));
          write(null);
        }}
      />
      <div>
        {[1, -1].map((v) => (
          <button
            key={v}
            title={v > 0 ? "Increase BPM" : "Decrease BPM"}
            onClick={() => set(clamp(bpm + v, 40, 240))}
          >
            {v > 0 ? <ChevronUp /> : <ChevronDown />}
          </button>
        ))}
      </div>
      BPM
    </div>
  );
}
function MidiTrack({
  s,
  i,
  land,
  change,
}: {
  s: Song;
  i: number;
  land: boolean;
  change: (n: Note[]) => void;
}) {
  const { notes, mute } = s.layers[i],
    len = s.bars * 16,
    ref = useRef<HTMLDivElement>(null),
    drag = useRef<{
      x: number;
      y: number;
      k: number;
      n: Note;
      resize: boolean;
    } | null>(null);
  const moved = useRef(false);
  const [tip, hover] = useState<{ x: number; y: number; k: number } | null>(
    null,
  );
  function coordinates(e: MouseEvent) {
    const b = ref.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - b.left) / b.width) * len,
      y: ((e.clientY - b.top) / b.height) * 20,
    };
  }
  function commit(n: Note, k: number) {
    change(
      [
        ...notes.filter(
          (a, j) =>
            j !== k && (a.p !== n.p || a.t + a.d <= n.t || a.t >= n.t + n.d),
        ),
        n,
      ].sort((a, b) => a.t - b.t),
    );
  }
  function remove(k: number) {
    hover(null);
    change(notes.filter((_, j) => j !== k));
  }
  const n = tip && notes[tip.k],
    mid = n ? pitch(s, i, n.p) : 0;
  return (
    <div
      className={"lane layer" + i}
      ref={ref}
      style={{ opacity: mute ? 0.38 : 1 }}
      onPointerDownCapture={() => {
        moved.current = false;
      }}
      onClick={(e) => {
        if (moved.current) {
          moved.current = false;
          return;
        }
        if (e.button !== 0 || e.target !== e.currentTarget) return;
        const { x, y } = coordinates(e);
        commit(
          {
            t: clamp(Math.floor(x), 0, len - 1),
            p: clamp(13 - Math.floor(y), -6, 13),
            d: 1,
            v: 95,
          },
          -1,
        );
      }}
      onPointerMove={(e) => {
        const a = drag.current;
        if (!a) return;
        const { x, y } = coordinates(e),
          dx = Math.round(x - a.x),
          dy = Math.round(y - a.y);
        const next = a.resize
          ? { ...a.n, d: clamp(a.n.d + dx, 1, len - a.n.t) }
          : {
              ...a.n,
              t: clamp(a.n.t + dx, 0, len - a.n.d),
              p: clamp(a.n.p - dy, -6, 13),
            };
        if (JSON.stringify(next) !== JSON.stringify(notes[a.k]))
          change(notes.map((v, k) => (a.k === k ? next : v)));
      }}
      onLostPointerCapture={() => {
        const a = drag.current;
        drag.current = null;
        if (a && notes[a.k]) commit(notes[a.k], a.k);
      }}
    >
      {land && (
        <svg
          className="land"
          viewBox={`0 0 ${len} 100`}
          preserveAspectRatio="none"
        >
          {notes.map((a, k) => (
            <path
              key={k}
              fill="currentColor"
              opacity=".63"
              d={`M${a.t - 2} 100 Q${a.t} ${5 * (13 - a.p)} ${a.t + a.d / 2} ${5 * (13 - a.p)} T${a.t + a.d + 2} 100Z`}
            />
          ))}
        </svg>
      )}
      {notes.map((a, k) => (
        <div
          className="note"
          key={k}
          style={{
            left: (a.t / len) * 100 + "%",
            width: `calc(${(a.d / len) * 100}% - 1.5px)`,
            top: (13 - a.p) * 5 + "%",
            opacity: 0.76 + a.v / 500,
            borderRadius: land ? "50%" : undefined,
          }}
          onPointerMove={(e) => {
            if (!drag.current && e.pointerType === "mouse")
              hover({ x: e.clientX, y: e.clientY, k });
          }}
          onPointerLeave={() => hover(null)}
          onPointerDown={(e) => {
            e.stopPropagation();
            moved.current = true;
            if (e.button !== 0) return;
            hover(null);
            const b = e.currentTarget.getBoundingClientRect();
            drag.current = {
              ...coordinates(e),
              n: a,
              k,
              resize:
                e.clientX > b.right - Math.min(6, b.width * 0.38) || e.shiftKey,
            };
            ref.current!.setPointerCapture(e.pointerId);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            remove(k);
          }}
        >
          <i />
        </div>
      ))}
      {tip && n && (
        <aside
          className="tip"
          style={{
            top: tip.y - 85,
            left: clamp(tip.x - 75, 3, window.innerWidth - 185),
          }}
        >
          <strong>
            {keys[mid % 12]}
            {Math.floor(mid / 12) - 1} · MIDI {mid}
          </strong>
          <br />
          Start {n.t / 4 + 1} · Length {n.d / 4} beats
          <br />
          Velocity {n.v}
        </aside>
      )}
    </div>
  );
}
export function MidiGrid({
  s,
  land,
  change,
  tempo,
  head,
  revision,
}: {
  s: Song;
  land: boolean;
  change: (i: number, n: Note[]) => void;
  tempo: (b: number) => void;
  head: RefObject<HTMLDivElement | null>;
  revision: string;
}) {
  return (
    <div className="gridScroll">
      <div
        className="roll"
        style={
          {
            "--bar": 100 / s.bars + "%",
            minWidth: Math.max(680, s.bars * 66 + 158),
          } as CSSProperties
        }
      >
        <div className="labels">
          <Tempo bpm={s.bpm} set={tempo} />
          {[1, 0].map((i) => (
            <div key={i} className={"trackName layer" + i}>
              <i />
              {names[i]}
            </div>
          ))}
        </div>
        <div className="timeline">
          <div className="ruler">
            {Array.from({ length: s.bars }, (_, j) => (
              <span key={j}>{j + 1}</span>
            ))}
          </div>
          {[1, 0].map((i) => (
            <MidiTrack
              key={revision + i}
              s={s}
              i={i}
              land={land}
              change={(n) => change(i, n)}
            />
          ))}
          <div className="head" ref={head} />
        </div>
      </div>
    </div>
  );
}
