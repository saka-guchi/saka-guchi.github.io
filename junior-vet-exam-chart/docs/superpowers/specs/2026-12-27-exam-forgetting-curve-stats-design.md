# 中学受験向け 問題単位正答率記録＆時間減衰忘却曲線 統合設計書

- **作成日**: 2026-12-27
- **対象アプリ**: `junior-vet-exam-chart`
- **関連ブランチ**: `exam_forgetting_curve_stats`

---

## 1. 意図と背景（Intent & Why）

中学受験本番で合格点を安定して取るためには、「一度解いて分かったつもりになること」を防ぎ、**①どの問題を取りこぼしやすいかを正確に把握すること**、**②忘れかけるベストタイミングで再出題して長期記憶へ定着させること**、**③過去問本番で間違えた問題を日々の学習に確実に還流させること**が不可欠です。

現状の実装では以下の3つの課題があります：
1. **問題ごとの正答率が未集計**: `db.attempts` や `db.finalChallengeResults` に履歴は残るものの、問題単位の正答率・直近成績を集計・可視化する仕組みがない（参考書クイズは不正解回数自体が未記録）。
2. **忘却メーターが時間減衰しない**: `memory-retention.ts` は初期値 0% から加算（+20% / +30%）のみで、日数が経過しても 100% のまま下がらない。
3. **過去問本番のミスが日々の出題に還流しない**: `startDailySession` は年度バランス抽出のみを行っており、過去問本番（獣医師チャレンジ）の誤答や忘却スケジュール（`db.reviewSchedules`）が未接続。

本設計では、これらを**問題単位の統計＆時間減衰する忘却曲線（指数減衰SRS）**で一元統合し、受験本番の得点力に直結する学習サイクルを構築します。

---

## 2. ゴール・非ゴール・アンチゴール

### ゴール（Goals）
1. **問題単位の正答率・履歴の一元管理**: 本日の診察、単元特訓、獣医師チャレンジ（過去問本番）、知識の処方箋（参考書クイズ・画像マスク暗記）の全問題に対し、累計正答率・直近5回成績・連続正解数・想起状態を IndexedDB（`questionStats`）に記録する。
2. **時間経過で減衰する本物の忘却曲線**: 経過日数 $t$ と記憶安定度 $S$ に基づく指数減衰モデル $R(t) = 100 \times e^{-t / S}$ により、記憶定着率をリアルタイム算出する。
3. **過去問本番 → 本日の診察の自動還流**: 獣医師チャレンジで誤答した設問を正規化IDで結合し、翌日以降の「本日の診察」で最優先出題する。
4. **児童向けのポジティブなUI表現**: 忘却による低下を罰則的に見せず、「🌱 復習チャンス！」「🔋 記憶チャージ」といった前向きな表現でホーム画面の忘却メーターと連動させる。
5. **保護者カルテでの詳細な分析と特訓導線**: 保護者カルテ（`ParentDashboardModal`）に「問題別正答率＆弱点ランキング」を追加し、直近成績・推定定着度を確認して1タップで特訓問題を開けるようにする。
6. **既存データの自動移行と双方向バックアップ**: 既存の `db.attempts` / `db.finalChallengeResults` から初回自動バックフィルを行い、設定画面のエクスポート／インポート／リセットに完全対応する。

### 非ゴール（Non-goals）
- クラウド同期・バックエンドDBの導入（完全オフラインPWAのローカル完結設計を維持）。
- FSRS 等の複雑な機械学習パラメータ最適化。
- 画像マスク暗記（`ImageMaskStudyModal`）のUI刷新（既存のSRS体験は維持しつつ、統計データを `questionStats` へも同期記録する）。

### アンチゴール（Anti-goals）
- 小学生のやる気を削ぐ表現（例: 赤字で「忘却ペナルティ」「記憶喪失」など）。
- マイグレーションによる既存学習履歴の破損・消失。
- UTC依存の日時表示（すべての画面表示・日次判定は `Asia/Tokyo` / JST 基準）。
- ブラウザ標準 `alert()` / `confirm()` の使用、未接続ボタン・ダミー数値の混入。

