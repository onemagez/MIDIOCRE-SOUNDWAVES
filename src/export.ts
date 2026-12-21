import { Midi } from "@tonejs/midi";
import { names, pitch, type Song } from "./music";
export function encode(s: Song, only = -1) {
  const midi = new Midi(),
    unit = midi.header.ppq / 4;
  midi.header.setTempo(s.bpm);
  midi.header.timeSignatures = [{ ticks: 0, timeSignature: [4, 4] }];
  s.layers.forEach((l, i) => {
    if (only !== -1 && only !== i) return;
    const track = midi.addTrack();
    track.name = names[i];
    track.channel = i;
    track.instrument.number = [
      [38, 33, 39, 89, 4, 10],
      [80, 81, 82, 14, 92, 79],
    ][i][l.sound];
    track.addCC({ number: 7, ticks: 0, value: l.volume / 100 });
    l.notes.forEach((n) =>
      track.addNote({
        midi: pitch(s, i, n.p),
        ticks: n.t * unit,
        durationTicks: n.d * unit,
        velocity: n.v / 127,
      }),
    );
    track.addCC({ number: 123, ticks: s.bars * 16 * unit, value: 0 });
  });
  return new Uint8Array(midi.toArray());
}
export function save(s: Song, i = -1) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([encode(s, i)], { type: "audio/midi" }),
  );
  a.download = `MIDIOCRE-${names[i] || "Full"}-${s.seed}.mid`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
