import { useEffect, useRef, useState, type RefObject } from "react";
import {
  Play,
  Square,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Shuffle,
  Download,
  SlidersHorizontal,
  Dices,
  AudioLines,
  ChartNoAxesColumn,
  Mountain,
  Music2,
  X,
} from "lucide-react";
import {
  generate,
  initial,
  keys,
  styles,
  resize,
  type Song,
  type Layer,
} from "./music";
import { LayerCard, PresetSelector } from "./Layer";
import { MidiGrid } from "./Grid";
import { save } from "./export";
import { AudioEngine } from "./audio";
import "@fontsource-variable/inter/index.css";
const tones = [...keys.map((k) => k + " min"), ...keys.map((k) => k + " maj")];
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
function useTakeHistory() {
  const [takes, store] = useState(() => [initial()]),
    [index, go] = useState(0);
  function set(s: Song) {
    store((prev) => prev.map((t, j) => (index === j ? s : t)));
  }
  function add(s: Song) {
    store([...takes, s]);
    go(takes.length);
  }
  return { s: takes[index], index, count: takes.length, go, set, add };
}
type History = ReturnType<typeof useTakeHistory>;
function TransportControls({
  playing,
  toggle,
  random,
  h,
}: {
  playing: boolean;
  toggle: () => void;
  random: () => void;
  h: History;
}) {
  const frozen = h.s.layers.every((l) => l.locked);
  return (
    <div className="transport">
      <button
        className={"play " + (playing ? "playing" : "")}
        onClick={toggle}
        title={playing ? "Stop" : "Play"}
      >
        {playing ? (
          <Square fill="currentColor" />
        ) : (
          <Play fill="currentColor" />
        )}
      </button>
      <div className="history">
        <button
          title="Previous Take"
          disabled={!h.index}
          onClick={() => h.go(h.index - 1)}
        >
          <ChevronLeft />
        </button>
        <b key={h.index}>Take {String(h.index + 1).padStart(2, "0")}</b>
        <button
          title="Next Take"
          disabled={h.index === h.count - 1}
          onClick={() => h.go(h.index + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <button
        disabled={frozen}
        title={frozen ? "Unlock a layer to generate" : "Generate new Take"}
        className="accent random"
        onClick={random}
      >
        <Shuffle />
        Random
      </button>
    </div>
  );
}
function Header({
  h,
  playing,
  toggle,
  random,
}: {
  h: History;
  playing: boolean;
  toggle: () => void;
  random: () => void;
}) {
  const { s, set } = h;
  return (
    <header>
      <div className="brand" title="Procedural MIDI Generator">
        <div className="logo">
          {[14, 27, 39, 23, 33, 15].map((n) => (
            <i key={n} style={{ height: n }} />
          ))}
        </div>
        <div>
          MIDIOCRE<small>SOUNDWAVES</small>
        </div>
      </div>
      <TransportControls {...{ h, playing, toggle, random }} />
      <div className="config">
        <PresetSelector
          label="Key"
          options={tones}
          value={s.key + (s.major ? 12 : 0)}
          onChange={(v) => set({ ...s, key: v % 12, major: v >= 12 })}
        />
        <PresetSelector
          label="Bars"
          options={["4 Bars", "8 Bars", "16 Bars"]}
          value={[4, 8, 16].indexOf(s.bars)}
          onChange={(v) => set(resize(s, [4, 8, 16][v]))}
        />
      </div>
    </header>
  );
}
function GeneratorSettings({
  s,
  apply,
}: {
  s: Song;
  apply: (seed: number) => void;
}) {
  const [seed, write] = useState(String(s.seed));
  return (
    <form
      className="popup settings"
      onSubmit={(e) => {
        e.preventDefault();
        apply(Number(seed));
      }}
    >
      <strong>Generation seed</strong>
      <div>
        <input
          aria-label="Seed"
          type="number"
          required
          min="0"
          max="4294967295"
          value={seed}
          onChange={(e) => write(e.target.value)}
        />
        <button
          title="Randomize seed"
          type="button"
          onClick={() => write(String(randomSeed()))}
        >
          <Dices />
        </button>
      </div>
      <button className="accent" disabled={s.layers.every((l) => l.locked)}>
        Generate Take
      </button>
      <p>
        Click to add a note. Drag to move, drag its right edge to resize.
        Right-click to delete.
      </p>
    </form>
  );
}
function Scope({
  s,
  head,
  playing,
  engine,
}: {
  s: Song;
  head: RefObject<HTMLDivElement | null>;
  playing: boolean;
  engine: AudioEngine;
}) {
  const bar = useRef<HTMLDivElement>(null),
    time = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0;
    function draw() {
      const pos = playing ? engine.position() : 0,
        percent = (pos / (16 * s.bars)) * 100,
        sec = (pos * 15) / s.bpm;
      if (head.current) {
        head.current.style.left = percent + "%";
        head.current.style.display = playing ? "block" : "none";
      }
      if (bar.current) bar.current.style.setProperty("--pos", percent + "%");
      if (time.current)
        time.current.textContent = [
          Math.floor(sec / 60),
          Math.floor(sec % 60),
          Math.floor((sec * 100) % 100),
        ]
          .map((k) => String(k).padStart(2, "0"))
          .join(":");
      if (playing) frame = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(frame);
  }, [playing, engine, head, s]);
  return (
    <div className="scope">
      <span ref={time} />
      <div className="wavebar" ref={bar}>
        {Array.from({ length: 160 }, (_, j) => {
          const t = (j * s.bars) / 10;
          const amp = s.layers.reduce(
            (a, l) =>
              a +
              (l.mute
                ? 0
                : (l.notes.reduce(
                    (v, n) =>
                      t >= n.t && t < n.t + n.d
                        ? Math.max(v, n.v / (1 + (t - n.t) * 0.45))
                        : v,
                    0,
                  ) *
                    l.volume) /
                  100),
            0,
          );
          return (
            <i
              key={j}
              style={{
                background: `linear-gradient(90deg,#ffab91 calc(var(--pos) * 160 - ${j * 100}%),#928fa6 0)`,
                height: Math.min(
                  29,
                  2 + amp * (0.07 + 0.12 * Math.sin(j * 23) ** 2),
                ),
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
export default function App() {
  const h = useTakeHistory(),
    { s, set, add } = h,
    [playing, play] = useState(false),
    [land, view] = useState(false),
    [menu, open] = useState(""),
    [engine] = useState(() => new AudioEngine()),
    head = useRef<HTMLDivElement>(null);
  const toggle = () => {
    if (playing) engine.stop();
    else engine.play(s);
    play(!playing);
  };
  function random(seed = randomSeed()) {
    if (!s.layers.every((l) => l.locked)) add(generate({ ...s, seed }));
    open("");
  }
  function update(i: number, patch: Partial<Layer>) {
    const next = {
      ...s,
      layers: s.layers.map((l, j) => (i === j ? { ...l, ...patch } : l)),
    };
    if (patch.pattern !== undefined) {
      next.layers[i].locked = false;
      const result = generate(next, i);
      result.layers[i].locked = s.layers[i].locked;
      set(result);
    } else set(next);
  }
  const previous = useRef(s);
  useEffect(() => {
    const old = previous.current;
    previous.current = s;
    if (!playing) return;
    if (
      old.key !== s.key ||
      old.major !== s.major ||
      old.bpm !== s.bpm ||
      old.bars !== s.bars ||
      old.seed !== s.seed ||
      old.layers.some(
        (l, j) =>
          l.notes !== s.layers[j].notes || l.sound !== s.layers[j].sound,
      )
    )
      engine.play(s, old.seed === s.seed ? engine.position() : 0);
    else engine.mix(s);
  }, [s, playing, engine]);
  useEffect(() => () => engine.dispose(), [engine]);
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (e.key === "Escape") open("");
      if (
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target as HTMLElement).matches("input,select")
      )
        return;
      if (e.code === "Space") {
        e.preventDefault();
        toggle();
      }
      if (e.code === "KeyR") random();
    }
    function outside(e: PointerEvent) {
      if (!(e.target as HTMLElement).closest(".menu")) open("");
    }
    window.addEventListener("keydown", keyboard);
    window.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("keydown", keyboard);
      window.removeEventListener("pointerdown", outside);
    };
  });
  return (
    <main>
      <article>
        <Header {...{ h, playing, toggle, random: () => random() }} />
        <div className="inner">
          <div className="refs">
            <b>Refs</b>
            <PresetSelector
              label="Refs"
              cls="styleSelect"
              options={styles}
              value={s.style}
              onChange={(style) => set(generate({ ...s, style }))}
            >
              <Music2 />
            </PresetSelector>
            <div className="menu">
              <button
                className="seed"
                aria-expanded={menu === "settings"}
                title="Generator settings"
                onClick={() => open(menu === "settings" ? "" : "settings")}
              >
                {menu === "settings" ? <X /> : <SlidersHorizontal />}Settings
              </button>
              {menu === "settings" && (
                <GeneratorSettings s={s} apply={random} key={s.seed} />
              )}
            </div>
          </div>
          <div className="layers">
            {[0, 1].map((i) => (
              <LayerCard
                key={i}
                s={s}
                i={i}
                update={(patch) => update(i, patch)}
              />
            ))}
          </div>
          <MidiGrid
            s={s}
            land={land}
            head={head}
            revision={`${h.index}-${s.style}-${s.bars}-`}
            change={(i, notes) => update(i, { notes })}
            tempo={(bpm) => set({ ...s, bpm })}
          />
          <footer>
            <div className="menu save">
              <button onClick={() => save(s)}>
                <Download />
                Save MIDI
              </button>
              <button
                title="Export options"
                aria-expanded={menu === "save"}
                onClick={() => open(menu === "save" ? "" : "save")}
              >
                <ChevronDown />
              </button>
              {menu === "save" && (
                <div className="popup exports">
                  {[
                    "Export Full MIDI",
                    "Export Foundation Only",
                    "Export Topline Only",
                  ].map((v, j) => (
                    <button
                      key={j}
                      onClick={() => {
                        save(s, j - 1);
                        open("");
                      }}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Scope {...{ s, engine, playing, head }} />
            <div className="subtitle">
              <AudioLines />
              Procedural MIDI Generator
            </div>
          </footer>
        </div>
      </article>
      <div className="below">
        <div className="tips">
          <kbd>Space</kbd> Play / Stop <kbd>R</kbd> Generate new Take{" "}
          <kbd>Save MIDI</kbd> Export composition
        </div>
        <div className="views">
          {["Original", "Note Landscape"].map((v, i) => (
            <button
              key={v}
              aria-pressed={land === !!i}
              onClick={() => view(!!i)}
            >
              {i ? <Mountain /> : <ChartNoAxesColumn />}
              {v}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
