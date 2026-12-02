import importlib.util
import tempfile
import unittest
from pathlib import Path
from urllib.parse import urlsplit

module = importlib.util.spec_from_file_location('check_seo', Path(__file__).resolve().parents[2] / 'scripts/check-seo.py')
seo = importlib.util.module_from_spec(module)
module.loader.exec_module(seo)


class StaticOutputTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.root = Path(self.directory.name)
        self.addCleanup(self.directory.cleanup)
        self.tool = {'id':'synthetic', 'route':'/tools/synthetic/', 'status':'implemented', 'fidelity':'best-effort', 'category':'test', 'seo':{'description':'A synthetic test tool'}}
        self.source = {'allTools':[self.tool], 'seoPages':[{'id':'synthetic','pathname':'/tools/synthetic/','availability':'available','seoEligible':False}], 'seoReviews':{}}
        (self.root / 'robots.txt').write_text('User-agent: *\nAllow: /\n', encoding='utf-8')
        (self.root / 'sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>', encoding='utf-8')
        (self.root / '_headers').write_text('', encoding='utf-8')
        self.page('/', 'Home', '/tools/synthetic/')
        self.page('/tools/synthetic/', 'Synthetic tool', '/')

    def page(self, route, title, href, extra='', robots='noindex, follow'):
        path = self.root / route.lstrip('/') / 'index.html'
        path.parent.mkdir(parents=True, exist_ok=True)
        fragment = seo.audit.Page()
        fragment.feed(extra)
        if fragment.canonicals:
            canonical = fragment.canonicals[0]
            origin = 'https://' + urlsplit(canonical).netloc
            image = self.root / 'icons/icon-512.png'
            image.parent.mkdir(exist_ok=True)
            image.write_bytes(b'synthetic image asset')
            extra += ''.join(f'<meta property="{key}" content="{value}">' for key,value in [
                ('og:url', canonical), ('og:title', title), ('og:description', title + ' description'),
                ('twitter:title', title), ('twitter:description', title + ' description'),
                ('og:image', origin + '/icons/icon-512.png')])
        path.write_text(f"<html><head><title>{title}</title><meta content='{title} description' name='description'><meta name='robots' content='{robots}'>{extra}</head><body><main><h1><span>{title}</span></h1><p>Useful original task explanation.</p><a href='{href}'>Related page</a></main></body></html>", encoding='utf-8')

    def result(self, origin=''):
        return seo.audit.inventory(self.root, [self.tool], {'tools':[]}, origin)

    def failures(self, origin=''):
        return seo.check(self.result(origin), self.source, self.root, origin)

    def test_nonpublished_export_with_crawlable_links_is_valid(self):
        self.assertEqual(self.failures(), [])

    def test_unverified_html_cannot_enable_indexing(self):
        self.page('/tools/synthetic/', 'Synthetic tool', '/', robots='index, follow')
        self.assertTrue(any('indexability' in issue for issue in self.failures()))

    def test_html_parser_handles_quotes_entities_and_ignores_scripts(self):
        page = seo.audit.Page()
        page.feed("<title>A &amp; B</title><main><h1>A <em>real</em> tool</h1><script>PRIVATE SCRIPT TEXT</script><p>Visible &lt;example&gt;</p></main><link href='https://host.site/a/?x=1&amp;y=2' rel='canonical'>")
        self.assertEqual(page.titles, ['A & B'])
        self.assertEqual(page.h1, ['A real tool'])
        self.assertEqual(page.canonicals, ['https://host.site/a/?x=1&y=2'])
        self.assertNotIn('PRIVATE SCRIPT TEXT', ' '.join(page.main))

    def test_broken_links_orphans_and_duplicate_titles_are_detected(self):
        self.page('/', 'Home', '/missing/')
        self.page('/tools/synthetic/', 'Home', '/')
        failures = self.failures()
        self.assertTrue(any('Broken internal link' in issue for issue in failures))
        self.assertTrue(any('no-inbound' in issue for issue in failures))
        self.assertTrue(any('duplicate-title' in issue for issue in failures))

    def test_inbound_links_in_a_disconnected_cycle_do_not_make_a_route_discoverable(self):
        self.page('/', 'Home', '/')
        self.page('/tools/synthetic/', 'Synthetic tool', '/group/', robots='index, follow')
        self.page('/group/', 'Tools group', '/tools/synthetic/')
        self.source['seoPages'][0]['seoEligible'] = True
        row = next(row for row in self.result()['routes'] if row['pathname'] == '/tools/synthetic/')
        self.assertEqual(row['inboundLinks'], ['/group/'])
        self.assertIsNone(row['crawlDepthFromHome'])
        self.assertIn('/tools/synthetic/: no crawlable static path from the homepage', self.failures())

    def test_static_path_counts_absolute_same_origin_links_but_skips_nofollow_and_templates(self):
        origin = 'https://host.site'
        self.page('/', 'Home', origin + '/group/')
        self.page('/group/', 'Tools group', '/tools/synthetic/')
        def tool_row():
            return next(row for row in self.result(origin)['routes'] if row['pathname'] == '/tools/synthetic/')
        self.assertEqual(tool_row()['crawlDepthFromHome'], 2)
        self.page('/', 'Home', '/', extra='<template><a href="/tools/synthetic/">Hidden</a></template><a href="/group/" rel="nofollow noopener">Excluded link</a>')
        self.assertIsNone(tool_row()['crawlDepthFromHome'])

    def test_canonicals_must_be_absolute_self_referential_and_single(self):
        origin = 'https://kitolune.vercel.app'
        self.page('/', 'Home', '/tools/synthetic/', extra=f"<link rel='canonical' href='{origin}/'>")
        self.page('/tools/synthetic/', 'Synthetic tool', '/', extra=f"<link href='{origin}/tools/synthetic/' rel='canonical'>")
        self.assertEqual(self.failures(origin), [])
        self.assertTrue(any('without an approved origin' in issue for issue in self.failures()))
        self.page('/tools/synthetic/', 'Synthetic tool', '/', extra="<link rel='canonical' href='/tools/synthetic/'>")
        self.assertTrue(any('self-referential' in issue for issue in self.failures(origin)))

    def test_unapproved_sitemap_entries_and_invalid_jsonld_fail(self):
        (self.root / 'sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://host.site/tools/synthetic/</loc></url></urlset>', encoding='utf-8')
        self.page('/tools/synthetic/', 'Synthetic tool', '/', extra='<script type="application/ld+json">{broken}</script>')
        failures = self.failures()
        self.assertTrue(any('sitemap' in issue.lower() for issue in failures))
        self.assertTrue(any('JSON-LD' in issue for issue in failures))

    def test_missing_html_for_an_available_feature_fails(self):
        (self.root / 'tools/synthetic/index.html').unlink()
        self.assertTrue(any('Available tool has no HTML' in issue for issue in self.failures()))

    def test_duplicate_description_tags_are_rejected(self):
        self.page('/tools/synthetic/', 'Synthetic tool', '/', extra='<meta name="description" content="second">')
        self.assertTrue(any('one description' in issue for issue in self.failures()))


    def test_approved_information_page_has_no_tool_review_to_look_up(self):
        origin = 'https://kitolune.ayushh.in'
        body = 'Useful original explanation of the local toolkit. ' * 8
        self.page('/', 'Home', '/tools/synthetic/', f'<link rel="canonical" href="{origin}/">{body}', robots='index, follow')
        self.source['informationPages'] = [{'pathname': '/', 'modifiedOn': '2026-11-06'}]
        self.assertFalse([f for f in self.failures(origin) if f.startswith('/: orphaned')])

    def test_unverifiable_claim_in_static_text_fails(self):
        self.page('/tools/synthetic/', 'Synthetic tool', '/', '')
        path = self.root / 'tools/synthetic/index.html'
        path.write_text(path.read_text(encoding='utf-8').replace('Useful original', 'Unlimited, pixel-perfect'), encoding='utf-8')
        self.assertTrue(any('unverifiable claim' in f for f in self.failures()))

if __name__ == '__main__':
    unittest.main()
