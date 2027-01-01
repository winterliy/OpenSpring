from audit import audit, Path, ROUTES
from tempfile import TemporaryDirectory

with TemporaryDirectory(dir=Path(__file__).parent) as folder:
    root = Path(folder)
    for route in ROUTES:
        if not route.startswith('#'):
            page = root / route.split('?')[0] / 'index.html'
            page.parent.mkdir()
            page.write_text('<a href="../#invite">홈</a>')
    (root / 'index.html').write_text(
        '<p id="invite"></p><img src="missing.png"><img src="ok.png" alt="">'
        '<a href="/INAZINA/help/">도움말</a><a href="https://example.org/">외부</a>')
    (root / 'ok.png').touch()
    assert set(audit(root)) == {
        ('index.html','이동 위치 확인','#support'),
        ('index.html','이미지 없음','missing.png'),
        ('index.html','대체 텍스트 누락','missing.png')}
print("INAZINA offline asset and route checks OK")
