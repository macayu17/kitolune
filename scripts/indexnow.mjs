// Tell Bing and other IndexNow engines about published URLs. Run after a deploy with real changes.
// Google does not use IndexNow; submit the sitemap in Search Console for Google.
const host = 'kitolune.com';
const key = 'f7b340ffaced2d0bbb3f08c5aa0658b2';
const sitemap = await (await fetch(`https://${host}/sitemap.xml`)).text();
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const response = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key, keyLocation: `https://${host}/${key}.txt`, urlList }),
});
console.log(`IndexNow: ${urlList.length} URLs, HTTP ${response.status}`);
if (!response.ok) process.exit(1);
