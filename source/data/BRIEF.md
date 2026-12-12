# PMP用語データ作成ブリーフ（全エージェント共通）

日本語で受験するPMP（2026年7月改定の新試験、PMBOK第7版・第8版の考え方、アジャイル/ハイブリッド約6割）の学習アプリ用に、用語カードのデータを作る。

## 全100語のID一覧（confusable では必ずこのIDだけを使う）
A 数式・コスト・スケジュール: pv, ev, ac, cv, sv, cpi, spi, eac, etc, vac, tcpi, bac, pert, critical_path, total_float, free_float, crashing, fast_tracking, lead, lag, resource_leveling, resource_smoothing, analogous_estimating, parametric_estimating, bottom_up_estimating
B リスク・品質・調達: risk, issue, risk_avoid, risk_mitigate, risk_transfer, risk_accept, risk_exploit, risk_enhance, risk_share, secondary_risk, residual_risk, contingency_reserve, management_reserve, risk_appetite, risk_threshold, emv, workaround, manage_quality, control_quality, cost_of_quality, grade, fixed_price, cost_reimbursable, tm_contract, risk_register
C アジャイル・チーム: product_owner, scrum_master, product_backlog, sprint_backlog, sprint_review, retrospective, daily_scrum, definition_of_done, acceptance_criteria, velocity, burndown, burnup, mvp, spike, user_story, wip_limit, servant_leadership, tuckman, maslow, herzberg, conflict_collaborate, conflict_compromise, conflict_force, conflict_smooth, conflict_withdraw
D 統合・スコープ・ステークホルダー・ビジネス: project_charter, pm_plan, business_case, benefits_plan, change_request, ccb, corrective_action, preventive_action, defect_repair, scope_creep, gold_plating, project_scope, product_scope, wbs, work_package, validate_scope, assumption, constraint, eef, opa, raci, stakeholder_register, power_interest_grid, communication_channels, lessons_learned_register

## 1語のスキーマ（JSON配列の1要素）
{
  "id": "cpi",
  "ja": "コスト・パフォーマンス指数",        // 日本語の標準的な呼び名
  "en": "Cost Performance Index",             // 英語の正式名称
  "abbr": "CPI",                              // 略語。なければ ""
  "aliases": ["コスト効率指数"],               // 表記ゆれ・旧訳・通称。なければ []
  "domain": "process",                        // people | process | business（新ECOの3ドメイン）
  "area": "コスト",                           // 短いトピック名
  "type": "数式型",                           // 定義型|対比型|数式型|順序型|関係型|状況判断型
  "definition": "...",                        // 自作の定義。40〜90字。1〜2文
  "formula": "CPI = EV ÷ AC",                 // 数式型のみ。他は ""
  "point": "...",                             // 見分け方・覚え方・試験での要点を1文、60字以内。数式型なら「1未満なら予算超過」のような解釈
  "examples": ["...", "..."],                 // 具体例を2つ。実務の場面で、各50字以内
  "situation": "...",                         // 用語名と略語を一切出さずに、その概念に当たる状況を描く短文（60〜120字）。「これは何か」と問える形。最後の問いかけ文は不要
  "confusable": ["spi", "cv"]                 // 混同しやすい相手のID（上の一覧から）。0〜3個
}

## 厳守事項
- 定義はPMBOKガイド・PMI Lexicon・市販テキストの文を写さず、自分の言葉で書く（著作権のため）。ただし内容はPMIの考え方に正確に沿うこと。
- 現行試験の考え方を優先（例: 品質保証は「品質のマネジメント（Manage Quality）」として扱い、aliasesに旧称を入れる。スコープ検証は「スコープの妥当性確認」）。
- PMとしての推奨行動が絡む語（対立解決、変更管理、リスク対応など）は、試験で正解になる行動の考え方を point に入れる。
- situation に、その用語自身や略語、直訳語を入れない（答えが見えてしまう）。confusable の相手と取り違えない程度に決め手となる手がかりを入れる。
- confusable は相互的になるよう考える（A→Bなら、B側でもAを挙げるのが自然な組）。
- 正確さが最優先。自信がない事実は書かない。
- 出力は UTF-8 の JSON 配列だけをファイルに書き、`python3 -c "import json;d=json.load(open(PATH));print(len(d))"` で読めることと、件数が25であることを確認する。
- 最後の報告は、ファイルパス、件数、内容に迷った点（あれば）だけを短く。
