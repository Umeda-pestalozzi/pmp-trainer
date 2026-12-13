# PMP用語トレーナー：更新の手順

このリポジトリの一番上は GitHub Pages で公開しているサイトそのもの（https://umeda-pestalozzi.github.io/pmp-trainer/ ）。
一番上のファイルは手で直さず、`source/` を直してビルドで作る。

## 構成
- `source/src/app.html` — アプリ本体（画面・処理すべて）。claude.ai版と単独Webアプリ版の共通ソース。`const WEB` はビルドで切り替わる。
- `source/data/part_*.json` — 用語データ（パートa〜m）。`source/data/plan/seeds.md` に各パートで使える分野（area）一覧。
- `source/tools/build.py` — 検証・統合してビルド。`dist/`（claude.ai版）と `dist-web/`（単独版：fsrs.js同梱、manifest、sw.js、アイコン）を作る。`--publish` で `dist-web/` をリポジトリ直下に写す。
- `source/vendor/ts-fsrs-5.4.2.umd.js` — 復習間隔の計算ライブラリ。
- `source/tools/release.py` — リリース前チェック。合格したときだけ `--publish` で公開場所へ写す。
- `source/tests/` — Playwright のテスト。`web.js`（保存・オフライン・書き出し/読み込み）、`overflow.js`（iPhone SE 幅のはみ出し）、`habit.js`（数日間の使い方）、`compat.js`（過去の版の記録の互換）、`design.js`（画面の作り：今日の1行・スタンプ4週・はみ出し・44px・動き）、`aids.js`（解説の見せ方：一言・図・たとえ・違い・くわしく。`fixtures/aids_sample.json` の8語分を読み込み後に足して確かめる）。ポートは環境変数 `PMP_PORT`（既定 8766）。
- `source/tests/fixtures/v日付/` — その日に公開していた版で作った学習記録（localStorage と書き出しファイル）。保存形式に関わる変更を出したら、その版で新しく作って足す。

## 手順
1. `source/` を編集する。
2. `cd source && python3 tools/release.py --publish` — 下のチェックがすべて合格したときだけ公開場所へ写る。
3. コミットして main に push。1〜2分で Pages に反映される。

## リリース条件（すべて満たしたときだけ main に push する）
自動（`tools/release.py`）:
1. 用語データの検証とビルドが通る（重複・必須項目・状況文に答えが含まれない など）
2. 画面の処理に文法の誤りがない
3. 保存・オフライン・書き出し/読み込みが動き、フォント以外の外部通信がない
4. iPhone SE 幅で全用語が画面からはみ出さない
5. 数日間の使い方（5問で済・花丸・続けた日数・休み明け・時間上限）が想定どおり、画面エラーなし
6. 過去の版で作った学習記録を、消さずにそのまま開ける・書き出しファイルを読み込める

レビュー（QAサブエージェント）:
7. 処理・データ安全、画面・操作性、学習設計の3人のレビューで「重大」の指摘がゼロ。「中」は直すか、見送る理由を記録する
8. iPhone幅のスクリーンショットを人（またはエージェント）が目で見て崩れがない

## 開発チームの進め方
- 機能ごとに開発担当サブエージェントを1人ずつ、別々の worktree で並行して動かす。各担当は自分の worktree で `PMP_PORT=87xx python3 tools/release.py`（公開しない）が合格するまで直してからコミットする。新しい動きには `tests/` にテストを足す。
- まとめ役が各ブランチを main に取り込み、リリース条件1〜6を通す。
- QA担当3人（処理・データ安全／画面・操作性／学習設計）が取り込んだ結果を読むだけでレビューし、重大・中・軽で報告する。
- 重大がなくなるまで直して、7・8を確かめてから `--publish`、コミット、push。

## 守ること
- 学習記録は利用者の端末の localStorage（キー接頭辞 `pmpv1:`）にある。キー名と保存形式を変えない。変えるなら読み込み時に変換する。
- 書き出しファイル形式 `{app:'pmp-trainer', format:1, data:{...}}` も互換を保つ。
- リポジトリ名・公開アドレスを変えない（ホーム画面のアプリが開けなくなる）。
- 利用者は日本語・Windows/iPhone。説明は日本語で。
