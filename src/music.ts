export const names = ["Foundation", "Topline"];
export const keys = "C C# D D# E F F# G G# A A# B".split(" ");
export const patterns = [
  [
    "Bassline",
    "Sub Bass",
    "Bass Pulse",
    "Pad",
    "Chord Progression",
    "Arpeggio",
  ],
  [
    "Lead Melody",
    "Plucked Lead",
    "Synth Melody",
    "Bell Sequence",
    "Atmospheric Lead",
    "Random Melody",
  ],
];
export const sounds = [
  [
    "Sub Pulse",
    "Velvet Bass",
    "Acid Mono",
    "Cloud Pad",
    "Warm Keys",
    "Glass Arp",
  ],
  [
    "Plucked Lead",
    "Soft Square",
    "Neon Saw",
    "Crystal Bell",
    "Air Waves",
    "Round Sine",
  ],
];
export const styles = [
  "Random Groove",
  "Shuffle",
  "Deep House",
  "Minimal",
  "Ambient",
  "Dark Synth",
  "Lo-Fi",
  "Melodic Techno",
  "Experimental",
  "Broken Beat",
  "Chill",
  "Cinematic",
];
// density, syncopation, maximum leap, gate, bass subdivisions
const profiles = [
  [0.78, 0.35, 2, 2, 1],
  [0.85, 0.75, 2, 2, 2],
  [0.72, 0.9, 2, 2, 4],
  [0.45, 0.18, 1, 1, 2],
  [0.32, 0.08, 3, 7, 1],
  [0.85, 0.25, 2, 2, 4],
  [0.58, 0.6, 2, 3, 2],
  [0.94, 0.4, 3, 2, 4],
  [0.7, 0.88, 5, 1, 3],
  [0.82, 0.8, 3, 2, 3],
  [0.55, 0.3, 2, 4, 1],
  [0.39, 0.12, 4, 6, 1],
];
export interface Note {
  t: number;
  d: number;
  p: number;
  v: number;
}
export interface Layer {
  notes: Note[];
  pattern: number;
  sound: number;
  volume: number;
  locked: boolean;
  mute: boolean;
}
export interface Song {
  layers: Layer[];
  seed: number;
  key: number;
  major: boolean;
  bars: number;
  bpm: number;
  style: number;
}
export const clamp = (n: number, a: number, b: number) =>
  Math.min(b, Math.max(a, n));
