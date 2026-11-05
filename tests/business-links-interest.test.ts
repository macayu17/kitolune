import { describe, expect, it } from 'vitest';
import { runStringTool } from '../apps/web/src/lib/string-tools';
import { getTool } from '../packages/tool-registry/src/index';

const campaign = {
  url: 'https://example.test/path?a=1&a=2&utm_source=old&utm_source=duplicate&utm_term=old#section',
  source: 'newsletter',
  medium: 'email',
  campaign: 'Launch & café',
  campaignid: '42',
  term: '',
  content: 'A/B',
};
const build = (values = campaign) => runStringTool('utm-builder', '', '', '', values);

describe('local business links and interest', () => {
  it('encodes all six campaign parameters without losing unrelated values or fragment', () => {
    const url = new URL(build());
    expect(url.searchParams.getAll('a')).toEqual(['1', '2']);
    expect(url.hash).toBe('#section');
    expect(url.searchParams.getAll('utm_source')).toEqual(['newsletter']);
    expect(url.searchParams.get('utm_campaign')).toBe('Launch & café');
    expect(url.searchParams.get('utm_id')).toBe('42');
    expect(url.searchParams.get('utm_content')).toBe('A/B');
    expect(url.searchParams.has('utm_term')).toBe(false);
    expect(campaign.url).toContain('utm_source=old');
    expect(getTool('utm-builder')!.parameters).toHaveLength(7);
  });
  it.each([
    'javascript:alert(1)',
    'file:///tmp/a',
    'ftp://example.test',
    'https:example.test',
    'https://user:secret@example.test',
    'https://example.test/space here',
    'https://example.test/\nsecret',
    '',
  ])('rejects unsafe or incomplete URL %s', (url) => {
    expect(() => build({ ...campaign, url })).toThrow();
  });
  it.each(['source', 'medium', 'campaign'])('requires %s', (key) => {
    expect(() => build({ ...campaign, [key]: ' ' })).toThrow();
  });
  it('rejects overlong or control-character campaign fields', () => {
    expect(() => build({ ...campaign, content: 'x'.repeat(501) })).toThrow();
    expect(() => build({ ...campaign, term: 'one\ntwo' })).toThrow();
    expect(() => build({ ...campaign, url: `https://example.test/${'x'.repeat(8192)}` })).toThrow();
  });
  it.each([
    ['years', '2'],
    ['months', '24'],
    ['days', '730'],
  ])('uses explicit %s units with independently specified totals', (timeunit, time) => {
    expect(runStringTool('simple-interest', '1000', '5', time, { timeunit })).toBe(
      'Total amount: 1100.00\nInterest: 100.00\nInterest per year: 50.00',
    );
  });
  it('uses cent rounding, supports zero, and preserves the existing utility route', () => {
    expect(runStringTool('simple-interest', '1', '0.5', '1')).toContain('Interest: 0.01');
    expect(runStringTool('simple-interest', '0', '0', '0')).toContain('Total amount: 0.00');
    expect(getTool('simple-interest')).toMatchObject({
      category: 'business',
      route: '/utilities/simple-interest/',
    });
  });
  it.each([
    ['-1', '5', '2', 'years'],
    ['1', '1001', '1', 'years'],
    ['1', '5', '365001', 'days'],
    ['1', '5', '1', 'weeks'],
    ['1.001', '5', '1', 'years'],
    ['', '5', '1', 'years'],
  ])('rejects invalid interest arguments', (principal, rate, time, timeunit) => {
    expect(() =>
      runStringTool('simple-interest', principal!, rate!, time!, { timeunit: timeunit! }),
    ).toThrow();
  });
});
