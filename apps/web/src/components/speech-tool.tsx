'use client';

import { useEffect, useState } from 'react';
import { Button } from '@kitolune/ui';

// Only voices installed on this device are offered. Some browsers also list cloud voices
// (localService === false) that send the text to a speech server, so those are left out.
function deviceVoices(): SpeechSynthesisVoice[] {
  return speechSynthesis
    .getVoices()
    .filter((voice) => voice.localService)
    .sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
}

export function SpeechTool({ limitations }: { limitations: string[] }) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voice, setVoice] = useState('');
  const [text, setText] = useState('');
  const [rate, setRate] = useState('1');
  const [pitch, setPitch] = useState('1');
  const [state, setState] = useState<'idle' | 'speaking' | 'paused'>('idle');

  useEffect(() => {
    if (!('speechSynthesis' in window)) {
      setSupported(false);
      return;
    }
    setSupported(true);
    const load = () => {
      const list = deviceVoices();
      setVoices(list);
      setVoice(
        (current) =>
          current ||
          (list.find((item) => item.lang.startsWith(navigator.language.slice(0, 2)))?.voiceURI ??
            list[0]?.voiceURI ??
            ''),
      );
    };
    load();
    speechSynthesis.addEventListener('voiceschanged', load);
    return () => {
      speechSynthesis.removeEventListener('voiceschanged', load);
      speechSynthesis.cancel();
    };
  }, []);

  function speak() {
    const chosen = voices.find((item) => item.voiceURI === voice);
    if (!chosen) return;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = chosen;
    utterance.lang = chosen.lang;
    utterance.rate = Number(rate);
    utterance.pitch = Number(pitch);
    utterance.onend = () => setState('idle');
    utterance.onerror = () => setState('idle');
    speechSynthesis.speak(utterance);
    setState('speaking');
  }

  return (
    <section className="tool-panel">
      <label className="tool-option-field" htmlFor="speech-text">
        Text to read aloud
        <textarea
          id="speech-text"
          rows={8}
          maxLength={20_000}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <div className="result-toolbar">
        <button
          type="button"
          onClick={() =>
            setText(
              'Kitolune reads this text with a voice installed on your device. Nothing you type is uploaded.',
            )
          }
        >
          Try an example
        </button>
      </div>
      {supported === false ? (
        <p role="alert" className="text-danger">
          This browser does not support speech synthesis.
        </p>
      ) : supported && !voices.length ? (
        <p role="alert" className="text-danger">
          No voices are installed on this device for offline use. Add a voice in your system&apos;s
          speech or accessibility settings, then reload this page.
        </p>
      ) : null}
      <div className="tool-options">
        <label>
          Voice ({voices.length} on this device)
          <select
            value={voice}
            onChange={(event) => setVoice(event.target.value)}
            disabled={!voices.length}
          >
            {voices.map((item) => (
              <option key={item.voiceURI} value={item.voiceURI}>
                {item.name} ({item.lang})
              </option>
            ))}
          </select>
        </label>
        <label>
          Speed ({rate}×)
          <input
            type="range"
            min="0.5"
            max="2"
            step="0.1"
            value={rate}
            onChange={(event) => setRate(event.target.value)}
          />
        </label>
        <label>
          Pitch ({pitch})
          <input
            type="range"
            min="0.5"
            max="1.5"
            step="0.1"
            value={pitch}
            onChange={(event) => setPitch(event.target.value)}
          />
        </label>
      </div>
      <div className="tool-actions">
        <Button disabled={!text.trim() || !voice} onClick={speak}>
          {state === 'idle' ? 'Read aloud' : 'Start again'}
        </Button>
        {state !== 'idle' ? (
          <Button
            variant="quiet"
            onClick={() => {
              if (state === 'paused') speechSynthesis.resume();
              else speechSynthesis.pause();
              setState(state === 'paused' ? 'speaking' : 'paused');
            }}
          >
            {state === 'paused' ? 'Resume' : 'Pause'}
          </Button>
        ) : null}
        {state !== 'idle' ? (
          <Button
            variant="danger"
            onClick={() => {
              speechSynthesis.cancel();
              setState('idle');
            }}
          >
            Stop
          </Button>
        ) : null}
      </div>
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
