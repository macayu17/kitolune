'use client';

import { useEffect, useRef, useState } from 'react';
import { zipSync } from 'fflate';
import { Button } from '@kitolune/ui';
import { FileDropzone } from '@/components/local-file-drop';
import * as dsp from '@/lib/audio-dsp';
import type { Clip } from '@/lib/audio-dsp';
import { mediaActions } from '@/lib/media-actions';

type Field = {
  key: string;
  label: string;
  value: string;
  options?: Array<[string, string]>;
  text?: boolean;
};
type Spec = {
  input: 'audio' | 'audios' | 'video' | 'none';
  fields?: Field[];
  run?: (clips: Clip[], values: Record<string, number>, text: Record<string, string>) => Clip;
  output?: 'report' | 'waveform' | 'frames' | 'frame';
};

const num = (key: string, label: string, value: string): Field => ({ key, label, value });

const specs: Record<string, Spec> = {
  'audio-trimmer': {
    input: 'audio',

    fields: [num('start', 'Start (seconds)', '0'), num('end', 'End (seconds)', '')],
    run: ([clip], v) =>
      dsp.trim(clip!, v.start!, Number.isFinite(v.end) ? v.end! : dsp.duration(clip!)),
  },
  'audio-volume': {
    input: 'audio',

    fields: [num('db', 'Change (dB, negative is quieter)', '6')],
    run: ([clip], v) => dsp.gain(clip!, v.db!),
  },
  'audio-fade': {
    input: 'audio',

    fields: [num('in', 'Fade in (seconds)', '1'), num('out', 'Fade out (seconds)', '1')],
    run: ([clip], v) => dsp.fade(clip!, v.in!, v.out!),
  },
  'audio-speed': {
    input: 'audio',

    fields: [
      {
        key: 'rate',
        label: 'Speed',
        value: '1.5',
        options: [
          ['0.5', '0.5× (slower, lower)'],
          ['0.75', '0.75×'],
          ['1.25', '1.25×'],
          ['1.5', '1.5×'],
          ['2', '2× (faster, higher)'],
        ],
      },
    ],
    run: ([clip], v) => dsp.speed(clip!, v.rate!),
  },
  'reverse-audio': { input: 'audio', run: ([clip]) => dsp.reverse(clip!) },
  'normalize-audio': {
    input: 'audio',

    fields: [num('target', 'Target peak (dBFS)', '-1')],
    run: ([clip], v) => dsp.normalize(clip!, v.target!),
  },
  'remove-silence': {
    input: 'audio',

    fields: [
      num('threshold', 'Silence below (dBFS)', '-45'),
      num('min', 'Shortest pause to remove (seconds)', '0.5'),
    ],
    run: ([clip], v) => dsp.removeSilence(clip!, v.threshold!, v.min!),
  },
  'stereo-to-mono': {
    input: 'audio',

    fields: [
      {
        key: 'to',
        label: 'Make it',
        value: '1',
        options: [
          ['1', 'Mono (mix both channels)'],
          ['2', 'Stereo (copy mono to both)'],
        ],
      },
    ],
    run: ([clip], v) => (v.to === 1 ? dsp.toMono(clip!) : dsp.toStereo(clip!)),
  },
  'audio-converter': { input: 'audio', run: ([clip]) => clip! },
  'extract-audio': { input: 'video', run: ([clip]) => clip! },
  'audio-joiner': { input: 'audios', run: (clips) => dsp.join(clips) },
  'audio-inspector': { input: 'audio', output: 'report' },
  'audio-waveform': { input: 'audio', output: 'waveform' },
  'tone-generator': {
    input: 'none',

    fields: [num('hz', 'Frequency (Hz)', '440'), num('seconds', 'Length (seconds)', '3')],
    run: (_, v) => dsp.tone(v.hz!, v.seconds!),
  },
  'frequency-sweep': {
    input: 'none',

    fields: [
      num('from', 'Start (Hz)', '20'),
      num('to', 'End (Hz)', '20000'),
      num('seconds', 'Length (seconds)', '10'),
    ],
    run: (_, v) => dsp.sweep(v.from!, v.to!, v.seconds!),
  },
  'binaural-beats': {
    input: 'none',

    fields: [
      num('base', 'Base tone (Hz)', '200'),
      num('beat', 'Beat (Hz)', '10'),
      num('seconds', 'Length (seconds)', '60'),
    ],
    run: (_, v) => dsp.binaural(v.base!, v.beat!, v.seconds!),
  },
  'noise-generator': {
    input: 'none',
    fields: [
      {
        key: 'color',
        label: 'Noise color',
        value: '1',
        options: [
          ['1', 'White: even hiss'],
          ['2', 'Pink: softer, like rain'],
          ['3', 'Brown: deep, like a waterfall'],
        ],
      },
      num('seconds', 'Length (seconds)', '60'),
    ],
    run: (_, v) =>
      dsp.noise((['white', 'pink', 'brown'] as const)[(v.color ?? 1) - 1] ?? 'white', v.seconds!),
  },
  'dtmf-generator': {
    input: 'none',

    fields: [{ key: 'digits', label: 'Keys (0–9, *, #, A–D)', value: '5551234', text: true }],
    run: (_, __, text) => dsp.dtmf(text.digits ?? ''),
  },
  'video-inspector': { input: 'video', output: 'report' },
  'video-thumbnails': {
    input: 'video',

    fields: [num('count', 'Number of thumbnails (1–24)', '6')],
    output: 'frames',
  },
  'video-frames': {
    input: 'video',

    fields: [num('at', 'Time (seconds)', '1')],
    output: 'frame',
  },
};

