import { local } from './local-tools';
import type { ToolDefinition } from './schema';

const audioIn = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/webm'];
const wav = ['audio/wav'];
const formats = 'Opens any format this browser can play: MP3, WAV, OGG and M4A in most browsers.';
const wavOut = 'The result is a 16-bit WAV file.';
const decoded = 'Up to 20 minutes and 300 MB per file. Audio is resampled to 44.1 kHz.';

// [id, title, description, input, output, extra limitations]
const rows: Array<[string, string, string, string[], string[], string[]]> = [
  [
    'audio-trimmer',
    'Audio trimmer',
    'Cut an MP3, WAV or other audio file to the start and end time you choose, on your device.',
    audioIn,
    wav,
    [formats, decoded],
  ],
  [
    'audio-volume',
    'Change audio volume',
    'Make an audio file louder or quieter by a set number of decibels, without uploading it.',
    audioIn,
    wav,
    [formats, decoded, 'Samples that would exceed full scale are clipped.'],
  ],
  [
    'audio-fade',
    'Audio fade in and out',
    'Add a smooth fade in at the start and fade out at the end of an audio file.',
    audioIn,
    wav,
    [formats, decoded],
  ],
  [
    'audio-speed',
    'Change audio speed',
    'Speed up or slow down audio from 0.5× to 2×, like a tape: the pitch changes with the speed.',
    audioIn,
    wav,
    [formats, decoded, 'Pitch changes with speed. Keeping the pitch is not supported yet.'],
  ],
  [
    'reverse-audio',
    'Reverse audio',
    'Play any audio file backwards and download the reversed track as WAV.',
    audioIn,
    wav,
    [formats, decoded],
  ],
  [
    'normalize-audio',
    'Normalize audio',
    'Raise or lower a track so its loudest peak reaches the level you choose, such as -1 dBFS.',
    audioIn,
    wav,
    [formats, decoded, 'Peak normalization. It does not measure perceived loudness (LUFS).'],
  ],
  [
    'remove-silence',
    'Remove silence',
    'Cut long silent pauses out of recordings, podcasts and voice notes on your device.',
    audioIn,
    wav,
    [formats, decoded, 'Pauses shorter than the length you choose are kept.'],
  ],
  [
    'stereo-to-mono',
    'Stereo to mono',
    'Mix a stereo track down to mono, or copy a mono track to both stereo channels.',
    audioIn,
    wav,
    [formats, decoded],
  ],
  [
    'audio-converter',
    'Audio to WAV converter',
    'Convert MP3, OGG, M4A and other audio files to uncompressed WAV in your browser.',
    audioIn,
    wav,
    [formats, decoded],
  ],
  [
    'extract-audio',
    'Extract audio from video',
    'Save the soundtrack of a video as a WAV file, without uploading the video.',
    ['video/webm', 'video/mp4'],
    wav,
    ['Opens video formats this browser can play, such as WebM and MP4.', decoded],
  ],
  [
    'audio-joiner',
    'Audio joiner',
    'Join up to 20 audio files into one track, in the order you choose them.',
    audioIn,
    wav,
    [formats, decoded, 'Mono and stereo files can be mixed; the result is stereo if any file is.'],
  ],
  [
    'audio-inspector',
    'Audio inspector',
    'See the duration, sample rate, channels, peak and average level, and clipping of an audio file.',
    audioIn,
    ['text/plain'],
    [formats, decoded, 'Values are measured after the browser decodes the file.'],
  ],
  [
    'audio-waveform',
    'Waveform image',
    'Draw the waveform of an audio file and download it as a PNG image.',
    audioIn,
    ['image/png'],
    [formats, decoded],
  ],
  [
    'tone-generator',
    'Tone generator',
    'Generate a pure sine tone at any frequency from 20 Hz to 20 kHz and download it as WAV.',
    ['text/plain'],
    wav,
    ['Up to 600 seconds. Start at a low volume when testing speakers or headphones.'],
  ],
  [
    'frequency-sweep',
    'Frequency sweep generator',
    'Generate a smooth sine sweep between two frequencies to test speakers and headphones.',
    ['text/plain'],
    wav,
    ['Up to 600 seconds. Start at a low volume: high frequencies can be unpleasant.'],
  ],
  [
    'binaural-beats',
    'Binaural beats generator',
    'Generate stereo binaural beats with a base tone and beat frequency, for headphones.',
    ['text/plain'],
    wav,
    [
      'Up to 600 seconds. Use headphones. This is a sound generator, not a medical or sleep treatment.',
    ],
  ],
  [
    'noise-generator',
    'White noise generator',
    'Generate white, pink or brown noise for focus, sleep or speaker testing and download it as WAV.',
    ['text/plain'],
    wav,
    ['Up to 600 seconds. Loop the file in a player for longer listening, and keep the volume low.'],
  ],
  [
    'dtmf-generator',
    'DTMF tone generator',
    'Generate telephone keypad (DTMF) tones for a number you type, including *, # and A–D.',
    ['text/plain'],
    wav,
    ['Up to 64 keys. Each tone lasts 180 ms with an 80 ms gap.'],
  ],
  [
    'video-inspector',
    'Video inspector',
    'See the duration, dimensions and aspect ratio of a video file without uploading it.',
    ['video/webm', 'video/mp4'],
    ['text/plain'],
    [
      'Opens video formats this browser can play, such as WebM and MP4.',
      'Codec and bitrate details are not shown.',
    ],
  ],
  [
    'video-thumbnails',
    'Video thumbnails',
    'Make evenly spaced JPEG thumbnails from a video and download them as a ZIP.',
    ['video/webm', 'video/mp4'],
    ['application/zip'],
    [
      'Opens video formats this browser can play, such as WebM and MP4.',
      'Up to 24 thumbnails, 640 pixels wide.',
    ],
  ],
  [
    'video-frames',
    'Video frame extractor',
    'Save the frame at any moment of a video as a full-size PNG image.',
    ['video/webm', 'video/mp4'],
    ['image/png'],
    [
      'Opens video formats this browser can play, such as WebM and MP4.',
      'The nearest decodable frame to the time is saved.',
    ],
  ],
];

export const mediaTools: ToolDefinition[] = rows.map(
  ([id, title, description, input, output, limits]) => ({
    ...local('media', id, title, description, limits[0] ?? '', input, output),
    limitations: [
      ...limits,
      ...(output[0] === 'audio/wav' ? [wavOut] : []),
      'Tested in desktop Chromium. Long files use a lot of memory on phones.',
    ],
    safetyNotes: ['Media is decoded in this browser. It is not uploaded.'],
  }),
);
