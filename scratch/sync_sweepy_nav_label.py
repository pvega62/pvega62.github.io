"""Copy the updated Sweepy suite label from Docusaurus into both portfolio nav menus.

Docusaurus retranslated the Sweepy category title in ar, es, ja, and zh.
This replaces the stale anchor text in softwareDocsSubmenuMenu and
softwareDocsSubmenuMobileMenu on every page of those locales.

Byte-level read/write keeps CRLF line endings and UTF-8 intact. Each
replacement is counted and asserted, so a partially updated page fails loudly.
"""
import json
from pathlib import Path

DOC_ROOT = Path(r'c:\Users\vegap\OneDrive\Documents\GitHub\docusaurus')
HTML_ROOT = Path(r'c:\Users\vegap\OneDrive\Documents\GitHub\pvega62.github.io')
PAGES = ['index.html', 'aboutme.html', 'articles.html',
         'technical-writing-hardware.html', 'uxwriting.html']
LOCALES = ['ar', 'es', 'ja', 'zh']
KEY = 'sidebar.tutorialSidebar.category.Automated job search with Sweepy'

STALE = {
    'ar': 'البحث الآلي عن الوظائف باستخدام Sweepy',
    'es': 'Búsqueda de empleo automatizada con Sweepy',
    'ja': 'Sweepyによる求人検索の自動化',
    'zh': '使用 Sweepy 自动搜索职位',
}

updated_files = updated_anchors = 0
for loc in LOCALES:
    cur = json.loads(
        (DOC_ROOT / 'i18n' / loc / 'docusaurus-plugin-content-docs' / 'current.json')
        .read_text(encoding='utf-8')
    )
    fresh = cur[KEY]['message']
    old, new = STALE[loc], fresh
    if old == new:
        raise RuntimeError(f'{loc}: stale label matches current label')

    for page in PAGES:
        fp = HTML_ROOT / loc / page
        text = fp.read_bytes().decode('utf-8')
        count = text.count(f'>{old}</a>')
        if count != 2:  # desktop menu + mobile menu
            raise RuntimeError(f'{fp}: expected 2 anchors, found {count}')
        text = text.replace(f'>{old}</a>', f'>{new}</a>')
        fp.write_bytes(text.encode('utf-8'))
        updated_files += 1
        updated_anchors += count

print(f'Updated {updated_files} files ({updated_anchors} anchors)')
