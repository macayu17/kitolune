'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@kitolune/ui';
import { formatClock, pad, untilDate } from '@/lib/clock-math';

export type ClockMode =
  'stopwatch' | 'countdown' | 'pomodoro' | 'world-clock' | 'metronome' | 'date-countdown';

let audio: AudioContext | null = null;
function beep(hz = 880, length = 0.15, when = 0, volume = 0.3) {
  audio ??= new AudioContext();
  const start = (when || audio.currentTime) + 0.001;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.frequency.value = hz;
  amp.gain.setValueAtTime(volume, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(amp).connect(audio.destination);
  osc.start(start);
  osc.stop(start + length);
}

function useTick(active: boolean, every = 50) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setTick((value) => value + 1), every);
    return () => window.clearInterval(id);
  }, [active, every]);
}

function Stopwatch() {
  const [started, setStarted] = useState<number | null>(null);
  const [banked, setBanked] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  useTick(started !== null, 31);
  const elapsed = banked + (started === null ? 0 : performance.now() - started);
  return (
    <>
      <p className="clock-face" role="timer" aria-live="off">
        {formatClock(elapsed, true)}
      </p>
      <div className="tool-actions">
        {started === null ? (
          <Button onClick={() => setStarted(performance.now())}>
            {banked ? 'Resume' : 'Start'}
          </Button>
        ) : (
          <Button
            onClick={() => {
              setBanked(elapsed);
              setStarted(null);
            }}
          >
            Stop
          </Button>
        )}
        <Button
          variant="quiet"
          disabled={started === null}
          onClick={() => setLaps([elapsed, ...laps])}
        >
          Lap
        </Button>
        <Button
          variant="quiet"
          disabled={!elapsed}
          onClick={() => {
            setStarted(null);
            setBanked(0);
            setLaps([]);
          }}
        >
          Reset
        </Button>
      </div>
      {laps.length ? (
        <ol className="clock-laps" reversed>
          {laps.map((lap, index) => (
            <li key={laps.length - index}>
              {formatClock(lap, true)}
              <span> +{formatClock(lap - (laps[index + 1] ?? 0), true)}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </>
  );
}

function Countdown({ pomodoro }: { pomodoro: boolean }) {
  const [work, setWork] = useState(pomodoro ? '25' : '5');
  const [rest, setRest] = useState('5');
  const [phase, setPhase] = useState<'work' | 'break'>('work');
  const [round, setRound] = useState(1);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  useTick(endsAt !== null, 200);
  const minutes = Number(phase === 'work' ? work : rest);
  const valid = minutes > 0 && minutes <= 24 * 60;
  const remaining = endsAt !== null ? endsAt - Date.now() : (left ?? minutes * 60_000);

  useEffect(() => {
    if (endsAt === null || remaining > 0) return;
    beep(880, 0.25);
    beep(660, 0.25, (audio?.currentTime ?? 0) + 0.3);
    if (pomodoro) {
      const next = phase === 'work' ? 'break' : 'work';
      if (next === 'work') setRound((value) => value + 1);
      setPhase(next);
      setEndsAt(Date.now() + Number(next === 'work' ? work : rest) * 60_000);
    } else {
      setEndsAt(null);
      setLeft(0);
      setDone(true);
    }
  }, [endsAt, remaining, pomodoro, phase, work, rest]);

  const baseTitle = useRef<string | null>(null);
  useEffect(() => {
    baseTitle.current ??= document.title;
    document.title =
      endsAt !== null ? `${formatClock(remaining)} · ${baseTitle.current}` : baseTitle.current;
  });
  useEffect(() => () => void (baseTitle.current && (document.title = baseTitle.current)), []);

  const running = endsAt !== null;
  return (
    <>
      <div className="tool-options">
        <label>
          {pomodoro ? 'Focus minutes' : 'Minutes'}
          <input
            type="number"
            min="0.1"
            max="1440"
            step="any"
            value={work}
            disabled={running}
            onChange={(event) => {
              setWork(event.target.value);
              setLeft(null);
              setDone(false);
            }}
          />
        </label>
        {pomodoro ? (
          <label>
            Break minutes
            <input
              type="number"
              min="0.1"
              max="1440"
              step="any"
              value={rest}
              disabled={running}
              onChange={(event) => setRest(event.target.value)}
            />
          </label>
        ) : null}
      </div>
      {pomodoro ? (
        <p className="text-sm text-muted">
          Round {round} · {phase === 'work' ? 'Focus' : 'Break'}
        </p>
      ) : null}
      <p className="clock-face" role="timer" aria-live="off">
        {formatClock(remaining)}
      </p>
      <p role="status" className="text-sm">
        {done ? 'Time is up.' : running ? 'Running. A tone plays when time is up.' : ''}
      </p>
      <div className="tool-actions">
        {running ? (
          <Button
            onClick={() => {
              setLeft(remaining);
              setEndsAt(null);
            }}
          >
            Pause
          </Button>
        ) : (
          <Button
            disabled={!valid}
            onClick={() => {
              beep(1, 0.01, 0, 0.0001); // unlocks audio inside the click, so the end tone can play
              setDone(false);
              setEndsAt(Date.now() + (left && left > 0 ? left : minutes * 60_000));
            }}
          >
            {left && left > 0 && left < minutes * 60_000 ? 'Resume' : 'Start'}
          </Button>
        )}
        <Button
          variant="quiet"
          onClick={() => {
            setEndsAt(null);
            setLeft(null);
            setDone(false);
            setPhase('work');
            setRound(1);
          }}
        >
          Reset
        </Button>
      </div>
    </>
  );
}

function DateCountdown() {
  const [value, setValue] = useState('');
  const [label, setLabel] = useState('');
  useEffect(() => {
    const next = new Date();
    setValue(`${next.getFullYear() + 1}-01-01T00:00`);
  }, []);
  useTick(Boolean(value), 1000);
  const target = new Date(value).getTime();
  const valid = Number.isFinite(target);
  const parts = valid ? untilDate(target, Date.now()) : null;
  return (
    <>
      <div className="tool-options">
        <label>
          Date and time
          <input
            type="datetime-local"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <label>
          Event name (optional)
          <input value={label} maxLength={80} onChange={(event) => setLabel(event.target.value)} />
        </label>
      </div>
      {parts ? (
        <>
          <p className="clock-face" role="timer" aria-live="off">
            {parts.days}d {pad(parts.hours)}h {pad(parts.minutes)}m {pad(parts.seconds)}s
          </p>
          <p role="status">
            {parts.past ? 'Time since' : 'Time until'}{' '}
            {label.trim() ||
              new Date(target).toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' })}
            {' · '}
            {Math.floor(Math.abs(target - Date.now()) / 3_600_000).toLocaleString('en')} hours in
            total
          </p>
        </>
      ) : (
        <p role="alert" className="text-danger">
          Choose a date and time.
        </p>
      )}
    </>
  );
}

const defaultZones = [
  'UTC',
  'America/New_York',
  'Europe/London',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Australia/Sydney',
];

function WorldClock() {
  const [zones, setZones] = useState(defaultZones);
  const [adding, setAdding] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [all, setAll] = useState<string[]>([]);
  useEffect(() => setAll(Intl.supportedValuesOf?.('timeZone') ?? []), []);
  useTick(true, 1000);
  const now = new Date();
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <>
      <p className="text-sm text-muted">Your time zone: {local}</p>
      <ul className="clock-zones">
        {[local, ...zones.filter((zone) => zone !== local)].map((zone) => (
          <li key={zone}>
            <span>{zone.replace(/_/g, ' ')}</span>
            <strong>
              {now.toLocaleTimeString('en-GB', {
                timeZone: zone,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </strong>
            <span className="text-muted">
              {now.toLocaleDateString('en-GB', {
                timeZone: zone,
                weekday: 'short',
                day: 'numeric',
                month: 'short',
              })}{' '}
              ·{' '}
              {
                new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'shortOffset' })
                  .formatToParts(now)
                  .find((part) => part.type === 'timeZoneName')?.value
              }
            </span>
            {zone !== local ? (
              <button
                type="button"
                aria-label={`Remove ${zone}`}
                onClick={() => setZones(zones.filter((item) => item !== zone))}
              >
                Remove
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <form
        className="tool-options"
        onSubmit={(event) => {
          event.preventDefault();
          try {
            new Intl.DateTimeFormat('en', { timeZone: adding.trim() });
            setZones([...new Set([...zones, adding.trim()])]);
            setAdding('');
            setError(null);
          } catch {
            setError('Use a time zone name such as Europe/Paris or America/Chicago.');
          }
        }}
      >
        <label>
          Add a time zone
          <input
            list="clock-zone-list"
            value={adding}
            onChange={(event) => setAdding(event.target.value)}
          />
          <datalist id="clock-zone-list">
            {all.map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>
        </label>
        <Button type="submit" disabled={!adding.trim()}>
          Add
        </Button>
      </form>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
    </>
  );
}

function Metronome() {
  const [bpm, setBpm] = useState('100');
  const [beats, setBeats] = useState('4');
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(0);
  const timer = useRef<number | null>(null);
  const tempo = Number(bpm);
  const perBar = Number(beats);
  const valid =
    tempo >= 20 && tempo <= 300 && Number.isInteger(perBar) && perBar >= 1 && perBar <= 12;

  useEffect(() => {
    if (!running || !valid) return;
    // Look-ahead scheduling on the audio clock keeps the beat steady even when the tab is busy.
    audio ??= new AudioContext();
    const context = audio;
    let next = context.currentTime + 0.05;
    let count = 0;
    timer.current = window.setInterval(() => {
      while (next < context.currentTime + 0.12) {
        const accent = count % perBar === 0;
        beep(accent ? 1500 : 1000, 0.05, next, accent ? 0.5 : 0.3);
        const shown = count % perBar;
        window.setTimeout(
          () => setBeat(shown + 1),
          Math.max(0, (next - context.currentTime) * 1000),
        );
        next += 60 / tempo;
        count += 1;
      }
    }, 25);
    return () => {
      if (timer.current !== null) window.clearInterval(timer.current);
      setBeat(0);
    };
  }, [running, tempo, perBar, valid]);

  return (
    <>
      <div className="tool-options">
        <label>
          Tempo (BPM, 20–300)
          <input
            type="number"
            min="20"
            max="300"
            value={bpm}
            onChange={(event) => setBpm(event.target.value)}
          />
        </label>
        <label>
          Beats per bar
          <input
            type="number"
            min="1"
            max="12"
            value={beats}
            onChange={(event) => setBeats(event.target.value)}
          />
        </label>
        <label>
          Tempo slider
          <input
            type="range"
            min="20"
            max="300"
            value={valid ? tempo : 100}
            onChange={(event) => setBpm(event.target.value)}
          />
        </label>
      </div>
      <p className="clock-face" aria-hidden="true">
        {Array.from({ length: valid ? perBar : 4 }, (_, index) =>
          index + 1 === beat ? '●' : '○',
        ).join(' ')}
      </p>
      {!valid ? (
        <p role="alert" className="text-danger">
          Choose a tempo from 20 to 300 and 1 to 12 beats per bar.
        </p>
      ) : null}
      <div className="tool-actions">
        <Button disabled={!valid} onClick={() => setRunning(!running)}>
          {running ? 'Stop' : 'Start'}
        </Button>
      </div>
    </>
  );
}

export function ClockTool({ mode, limitations }: { mode: ClockMode; limitations: string[] }) {
  return (
    <section className="tool-panel">
      {mode === 'stopwatch' ? (
        <Stopwatch />
      ) : mode === 'world-clock' ? (
        <WorldClock />
      ) : mode === 'metronome' ? (
        <Metronome />
      ) : mode === 'date-countdown' ? (
        <DateCountdown />
      ) : (
        <Countdown pomodoro={mode === 'pomodoro'} />
      )}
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