export const mediaToolIds = Object.keys(specs);

async function decode(files: File[]): Promise<Clip[]> {
  // An offline context decodes without opening an audio device and resamples every file to 44.1 kHz.
  const context = new OfflineAudioContext(1, 1, 44_100);
  const clips: Clip[] = [];
  for (const file of files) {
    if (file.size > 300 * 1024 * 1024) throw new Error(`${file.name} is over 300 MB.`);
    let buffer: AudioBuffer;
    try {
      buffer = await context.decodeAudioData(await file.arrayBuffer());
    } catch {
      throw new Error(
        `${file.name} could not be decoded. This browser may not support its format, or it has no audio track.`,
      );
    }
    if (buffer.duration > dsp.MAX_SECONDS)
      throw new Error(`${file.name} is longer than 20 minutes.`);
    clips.push({
      sampleRate: buffer.sampleRate,
      channels: Array.from({ length: buffer.numberOfChannels }, (_, index) =>
        buffer.getChannelData(index),
      ),
    });
  }
  return clips;
}

function loadVideo(file: File): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.preload = 'auto';
    video.src = URL.createObjectURL(file);
    video.onloadeddata = () => resolve(video);
    video.onerror = () => reject(new Error('This browser cannot play this video format.'));
  });
}

async function frameAt(
  video: HTMLVideoElement,
  seconds: number,
  width: number,
  type: string,
): Promise<Blob> {
  video.currentTime = Math.min(Math.max(0, seconds), Math.max(0, video.duration - 0.05));
  await new Promise((resolve) => (video.onseeked = resolve));
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(width, video.videoWidth);
  canvas.height = Math.round((canvas.width / video.videoWidth) * video.videoHeight);
  canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The frame could not be saved.'))),
      type,
      0.88,
    ),
  );
}

function drawWaveform(clip: Clip): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 400;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fbf8f1';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#324378';
  const middle = canvas.height / 2;
  dsp.envelope(clip, canvas.width).forEach(([low, high], x) => {
    context.fillRect(
      x,
      middle - high * middle * 0.95,
      1,
      Math.max(1, (high - low) * middle * 0.95),
    );
  });
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The image could not be made.'))),
      'image/png',
    ),
  );
}

type Result = {
  url?: string;
  name?: string;
  kind: 'audio' | 'image' | 'images' | 'report';
  report?: Array<[string, string]>;
  images?: string[];
};

