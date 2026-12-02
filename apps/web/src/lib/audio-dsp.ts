// Pure audio processing on decoded PCM. The browser decodes files (Web Audio); everything else
// here is plain arithmetic, so it is unit-tested without a browser and nothing leaves the device.

export type Clip = { sampleRate: number; channels: Float32Array[] };

export const MAX_SECONDS = 20 * 60;

export const duration = (clip: Clip) => (clip.channels[0]?.length ?? 0) / clip.sampleRate;

const map = (clip: Clip, fn: (data: Float32Array) => Float32Array): Clip => ({
  sampleRate: clip.sampleRate,
  channels: clip.channels.map(fn),
});

const toDb = (value: number) => (value > 0 ? 20 * Math.log10(value) : -Infinity);

function checkRange(clip: Clip, start: number, end: number) {
  const total = duration(clip);
  if (!(start >= 0) || !(end > start) || start >= total)
    throw new Error(`Choose a start and end between 0 and ${total.toFixed(2)} seconds.`);
}

export function trim(clip: Clip, start: number, end: number): Clip {
  checkRange(clip, start, end);
  const from = Math.floor(start * clip.sampleRate);
  const to = Math.min(clip.channels[0]!.length, Math.ceil(end * clip.sampleRate));
  return map(clip, (data) => data.slice(from, to));
}

export function gain(clip: Clip, db: number): Clip {
  if (!Number.isFinite(db) || db < -60 || db > 24)
    throw new Error('Use a change from -60 to +24 dB.');
  const factor = 10 ** (db / 20);
  return map(clip, (data) => data.map((sample) => Math.max(-1, Math.min(1, sample * factor))));
}

export function fade(clip: Clip, fadeIn: number, fadeOut: number): Clip {
  const total = duration(clip);
  if (!(fadeIn >= 0) || !(fadeOut >= 0) || fadeIn + fadeOut > total)
    throw new Error('The fades must fit inside the clip.');
  const inLength = Math.round(fadeIn * clip.sampleRate);
  const outLength = Math.round(fadeOut * clip.sampleRate);
  return map(clip, (data) => {
    const out = data.slice();
    for (let index = 0; index < inLength; index += 1) out[index]! *= index / inLength;
    for (let index = 0; index < outLength; index += 1)
      out[out.length - 1 - index]! *= index / outLength;
    return out;
  });
}

export const reverse = (clip: Clip): Clip => map(clip, (data) => data.slice().reverse());

export function peak(clip: Clip): number {
  let max = 0;
  for (const data of clip.channels)
    for (const sample of data) max = Math.max(max, Math.abs(sample));
  return max;
}

export function normalize(clip: Clip, targetDb = -1): Clip {
  const current = peak(clip);
  if (current === 0) throw new Error('The clip is silent, so there is nothing to normalize.');
  return gain(clip, targetDb - toDb(current));
}

export function toMono(clip: Clip): Clip {
  const length = clip.channels[0]!.length;
  const mono = new Float32Array(length);
  for (const data of clip.channels)
    for (let index = 0; index < length; index += 1)
      mono[index]! += data[index]! / clip.channels.length;
  return { sampleRate: clip.sampleRate, channels: [mono] };
}

export const toStereo = (clip: Clip): Clip =>
  clip.channels.length >= 2
    ? clip
    : { sampleRate: clip.sampleRate, channels: [clip.channels[0]!, clip.channels[0]!.slice()] };

/** Varispeed: plays faster or slower like tape, so pitch changes with speed. */
export function speed(clip: Clip, rate: number): Clip {
  if (!(rate >= 0.25 && rate <= 4)) throw new Error('Choose a speed from 0.25× to 4×.');
  return map(clip, (data) => {
    const out = new Float32Array(Math.floor(data.length / rate));
    for (let index = 0; index < out.length; index += 1) {
      const position = index * rate;
      const low = Math.floor(position);
      const next = data[Math.min(low + 1, data.length - 1)]!;
      out[index] = data[low]! + (next - data[low]!) * (position - low);
    }
    return out;
  });
}