---

## 3. 採用したアプローチと他案比較（Approaches）

| アプローチ | 概要 | トレードオフ | 採否 |
|---|---|---|---|
| **案A: 問題単位SRS＋指数減衰モデル統合** | IndexedDB に `questionStats` を新設。指数減衰 $R(t)$ で記憶定着率を動的計算し、単元メーター・過去問連携・優先出題・保護者カルテを一元化。 | Dexie v2 マイグレーションとバックアップ拡張が必要だが、問題単位の弱点特定と直感的な忘却表現を両立できる。 | **採用** |
| **案B: 既存スキル単位SRS接続（軽量）** | `domain/review.ts` のスキル単位SRSのみを接続し、問題別正答率は `attempts` から都度集計。 | 実装は軽いが、単元内の特定苦手問題が埋もれ、滑らかな時間減衰メーターも作りにくい。 | 不採用 |
| **案C: FSRS 準拠の本格アルゴリズム** | 難易度 $D$・安定度 $S$・想起確率 $R$ の3変数モデルで数理最適化。 | 小学生の1日10問学習では過剰設計になりやすく、スコア変動の理由を児童・保護者に説明しにくい。 | 不採用 |

**採用理由**: 中学受験では「同じ単元内でも特定の設問だけ何度も落とす」ケースが多いため、問題単位の履歴・SRSを持つ案Aが最も得点力向上に直結します。

---

## 4. 詳細設計（Architecture & Data Model）

### 4.1 問題IDの正規化（Canonical Question ID）
「獣医師チャレンジ（過去問本番）」の設問IDと「本日の診察」の問題IDを1対1で結合するため、正規化ユーティリティ（`src/domain/question-id.ts`）を導入します。

- **過去問由来の問題**:
  - `convertSlotToSampleQuestion` が生成する `past-exam-${year}-${subject}-${slot.id}` を正規ID（Canonical ID）とする。
  - `FinalChallengePage` が `db.finalChallengeResults` を保存する際、`examId`（年度・科目情報）と `slot.id` から同じ `past-exam-${year}-${subject}-${slot.id}` を生成して `questionStats` を更新する。
  - `convertSlotToSampleQuestion` に `skillId: EXAM_SLOT_SKILL_MAP[slot.id]` を付与し、過去問と単元（37テーマ）の紐づけを確実にする。
- **カリキュラム固有問題 / 単元特訓問題**: 既存の `question.id` をそのまま使用。
- **知識の処方箋（参考書クイズ / 画像マスク暗記）**: `refbook-${bookId}-${itemId}` を正規IDとする。

### 4.2 IndexedDB スキーマ拡張（Dexie v2）
[src/db/index.ts](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/db/index.ts) の `ExamChartDatabase` を version 2 にアップグレードし、`questionStats` テーブルを追加します。

```ts
export type QuestionSourceType = 'curriculum' | 'exam_slot' | 'refbook';

export interface QuestionStat {
  questionId: string;           // 主キー（Canonical ID）
  subject: Subject;             // 'rika' | 'sansu' | 'shakai' | 'kokugo'
  skillIds: string[];           // 紐づく単元ID（MultiEntryインデックス）
  sourceType: QuestionSourceType;
  label?: string;               // 保護者カルテ表示用の短縮タイトル/出典
  attemptsCount: number;        // 累計解答回数
  correctCount: number;         // 累計正解回数
  recentResults: boolean[];     // 直近最大5回の正誤（末尾が最新）
  consecutiveCorrect: number;   // 現在の連続正解数
  directRecallCount: number;    // 選択肢前の直接想起での正解回数
  stabilityDays: number;        // 記憶の安定度 S（日数）
  lastReviewedAt: number;       // 最終解答時刻（Unix ms）
  nextReviewAt: number;         // 次回復習推奨時刻（Unix ms: R(t)=70%到達時刻）
  forgetCount: number;          // 不正解（忘却）累計回数
  examMistakePriority: boolean; // 獣医師チャレンジ本番での誤答フラグ（再正解でfalse）
}
```

