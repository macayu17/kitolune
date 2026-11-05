'use client';
import { useEffect, useState } from 'react';
import { createOutputUrl } from '@kitolune/processing-core';

export function BusinessResults({ result }: { result: string }) {
  const [summary = '', csv = ''] = result.split('\n\n');
  const [download, setDownload] = useState('');
  useEffect(() => {
    if (!csv) {
      setDownload('');
      return;
    }
    const output = createOutputUrl(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    setDownload(output.url);
    return () => output.revoke();
  }, [csv]);
  if (!result)
    return (
      <p className="business-empty">
        Enter your values, then choose Calculate. Results stay on this device.
      </p>
    );
  const rows = csv.split('\n').map((row) => row.split(','));
  const total = Number(summary.match(/^Total paid: (.+)$/m)?.[1]);
  const interest = Number(summary.match(/^Total interest: (.+)$/m)?.[1]);
  const principalShare = total > 0 ? Math.max(0, Math.min(100, 100 * (1 - interest / total))) : 0;
  return (
    <div className="business-results" role="region" aria-label="Calculation results">
      <dl className="business-metrics">
        {summary.split('\n').map((line) => {
          const colon = line.indexOf(': ');
          const label = colon < 0 ? 'Amount in words' : line.slice(0, colon);
          const value = colon < 0 ? line : line.slice(colon + 2);
          return (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          );
        })}
      </dl>
      {csv ? (
        <>
          <figure className="business-payment-split">
            <figcaption>Principal versus interest</figcaption>
            <div aria-hidden="true">
              <span style={{ width: `${principalShare}%` }} />
            </div>
            <p>
              Principal {principalShare.toFixed(1)}% · Interest {(100 - principalShare).toFixed(1)}%
            </p>
          </figure>
          {download ? (
            <a className="download-button" href={download} download="kitolune-amortization.csv">
              Download schedule (CSV)
            </a>
          ) : null}
          <div
            className="business-schedule"
            role="region"
            aria-label="Amortization schedule"
            tabIndex={0}
          >
            <table>
              <caption>Monthly amortization schedule</caption>
              <thead>
                <tr>
                  {rows[0]!.map((heading) => (
                    <th scope="col" key={heading}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(1).map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, index) =>
                      index === 0 ? (
                        <th scope="row" key={index}>
                          {cell}
                        </th>
                      ) : (
                        <td key={index}>{cell}</td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  );
}