/** Removes stretches quieter than the threshold that last at least minSilence seconds. */
export function removeSilence(clip: Clip, thresholdDb = -45, minSilence = 0.5): Clip {
  const threshold = 10 ** (thresholdDb / 20);
  const window = Math.max(1, Math.round(clip.sampleRate * 0.01));
  const length = clip.channels[0]!.length;
  const windows = Math.ceil(length / window);
  const loud = Array.from({ length: windows }, (_, w) =>
    clip.channels.some((data) => {
      for (let index = w * window; index < Math.min(length, (w + 1) * window); index += 1)
        if (Math.abs(data[index]!) > threshold) return true;
      return false;
    }),
  );
  const minWindows = Math.max(1, Math.round((minSilence * clip.sampleRate) / window));
  const keep = loud.slice();
  for (let w = 0; w < windows;) {
    if (loud[w]) {
      w += 1;
      continue;
    }
    let end = w;
    while (end < windows && !loud[end]) end += 1;
    // Short pauses stay; long ones go, keeping one window each side so words are not clipped.
    if (end - w < minWindows) for (let k = w; k < end; k += 1) keep[k] = true;
    else {
      if (w > 0) keep[w] = true;
      if (end < windows) keep[end - 1] = true;
    }
    w = end;
  }
  const kept = keep.reduce(
    (sum, flag, w) => sum + (flag ? Math.min(window, length - w * window) : 0),
    0,
  );
  if (!kept || !loud.some(Boolean))
    throw new Error('The whole clip is below the silence threshold.');
  return map(clip, (data) => {
    const out = new Float32Array(kept);
    let offset = 0;
    keep.forEach((flag, w) => {
      if (!flag) return;
      const part = data.subarray(w * window, Math.min(length, (w + 1) * window));
      out.set(part, offset);
      offset += part.length;
    });
    return out;
  });
}

export function join(clips: Clip[]): Clip {
  if (clips.length < 2) throw new Error('Choose at least two audio files.');
  const rate = clips[0]!.sampleRate;
  if (clips.some((clip) => clip.sampleRate !== rate))
    throw new Error('The files must share a sample rate.');
  const stereo = clips.some((clip) => clip.channels.length > 1);
  const ready = clips.map((clip) => (stereo ? toStereo(clip) : toMono(clip)));
  const count = stereo ? 2 : 1;
  const total = ready.reduce((sum, clip) => sum + clip.channels[0]!.length, 0);
  const channels = Array.from({ length: count }, (_, channel) => {
    const out = new Float32Array(total);
    let offset = 0;
    for (const clip of ready) {
      out.set(clip.channels[channel]!, offset);
      offset += clip.channels[channel]!.length;
    }
    return out;
  });
  return { sampleRate: rate, channels };
}

export function stats(clip: Clip): Array<[string, string]> {
  let sum = 0;
  let count = 0;
  let clipped = 0;
  for (const data of clip.channels)
    for (const sample of data) {
      sum += sample * sample;
      count += 1;
      if (Math.abs(sample) >= 0.999) clipped += 1;
    }
  const seconds = duration(clip);
  const minutes = Math.floor(seconds / 60);
  return [
    ['Duration', `${minutes}:${(seconds - minutes * 60).toFixed(2).padStart(5, '0')}`],
    ['Sample rate', `${clip.sampleRate.toLocaleString('en')} Hz`],
    [
      'Channels',
      clip.channels.length === 1
        ? 'Mono'
        : clip.channels.length === 2
          ? 'Stereo'
          : String(clip.channels.length),
    ],
    ['Peak level', `${toDb(peak(clip)).toFixed(1)} dBFS`],
    ['Average level (RMS)', `${toDb(Math.sqrt(sum / Math.max(1, count))).toFixed(1)} dBFS`],
    ['Clipped samples', clipped.toLocaleString('en')],
  ];
}

/** Peak envelope for drawing: `columns` pairs of [min, max] across all channels. */
export function envelope(clip: Clip, columns: number): Array<[number, number]> {
  const length = clip.channels[0]!.length;
  const step = Math.max(1, Math.floor(length / columns));
  return Array.from({ length: Math.min(columns, length) }, (_, column) => {
    let low = 0;
    let high = 0;
    for (const data of clip.channels)
      for (let index = column * step; index < Math.min(length, (column + 1) * step); index += 1) {
        low = Math.min(low, data[index]!);
        high = Math.max(high, data[index]!);
      }
    return [low, high];
  });
}

function generate(
  seconds: number,
  sampleRate: number,
  count: number,
  sample: (t: number, channel: number) => number,
): Clip {
  if (!(seconds > 0 && seconds <= 600)) throw new Error('Choose a length up to 600 seconds.');
  const length = Math.round(seconds * sampleRate);
  const ramp = Math.min(length / 2, sampleRate * 0.01);
  return {
    sampleRate,
    channels: Array.from({ length: count }, (_, channel) => {
      const data = new Float32Array(length);
      for (let index = 0; index < length; index += 1) {
        // 10 ms ramps stop clicks at the start and end.
        const edge = Math.min(1, index / ramp, (length - 1 - index) / ramp);
        data[index] = sample(index / sampleRate, channel) * edge;
      }
      return data;
    }),
  };
}

