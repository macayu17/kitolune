import { describe, expect, it } from 'vitest';
import {
  binaural,
  dtmf,
  duration,
  encodeWav,
  fade,
  gain,
  join,
  noise,
  normalize,
  peak,
  removeSilence,
  reverse,
  speed,
  stats,
  sweep,
  tone,
  toMono,
  trim,
  type Clip,
} from './audio-dsp';

const clip = (values: number[], rate = 10): Clip => ({
  sampleRate: rate,
  channels: [Float32Array.from(values)],
});

describe('audio processing', () => {
  it('trims, reverses and joins sample-exactly', () => {
    const base = clip([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]);
    expect([...trim(base, 0.2, 0.5).channels[0]!].map((v) => +v.toFixed(1))).toEqual([
      0.2, 0.3, 0.4,
    ]);
    expect(reverse(base).channels[0]![0]).toBeCloseTo(0.9);
    expect(duration(join([base, base]))).toBe(2);
    expect(() => trim(base, 0.5, 0.2)).toThrow();
  });

  it('changes level in decibels and normalizes to the target peak', () => {
    expect(peak(gain(clip([0.5]), -6.0206))).toBeCloseTo(0.25, 3);
    expect(peak(normalize(clip([0.1, -0.2]), 0))).toBeCloseTo(1, 3);
    expect(() => normalize(clip([0, 0]))).toThrow();
  });

  it('fades to silence at both ends and mixes to mono', () => {
    const faded = fade(clip(Array(10).fill(1)), 0.5, 0.5).channels[0]!;
    expect(faded[0]).toBe(0);
    expect(faded[9]).toBe(0);
    const stereo: Clip = {
      sampleRate: 10,
      channels: [Float32Array.of(1, 0), Float32Array.of(0, 1)],
    };
    expect([...toMono(stereo).channels[0]!]).toEqual([0.5, 0.5]);
  });

  it('halves the length at double speed', () => {
    expect(speed(clip(Array(100).fill(0.1)), 2).channels[0]!.length).toBe(50);
  });

  it('drops long silences and keeps short pauses', () => {
    const rate = 1000;
    const loudPart = Array(200).fill(0.5);
    const shortGap = Array(100).fill(0);
    const longGap = Array(2000).fill(0);
    const input = clip([...loudPart, ...shortGap, ...loudPart, ...longGap, ...loudPart], rate);
    const out = duration(removeSilence(input, -40, 0.5));
    expect(out).toBeGreaterThan(0.7);
    expect(out).toBeLessThan(0.75);
  });

  it('reports levels and generates tones', () => {
    const sine = tone(1000, 1, 0.5);
    expect(peak(sine)).toBeCloseTo(0.5, 2);
    expect(stats(sine).find(([label]) => label === 'Peak level')![1]).toBe('-6.0 dBFS');
    expect(binaural(200, 10, 1).channels).toHaveLength(2);
    expect(duration(dtmf('123'))).toBeCloseTo(0.78, 2);
    expect(() => dtmf('12x')).toThrow();
    expect(duration(sweep(100, 1000, 2))).toBe(2);
  });

  it('encodes a standard 16-bit PCM WAV header', () => {
    const wav = encodeWav(tone(440, 0.5, 0.5, 8000));
    const view = new DataView(wav.buffer);
    expect(new TextDecoder().decode(wav.slice(0, 4))).toBe('RIFF');
    expect(new TextDecoder().decode(wav.slice(8, 12))).toBe('WAVE');
    expect(view.getUint32(24, true)).toBe(8000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(wav.length).toBe(44 + 4000 * 2);
  });
  it('makes white, pink and brown noise with less high-frequency energy as the color deepens', () => {
    const crossings = (clip: Clip) => {
      const data = clip.channels[0]!;
      let count = 0;
      for (let index = 1; index < data.length; index += 1)
        if (data[index - 1]! < 0 !== data[index]! < 0) count += 1;
      return count;
    };
    const [white, pink, brown] = (['white', 'pink', 'brown'] as const).map((color) =>
      noise(color, 1),
    );
    for (const clip of [white!, pink!, brown!]) {
      expect(clip.channels[0]).toHaveLength(44_100);
      expect(peak(clip)).toBeCloseTo(0.3, 5);
    }
    expect(crossings(white!)).toBeGreaterThan(crossings(pink!));
    expect(crossings(pink!)).toBeGreaterThan(crossings(brown!));
  });
});