export function pitch(s: Song, i: number, p: number) {
  return (
    36 +
    i * 24 +
    s.key +
    12 * Math.floor(p / 7) +
    (s.major ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10])[
      ((p % 7) + 7) % 7
    ]
  );
}
export function generate(s: Song, only = -1): Song {
  let seed = s.seed | 0;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const pick = (a: number[]) => a[Math.floor(rand() * a.length)];
  const [density, sync, jump, gate, parts] = profiles[s.style];
  const prog = pick([0, 1, 2, 3, 4, 5]);
  const roots = [
    [0, -2, -4, -1],
    [0, -4, -2, -3],
    [0, -1, -2, -1],
    [0, -2, -1, -3],
    [0, -3, -4, -2],
    [0, -4, -1, -2],
  ][prog];
  const layers = s.layers.map((l, i) => {
    if (l.locked || (only >= 0 && only !== i)) return l;
    const notes: Note[] = [];
    const add = (t: number, d: number, p: number) =>
      notes.push({ t, d, p, v: Math.floor((t % 4 ? 77 : 94) + rand() * 22) });
    const mode = l.pattern;
    if (!i) {
      for (let b = 0; b < s.bars; b++) {
        const root = roots[b % 4],
          count = [parts, 1, 4, 1, 2, 8][mode];
        for (let j = 0; j < count; j++) {
          const start =
              Math.floor((j * 16) / count) +
              (j && mode < 3 && rand() < sync ? 1 : 0),
            t = b * 16 + start,
            d = Math.floor(((j + 1) * 16) / count) - start;
          if (mode === 3 || mode === 4) {
            for (const x of [0, 2, 4]) add(t, d, root + 7 + x);
          } else if (mode === 5) add(t, 2, root + [0, 4, 7, 9, 7, 4, 2, 4][j]);
          else if (
            count === 1 &&
            mode === 0 &&
            (b % 4 === 3 || rand() < 0.18)
          ) {
            add(t, 8, root);
            add(t + 8, 8, root + pick([2, 4, 7]));
          } else
            add(
              t,
              mode === 2 ? 2 : d,
              root + (j && rand() < 0.3 ? pick([4, 7]) : 0),
            );
        }
      }
    }
    return { ...l, notes };
  });
  if (layers[1] !== s.layers[1]) {
    seed = (s.seed ^ 0x71adc423) >>> 0;
    const { notes, pattern: m } = layers[1],
      bass = layers[0].notes;
    let last = 3;
    const motif = Array.from({ length: 16 }, () => ({
      step: Math.round((rand() - 0.5) * 2 * jump),
      hit: rand(),
      late: rand() < sync,
    }));
    for (let b = 0; b < s.bars; b++) {
      const base = b * 16,
        anchor = bass.find((n) => n.t <= base && n.t + n.d > base)?.p ?? 0;
      const root = (anchor + 70) % 7,
        hits: number[] = [];
      const accents = new Set(
        bass
          .filter((n) => n.t >= base && n.t < base + 16)
          .map((n) => n.t - base),
      );
      for (let j = 0; j < 8; j++) {
        const a = motif[(b % 2) * 8 + j];
        if (
          j &&
          0.7 * a.hit + 0.3 * rand() - (accents.has(j * 2) ? 0.16 : 0) >
            density * [1, 1.1, 1, 0.76, 0.5, 1.15][m] * (s.bpm > 175 ? 0.85 : 1)
        )
          continue;
        hits.push(j * 2 + (j && a.late ? 1 : 0));
      }
      hits.forEach((h, k) => {
        const strong = !k || h === 8 || accents.has(h);
        const step = motif[(b % 2) * 8 + Math.floor(h / 2)].step;
        let p =
          last +
          (m === 5 ? pick([-3, -1, 1, 3]) : step) +
          (rand() < 0.22 ? pick([-1, 1]) : 0);
        if (strong) {
          const options = [
            root - 7,
            root - 5,
            root - 3,
            root,
            root + 2,
            root + 4,
            root + 7,
          ].filter((x) => x >= -2 && x <= 10);
          p = options.sort((x, y) => Math.abs(p - x) - Math.abs(p - y))[0];
        }
        last = clamp(p, -3, 11);
        const d = Math.min(
          (hits[k + 1] ?? 16) - h,
          Math.max(
            1,
            gate + (m === 4 ? 4 : m === 1 ? -1 : 0) + pick([-1, 0, 0, 1]),
          ),
        );
        notes.push({
          t: base + h,
          p: last,
          d,
          v: Math.round((strong ? 98 : 73) + rand() * 22),
        });
      });
    }
  }
  return { ...s, layers };
}
export function initial() {
  return generate({
    seed: 82416,
    key: 6,
    major: false,
    bars: 8,
    bpm: 144,
    style: 0,
    layers: [76, 64].map((volume) => ({
      volume,
      pattern: 0,
      sound: 0,
      locked: false,
      mute: false,
      notes: [],
    })),
  });
}
export function resize(s: Song, bars: number) {
  return {
    ...s,
    bars,
    layers: s.layers.map((l) => ({
      ...l,
      notes: Array.from({ length: Math.ceil(bars / s.bars) }, (_, j) =>
        l.notes.map((n) => ({ ...n, t: n.t + j * s.bars * 16 })),
      )
        .flat()
        .filter((n) => n.t < bars * 16)
        .map((n) => ({ ...n, d: Math.min(n.d, bars * 16 - n.t) })),
    })),
  };
}
