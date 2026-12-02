"""Fail CI on static-output SEO regressions; never execute client JavaScript."""
import importlib.util
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

spec = importlib.util.spec_from_file_location('seo_inventory', Path(__file__).with_name('seo-inventory.py'))
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


BANNED_CLAIM = re.compile(r'100% (?:secure|private|safe)|pixel[- ]perfect|\bunlimited\b|offline from (?:the )?first visit', re.I)


def check(result, source, root, origin):
    failures = []
    rows = {row['pathname']: row for row in result['routes']}
    approved = {page['pathname']: page for page in source['seoPages'] if page['seoEligible']}
    for page in source.get('informationPages', []):
        approved[page['pathname']] = {**page, 'lastSubstantialModification': page['modifiedOn']}
    if approved and not origin:
        failures.append('Published pages require NEXT_PUBLIC_SITE_URL.')
    for page in source['seoPages']:
        row = rows.get(page['pathname'])
        if page['availability'] == 'available' and not (row and row['htmlExists']):
            failures.append(f"Available tool has no HTML: {page['id']}")
        if page['availability'] == 'unavailable' and row and row['htmlExists']:
            failures.append(f"Unimplemented capability has published HTML: {page['id']}")
    for row in result['routes']:
        path = row['pathname']
        if not row['htmlExists'] or row['classification'] == 'not-found':
            if row['inSitemap']:
                failures.append(f'Unpublished/error route in sitemap: {path}')
            continue
        for issue in ('missing-or-multiple-title', 'missing-or-multiple-h1', 'missing-description',
                      'empty-static-main', 'duplicate-title', 'duplicate-description', 'no-inbound-static-link'):
            if issue in row['remediation']:
                failures.append(f'{path}: {issue}')
        if row['indexableInHtml'] != (path in approved):
            failures.append(f'{path}: HTML indexability differs from the reviewed publishing policy')
        if row['metadataCounts'].get('description') != 1 or row['metadataCounts'].get('robots') != 1:
            failures.append(f'{path}: expected one description and robots declaration')
        if row['inSitemap'] != (path in approved):
            failures.append(f'{path}: sitemap differs from reviewed publishing policy')
        expected = origin + path if origin else None
        if expected and row['canonical'] != [expected]:
            failures.append(f'{path}: expected exactly one self-referential canonical on configured host')
        if not expected and row['canonical']:
            failures.append(f'{path}: canonical emitted without an approved origin setting')
        if expected:
            social = row['socialMetadata']
            for key, value in [('og:url', expected), ('og:title', row['title'][0]),
                               ('og:description', row['description']), ('twitter:title', row['title'][0]),
                               ('twitter:description', row['description'])]:
                if social.get(key) != value:
                    failures.append(f'{path}: social metadata mismatch for {key}')
            image = social.get('og:image', '')
            if not image.startswith(origin + '/') or not (root / urlsplit(image).path.lstrip('/')).is_file():
                failures.append(f'{path}: social image must be an existing same-origin asset')
        if path in approved:
            if row['staticMainCharacters'] < 300:
                failures.append(f'{path}: published page lacks substantial static content')
            if row['crawlDepthFromHome'] is None:
                failures.append(f'{path}: no crawlable static path from the homepage')
            review = source['seoReviews'].get(approved[path].get('id'), {})
            for evidence in review.get('verification', {}).get('evidence', []):
                if not Path(evidence).is_file(): failures.append(f'{path}: missing verification evidence {evidence}')
        claim = BANNED_CLAIM.search(row['mainText'])
        if claim:
            failures.append(f'{path}: unverifiable claim "{claim.group(0)}"')
        for schema in row['structuredData']:
            if not isinstance(schema, (dict, list)) or (isinstance(schema, dict) and schema.get('invalidJson')):
                failures.append(f'{path}: malformed JSON-LD')
            if 'aggregateRating' in json.dumps(schema) or 'reviewRating' in json.dumps(schema):
                failures.append(f'{path}: review/rating markup needs an explicitly verified source policy')
    for broken in result['brokenInternalLinks']:
        failures.append(f"Broken internal link: {broken['source']} -> {broken['target']}")
    sitemap_file = root / 'sitemap.xml'
    if not sitemap_file.is_file():
        failures.append('Missing generated sitemap.xml')
    else:
        try:
            xml = ElementTree.parse(sitemap_file)
            locs = [n.text or '' for n in xml.iter() if n.tag.endswith('}loc')]
            expected_urls = sorted(origin + path for path in approved) if origin else []
            if sorted(locs) != expected_urls:
                failures.append('Sitemap canonical URL set does not match approved pages')
            for node in xml.iter():
                if node.tag.endswith('}url'):
                    values = {n.tag.rsplit('}', 1)[-1]: n.text for n in node}
                    path = urlsplit(values.get('loc') or '').path
                    if values.get('lastmod') != approved.get(path, {}).get('lastSubstantialModification'):
                        failures.append(f'{path}: lastmod differs from reviewed significant-change date')
        except ElementTree.ParseError:
            failures.append('Sitemap is invalid XML')
    robots = (root / 'robots.txt').read_text(encoding='utf-8') if (root / 'robots.txt').is_file() else ''
    if not robots: failures.append('Missing robots.txt')
    if approved and f'Sitemap: {origin}/sitemap.xml' not in robots:
        failures.append('Robots does not advertise the approved sitemap')
    if not approved and 'Sitemap:' in robots:
        failures.append('Robots advertises an empty/unapproved sitemap')
    if approved and ('X-Robots-Tag: noindex' in (root / '_headers').read_text(encoding='utf-8')):
        failures.append('Host headers can block approved pages; inspect header policy before release')
    return failures


if __name__ == '__main__':
    root = Path('apps/web/out')
    source = json.loads(Path('.bench/tool-ux-inventory.json').read_text(encoding='utf-8'))
    ledger = json.loads(Path('data/tool_verification.json').read_text(encoding='utf-8'))
    origin = os.environ.get('NEXT_PUBLIC_SITE_URL', '').rstrip('/')
    result = audit.inventory(root, source['allTools'], ledger, origin)
    failures = check(result, source, root, origin)
    Path('.bench/seo-check.json').write_text(json.dumps({'pass': not failures, 'failures': failures, 'summary': result['summary']}, indent=2) + '\n', encoding='utf-8')
    for failure in failures:
        print(failure, file=sys.stderr)
    print(f"SEO output check: {result['summary']['htmlRoutes']} HTML routes; {len(failures)} failures.")
    sys.exit(bool(failures))
