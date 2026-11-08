'use client';

import { useEffect, useState } from 'react';
import { ArrowRightLeft, Check, Copy } from 'lucide-react';
import { Button, useClientReady } from '@kitolune/ui';
import { converterFor, unitConverters } from '@kitolune/tool-registry/unit-converters';
import { runStringJob } from '@kitolune/processing-core';
import { createStringWorker, preloadLocalWorker } from '@/lib/merge-worker';

export function UnitConverter({ id, limitations }: { id: string; limitations: string[] }) {
  useEffect(() => preloadLocalWorker('string'), []);
  const ready = useClientReady();
  const [quantity, setQuantity] = useState('length-converter');
  const converter = converterFor(id, quantity)!;
  const [value, setValue] = useState('');
  const [from, setFrom] = useState(converter.from);
  const [to, setTo] = useState(converter.to);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setResult('');
    setError('');
    setNotice('');
    setBusy(false);
    if (!ready || !value.trim()) return;
    setBusy(true);
    const timer = setTimeout(() => {
      void runStringJob(
        createStringWorker,
        { id, values: { text: value, from, to, quantity } },
        controller.signal,
      )
        .then((output) => {
          if (active) setResult(output);
        })
        .catch((caught: unknown) => {
          if (active)
            setError(caught instanceof Error ? caught.message : 'Conversion failed. Try again.');
        })
        .finally(() => {
          if (active) setBusy(false);
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, value, from, to, quantity, ready]);

  const changeQuantity = (next: string) => {
    const nextConverter = converterFor('unit-converter', next)!;
    setQuantity(next);
    setFrom(nextConverter.from);
    setTo(nextConverter.to);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result);
      setNotice('Copied result.');
    } catch {
      setNotice('Copy was unavailable. Select the result to copy it manually.');
    }
  };
  return (
    <section className="tool-panel unit-converter" aria-label={`${converter.title} converter`}>
      <div className="converter-heading">
        <div>
          <h2>Convert {converter.title.toLowerCase()}</h2>
          <p>Choose any pair of units. Results update as you type.</p>
        </div>
        <span className="converter-local">On this device</span>
      </div>
      {id === 'unit-converter' ? (
        <div className="tool-option-field">
          <label htmlFor="converter-quantity">Measurement</label>
          <select
            id="converter-quantity"
            value={quantity}
            disabled={!ready}
            onChange={(event) => changeQuantity(event.target.value)}
          >
            {Object.entries(unitConverters).map(([key, item]) => (
              <option key={key} value={key}>
                {item.title}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <div className="converter-inputs">
        <div className="tool-option-field converter-value">
          <label htmlFor="converter-value">Value</label>
          <input
            id="converter-value"
            type="text"
            inputMode="decimal"
            maxLength={64}
            placeholder="Enter a number"
            value={value}
            disabled={!ready}
            aria-describedby={error ? 'converter-error' : 'converter-precision'}
            aria-invalid={Boolean(error)}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
        <div className="tool-option-field">
          <label htmlFor="converter-from">From</label>
          <select
            id="converter-from"
            value={from}
            disabled={!ready}
            onChange={(event) => setFrom(event.target.value)}
          >
            {converter.units.map((unit) => (
              <option key={unit.value} value={unit.value}>
                {unit.label} ({unit.symbol})
              </option>
            ))}
          </select>
        </div>
        <Button
          variant="quiet"
          className="converter-swap"
          aria-label="Swap units"
          disabled={!ready}
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
        >
          <ArrowRightLeft size={18} aria-hidden="true" />
        </Button>
        <div className="tool-option-field">
          <label htmlFor="converter-to">To</label>
          <select
            id="converter-to"
            value={to}
            disabled={!ready}
            onChange={(event) => setTo(event.target.value)}
          >
            {converter.units.map((unit) => (
              <option key={unit.value} value={unit.value}>
                {unit.label} ({unit.symbol})
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="converter-result" aria-busy={busy}>
        <span className="eyebrow">Result</span>
        <output htmlFor="converter-value converter-from converter-to" aria-live="polite">
          {result ||
            (busy ? 'Converting…' : error ? 'Check your input' : 'Your conversion appears here')}
        </output>
        {result ? (
          <p>
            {value} {converter.units.find((unit) => unit.value === from)?.symbol} = {result}
          </p>
        ) : (
          <p>Nothing is uploaded or saved.</p>
        )}
        <Button variant="quiet" disabled={!result || busy} onClick={() => void copy()}>
          {notice === 'Copied result.' ? (
            <Check size={16} aria-hidden="true" />
          ) : (
            <Copy size={16} aria-hidden="true" />
          )}{' '}
          Copy result
        </Button>
      </div>
      {error ? (
        <p id="converter-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? <p role="status">{notice}</p> : null}
      <p id="converter-precision" className="converter-note">
        Rounded to 12 significant digits.{' '}
        {converter.title === 'Data size'
          ? 'Decimal kB uses 1,000 bytes; binary KiB uses 1,024 bytes. Fractional values are allowed.'
          : converter.title === 'Temperature'
            ? 'Absolute temperatures only; values below 0 K are not accepted.'
            : 'US and imperial units are labeled separately where their sizes differ.'}
      </p>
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
