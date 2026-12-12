"""用語データ(data/part_*.json)を検査・結合し、dist/index.html と dist/terms.json を作る。"""
import json, pathlib, sys, collections, re
root = pathlib.Path(__file__).resolve().parent.parent
seeds = (root/'data/plan/seeds.md').read_text(encoding='utf-8')
areas = {}  # part -> 許可されたarea
for m in re.finditer(r'## (\w) .*?\narea: (.+)', seeds): areas[m.group(1).lower()] = [a.strip() for a in m.group(2).split(',')]
terms, errs, warns = [], [], []
for p in sorted((root/'data').glob('part_*.json')):
    part = p.stem.split('_')[1]
    for t in json.loads(p.read_text(encoding='utf-8')):
        t['part'] = part; t.setdefault('tier', 1); terms.append(t)
need = ['id','ja','en','abbr','aliases','domain','area','type','definition','formula','point','examples','situation','confusable']
seen_id, seen_ja, out = set(), {}, []
for t in terms:
    miss = [k for k in need if k not in t]
    if miss: errs.append(f"{t.get('id')}: {miss} がない"); continue
    if t['id'] in seen_id: warns.append(f"重複ID {t['id']}（{t['part']}）を除外"); continue
    key = re.sub(r'[\s・]', '', t['ja'])
    if key in seen_ja: warns.append(f"同名の語 {t['ja']}（{t['part']}:{t['id']} と {seen_ja[key]}）を除外"); continue
    if t['domain'] not in ('people','process','business'): errs.append(f"{t['id']}: domain {t['domain']}")
    if t['part'] in areas and t['area'] not in areas[t['part']]: errs.append(f"{t['id']}: area「{t['area']}」は{t['part']}の一覧にない")
    if t['tier'] not in (1,2,3): errs.append(f"{t['id']}: tier {t['tier']}")
    for w in [t['ja'], t['abbr'], t['en'], *t['aliases']]:
        if w and len(w) >= 2 and w in t['situation']: errs.append(f"{t['id']}: 状況文に答え「{w}」")
    seen_id.add(t['id']); seen_ja[key] = f"{t['part']}:{t['id']}"; out.append(t)
TARGET = 700   # 超えた分は補充パート(m)の重要度の低い語から外す
extra = len(out) - TARGET
if extra > 0:
    drop = sorted([t for t in out if t['part'] == 'm'], key=lambda t: -t['tier'])[:extra]
    ids = {t['id'] for t in drop}; out = [t for t in out if t['id'] not in ids]
    warns.append(f"{TARGET}語に合わせて補充分から除外: {sorted(ids)}")
by = {t['id']: t for t in out}
for t in out:
    bad = [c for c in t['confusable'] if c not in by]
    if bad: warns.append(f"{t['id']}: 存在しない混同相手 {bad} を削除")
    t['confusable'] = [c for c in t['confusable'] if c in by and c != t['id']]
for t in out:   # 混同は相互に
    for c in list(t['confusable']):
        if t['id'] not in by[c]['confusable']: by[c]['confusable'].append(t['id'])