- **Dexie インデックス**:
  `questionStats: 'questionId, subject, *skillIds, nextReviewAt, examMistakePriority, lastReviewedAt'`
- **既存テーブルの維持**: `attempts`, `masteries`, `reviewSchedules`, `dailySessions`, `diagnosticSessions`, `finalChallengeResults`, `contentPacks` はそのまま保持し、後方互換性を完全に維持します。

### 4.3 忘却曲線計算エンジン（`src/domain/forgetting-curve.ts`）

#### (1) 記憶定着率 $R(t)$ の算出
最終解答からの経過日数 $t = \max\left(0,\ \frac{\text{nowMs} - \text{lastReviewedAt}}{86{,}400{,}000}\right)$、安定度 $S = \max(0.1,\ \text{stabilityDays})$ として：

$$R(t) = \text{round}\left(B \times e^{-t / S}\right)$$

- 基準値 $B$: 直近解答が正解かつ過去問ミス未克服でない場合は `100`、直近が不正解または `examMistakePriority === true` の場合は `30`（誤答直後に「100% バッチリ定着」と誤表示されるのを防ぐ）。
- 値域は `0〜100` の整数にクランプする。
- 未学習（`QuestionStat` が存在しない）場合は `0`。

#### (2) 安定度 $S$ と復習時刻の更新ルール（`updateQuestionStat`）
安定度ステージ目安: `STABILITY_STEPS_DAYS = [1, 3, 7, 16, 35, 60]`

1. **直接想起で正解（`isCorrect && directRecall`）**:
   - 現在の `stabilityDays` より大きい最小のステージ値 `nextStep` へ昇格（上限 `60` 日）。
   - ただし `forgetCount >= 2` の場合は、増分を `0.7` 倍に抑制（`prev + (nextStep - prev) * 0.7`）し、`prev >= nextStep * 0.85` まで近づいたら `nextStep` へスナップ昇格させる（有限回の連続正解で確実に次段階へ進めるようにする）。
   - `examMistakePriority` を `false` に解除。
2. **選択肢を見て正解（`isCorrect && !directRecall`）**:
   - 初回（`attemptsCount === 0`）は `1` 日。
   - 2回目以降は `Math.min(prev * 1.2, 16)`（選択肢依存の「分かったつもり」では長期記憶上限を16日に抑える）。
   - `examMistakePriority` を `false` に解除。
3. **不正解（`!isCorrect`）**:
   - `stabilityDays = 0.5`（12時間）へリセット、`nextReviewAt = nowMs`（即時復習対象）。
   - `forgetCount += 1`、`consecutiveCorrect = 0`。
   - 獣医師チャレンジ本番（`isExamMode === true`）での不正解なら `examMistakePriority = true` を設定。
4. **次回復習推奨時刻（`nextReviewAt`）**:
   - 正解時は記憶定着率が **70%** に下がる時刻を算出：
     $$\text{intervalDays} = S \times (-\ln(0.7)) \approx 0.3567 \times S$$
     $$\text{nextReviewAt} = \text{nowMs} + \text{round}(\text{intervalDays} \times 86{,}400{,}000)$$
   - 不正解時は `nowMs`（即時復習対象）。

