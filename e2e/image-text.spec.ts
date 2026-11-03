import { deflateSync, crc32 } from 'node:zlib';
import { decode } from 'jpeg-js';
import { expect, test } from '@playwright/test';
import { trackToolOutputUrls, watchNetwork } from './support';

const animatedGif = Buffer.from(
  '47494638396101000100800000ffffff00000021f90400000000002c000000000100010000020244010021f90401000000002c00000000010001000002024401003b',
  'hex',
);

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([length, body, sum]);
}

function png(
  width: number,
  height: number,
  paint: (x: number, y: number) => [number, number, number],
): Buffer {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const [red, green, blue] = paint(x, y);
      const index = row + 1 + x * 3;
      raw[index] = red;
      raw[index + 1] = green;
      raw[index + 2] = blue;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const checker = png(32, 24, (x, y) => (((x ^ y) & 1) === 0 ? [220, 30, 40] : [20, 40, 200]));
const red = png(8, 8, () => [200, 20, 20]);
const blue = png(8, 8, () => [20, 20, 200]);

test('image compression keeps the pixels, uses 80 percent quality, and stays on this device', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await trackToolOutputUrls(page);
  await page.goto('/images/image-compress/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'PRIVATE_COLOR.png',
    mimeType: 'image/png',
    buffer: checker,
  });
  await expect(page.getByRole('img', { name: 'Result preview' })).toBeVisible();
  await expect(page.locator('.text-preview')).toContainText(
    'The preview is the image that will download.',
  );
  const firstUrls = await page.evaluate(() => [
    ...(window as unknown as { activeToolUrls: Set<string> }).activeToolUrls,
  ]);
  expect(firstUrls.length).toBeGreaterThan(0);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download', exact: true }).click(),
  ]);
  const output = await download.createReadStream().then(readStream);
  expect(output.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
  const image = decode(output, { useTArray: true, maxResolutionInMP: 1 });
  expect(image.width).toBe(32);
  expect(image.height).toBe(24);
  const sizes = await page.evaluate(
    async (bytes) => {
      const bitmap = await createImageBitmap(
        new Blob([new Uint8Array(bytes)], { type: 'image/png' }),
      );
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('missing canvas');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0);
      const encoded = [];
      for (const quality of [0.8, 0.15]) {
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (value) => (value ? resolve(value) : reject(new Error('missing jpeg'))),
            'image/jpeg',
            quality,
          );
        });
        encoded.push(blob.size);
      }
      bitmap.close();
      return encoded;
    },
    [...checker],
  );
  const high = sizes[0] ?? 0;
  const low = sizes[1] ?? 0;
  expect(Math.abs(output.length - high)).toBeLessThan(Math.abs(output.length - low));
  expect(Math.abs(output.length - high) / high).toBeLessThan(0.05);
  expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_COLOR');
  expect(network.external).toEqual([]);

  await page.locator('input[type=file]').setInputFiles({
    name: 'SECOND_COLOR.png',
    mimeType: 'image/png',
    buffer: red,
  });
  await expect(page.getByRole('img', { name: 'Result preview' })).not.toHaveAttribute(
    'src',
    firstUrls[0] ?? '',
  );
  const nextUrls = await page.evaluate(() => [
    ...(window as unknown as { activeToolUrls: Set<string> }).activeToolUrls,
  ]);
  for (const url of firstUrls) expect(nextUrls).not.toContain(url);
});

test('animated GIFs are refused and a corrupt image has no download', async ({ page }) => {
  await page.goto('/images/image-compress/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'motion.gif',
    mimeType: 'image/gif',
    buffer: animatedGif,
  });
  await expect(page.locator('.text-danger')).toContainText('Animated GIFs are refused.');
  await expect(page.getByRole('link', { name: 'Download', exact: true })).toHaveCount(0);

  await page.locator('input[type=file]').setInputFiles({
    name: 'broken.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not an image'),
  });
  await expect(page.locator('.text-danger')).toContainText('This image could not be decoded.');
  await expect(page.getByRole('link', { name: 'Download', exact: true })).toHaveCount(0);
});

