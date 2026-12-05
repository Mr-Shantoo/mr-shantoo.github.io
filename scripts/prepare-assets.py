"""One-time asset preparation. Requires Pillow; not part of the site build."""
import json
import shutil
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
hero = root / 'public/hero'
fonts = root / 'public/fonts'
hero.mkdir(parents=True, exist_ok=True)
fonts.mkdir(parents=True, exist_ok=True)
for theme, source in [('day', 'ChatGPT Image Dec 5, 2026, 04_41_16 PM-1.png'), ('night', 'ChatGPT Image Dec 5, 2026, 04_41_17 PM-2.png')]:
    Image.open(root / 'design' / source).save(hero / f'{theme}.webp', quality=82, method=6)
for name, weights in [('barlow-condensed', [600, 700]), ('inter', [400, 500, 600]), ('ibm-plex-mono', [400, 500])]:
    package = root / 'node_modules/@fontsource' / name
    for weight in weights:
        filename = f'{name}-latin-{weight}-normal.woff2'
        shutil.copyfile(package / 'files' / filename, fonts / filename)
    shutil.copyfile(package / 'LICENSE', fonts / f'{name}-LICENSE.txt')

# A valid, explicitly labeled placeholder rather than a broken CV link.
text = json.loads((root / 'src/content/site.json').read_text(encoding='utf-8'))['todos']['cv']
escaped = text.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')
stream = f'BT /F1 12 Tf 40 750 Td ({escaped}) Tj ET'.encode()
objects = [
    b'<< /Type /Catalog /Pages 2 0 R >>',
    b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    b'<< /Length ' + str(len(stream)).encode() + b' >>\nstream\n' + stream + b'\nendstream',
]
pdf = b'%PDF-1.4\n'
offsets = []
for index, obj in enumerate(objects, 1):
    offsets.append(len(pdf))
    pdf += f'{index} 0 obj\n'.encode() + obj + b'\nendobj\n'
xref = len(pdf)
pdf += b'xref\n0 6\n0000000000 65535 f \n'
pdf += b''.join(f'{offset:010} 00000 n \n'.encode() for offset in offsets)
pdf += b'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + str(xref).encode() + b'\n%%EOF\n'
(root / 'public/cv.pdf').write_bytes(pdf)
