"""Checks that every local file the site refers to exists, spelled with exactly the same upper and lower case.

Windows ignores case and GitHub Pages does not, so `assets/img/Gus.png` can work on a laptop and 404 online.
This reads the HTML, CSS and JavaScript, collects every local reference (href, src, srcset, url(...) and the asset
paths the scripts use) and fails if one is missing, is spelled differently, or starts with "/", which on a project
site points outside https://ciprian-mx.github.io/personal-website/.

The deploy workflow runs it before publishing. To run it yourself, from the repository root:
    python tools/check_links.py
"""
import os
import posixpath
import re
import sys
from urllib.parse import unquote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_DIRS = {'.git', '.github', 'tools', '_site', 'node_modules', '__pycache__'}

EXTERNAL = re.compile(r'^(?:[a-z][a-z0-9+.-]*:|//|#|\$\{)', re.I)  # http:, mailto:, data:, //cdn, #anchors, templates
HTML_ATTR = re.compile(r'''\b(?:href|src|poster|data-src)\s*=\s*(["'])(.*?)\1''', re.I | re.S)
SRCSET = re.compile(r'''\bsrcset\s*=\s*(["'])(.*?)\1''', re.I | re.S)
CSS_URL = re.compile(r'''url\(\s*(["']?)([^"')]+?)\1\s*\)''', re.I)
JS_PATH = re.compile(r'''(["'`])((?:\./)?(?:assets|resume)/[^"'`\s$]*|[\w][\w./-]*\.(?:html|pdf|png|webp|jpe?g|gif|svg|woff2|mp3|ogg|wav))\1''')


def exists_exact(rel):
    """True if the path exists with exactly this spelling, whatever the operating system."""
    cur = ROOT
    for part in rel.split('/'):
        if part in ('', '.'):
            continue
        try:
            names = os.listdir(cur)
        except (NotADirectoryError, FileNotFoundError):
            return False
        if part not in names:
            return False
        cur = os.path.join(cur, part)
    return True


def check(ref, base, where, problems, seen):
    ref = ref.strip()
    if not ref or EXTERNAL.match(ref):
        return
    path = unquote(ref.split('#')[0].split('?')[0])
    if not path:
        return
    if path.startswith('/'):
        problems.append(f'{where}: "{ref}" starts with "/", which points outside the project site on GitHub Pages')
        return
    rel = posixpath.normpath(posixpath.join(base, path))
    if rel.startswith('..'):
        problems.append(f'{where}: "{ref}" points outside the repository')
        return
    seen.add(rel)
    if not exists_exact(rel):
        problems.append(f'{where}: "{ref}" -> {rel} does not exist (check the upper and lower case)')


def main():
    problems, seen, files = [], set(), 0
    for d, dirs, names in os.walk(ROOT):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        for name in sorted(names):
            ext = os.path.splitext(name)[1].lower()
            if ext not in ('.html', '.css', '.js'):
                continue
            full = os.path.join(d, name)
            rel_file = os.path.relpath(full, ROOT).replace(os.sep, '/')
            here = posixpath.dirname(rel_file)
            text = open(full, encoding='utf-8').read()
            if ext in ('.html', '.css'):  # an @supports (...) test never loads the url() inside it; blank it out, keeping line numbers
                text = re.sub(r'@supports[^{]*', lambda m: re.sub(r'[^\n]', ' ', m.group(0)), text)
            files += 1
            lines = lambda pos: text.count('\n', 0, pos) + 1
            if ext == '.html':
                for m in HTML_ATTR.finditer(text):
                    check(m.group(2), here, f'{rel_file}:{lines(m.start())}', problems, seen)
                for m in SRCSET.finditer(text):
                    for part in m.group(2).split(','):
                        check(part.strip().split(' ')[0], here, f'{rel_file}:{lines(m.start())}', problems, seen)
                for m in CSS_URL.finditer(text):  # inline styles resolve against the page
                    check(m.group(2), here, f'{rel_file}:{lines(m.start())}', problems, seen)
            elif ext == '.css':
                for m in CSS_URL.finditer(text):  # stylesheets resolve against their own folder
                    check(m.group(2), here, f'{rel_file}:{lines(m.start())}', problems, seen)
            else:
                for m in JS_PATH.finditer(text):  # scripts build paths relative to the page, which sits at the root
                    check(m.group(2), '', f'{rel_file}:{lines(m.start())}', problems, seen)
    if problems:
        print(f'{len(problems)} broken reference(s):')
        print('\n'.join('  ' + p for p in problems))
        sys.exit(1)
    print(f'All {len(seen)} local files referenced from {files} HTML, CSS and JavaScript files exist, spelled exactly.')


if __name__ == '__main__':
    main()