const audible = (hz: number, label: string) => {
  if (!(hz >= 20 && hz <= 20_000)) throw new Error(`${label} must be from 20 to 20,000 Hz.`);
};

export function tone(hz: number, seconds: number, volume = 0.5, sampleRate = 44_100): Clip {
  audible(hz, 'Frequency');
  return generate(seconds, sampleRate, 1, (t) => volume * Math.sin(2 * Math.PI * hz * t));
}

/** Exponential (log) sweep, which sounds even across the range. */
export function sweep(from: number, to: number, seconds: number, sampleRate = 44_100): Clip {
  audible(from, 'Start frequency');
  audible(to, 'End frequency');
  const ratio = Math.log(to / from);
  return generate(
    seconds,
    sampleRate,
    1,
    (t) =>
      0.5 *
      Math.sin(
        ratio === 0
          ? 2 * Math.PI * from * t
          : ((2 * Math.PI * from * seconds) / ratio) * (Math.exp((t / seconds) * ratio) - 1),
      ),
  );
}

/** White, pink (Paul Kellet's filter) or brown (leaky integrator) noise, peak-limited to ±volume. */
export function noise(
  color: 'white' | 'pink' | 'brown',
  seconds: number,
  volume = 0.3,
  sampleRate = 44_100,
): Clip {
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0,
    brown = 0;
  const raw = generate(seconds, sampleRate, 1, () => {
    const white = Math.random() * 2 - 1;
    if (color === 'white') return white;
    if (color === 'brown') return (brown = (brown + 0.02 * white) / 1.02) * 3.5;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    return pink * 0.11;
  });
  const top = peak(raw) || 1;
  return map(raw, (data) => data.map((value) => (value / top) * volume));
}

export function binaural(base: number, beat: number, seconds: number, sampleRate = 44_100): Clip {
  audible(base, 'Base frequency');
  if (!(beat > 0 && beat <= 40)) throw new Error('Beat frequency must be from 0.1 to 40 Hz.');
  return generate(
    seconds,
    sampleRate,
    2,
    (t, channel) => 0.4 * Math.sin(2 * Math.PI * (base + (channel ? beat : 0)) * t),
  );
}

const dtmfPairs: Record<string, [number, number]> = {
  '1': [697, 1209],
  '2': [697, 1336],
  '3': [697, 1477],
  A: [697, 1633],
  '4': [770, 1209],
  '5': [770, 1336],
  '6': [770, 1477],
  B: [770, 1633],
  '7': [852, 1209],
  '8': [852, 1336],
  '9': [852, 1477],
  C: [852, 1633],
  '*': [941, 1209],
  '0': [941, 1336],
  '#': [941, 1477],
  D: [941, 1633],
};

export function dtmf(
  digits: string,
  toneSeconds = 0.18,
  gapSeconds = 0.08,
  sampleRate = 44_100,
): Clip {
  const keys = [...digits.toUpperCase().replace(/[\s-]/g, '')];
  if (!keys.length || keys.length > 64 || keys.some((key) => !dtmfPairs[key]))
    throw new Error('Use up to 64 of 0–9, *, #, and A–D.');
  const slot = toneSeconds + gapSeconds;
  return generate(keys.length * slot, sampleRate, 1, (t) => {
    const index = Math.min(keys.length - 1, Math.floor(t / slot));
    if (t - index * slot > toneSeconds) return 0;
    const [low, high] = dtmfPairs[keys[index]!]!;
    return 0.35 * (Math.sin(2 * Math.PI * low * t) + Math.sin(2 * Math.PI * high * t));
  });
}

/** 16-bit PCM WAV. */
export function encodeWav(clip: Clip): Uint8Array {
  const count = clip.channels.length;
  const length = clip.channels[0]?.length ?? 0;
  const bytes = new Uint8Array(44 + length * count * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string) =>
    [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + length * count * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, count, true);
  view.setUint32(24, clip.sampleRate, true);
  view.setUint32(28, clip.sampleRate * count * 2, true);
  view.setUint16(32, count * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, length * count * 2, true);
  let offset = 44;
  for (let index = 0; index < length; index += 1)
    for (const data of clip.channels) {
      const sample = Math.max(-1, Math.min(1, data[index]!));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  return bytes;
}