print('\n'.join('WARN ' + w for w in warns))
if errs: print('\n'.join('ERR ' + e for e in errs)); sys.exit(1)
(root/'dist').mkdir(exist_ok=True)
(root/'dist/terms.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',',':')), encoding='utf-8')
html = (root/'src/app.html').read_text(encoding='utf-8')
(root/'dist/index.html').write_text(html, encoding='utf-8')
print(f"OK {len(out)}語  index.html {len(html.encode())//1024}KB  terms.json {(root/'dist/terms.json').stat().st_size//1024}KB")
print('part ', dict(sorted(collections.Counter(t['part'] for t in out).items())))
print('domain', dict(collections.Counter(t['domain'] for t in out)))
print('tier ', dict(sorted(collections.Counter(t['tier'] for t in out).items())))

# ===== 単独Webアプリ版（GitHub Pages などに置く。全画面・オフライン対応） =====
import shutil, hashlib
web = root/'dist-web'; web.mkdir(exist_ok=True)
FSRS_SRC = root/'vendor/ts-fsrs-5.4.2.umd.js'
w = html
def sub(a, b):
    global w
    assert w.count(a) == 1, a; w = w.replace(a, b)
sub('<script src="https://cdn.jsdelivr.net/npm/ts-fsrs@5.4.2/dist/index.umd.js"></script>', '<script src="fsrs.js"></script>')
sub('const WEB = false;', 'const WEB = true;')
sub('<title>PMP用語トレーナー</title>', '''<title>PMP用語トレーナー</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" href="icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="PMP用語">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="theme-color" content="#ffe94a" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#1f1c07" media="(prefers-color-scheme: dark)">''')
(web/'index.html').write_text(w, encoding='utf-8')
shutil.copy(root/'dist/terms.json', web/'terms.json')
shutil.copy(FSRS_SRC, web/'fsrs.js')
(web/'manifest.webmanifest').write_text(json.dumps({
  "name":"PMP用語トレーナー","short_name":"PMP用語","lang":"ja","start_url":"./","scope":"./","display":"standalone",
  "background_color":"#ffe94a","theme_color":"#ffe94a",
  "icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"},
           {"src":"icon-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]}, ensure_ascii=False, indent=1), encoding='utf-8')
from PIL import Image, ImageDraw, ImageFont
import math
for size in (180, 192, 512):   # 蛍光ペンの黄色に黒の「PMP」、右下に赤い花丸
    S4 = size*4; im = Image.new('RGB', (S4, S4), '#ffe94a'); d = ImageDraw.Draw(im)
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(S4*0.30))
    bb = d.textbbox((0,0), 'PMP', font=f); tw, th = bb[2]-bb[0], bb[3]-bb[1]
    d.text(((S4-tw)/2 - bb[0], S4*0.40 - th/2 - bb[1]), 'PMP', font=f, fill='#161616')
    cx, cy, R = S4*0.70, S4*0.72, S4*0.15; w = int(S4*0.022)
    pts = [(cx + (R*(0.83+0.17*abs(math.sin(a*4.5))))*math.cos(a), cy + (R*(0.83+0.17*abs(math.sin(a*4.5))))*math.sin(a)) for a in [i/360*2*math.pi for i in range(361)]]
    d.line(pts, fill='#c8361c', width=w, joint='curve')
    sp = [(cx + (R*0.08 + R*0.6*t)*math.cos(t*2.3*2*math.pi), cy + (R*0.08 + R*0.6*t)*math.sin(t*2.3*2*math.pi)) for t in [i/150 for i in range(151)]]
    d.line(sp, fill='#c8361c', width=w, joint='curve')
    im.resize((size, size), Image.LANCZOS).save(web/f'icon-{size}.png')
files = ['./', 'index.html', 'terms.json', 'fsrs.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']
ver = hashlib.sha256(b''.join((web/f).read_bytes() for f in files[1:])).hexdigest()[:10]
(web/'sw.js').write_text(f'''// 版: {ver}（中身が変わると版も変わり、古い保存分を入れ替える）
const CACHE = 'pmp-{ver}';
const FILES = {json.dumps(files)};
self.addEventListener('install', e => {{ e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); }});
self.addEventListener('activate', e => {{ e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'pmp-fonts').map(k => caches.delete(k)))).then(() => self.clients.claim())); }});
self.addEventListener('fetch', e => {{
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com'){{
    e.respondWith(caches.open('pmp-fonts').then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => {{ if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }}))));
    return;
  }}
  if (u.origin !== location.origin) return;
  // 通信できれば最新を取り、できなければ保存分を使う
  e.respondWith(fetch(e.request).then(r => {{ if (r.ok) {{ const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }} return r; }})
    .catch(() => caches.match(e.request, {{ignoreSearch: true}})));
}});
''', encoding='utf-8')
print('WEB', sorted(x.name for x in web.iterdir()), 'sw', ver)

# --publish: できた単独Webアプリ版をリポジトリの一番上（GitHub Pagesの公開場所）へ写す
if '--publish' in sys.argv:
    site = root.parent
    assert (site/'.nojekyll').exists(), f'{site} は公開用の場所ではないようです'
    for f in web.iterdir(): shutil.copy(f, site/f.name)
    print('PUBLISHED to', site)
