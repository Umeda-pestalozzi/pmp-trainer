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
orig_conf = {t['id']: list(t['confusable']) for t in out}   # 相互に足す前の、データに書かれた混同相手
for t in out:   # 混同は相互に
    for c in list(t['confusable']):
        if t['id'] not in by[c]['confusable']: by[c]['confusable'].append(t['id'])
# 理解を助ける解説（一言・たとえ・違い・手順・式の記号）。STRICT_AIDS=1 で全語そろっていることを必須にする
import os
STRICT = os.environ.get('STRICT_AIDS') == '1'
def common_run(a, b):   # a と b に共通する最長の連続部分文字列
    best = ''
    for i in range(len(a)):
        j = i + len(best) + 1
        while j <= len(a) and a[i:j] in b: best = a[i:j]; j += 1
    return best
missing_aids = 0
sit_def = 0   # 状況文と定義の6字以上の一致（既存分は警告の件数だけ）
for t in out:
    if len(common_run(t['situation'], t['definition'])) >= 6: sit_def += 1
    g, an, df, st, pa = t.get('gist'), t.get('analogy'), t.get('diff'), t.get('steps'), t.get('parts')
    if g is None or an is None: missing_aids += 1
    if g is not None and not (isinstance(g, str) and 4 <= len(g) <= 24): errs.append(f"{t['id']}: gist は4〜24字（{len(g) if isinstance(g,str) else g}）")
    if an is not None and not (isinstance(an, str) and 8 <= len(an) <= 50): errs.append(f"{t['id']}: analogy は8〜50字（{len(an) if isinstance(an,str) else an}）")
    if df is not None:
        if not isinstance(df, dict): errs.append(f"{t['id']}: diff は {{用語ID: 文}} の形")
        else:
            for k, v in df.items():
                if k not in t['confusable']: errs.append(f"{t['id']}: diff の相手 {k} が confusable にない")
                if not (isinstance(v, str) and 6 <= len(v) <= 40): errs.append(f"{t['id']}: diff[{k}] は6〜40字")
    if st is not None and not (isinstance(st, list) and 3 <= len(st) <= 8 and all(isinstance(x, str) and 1 <= len(x) <= 16 for x in st)): errs.append(f"{t['id']}: steps は3〜8個、各16字以内")
    if pa is not None and not (isinstance(pa, list) and 1 <= len(pa) <= 6 and all(isinstance(x, dict) and set(x) == {'sym','label'} and 1 <= len(x['label']) <= 16 for x in pa)): errs.append(f"{t['id']}: parts は [{{sym,label}}] 1〜6個、label 16字以内")
    if isinstance(g, str):   # 状況問題の文に一言が6字以上そのまま入ると、字面合わせで正解できてしまう
        m = common_run(g, t['situation'])
        if len(m) >= 6: (errs if STRICT else warns).append(f"{t['id']}: 状況文に一言の「{m}」（6字以上）がそのまま入っている")
    if STRICT:
        if g is None or an is None: errs.append(f"{t['id']}: gist/analogy がない")
        own = orig_conf.get(t['id'], [])
        if own and not (isinstance(df, dict) and df): errs.append(f"{t['id']}: diff がない")
        if t['type'] == '順序型' and not st: errs.append(f"{t['id']}: 順序型なのに steps がない")
        if t['type'] == '数式型' and t['formula'] and not pa: errs.append(f"{t['id']}: 数式型なのに parts がない")
