"""Audit an exported INAZINA Pages folder without fetching external resources."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
import sys

BASE = 'https://winterliy.github.io/INAZINA/'
ROUTES = ('#invite', '#support', 'help/', 'operations/', 'terms/', 'privacy/',
          'notices/', 'naru/?route=/board')


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.ids = set()
        self.images = []
        self.links = []
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get('id'):
            self.ids.add(a['id'])
        if tag == 'img':
            self.images.append((a.get('src') or '', 'alt' in a))
        if tag == 'a' and a.get('href'):
            self.links.append(a['href'])


def audit(root):
    pages = {p.relative_to(root).as_posix(): Page(p.read_text(encoding='utf8'))
             for p in root.rglob('*.html')
             if p.resolve().is_relative_to(root.resolve())}
    if 'index.html' not in pages:
        raise ValueError('INAZINA 공개 내보내기 폴더의 index.html이 필요합니다.')
    issues = set()
    for name, page in pages.items():
        refs = [(link, False) for link in page.links]
        if name == 'index.html':
            refs.extend((path, False) for path in ROUTES)
        for src, alt in page.images:
            if not alt:
                issues.add((name, '대체 텍스트 누락', src))
            if not src:
                issues.add((name, '이미지 경로 누락', ''))
            else:
                refs.append((src, True))
        for ref, image in refs:
            target = urljoin(BASE + name, ref)
            if not target.startswith(BASE):
                if image and not target.startswith('data:'):
                    issues.add((name, '외부 이미지 확인', ref))
                continue
            url = urlsplit(target[len(BASE):])
            path = unquote(url.path)
            if not path or path.endswith('/'):
                path += 'index.html'
            file = (root / path).resolve()
            if not file.is_relative_to(root.resolve()) or not file.is_file():
                issues.add((name, '이미지 없음' if image else '링크 확인', ref))
            elif path in pages and url.fragment and unquote(url.fragment) not in pages[path].ids:
                issues.add((name, '이동 위치 확인', ref))
    return sorted(issues)


if __name__ == '__main__':
    for item in audit(Path(sys.argv[1])):
        print(*item, sep='\t')
