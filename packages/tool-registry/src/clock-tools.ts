import { local } from './local-tools';
import type { ToolDefinition } from './schema';

const tabNote =
  'Keep this tab open. Browsers slow down timers in background tabs, so a sound may arrive late.';

// [id, title, description, limitations]
const rows: Array<[string, string, string, string[]]> = [
  [
    'stopwatch',
    'Online stopwatch',
    'A stopwatch with lap and split times, accurate to a hundredth of a second.',
    ['Times are measured with the browser clock and are not saved when you leave the page.'],
  ],
  [
    'timer',
    'Online timer',
    'Set minutes and get an alarm tone when time is up. The tab title shows the time left.',
    [tabNote],
  ],
  [
    'countdown-timer',
    'Countdown to a date',
    'Count down the days, hours, minutes and seconds to any date, or see the time since it.',
    ['Uses the time zone and clock of this device.'],
  ],
  [
    'pomodoro-timer',
    'Pomodoro timer',
    'Alternate focus and break sessions with a tone at each change. Choose your own lengths.',
    [tabNote],
  ],
  [
    'world-clock',
    'World clock',
    'See the current time, date and UTC offset in several time zones at once.',
    [
      'Time zones and daylight saving come from this browser’s time zone data. Your list is not saved.',
    ],
  ],
  [
    'metronome',
    'Online metronome',
    'A metronome from 20 to 300 BPM with an accented first beat and 1 to 12 beats per bar.',
    ['Timing uses the Web Audio clock. Bluetooth headphones may add a delay.'],
  ],
];

export const clockTools: ToolDefinition[] = rows.map(([id, title, description, limitations]) => ({
  ...local('utilities', id, title, description, limitations[0]!, ['text/plain'], ['text/plain']),
  engineId: 'browser',
  limitations,
}));

export const speechTool: ToolDefinition = {
  ...local(
    'text',
    'text-to-speech',
    'Text to speech',
    'Read text aloud with a voice installed on your device. Choose the voice, speed and pitch.',
    'Only voices installed on this device are offered, so the text is never sent to a speech service. Which voices exist depends on your system.',
    ['text/plain'],
    ['text/plain'],
  ),
  engineId: 'browser',
  limitations: [
    'Only voices installed on this device are offered, so the text is never sent to a speech service. Which voices exist depends on your system.',
    'Audio cannot be downloaded: browsers do not let pages record their own speech output.',
  ],
};
