import { pitch, type Song, type Note } from "./music";
type Voice = [OscillatorType, number, number, number, number, number, number];
// waveform, cutoff, attack, decay, sustain, release, overtone ratio
const voices: Voice[][] = [
  [
    ["triangle", 550, 0.012, 0.14, 0.74, 0.09, 2],
    ["sine", 320, 0.023, 0.19, 0.82, 0.14, 3],
    ["sawtooth", 1350, 0.005, 0.18, 0.32, 0.07, 2],
    ["sawtooth", 900, 0.19, 0.35, 0.65, 0.55, 1.005],
    ["triangle", 1450, 0.03, 0.3, 0.38, 0.27, 2],
    ["square", 1500, 0.009, 0.13, 0.16, 0.19, 3],
  ],
  [
    ["triangle", 3200, 0.006, 0.16, 0.16, 0.2, 2],
    ["square", 1600, 0.025, 0.2, 0.4, 0.13, 1.005],
    ["sawtooth", 2350, 0.018, 0.25, 0.54, 0.17, 2],
    ["sine", 6200, 0.004, 0.32, 0.14, 0.48, 2.76],
    ["triangle", 1650, 0.09, 0.28, 0.5, 0.47, 1.009],
    ["sine", 2100, 0.025, 0.13, 0.51, 0.12, 3],
  ],
];
export class AudioEngine {
  ctx?: AudioContext;
  buses: GainNode[] = [];
  sources = new Set<OscillatorNode>();
  timer?: number;
  start = 0;
  step = 0;
  length = 1;
  next = 0;
  position() {
    return this.ctx && this.step
      ? Math.max(0, (this.ctx.currentTime - this.start) / this.step) %
          this.length
      : 0;
  }
  mix(s: Song) {
    this.buses.forEach((bus, i) =>
      bus.gain.setTargetAtTime(
        s.layers[i].mute ? 0 : s.layers[i].volume / 100,
        this.ctx!.currentTime,
        0.013,
      ),
    );
  }
  play(s: Song, offset = 0) {
    this.stop();
    const c = (this.ctx ??= new AudioContext());
    void c.resume();
    this.buses = s.layers.map(() => {
      const bus = c.createGain();
      bus.connect(c.destination);
      bus.gain.value = 0;
      return bus;
    });
    this.mix(s);
    this.step = 15 / s.bpm;
    this.length = s.bars * 16;
    this.next = Math.floor(offset % this.length);
    this.start = c.currentTime + 0.025 - this.next * this.step;
    const schedule = () => {
      while (this.start + this.next * this.step < c.currentTime + 0.15) {
        const t = this.start + this.next * this.step,
          pos = this.next % this.length;
        if (t >= c.currentTime - 0.02)
          s.layers.forEach((l, i) =>
            l.notes.forEach((n) => {
              if (
                n.t === pos ||
                (t ===
                  this.start + Math.floor(offset % this.length) * this.step &&
                  n.t < pos &&
                  n.t + n.d > pos)
              )
                this.note(s, n, i, t, (n.d + n.t - pos) * this.step);
            }),
          );
        this.next++;
      }
    };
    schedule();
    this.timer = window.setInterval(schedule, 30);
  }
  note(s: Song, n: Note, i: number, t: number, d: number) {
    const c = this.ctx!,
      [wave, cut, a, dec, sus, rel, ratio] = voices[i][s.layers[i].sound],
      freq = 440 * 2 ** ((pitch(s, i, n.p) - 69) / 12);
    const filter = c.createBiquadFilter(),
      amp = c.createGain(),
      peak = (((i ? 0.17 : 0.3) * n.v) / 127) * (wave === "square" ? 0.6 : 1);
    filter.frequency.setValueAtTime(cut, t);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(cut * 0.36, freq),
      t + dec,
    );
    const attack = Math.min(a, d * 0.65),
      end = t + d + rel;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(peak, t + attack);
    amp.gain.exponentialRampToValueAtTime(
      peak * sus,
      t + Math.min(d, attack + dec),
    );
    amp.gain.setValueAtTime(peak * sus, t + d);
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
    filter.connect(amp).connect(this.buses[i]);
    [1, ratio].forEach((r, j) => {
      const osc = c.createOscillator(),
        level = c.createGain();
      osc.type = j ? "sine" : wave;
      osc.frequency.value = freq * r;
      level.gain.value = j ? 0.26 : 1;
      osc.connect(level).connect(filter);
      this.sources.add(osc);
      osc.onended = () => {
        this.sources.delete(osc);
        osc.disconnect();
        level.disconnect();
      };
      osc.start(t);
      osc.stop(end);
    });
  }
  stop() {
    window.clearInterval(this.timer);
    this.sources.forEach((o) => o.stop());
    this.sources.clear();
    this.buses.forEach((b) => b.disconnect());
    this.buses = [];
  }
  dispose() {
    this.stop();
    void this.ctx?.close();
    this.ctx = undefined;
  }
}