#### (3) 単元（スキル）忘却メーターの算出（`memory-retention.ts` 統合）
- 単元 `skillId` に紐づく学習済み `QuestionStat` の現在の $R(t)$ 平均値（0件の場合は `0`）を `statRetention` とする。
- 暗記カード（`QuickFlashCardModal`）等からの手動ブースト値（`localStorage`: `junior_vet_memory_retention_<skillId>` および `junior_vet_memory_retention_ts_<skillId>`）にも $S = 3$ 日の指数減衰を適用した値を `boostRetention` とする（タイムスタンプ未保存の既存データは初回読み込み時に現在時刻を補完して急落を防ぐ）。
- **合成方式（設計判断）**: 単元の記憶定着度は `Math.max(statRetention, boostRetention)` で算出する。
  - これにより、問題統計が存在する単元でも暗記カードの「覚えた！」タップで数値が確実に上昇・永続化・即時同期される（AGENTS.md 鉄則②準拠）。
  - 一方で、問題単位の `QuestionStat`（正答率・`nextReviewAt`）自体は暗記カードでは書き換えないため、問題演習の復習スケジュール精度を汚さない。
- ホーム画面等の同期表示が高速に動くよう、IndexedDB の `questionStats` から単元ごとの算出結果をインメモリキャッシュ＋カスタムイベント（`memory-retention-updated`）で即時配信する。

### 4.4 「本日の診察」優先出題エンジン（`src/domain/daily-selector.ts`）
`startDailySession` で `questionStats` の現在スナップショットを参照し、以下の配分（10問基準。5問・15問時は比率スケール）で出題を自動編成します：

1. **枠1（最大40% = 4問）: 過去問本番ミス＆復習期限到来**
   - 条件: `examMistakePriority === true` または `nextReviewAt <= now`（$R(t) \le 70\%$）
   - ソート順: `examMistakePriority` が `true` を最優先 → 次に現在の $R(t)$ が低い順（最も忘れかけている順）
2. **枠2（最大20% = 2問）: 直近の誤答リベンジ**
   - 条件: 枠1に含まれず、`recentResults` の末尾が `false`
   - ソート順: `lastReviewedAt` が新しい順（記憶が新しいうちにリベンジ）
3. **枠3（残り = 4問以上）: 未学習・年度バランス出題**
   - 未学習問題を優先しつつ、既存の `selectBalancedDailyExamQuestions` を用いて各年度・教科に偏りなく抽出。
   - 全問題が学習済みで枠3が不足する場合は、既習問題から $R(t)$ が低い順に補完。

※ 出題された各問題には、理由タグ（`reason: 'exam_revenge' | 'review_due' | 'recent_mistake' | 'new_balanced'`）を付与し、学習画面で「🏆 過去問リベンジ！」「🔁 復習チャンス！」などのポジティブバッジを表示する。

### 4.5 既存データからの初回自動移行（バックフィル）
アプリ起動時（`ensureBuiltinPackLoaded` 周辺）に1度だけ実行する冪等マイグレーション `backfillQuestionStatsIfNeeded()` を実装します：
1. `localStorage.getItem('junior_vet_qstats_backfilled_v1')` が `'1'` ならスキップ。
2. `db.attempts`（`timestamp` 昇順）と `db.finalChallengeResults`（`timestamp` 昇順）を読み込み、時系列順に `updateQuestionStat` を適用して `db.questionStats` を一括構築。
3. 完了後にフラグ `'1'` を保存。

---

## 5. UI設計

### 5.1 ホーム画面（児童向け・ポジティブ表現）
- 単元カードの記憶定着ゲージは時間減衰した $R(t)$ を表示。
- 定着度に応じた児童向けラベル（罰則的表現を排除）：
  - `80〜100%`: `✨ バッチリ定着`（緑）
  - `50〜79%`: `🌱 そろそろ復習チャンス！`（黄）
  - `1〜49%`: `🔋 記憶チャージしよう！`（オレンジ）
  - `0%`（未学習）: `🐣 これからチャレンジ`（グレー）
- ホームの「🩺 本日の診察」カードに、現在の復習対象件数がある場合は `🔁 復習チャンス X問` バッジを表示。

### 5.2 保護者カルテ（`ParentDashboardModal`）
保護者カルテに新タブ（または独立セクション）**「📊 問題別正答率＆弱点ランキング」**を追加します。

