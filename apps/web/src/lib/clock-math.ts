export const pad = (value: number) => String(value).padStart(2, '0');

/** h:mm:ss.cc for a stopwatch, mm:ss (or h:mm:ss) for timers. */
export function formatClock(ms: number, hundredths = false): string {
  const total = Math.max(0, hundredths ? Math.floor(ms / 10) : Math.ceil(ms / 1000));
  const seconds = hundredths ? Math.floor(total / 100) : total;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const main = `${h ? `${h}:${pad(m)}` : pad(m)}:${pad(s)}`;
  return hundredths ? `${main}.${pad(total % 100)}` : main;
}

/** Whole days, hours, minutes and seconds between now and a target, and whether it has passed. */
export function untilDate(target: number, now: number) {
  const past = target < now;
  let seconds = Math.floor(Math.abs(target - now) / 1000);
  const days = Math.floor(seconds / 86_400);
  seconds -= days * 86_400;
  return {
    past,
    days,
    hours: Math.floor(seconds / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  };
}