export function MediaBench({ id, limitations }: { id: string; limitations: string[] }) {
  const spec = { ...specs[id]!, action: mediaActions[id]! };
  const [files, setFiles] = useState<File[]>([]);
  const [values, setValues] = useState(() =>
    Object.fromEntries((spec.fields ?? []).map((field) => [field.key, field.value])),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const urls = useRef<string[]>([]);
  const release = () => {
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current = [];
  };
  useEffect(() => release, []);
  const keep = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    urls.current.push(url);
    return url;
  };
  const base = files[0]?.name.replace(/\.[^.]+$/, '') || 'kitolune';
  const ready =
    spec.input === 'none' || (spec.input === 'audios' ? files.length >= 2 : files.length === 1);

  async function start() {
    setBusy(true);
    setError(null);
    release();
    setResult(null);
    try {
      const numbers = Object.fromEntries(
        (spec.fields ?? [])
          .filter((field) => !field.text)
          .map((field) => [field.key, values[field.key]?.trim() ? Number(values[field.key]) : NaN]),
      );
      for (const field of spec.fields ?? [])
        if (!field.text && field.key !== 'end' && !Number.isFinite(numbers[field.key]))
          throw new Error(`${field.label} must be a number.`);
      if (spec.input === 'video' && spec.output) {
        const video = await loadVideo(files[0]!);
        urls.current.push(video.src);
        if (spec.output === 'report') {
          setResult({
            kind: 'report',
            report: [
              ['Duration', `${video.duration.toFixed(2)} seconds`],
              ['Dimensions', `${video.videoWidth} × ${video.videoHeight} pixels`],
              ['Aspect ratio', (video.videoWidth / video.videoHeight).toFixed(3)],
              ['File type', files[0]!.type || 'unknown'],
              ['File size', `${(files[0]!.size / 1024 / 1024).toFixed(2)} MB`],
            ],
          });
        } else if (spec.output === 'frame') {
          const blob = await frameAt(video, numbers.at!, 3840, 'image/png');
          setResult({ kind: 'image', url: keep(blob), name: `${base}-frame.png` });
        } else {
          const count = numbers.count!;
          if (!Number.isInteger(count) || count < 1 || count > 24)
            throw new Error('Choose 1 to 24 thumbnails.');
          const blobs: Blob[] = [];
          for (let index = 0; index < count; index += 1)
            blobs.push(
              await frameAt(video, ((index + 0.5) / count) * video.duration, 640, 'image/jpeg'),
            );
          const zip = zipSync(
            Object.fromEntries(
              await Promise.all(
                blobs.map(async (blob, index) => [
                  `${base}-${String(index + 1).padStart(2, '0')}.jpg`,
                  new Uint8Array(await blob.arrayBuffer()),
                ]),
              ),
            ),
            { level: 0 },
          );
          setResult({
            kind: 'images',
            images: blobs.map(keep),
            url: keep(new Blob([zip], { type: 'application/zip' })),
            name: `${base}-thumbnails.zip`,
          });
        }
        return;
      }
      const clips = spec.input === 'none' ? [] : await decode(files);
      if (spec.output === 'report') setResult({ kind: 'report', report: dsp.stats(clips[0]!) });
      else if (spec.output === 'waveform')
        setResult({
          kind: 'image',
          url: keep(await drawWaveform(clips[0]!)),
          name: `${base}-waveform.png`,
        });
      else {
        const clip = spec.run!(clips, numbers, values);
        const wav = dsp.encodeWav(clip);
        setResult({
          kind: 'audio',
          url: keep(new Blob([wav as BlobPart], { type: 'audio/wav' })),
          name: `${spec.input === 'none' ? id : base}-kitolune.wav`,
          report: [
            ['Length', `${dsp.duration(clip).toFixed(2)} seconds`],
            ['Size', `${(wav.length / 1024 / 1024).toFixed(2)} MB WAV`],
          ],
        });
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'This file could not be processed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="tool-panel">
      {spec.input !== 'none' ? (
        <FileDropzone
          label={
            spec.input === 'audios'
              ? 'Choose audio files'
              : spec.input === 'video'
                ? 'Choose a video'
                : 'Choose an audio file'
          }
          description={
            spec.input === 'video'
              ? 'WebM and MP4 that this browser can play. It stays on this device.'
              : 'MP3, WAV, OGG, M4A and other formats this browser can play. It stays on this device.'
          }
          accept={
            spec.input === 'video'
              ? 'video/*'
              : id === 'extract-audio'
                ? 'video/*,audio/*'
                : 'audio/*'
          }
          multiple={spec.input === 'audios'}
          onFiles={(chosen) => {
            setFiles(spec.input === 'audios' ? chosen.slice(0, 20) : chosen.slice(0, 1));
            release();
            setResult(null);
            setError(null);
          }}
        />
      ) : null}
      {files.length ? (
        <p className="text-sm text-muted">{files.map((file) => file.name).join(', ')}</p>
      ) : null}
      {spec.fields?.length ? (
        <div className="tool-options">
          {spec.fields.map((field) => (
            <label key={field.key} className="tool-option-field">
              {field.label}
              {field.options ? (
                <select
                  value={values[field.key]}
                  onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
                >
                  {field.options.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={field.text ? 'text' : 'number'}
                  inputMode={field.text ? 'text' : 'decimal'}
                  step="any"
                  value={values[field.key]}
                  placeholder={field.key === 'end' ? 'End of the clip' : undefined}
                  onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
                />
              )}
            </label>
          ))}
        </div>
      ) : null}
      <div className="tool-action-bar">
        <div className="tool-action-copy">
          <p role="status">
            {busy
              ? 'Working on this device…'
              : result
                ? 'Ready. Nothing downloads automatically.'
                : ready
                  ? `Select ${spec.action}.`
                  : spec.input === 'audios'
                    ? 'Choose two or more audio files.'
                    : 'Choose a file to start.'}
          </p>
          {error ? (
            <p role="alert" className="text-danger">
              {error}
            </p>
          ) : null}
        </div>
        <div className="tool-actions">
          <Button disabled={!ready || busy} onClick={() => void start()}>
            {spec.action}
          </Button>
        </div>
      </div>
      {result?.report ? (
        <dl className="business-metrics result-stats">
          {result.report.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {result?.kind === 'audio' ? (
        <audio className="media-preview" controls src={result.url} />
      ) : null}
      {result?.kind === 'image' ? (
        <img className="media-preview" src={result.url} alt="Result preview" />
      ) : null}
      {result?.images ? (
        <div className="media-frames">
          {result.images.map((src, index) => (
            <img key={src} src={src} alt={`Thumbnail ${index + 1}`} />
          ))}
        </div>
      ) : null}
      {result?.url && result.name ? (
        <a className="download-button" href={result.url} download={result.name}>
          Download {result.kind === 'audio' ? 'WAV' : result.kind === 'images' ? 'ZIP' : 'PNG'}
        </a>
      ) : null}
      <details className="merge-notes">
        <summary>Limits</summary>
        <ul>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