test('GIF first frame saves a PNG and comparison counts sampled pixels', async ({ page }) => {
  await page.goto('/images/gif-split/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'motion.gif',
    mimeType: 'image/gif',
    buffer: animatedGif,
  });
  await expect(page.locator('.text-preview')).toContainText('First frame only.');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download', exact: true }).click(),
  ]);
  const output = await download.createReadStream().then(readStream);
  expect(output.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

  await page.goto('/images/image-compare/');
  await page.locator('input[type=file]').setInputFiles([
    { name: 'red.png', mimeType: 'image/png', buffer: red },
    { name: 'blue.png', mimeType: 'image/png', buffer: blue },
  ]);
  await expect(page.locator('.text-preview')).toContainText(
    /32 by 32 sample\. [1-9]\d* cells differ\./,
  );
  await page.locator('input[type=file]').setInputFiles([
    { name: 'red-a.png', mimeType: 'image/png', buffer: red },
    { name: 'red-b.png', mimeType: 'image/png', buffer: red },
  ]);
  await expect(page.locator('.text-preview')).toContainText('32 by 32 sample. 0 cells differ.');
});

test('image Base64 is complete and oversized text is refused', async ({ page }) => {
  await page.goto('/images/image-to-base64/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'tiny.png',
    mimeType: 'image/png',
    buffer: red,
  });
  const note = page.locator('.text-preview');
  await expect(note).toContainText('data:image/png;base64,');
  const encoded = await note.innerText();
  expect(Buffer.from(encoded.replace(/^data:image\/png;base64,/, ''), 'base64').equals(red)).toBe(
    true,
  );

  await page.locator('input[type=file]').setInputFiles({
    name: 'large.bin',
    mimeType: 'application/octet-stream',
    buffer: Buffer.alloc(256 * 1024 + 1, 7),
  });
  await expect(page.locator('.text-danger')).toContainText('256 KiB');
  await expect(page.getByRole('button', { name: 'Download', exact: true })).toHaveCount(0);
});

test('Unicode Base64, JWT parts, and JSON key order work in the browser', async ({ page }) => {
  const text = 'héllo ☺';
  const encoded = Buffer.from(text, 'utf8').toString('base64');
  await page.goto('/developer/base64-encode/');
  const encode = page.getByRole('button', { name: 'Run tool' });
  await expect(encode).toBeEnabled();
  await page.locator('#base64-encode-text').fill(text);
  await encode.click();
  await expect(page.locator('.text-preview')).toHaveText(encoded);

  await page.goto('/developer/base64-decode/');
  const decodeButton = page.getByRole('button', { name: 'Run tool' });
  await expect(decodeButton).toBeEnabled();
  await page.locator('#base64-decode-text').fill(encoded);
  await decodeButton.click();
  await expect(page.locator('.text-preview')).toHaveText(text);

  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: 'Kitolune', name: text })).toString(
    'base64url',
  );
  await page.goto('/developer/jwt-decoder/');
  const jwtButton = page.getByRole('button', { name: 'Run tool' });
  await expect(jwtButton).toBeEnabled();
  await page.locator('#jwt-decoder-text').fill(`${header}.${payload}.sig`);
  await jwtButton.click();
  const jwt = page.locator('.text-preview');
  await expect(jwt).toContainText('"alg": "none"');
  await expect(jwt).toContainText('"name": "héllo ☺"');
  await expect(jwt).toContainText('The signature is not checked.');

  await page.goto('/developer/json-diff/');
  const diffButton = page.getByRole('button', { name: 'Run tool' });
  await expect(diffButton).toBeEnabled();
  await page.locator('#json-diff-text').fill('{"b":1,"a":{"d":true,"c":[1,2]}}');
  await page.locator('#json-diff-second').fill('{"a":{"c":[1,2],"d":true},"b":1}');
  await diffButton.click();
  await expect(page.locator('.text-preview')).toHaveText('The JSON values match.');
});

async function readStream(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream)
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}
