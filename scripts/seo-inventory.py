"""Audit actual exported HTML without executing JavaScript. Python stdlib only."""
import argparse
import json
import os
from collections import Counter, defaultdict, deque
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
from xml.etree import ElementTree


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.titles, self.h1, self.meta, self.canonicals, self.links, self.schemas = [], [], {}, [], [], []
        self.followable_links = set()
        self.body, self.main = [], []
        self.meta_counts = Counter()
        self.capture = None
        self.buffer = []
        self.ignored = 0
        self.main_depth = 0
        self.jsonld = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'meta':
            name = attrs.get('name', attrs.get('property', ''))
            self.meta[name] = attrs.get('content', '')
            self.meta_counts[name] += 1
        if tag == 'link' and 'canonical' in attrs.get('rel', '').split():
            self.canonicals.append(attrs.get('href', ''))
        if tag == 'a' and attrs.get('href') and not self.ignored:
            self.links.append(attrs['href'])
            if 'nofollow' not in (attrs.get('rel') or '').lower().split():
                self.followable_links.add(attrs['href'])
        if tag == 'main':
            self.main_depth += 1
        if tag in ('script', 'style', 'template'):
            self.ignored += 1
            if tag == 'script' and attrs.get('type') == 'application/ld+json':
                self.jsonld = True
                self.buffer = []
        if tag in ('title', 'h1'):
            self.capture, self.buffer = tag, []

    def handle_endtag(self, tag):
        if tag == 'script' and self.jsonld:
            try:
                self.schemas.append(json.loads(''.join(self.buffer)))
            except json.JSONDecodeError:
                self.schemas.append({'invalidJson': True})
            self.jsonld = False
            self.buffer = []
        if tag in ('script', 'style', 'template'):
            self.ignored = max(0, self.ignored - 1)
        if tag == self.capture:
            (self.titles if tag == 'title' else self.h1).append(' '.join(''.join(self.buffer).split()))
            self.capture, self.buffer = None, []
        if tag == 'main':
            self.main_depth = max(0, self.main_depth - 1)

    def handle_data(self, value):
        if self.jsonld or self.capture:
            self.buffer.append(value)
        if not self.ignored:
            self.body.append(value)
            if self.main_depth:
                self.main.append(value)


def route_for(path, root):
    relative = path.relative_to(root).as_posix()
    return '/' if relative == 'index.html' else '/' + (relative[:-10] if relative.endswith('index.html') else relative)


ERROR_ROUTES = {'/404.html', '/404/', '/_not-found/'}


