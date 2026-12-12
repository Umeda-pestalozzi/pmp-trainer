# PMP用語トレーナー：更新の手順

このリポジトリの一番上は GitHub Pages で公開しているサイトそのもの（https://umeda-pestalozzi.github.io/pmp-trainer/ ）。
一番上のファイルは手で直さず、`source/` を直してビルドで作る。

## 構成
- `source/src/app.html` — アプリ本体（画面・処理すべて）。claude.ai版と単独Webアプリ版の共通ソース。`const WEB` はビルドで切り替わる。
- `source/data/part_*.json` — 用語データ（パートa〜m）。`source/data/plan/seeds.md` に各パートで使える分野（area）一覧。
- `source/tools/build.py` — 検証・統合してビルド。`dist/`（claude.ai版）と `dist-web/`（単独版：fsrs.js同梱、manifest、sw.js、アイコン）を作る。`--publish` で `dist-web/` をリポジトリ直下に写す。
- `source/vendor/ts-fsrs-5.4.2.umd.js` — 復習間隔の計算ライブラリ。
- `source/tests/` — Playwright のテスト（`dist-web` を `python3 -m http.server 8766` で配信してから実行）。

## 手順
1. `source/` を編集する。
2. `cd source && python3 tools/build.py --publish`
3. `cd source/dist-web && python3 -m http.server 8766` を立て、`node source/tests/web.js`（保存・オフライン・書き出し/読み込み）と `node source/tests/overflow.js`（iPhone SE 幅で全用語の横はみ出し検査）を通す。errors が空、`overflow check done OK` であること。
4. コミットして main に push。1〜2分で Pages に反映される。

## 守ること
- 学習記録は利用者の端末の localStorage（キー接頭辞 `pmpv1:`）にある。キー名と保存形式を変えない。変えるなら読み込み時に変換する。
- 書き出しファイル形式 `{app:'pmp-trainer', format:1, data:{...}}` も互換を保つ。
- リポジトリ名・公開アドレスを変えない（ホーム画面のアプリが開けなくなる）。
- 利用者は日本語・Windows/iPhone。説明は日本語で。
