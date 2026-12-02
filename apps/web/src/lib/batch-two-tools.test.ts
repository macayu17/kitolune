import { describe, expect, it } from 'vitest';
import { runBatchTwoTool } from './batch-two-tools';

const run = (id: string, text = '', values: Record<string, string> = {}) =>
  runBatchTwoTool(id, text, values)!;

describe('batch two string tools', () => {
  it('counts X links as 23 characters', () => {
    expect(
      run('social-character-counter', 'hi https://example.com/a/very/long/path/indeed'),
    ).toContain('X (Twitter): 26 / 280');
    expect(run('social-character-counter', '👍🏽')).toContain('Characters: 1');
  });
  it('splits threads within the limit without breaking words', () => {
    const posts = run('thread-splitter', 'word '.repeat(100), { limit: '60' }).split('\n\n---\n\n');
    expect(posts.every((post) => post.length <= 60)).toBe(true);
    expect(posts[0]).toMatch(/ 1\/\d+$/);
    expect(posts.join(' ').match(/word/g)).toHaveLength(100);
  });
  it('formats hashtags', () =>
    expect(run('hashtag-formatter', 'travel tips, Travel Tips\nnew york')).toBe(
      '#travelTips #newYork',
    ));
  it('converts HTML to Markdown', () => {
    expect(
      run(
        'html-to-markdown',
        '<h2>Title</h2><p>A <strong>bold</strong> <a href="https://x.dev">link</a> &amp; more</p><ol><li>one</li><li>two</li></ol>',
      ),
    ).toBe('## Title\n\nA **bold** [link](https://x.dev) & more\n\n1. one\n2. two');
  });
  it('finds repeated phrases', () =>
    expect(
      run('repeated-phrase-finder', 'at the end of the day we won. at the end of the day we lost.'),
    ).toBe('2× at the end of the day we'));
  it('styles fancy text with the Letterlike holes', () =>
    expect(run('fancy-text-generator', 'CH')).toContain('Double-struck: ℂℍ'));
  it('splits and merges CSV columns', () => {
    expect(
      run('csv-split-column', 'name,age\nAda Lovelace,36', { column: 'name', separator: ' ' }),
    ).toBe('name 1,name 2,age\nAda,Lovelace,36');
    expect(
      run('csv-merge-columns', 'first,last,age\nAda,Lovelace,36', {
        first: '1',
        second: '2',
        separator: ' ',
      }),
    ).toBe('age,first last\n36,Ada Lovelace');
  });
  it('cleans CSV', () => {
    expect(
      run('csv-cleaner', 'First Name, Age \n Ada ,36\n\n Ada,36\nLin', { headers: 'snake' }),
    ).toBe(
      'first_name,age\nAda,36\nLin,\n\n# 2 rows kept; empty rows and 1 duplicate rows removed.',
    );
  });
  it('generates a JSON Schema', () => {
    const schema = JSON.parse(run('json-schema', '{"id":1,"email":"a@b.co","tags":["x"]}'));
    expect(schema.properties.id).toEqual({ type: 'integer' });
    expect(schema.properties.email.format).toBe('email');
    expect(schema.properties.tags).toEqual({ type: 'array', items: { type: 'string' } });
  });
  it('makes mock rows', () => {
    expect(JSON.parse(run('mock-json', '', { rows: '3' }))).toHaveLength(3);
    expect(run('mock-csv', '', { rows: '2' }).split('\n')).toHaveLength(3);
    expect(() => run('mock-csv', '', { rows: '5000' })).toThrow();
  });
  it('converts YAML and JSON both ways', () => {
    expect(JSON.parse(run('yaml-to-json', 'a: &x 1\nb: *x\nlist:\n  - one'))).toEqual({
      a: 1,
      b: 1,
      list: ['one'],
    });
    expect(run('json-to-yaml', '{"a":[1,2]}')).toBe('a:\n  - 1\n  - 2\n');
    expect(() => run('yaml-to-json', 'a: [1')).toThrow(/Not valid YAML/);
  });
  it('formats and validates XML', () => {
    expect(run('xml-formatter', '<a><b>hi</b><c/></a>')).toBe('<a>\n  <b>hi</b>\n  <c/>\n</a>');
    expect(() => run('xml-validator', '<a><b></a>')).toThrow('</a> closes <b>.');
    expect(() => run('xml-validator', '<a>x & y</a>')).toThrow(/&amp;/);
    expect(run('xml-validator', '<?xml version="1.0"?><root><i/></root>')).toContain(
      'Root element: root',
    );
  });
  it('formats and minifies SQL without touching strings', () => {
    expect(run('sql-minifier', "SELECT  a , b -- note\nFROM t WHERE x = 'a  b'")).toBe(
      "SELECT a,b FROM t WHERE x='a  b'",
    );
    expect(run('sql-formatter', "select a,b from t where x='a and b' and y=1")).toBe(
      "SELECT\n  a, b\nFROM\n  t\nWHERE\n  x = 'a and b'\n  AND y = 1",
    );
  });
  it('formats CSS', () =>
    expect(run('css-formatter', 'a{color:red;margin:0}@media (max-width:1px){b{c:d}}')).toBe(
      'a {\n  color: red;\n  margin: 0\n}\n\n@media (max-width:1px) {\n  b {\n    c: d\n  }\n}',
    ));
  it('converts curl commands', () => {
    const curl = `curl -X POST 'https://api.x.dev/items' -H 'Content-Type: application/json' -d '{"a":1}'`;
    expect(run('fetch-generator', curl)).toContain(`body: "{\\"a\\":1}"`);
    expect(run('curl-converter', curl, { target: 'python' })).toContain(
      'requests.request(\n    "POST",',
    );
    expect(run('httpie-generator', 'curl https://x.dev -u me:pw')).toContain(
      "'Authorization:Basic bWU6cHc='",
    );
    expect(run('fetch-generator', 'curl -d a=1 https://x.dev')).toContain("method: 'POST'");
    expect(() => run('fetch-generator', 'wget x')).toThrow(/curl/);
  });
  it('builds curl and commit messages', () => {
    expect(
      run('curl-generator', '', {
        url: 'https://x.dev',
        method: 'POST',
        headers: 'Accept: json',
        body: "it's",
      }),
    ).toBe("curl -X POST 'https://x.dev' \\\n  -H 'Accept: json' \\\n  --data-raw 'it'\\''s'");
    expect(
      run('conventional-commit', '', {
        type: 'fix',
        scope: 'api',
        description: 'Handle empty body.',
        breaking: 'yes',
      }),
    ).toBe('fix(api)!: handle empty body\n\nBREAKING CHANGE: Handle empty body.');
  });
  it('calculates semver', () => {
    const out = run('semver-calculator', '1.4.2', {
      range: '^1.2.0 || ^2',
      compare: '1.4.2-beta.1',
    });
    expect(out).toContain('Satisfies ^1.2.0 || ^2: Yes');
    expect(out).toContain('Compared with 1.4.2-beta.1: newer');
    expect(run('semver-calculator', '0.3.1', { range: '^0.2.0' })).toContain(
      'Yes'.replace('Yes', 'No'),
    );
    expect(run('semver-calculator', '1.9.0', { range: '~1.8.0' })).toContain(': No');
  });
  it('splits and extracts with regex', () => {
    expect(run('regex-splitter', 'a, b,c', { pattern: ',\\s*' })).toBe('a\nb\nc');
    expect(run('regex-match-extractor', 'x=1 y=22', { pattern: '(\\w)=(\\d+)' })).toBe(
      'x=1  →  $1=x  $2=1\ny=22  →  $1=y  $2=22',
    );
  });
  it('does IPv4 and IPv6 network maths', () => {
    expect(run('cidr-splitter', '10.0.0.0/24', { prefix: '26' }).split('\n')[3]).toBe(
      '10.0.0.192/26  (10.0.0.192 – 10.0.0.255)',
    );
    expect(run('ip-range-to-cidr', '192.168.1.10 - 192.168.1.20')).toBe(
      '192.168.1.10/31\n192.168.1.12/30\n192.168.1.16/30\n192.168.1.20/32',
    );
    const v6 = run('ipv6-calculator', '2001:0db8:0000:0000:0000:0000:0000:0001/64');
    expect(v6).toContain('Compressed: 2001:db8::1');
    expect(v6).toContain('Last address: 2001:db8::ffff:ffff:ffff:ffff');
    expect(v6).toContain('Type: Global unicast');
  });
  it('converts viewport units and grid widths', () => {
    expect(run('viewport-calculator', '144 5vw', { width: '1440', height: '900' })).toBe(
      '144px: 10vw, 16vh\n5vw: 72px',
    );
    expect(
      run('grid-calculator', '', { container: '1200', columns: '12', gutter: '24' }),
    ).toContain('Column width: 78px');
  });
  it('optimizes and inspects SVG', () => {
    const svg =
      '<?xml version="1.0"?><!-- c --><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" inkscape:version="1"><metadata>x</metadata>\n  <path d="M1.234567 2"/></svg>';
    expect(run('svg-optimizer', svg)).toMatch(
      /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 10 10"><path d="M1.234 2"\/><\/svg>/,
    );
    expect(run('svg-inspector', '<svg viewBox="0 0 1 1"><script/></svg>')).toContain(
      'Scripts: Yes',
    );
  });
  it('finds git commands', () =>
    expect(run('git-commands', 'undo commit')).toContain('git reset --soft HEAD~1'));
  it('returns undefined for other tools', () =>
    expect(runBatchTwoTool('nope', '', {})).toBeUndefined());
});
