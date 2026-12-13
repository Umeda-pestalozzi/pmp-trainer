"""リリース前チェック。すべて合格したときだけ公開場所（リポジトリ直下）へ写す。

  python3 tools/release.py            # チェックだけ
  python3 tools/release.py --publish  # 合格したら公開場所へ写す（コミット・pushは別）
"""
import re, socket, subprocess, sys, tempfile, time
from pathlib import Path

SRC = Path(__file__).resolve().parent.parent
import os
PORT = int(os.environ.get('PMP_PORT', 8766))
results = []

def step(name, ok, detail=''):
    results.append((name, ok, detail))
    print(('合格 ' if ok else '不合格 ') + name + (f'  {detail}' if detail else ''), flush=True)

def run(cmd, timeout=600):
    p = subprocess.run(cmd, cwd=SRC, capture_output=True, text=True, timeout=timeout, env={**os.environ, 'PMP_PORT': str(PORT)})
    return p.returncode, p.stdout + p.stderr

# 1. データ検証とビルド（公開場所には写さない）
os.environ['STRICT_AIDS'] = '1'   # 全語に一言・たとえ・違い（と手順・式の記号）がそろっていること
code, out = run([sys.executable, 'tools/build.py'])
step('1. 用語データの検証とビルド（解説の項目もすべて）', code == 0, out.strip().splitlines()[-1] if out.strip() else '')
if code != 0:
    print(out); sys.exit(1)

# 2. 画面の処理の文法チェック
html = (SRC / 'dist-web/index.html').read_text(encoding='utf-8')
scripts = re.findall(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', html, re.S)
with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
    f.write('\n;\n'.join(scripts)); js = f.name
code, out = run(['node', '--check', js])
step('2. 画面の処理に文法の誤りがない', code == 0, out.strip()[:300])

# 3〜6. 実際のブラウザ（iPhone相当）で動かして確かめる
with socket.socket() as s:
    if s.connect_ex(('127.0.0.1', PORT)) == 0:
        print(f'ポート{PORT}が使用中です。止めてからやり直してください。'); sys.exit(1)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=SRC / 'dist-web',
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    checks = [
        ('3. 保存・オフライン・書き出し/読み込み・外部通信なし', 'tests/web.js',
         lambda o: 'errors []' in o and 'external []' in o and re.search(r'cards after import [1-9]', o)),
        ('4. iPhone SE 幅で全用語が画面からはみ出さない', 'tests/overflow.js', lambda o: 'overflow check done OK' in o),
        ('5. 数日間の使い方（スタンプ・続けた日数・休み明け・時間上限）', 'tests/habit.js', lambda o: 'HABIT OK' in o),
        ('6. 過去の版の記録をそのまま開ける・読み込める', 'tests/compat.js', lambda o: 'COMPAT OK' in o),
        ('7. 実際のペースに合わせた1日の上限', 'tests/pace.js', lambda o: 'PACE OK' in o),
        ('8. つまずいた日の計画（もし〜なら）・2つ目の通知', 'tests/ifthen.js', lambda o: 'IFTHEN OK' in o),
        ('9. 週のふりかえり（今週と先週の比べ・新しい週の最初だけ出る案内）', 'tests/weekly.js', lambda o: 'WEEKLY OK' in o),
        ('10. 意味の問題の4択（おまかせ・思い出せないときの4択・自信に合わせた評価・iPhone SE 幅）', 'tests/choice.js', lambda o: 'CHOICE OK' in o),
        ('11. 画面の作り（今日の1行と開始ボタン・0を並べない・スタンプは直近4週・はみ出しなし・押す所44px・短い動き）', 'tests/design.js', lambda o: 'DESIGN OK' in o),
        ('12. 解説の見せ方（一言→図→たとえ→違い→くわしく・答える前に出さない・はみ出しなし・押す所44px）', 'tests/aids.js', lambda o: 'AIDS OK' in o),
    ]
    for name, test, good in checks:
        try:
            code, out = run(['node', test])
            passed = code == 0 and bool(good(out))
        except subprocess.TimeoutExpired:
            passed, out = False, 'タイムアウト'
        tail = '\n'.join(out.strip().splitlines()[-6:])
        step(name, passed, '' if passed else '\n' + tail)
finally:
    srv.terminate()

failed = [r for r in results if not r[1]]
print()
if failed:
    print(f'リリース不可：{len(failed)}項目が不合格です。公開場所には写していません。')
    sys.exit(1)
print('すべて合格。')
if '--publish' in sys.argv:
    code, out = run([sys.executable, 'tools/build.py', '--publish'])
    print(out.strip().splitlines()[-1]); sys.exit(code)