- **サマリー指標**:
  - 記録済み問題数 / 復習チャンス（$R(t) \le 70\%$）件数 / 過去問本番ミス未克服件数
- **フィルター（セグメントコントロール）**:
  - 絞り込み: `すべて` / `🏆 過去問ミス` / `🔁 復習チャンス` / `⚠️ 要強化（直近60%未満）`
  - 教科フィルター: `全教科` / `🧪 理科` / `📐 算数` / `🗾 社会` / `📖 国語`
- **問題リスト各行の表示要素**:
  - 問題タイトル／出典（過去問なら年度・大問・小問ラベル）＋ 過去問ミスバッジ
  - **累計正答率**: 例 `2/5 (40%)`
  - **直近5回履歴**: 例 `× × ○ × ○`（直感的な視覚ドット）
  - **現在の推定記憶定着度**: $R(t)$ パーセント＋次回復習目安（例: `今が復習どき` / `あと3日`）
  - **最終学習日時**: JST表記（`YYYY/MM/DD HH:mm`）
  - **アクションCTA（設計判断）**:
    - `curriculum` / `exam_slot` 由来（`ALL_CURRICULUM_QUESTIONS` に存在する問題）: `🎯 この問題を特訓` ボタンを表示し、`startSingleQuestionSession(questionId)` で即座に該当問題を起動する。
    - `refbook` 由来（参考書クイズ・画像マスク暗記）: `📖 知識の処方箋で復習` ボタンを表示し、`onOpenRefBook(bookId)` 経由で該当の参考書モーダル（`ReferenceBookQuizModal` / `ImageMaskStudyModal`）を直接起動する（未接続UIを防止し、各教材固有のUI体験を維持）。

### 5.3 バックアップ・復元・リセット（`SettingsPage.tsx`）
AGENTS.md の「片肺機能の禁止」に従い、以下を必ずセットで実装します：
- **エクスポート**: `questionStats: await db.questionStats.toArray()` を JSON に含める。
- **インポート**: `data.questionStats` が配列なら `await db.questionStats.bulkPut(data.questionStats)` で復元し、`memory-retention-updated` イベントを発火。
- **全データリセット**: `await db.questionStats.clear()` および `junior_vet_qstats_backfilled_v1`・`junior_vet_memory_retention_ts_*` の削除を追加。

---

## 6. テスト・検証方針

- **単体テスト（Vitest）**:
  - `forgetting-curve.test.ts`: 指数減衰 $R(t)$ の境界値（$t=0$, $t=S$, $t \gg S$）、直接想起 vs 選択肢正解 vs 不正解の安定度遷移、`forgetCount >= 2` の0.7倍ペナルティ、`examMistakePriority` の付与と解除。
  - `daily-selector.test.ts`: 過去問ミス最優先、期限切れ優先、直近誤答優先、未学習バランス補完、5問/10問/15問スケーリング。
  - `question-stats-store.test.ts`: バックフィルの冪等性、正規化IDの一致検証、`FinalChallengePage` と `ResultPage` からの記録統合。
- **結合・UIテスト**:
  - ホーム画面のポジティブ表現ラベル切り替え、保護者カルテの問題別正答率フィルタリングと特訓ボタン遷移、設定画面のエクスポート／インポート往復テスト。
- **既存テスト全件パス**: `prompt-leakage.test.ts`, `term-consistency.test.ts` 等を含む全テストスイートと `npm run build` の成功を確認。

---

## 7. ビルダー（実装フェーズ）に委ねる事項

- 保護者カルテ内のタブ構成やCSSクラス・レスポンシブ詳細（既存の `ParentDashboardModal.module.css` のデザイントークンに準拠すること）。
- ユニットテスト用の具体的なモック時刻・サンプルデータ構成。
- ストアの非同期ロード時のローディング状態やキャッシュ更新タイミングの細かい最適化。