def inventory(root, registry, ledger, origin=''):
    by_route = defaultdict(list)
    for tool in registry:
        by_route[tool['route']].append(tool)
    parsed = {}
    for path in sorted(root.rglob('*.html')):
        page = Page()
        page.feed(path.read_text(encoding='utf-8'))
        parsed[route_for(path, root)] = page
    sitemap = set()
    for path in root.glob('*sitemap*.xml'):
        for node in ElementTree.parse(path).iter():
            if node.tag.endswith('}loc') or node.tag == 'loc':
                sitemap.add(urlsplit(node.text or '').path)
    inbound = defaultdict(set)
    outbound = defaultdict(set)
    broken = []
    site_origin = origin.rstrip('/') or 'https://audit.invalid'
    site_url = urlsplit(site_origin)
    for route, page in parsed.items():
        for href in page.links:
            url = urlsplit(urljoin(site_origin + route, href))
            if (url.scheme, url.netloc) != (site_url.scheme, site_url.netloc):
                continue
            target = unquote(url.path)
            if target in parsed:
                if target != route:
                    inbound[target].add(route)
                    if href in page.followable_links and target not in ERROR_ROUTES:
                        outbound[route].add(target)
            elif not (root / target.lstrip('/')).is_file():
                broken.append({'source': route, 'target': target})
    crawl_depth = {'/': 0} if '/' in parsed else {}
    queue = deque(crawl_depth)
    while queue:
        route = queue.popleft()
        for target in outbound[route]:
            if target not in crawl_depth:
                crawl_depth[target] = crawl_depth[route] + 1
                queue.append(target)

    verification = defaultdict(set)
    for row in ledger.get('tools', []):
        verification[row['canonicalId']].add(row['verification'])
    rows = []
    for route in sorted(set(parsed) | set(by_route)):
        page, tools = parsed.get(route), by_route.get(route, [])
        states = sorted(set(t['status'] for t in tools))
        if any(s in ('planned', 'blocked') for s in states) and not page:
            classification = 'planned'
        elif not page:
            classification = 'not-found'
        elif route in ERROR_ROUTES:
            classification = 'not-found'
        elif any(t['status'] == 'spike' or t['fidelity'] == 'experimental' for t in tools):
            classification = 'experimental'
        elif tools and all(t['status'] in ('verified', 'released') for t in tools):
            classification = 'working-and-verified'
        elif tools:
            classification = 'real-but-limited'
        else:
            classification = 'utility-private'
        issues = []
        if page:
            if len(page.titles) != 1 or not page.titles[0]: issues.append('missing-or-multiple-title')
            if len(page.h1) != 1 or not page.h1[0]: issues.append('missing-or-multiple-h1')
            if not page.meta.get('description'): issues.append('missing-description')
            if not page.canonicals: issues.append('canonical-origin-unconfigured')
            if not inbound[route] and route != '/' and route not in ERROR_ROUTES: issues.append('no-inbound-static-link')
            if not ' '.join(page.main).strip(): issues.append('empty-static-main')
        rows.append({
            'pathname': route, 'toolIds': [t['id'] for t in tools],
            'category': sorted(set(t['category'] for t in tools)),
            'actualFeatureStatus': states, 'classification': classification,
            'behaviorVerification': sorted(set().union(*(verification[t['id']] for t in tools))) if tools else [],
            'title': page.titles if page else [], 'h1': page.h1 if page else [],
            'description': page.meta.get('description') if page else None,
            'metadataCounts': dict(page.meta_counts) if page else {},
            'socialMetadata': {k:v for k,v in page.meta.items() if k.startswith(('og:', 'twitter:'))} if page else {},
            'canonical': page.canonicals if page else [],
            'robots': page.meta.get('robots') if page else None,
            'indexableInHtml': bool(page and 'noindex' not in page.meta.get('robots', '').lower()),
            'inSitemap': route in sitemap, 'htmlExists': page is not None,
            'deployedHttpStatus': None, 'inboundLinks': sorted(inbound[route]),
            'crawlDepthFromHome': crawl_depth.get(route),
            'contentPurpose': tools[0]['seo']['description'] if tools else 'Site information, navigation or error route',
            'staticMainCharacters': len(' '.join(page.main).strip()) if page else 0,
            'mainText': ' '.join(page.main) if page else '',
            'structuredData': page.schemas if page else [], 'remediation': issues,
        })
    titles = Counter(r['title'][0] for r in rows if len(r['title']) == 1 and r['htmlExists'])
    descriptions = Counter(r['description'] for r in rows if r['description'])
    for row in rows:
        if row['title'] and titles[row['title'][0]] > 1: row['remediation'].append('duplicate-title')
        if row['description'] and descriptions[row['description']] > 1: row['remediation'].append('duplicate-description')
    return {'routes': rows, 'brokenInternalLinks': broken, 'summary': {
        'registeredCapabilities': len(registry), 'htmlRoutes': len(parsed),
        'classifications': dict(Counter(r['classification'] for r in rows)),
        'htmlIndexable': sum(r['indexableInHtml'] for r in rows), 'sitemapUrls': len(sitemap),
        'duplicateTitles': {k:v for k,v in titles.items() if v > 1},
        'duplicateDescriptions': {k:v for k,v in descriptions.items() if v > 1},
        'orphans': sum('no-inbound-static-link' in r['remediation'] for r in rows),
    }}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', default='docs/seo/ROUTE_INVENTORY.json')
    parser.add_argument('--html', default='apps/web/out')
    args = parser.parse_args()
    registry = json.loads(Path('.bench/tool-ux-inventory.json').read_text(encoding='utf-8'))['allTools']
    ledger = json.loads(Path('data/tool_verification.json').read_text(encoding='utf-8'))
    result = inventory(Path(args.html), registry, ledger, os.environ.get('NEXT_PUBLIC_SITE_URL', ''))
    destination = Path(args.out)
    if destination.is_file():
        previous = {row['pathname']: row for row in json.loads(destination.read_text(encoding='utf-8'))['routes']}
        for row in result['routes']:
            old = previous.get(row['pathname'], {})
            for key in ('deployedHttpStatus', 'deployedOrigin', 'deployedObservedAt'):
                if key in old:
                    row[key] = old[key]
    for row in result['routes']:
        row.pop('mainText', None)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(json.dumps(result['summary']))