if sit_def: warns.append(f"状況文に定義と6字以上同じ部分がある語: {sit_def}（既存分。新たに増やさないこと）")
if missing_aids: warns.append(f"解説（一言・たとえ）がまだない語: {missing_aids}")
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
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="theme-color" content="#0f2f86">''')
(web/'index.html').write_text(w, encoding='utf-8')
shutil.copy(root/'dist/terms.json', web/'terms.json')
shutil.copy(FSRS_SRC, web/'fsrs.js')
(web/'manifest.webmanifest').write_text(json.dumps({
  "id":"./","name":"PMP用語トレーナー","short_name":"PMP用語","lang":"ja","start_url":"./","scope":"./","display":"standalone",
  "background_color":"#0c2363","theme_color":"#0f2f86",
  "icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"},
           {"src":"icon-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]}, ensure_ascii=False, indent=1), encoding='utf-8')
from PIL import Image, ImageDraw, ImageFont
import math
for size in (180, 192, 512):   # 紺の地に白の斜体「PMP」、赤と黄の斜めライン
    S4 = size*4; im = Image.new('RGB', (S4, S4)); d = ImageDraw.Draw(im)
    for y in range(S4): d.line([(0, y), (S4, y)], fill=(int(29-(29-12)*y/S4), int(85-(85-35)*y/S4), int(208-(208-99)*y/S4)))   # 光沢のある青
    def band(x0, w, col):
        sk = S4*0.42; d.polygon([(x0, S4), (x0+w, S4), (x0+w+sk, 0), (x0+sk, 0)], fill=col)
    band(S4*0.50, S4*0.07, '#e4002b'); band(S4*0.60, S4*0.025, '#ffc906')
    txt = Image.new('L', (S4, S4), 0); td = ImageDraw.Draw(txt)
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(S4*0.30))
    bb = td.textbbox((0,0), 'PMP', font=f); tw, th = bb[2]-bb[0], bb[3]-bb[1]
    td.text(((S4-tw)/2 - bb[0], (S4-th)/2 - bb[1]), 'PMP', font=f, fill=255)
    k = 0.2; txt = txt.transform((S4, S4), Image.AFFINE, (1, k, -k*S4/2, 0, 1, 0), Image.BICUBIC)   # 斜体にする
    im.paste('white', (0, 0), txt)
    im.resize((size, size), Image.LANCZOS).save(web/f'icon-{size}.png')
files = ['./', 'index.html', 'terms.json', 'fsrs.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']
ver = hashlib.sha256(b''.join((web/f).read_bytes() for f in files[1:])).hexdigest()[:10]
SW = '''// 版: __VER__（中身が変わると版も変わり、古い保存分を入れ替える）
const CACHE = 'pmp-__VER__';
const FONTS = 'pmp-fonts-v1';
const FILES = __FILES__;
const TYPES = {'': 'text/html', 'index.html': 'text/html', 'terms.json': 'json', 'fsrs.js': 'javascript', 'manifest.webmanifest': 'json', 'icon-180.png': 'image/png', 'icon-192.png': 'image/png', 'icon-512.png': 'image/png'};
const scopeBase = new URL('./', self.registration.scope).pathname;
// 公開物かどうか：決まったファイルで、種類が合い、転送（ログイン画面など）されていないものだけ保存する
const keyOf = u => { const p = new URL(u).pathname; return p.startsWith(scopeBase) ? p.slice(scopeBase.length) : null; };
const good = (key, r) => r && r.ok && !r.redirected && (r.headers.get('content-type') || '').includes(TYPES[key]);
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => fetch(new Request(f, {cache: 'reload'})).then(r => {
    const key = f === './' ? '' : f; if (!good(key, r)) throw new Error('bad ' + f); return c.put(f, r);
  })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pmp-') && k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const fromCache = key => caches.open(CACHE).then(c => c.match(key === '' ? './' : key));
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com'){
    e.respondWith(caches.open(FONTS).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  if (u.origin !== location.origin) return;
  let key = keyOf(req.url); if (key === null) return;
  if (req.mode === 'navigate' || key === 'index.html') key = '';
  if (!(key in TYPES)) return;
  // 通信できれば最新（3秒で諦める）、だめなら保存分。おかしな応答（404・500・ログイン画面）は使わない
  e.respondWith(new Promise(resolve => {
    let done = false; const finish = r => { if (!done){ done = true; resolve(r); } };
    const net = fetch(req, {cache: 'no-cache'}).then(r => {
      if (good(key, r)){ const copy = r.clone(); caches.open(CACHE).then(c => c.put(key === '' ? './' : key, copy)); finish(r); }
      else fromCache(key).then(c => finish(c || r));
    }).catch(() => fromCache(key).then(c => c ? finish(c) : finish(Response.error())));
    setTimeout(() => fromCache(key).then(c => { if (c) finish(c); }), 3000);
  }));
});
'''
(web/'sw.js').write_text(SW.replace('__VER__', ver).replace('__FILES__', json.dumps(files)), encoding='utf-8')
print('WEB', sorted(x.name for x in web.iterdir()), 'sw', ver)

# --publish: できた単独Webアプリ版をリポジトリの一番上（GitHub Pagesの公開場所）へ写す
if '--publish' in sys.argv:
    site = root.parent
    assert (site/'.nojekyll').exists(), f'{site} は公開用の場所ではないようです'
    for f in web.iterdir(): shutil.copy(f, site/f.name)
    print('PUBLISHED to', site)
