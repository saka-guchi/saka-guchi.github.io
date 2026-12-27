# 中学受験向け 問題単位正答率記録＆時間減衰忘却曲線 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 全学習モードの問題ごとの正答率と時間経過で減衰する忘却曲線（指数減衰SRS）を IndexedDB に一元統合し、過去問本番ミス・忘れかけ問題の自動優先出題と保護者カルテでの弱点分析を実現する。

**Architecture:** Domain層に正規化ID・指数減衰忘却曲線計算・優先出題ロジックを純粋関数として切り出し、IndexedDB（Dexie v2 `questionStats`）を単一の真実源として `ResultPage` / `FinalChallengePage` / 参考書モーダルから記録を統合する。単元忘却メーターは問題統計の平均定着度と減衰済み暗記カードブーストの最大値で合成し、保護者カルテの問題別分析は独立コンポーネント `QuestionStatsPanel` として切り出して保守性を確保する。

**Architecture Diagram:**

```mermaid
graph TD
    subgraph "UI & Learning Modes"
        SP[StudyPage / appStore]
        FC[FinalChallengePage]
        RB[ReferenceBookQuizModal / ImageMaskStudyModal]
        QFC[QuickFlashCardModal]
        HP[HomePage]
        PD[ParentDashboardModal -> QuestionStatsPanel]
        SET[SettingsPage]
    end

    subgraph "Domain (Pure Logic)"
        QID[question-id.ts]
        FGC[forgetting-curve.ts]
        DSEL[daily-selector.ts]
    end

    subgraph "Persistence & Cache"
        QSTORE[question-stats-store.ts]
        MEM[memory-retention.ts]
        DB[(IndexedDB v2: questionStats)]
        LS[(localStorage: retention boost & flags)]
    end

    SP --> QSTORE
    FC --> QSTORE
    RB --> QSTORE
    QSTORE --> QID
    QSTORE --> FGC
    QSTORE --> DB
    QSTORE --> MEM
    QFC --> MEM
    MEM --> LS
    HP --> MEM
    HP --> QSTORE
    SP --> DSEL
    DSEL --> QSTORE
    PD --> QSTORE
    SET --> DB
    SET --> LS
```

**Tech Stack:** TypeScript 5.7, React 19, Vite 6, Dexie 4 (IndexedDB), Zustand 5, Vitest 3 (`fake-indexeddb`, `@testing-library/react`)

**Spec:** [2026-12-27-exam-forgetting-curve-stats-design.md](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/docs/superpowers/specs/2026-12-27-exam-forgetting-curve-stats-design.md)

## Global Constraints

- **言語・用語統制**: UIコピー・コメント・コミットメッセージは日本語。4大医療活動の正式名称（「🩺 本日の診察」「💊 知識の処方箋」「🐾 症例スタディ」「🏆 獣医師チャレンジ」）を維持し、高校理科用語を避ける。
- **児童向けポジティブ表現**: 忘却による低下を罰則的に見せず、`80〜100%`「✨ バッチリ定着」、`50〜79%`「🌱 そろそろ復習チャンス！」、`1〜49%`「🔋 記憶チャージしよう！」、`0%`「🐣 これからチャレンジ」を使用する。
- **タイムゾーン**: すべての日時表示・日次判定は `Asia/Tokyo`（JST）基準。
- **UI/ロジック完全結合**: 空ハンドラ・ダミー数値・ブラウザ標準 `alert()` / `confirm()` を禁止。保護者カルテからのサブモーダル起動時は親モーダルを背後に維持する。
- **片肺機能の禁止**: `questionStats` のエクスポート・インポート・リセットを `SettingsPage` に必ずセットで実装する。
- **テストコマンド**: すべてのコマンドは `junior-vet-exam-chart/` ディレクトリで実行する（`npx vitest run ...`, `npm run build`）。

## Review Focus

- **時計の巻き戻し・未来タイムスタンプ (`lastReviewedAt > nowMs`)**: 経過日数 $t$ が負になって $R(t) > 100\%$ や `NaN` にならず、$0 \le R(t) \le 100$ に安全クランプされること（Task 1 で検証）。
- **既存ユーザーのタイムスタンプ無し `localStorage` 定着度**: `junior_vet_memory_retention_<skillId>` は存在するが `_ts_` が未保存の場合、初回読み込みで急落せず現在時刻を補完すること（Task 2 で検証）。
- **バックフィルの冪等性と旧形式 `examId`（年度文字列なしの2024年度など）**: 複数回実行しても `attemptsCount` が倍増せず、旧 `examId` も正しく `past-exam-2024-<subject>-<slotId>` に正規化されること（Task 2 で検証）。
- **プール不足・未学習ゼロ・全問復習対象などの極端な条件**: `selectSmartDailyQuestions` が重複IDや無限ループを起こさず、利用可能な件数以内で安全に返すこと（Task 3 で検証）。
- **`questionStats` キーを含まない旧バックアップJSONのインポート**: エラーにならず既存テーブルを正常復元し、バックフィルフラグをクリアして整合を保てること（Task 6 で検証）。

---

### Task 1: 正規化ID＆指数減衰忘却曲線エンジン（Domain層）

**Files:**
- Modify: [src/types/index.ts](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/types/index.ts)
- Modify: [src/data/past-exam-questions.ts](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/data/past-exam-questions.ts#L115-L150)
- Create: `junior-vet-exam-chart/src/domain/question-id.ts`
- Create: `junior-vet-exam-chart/src/domain/forgetting-curve.ts`
- Test: `junior-vet-exam-chart/src/domain/__tests__/forgetting-curve.test.ts`

**Interfaces:**
- Consumes: `Subject` (`src/types`), `ExamYear` (`src/data/final-challenge-data`), `EXAM_SLOT_SKILL_MAP` (`src/data/exam-slot-skill-map`)
- Produces:
  - `QuestionSourceType = 'curriculum' | 'exam_slot' | 'refbook'`
  - `DailyQuestionReason = 'exam_revenge' | 'review_due' | 'recent_mistake' | 'new_balanced'`
  - `QuestionStat` interface (`src/types/index.ts`)
  - `toPastExamQuestionId(year: ExamYear, subject: Subject, slotId: string): string`
  - `toRefBookQuestionId(bookId: string, itemId: string): string`
  - `parseExamIdToYearAndSubject(examId: string): { year: ExamYear; subject: Subject }`
  - `STABILITY_STEPS_DAYS = [1, 3, 7, 16, 35, 60] as const`
  - `calculateRetention(stat: Pick<QuestionStat, 'stabilityDays' | 'lastReviewedAt'> | null | undefined, nowMs?: number): number`
  - `calculateDecayedValue(baseValue: number, lastTimestampMs: number, stabilityDays: number, nowMs?: number): number`
  - `calculateNextReviewAt(lastReviewedAt: number, stabilityDays: number): number`
  - `updateQuestionStat(prev: QuestionStat | null, input: QuestionStatUpdateInput): QuestionStat`
  - `getRetentionStatusMeta(retention: number): { label: string; tone: 'mastered' | 'review' | 'charge' | 'unseen'; color: string }`

- [ ] **Step 1: 型定義を `src/types/index.ts` に追加する**
  - `QuestionSourceType`, `DailyQuestionReason`, `QuestionStat`（Spec 4.2 と完全一致するフィールド）を追記する。

- [ ] **Step 2: 失敗する単体テストを書く (`src/domain/__tests__/forgetting-curve.test.ts`)**
  - テストケース:
    1. `calculateRetention`: $t=0$ で `100`、$t=S$ で `Math.round(100 * Math.exp(-1))` (= `37`)、$t \gg S$ で `0`、`stat === null` で `0`。
    2. **Review Focus**: 未来タイムスタンプ（`lastReviewedAt = now + 60000`）で `100` にクランプされ `NaN` や `>100` にならないこと。
    3. `updateQuestionStat`:
       - 初回直接想起正解 → `stabilityDays === 1`, `attemptsCount === 1`, `correctCount === 1`, `directRecallCount === 1`, `recentResults === [true]`。
       - 連続直接想起正解 → `stabilityDays` が `1 → 3 → 7 → 16 → 35 → 60`（上限60）で遷移。
       - 選択肢あり正解 → 初回 `1`、2回目以降 `Math.min(prev * 1.2, 16)`。
       - 不正解 → `stabilityDays === 0.5`, `forgetCount += 1`, `consecutiveCorrect === 0`、`isExamMode: true` なら `examMistakePriority === true`。
       - 過去問ミス後に再正解 → `examMistakePriority === false` に解除。
       - `forgetCount >= 2` 後の直接想起正解 → 伸び幅が `0.7` 倍に抑制。
       - `recentResults` は最大5件にトリムされ末尾が最新。
    4. `calculateNextReviewAt`: $R(t) = 70\%$ 到達時刻 `lastReviewedAt + Math.round(S * (-Math.log(0.7)) * 86400000)` を返すこと。
    5. `toPastExamQuestionId` / `parseExamIdToYearAndSubject`: `yasuda-2024-rika`, `rika`（旧形式→2024）, `kantogakuin-2026-1a-sansu` を正しく変換すること。
    6. `getRetentionStatusMeta`: `80`→`✨ バッチリ定着`, `60`→`🌱 そろそろ復習チャンス！`, `30`→`🔋 記憶チャージしよう！`, `0`→`🐣 これからチャレンジ`。

- [ ] **Step 3: テストを実行し失敗を確認する**
  - Run: `npx vitest run src/domain/__tests__/forgetting-curve.test.ts`
  - Expected: FAIL (modules not found)

- [ ] **Step 4: `question-id.ts`, `forgetting-curve.ts` を実装し、`convertSlotToSampleQuestion` に `skillId` を付与する**
  - `src/domain/question-id.ts`: `SUPPORTED_EXAM_YEARS` の文字列キー（`kantogakuin-*`）を優先判定し、数値年度（2022〜2026）は正規表現で抽出し、該当なしは `2024` へフォールバック。
  - `src/domain/forgetting-curve.ts`: Spec 4.3 の数式と更新ルールを純粋関数として実装。
  - `src/data/past-exam-questions.ts`: `convertSlotToSampleQuestion` の返却オブジェクトに `skillId: EXAM_SLOT_SKILL_MAP[slot.id]` を追加（`toPastExamQuestionId` を使用）。

- [ ] **Step 5: テストを実行しパスを確認してコミットする**
  - Run: `npx vitest run src/domain/__tests__/forgetting-curve.test.ts`
  - Expected: PASS
  - Commit: `feat: 問題ID正規化と指数減衰忘却曲線エンジンを追加`

---

### Task 2: IndexedDB v2 (`questionStats`) ストア・バックフィル＆単元忘却メーター統合

**Files:**
- Modify: [src/db/index.ts](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/db/index.ts)
- Create: `junior-vet-exam-chart/src/utils/question-stats-store.ts`
- Modify: [src/utils/memory-retention.ts](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/utils/memory-retention.ts)
- Test: `junior-vet-exam-chart/src/utils/__tests__/question-stats-store.test.ts`

**Interfaces:**
- Consumes: Task 1 の全関数・型、`db` (`src/db/index.ts`)、`ALL_CURRICULUM_QUESTIONS` (`src/data/curriculum`)、`EXAM_SLOT_SKILL_MAP` (`src/data/exam-slot-skill-map`)
- Produces:
  - `db.questionStats: EntityTable<QuestionStat, 'questionId'>` (`src/db/index.ts`)
  - `recordQuestionStat(input: RecordQuestionStatInput): Promise<QuestionStat>`
  - `recordExamResultStats(params: { examId: string; timestamp: number; questionScores: Record<string, { isCorrect: boolean }> }): Promise<void>`
  - `recordRefBookQuestionStat(params: { bookId: string; itemId: string; subject: Subject; label?: string; isCorrect: boolean; directRecall?: boolean; nowMs?: number }): Promise<QuestionStat>`
  - `backfillQuestionStatsIfNeeded(): Promise<number>`
  - `refreshQuestionStatsCache(): Promise<QuestionStat[]>`
  - `getQuestionStatsCache(): QuestionStat[]`
  - `getDueReviewCount(nowMs?: number): number`
  - `getSkillStatRetention(skillId: string, nowMs?: number): number`
  - `getMemoryRetention(skillId: string, nowMs?: number): number`（合成方式 `Math.max(statRetention, boostRetention)`）

- [ ] **Step 1: 失敗するテストを書く (`src/utils/__tests__/question-stats-store.test.ts`)**
  - `fake-indexeddb/auto` をインポートしてテスト環境で Dexie v2 を動作させる。
  - テストケース:
    1. `recordQuestionStat`: IndexedDB `db.questionStats` に保存され、インメモリキャッシュと `memory-retention-updated` イベントが更新される。
    2. `recordExamResultStats`: 過去問本番の誤答スロットが `past-exam-2024-rika-...` 正規IDで `examMistakePriority: true` として保存され、対応する `skillIds` が `EXAM_SLOT_SKILL_MAP` から自動付与される。
    3. **Review Focus (バックフィル冪等性＆旧形式examId)**: `db.attempts` と `db.finalChallengeResults`（旧形式 `examId: 'rika'` を含む）を投入し、`backfillQuestionStatsIfNeeded()` を2回連続実行しても `attemptsCount` が倍増せず正しく移行されること。
    4. **Review Focus (既存タイムスタンプ無しlocalStorage)**: `junior_vet_memory_retention_skill-rika-gas-co2 = '80'` のみ存在（`_ts_` なし）の状態で `getMemoryRetention` を呼ぶと `80` を返し、`_ts_` が補完され、3日経過後は `Math.round(80 * Math.exp(-1))` (= `29`) へ減衰すること。
    5. **合成方式検証**: 問題統計の平均が `40%` の単元で `boostMemoryRetention(skillId, 20)` を呼ぶと `getMemoryRetention` が確実に上昇し、問題統計側の `QuestionStat`（`attemptsCount` / `nextReviewAt`）は書き換わらないこと。

- [ ] **Step 2: テストを実行し失敗を確認する**
  - Run: `npx vitest run src/utils/__tests__/question-stats-store.test.ts`
  - Expected: FAIL

- [ ] **Step 3: Dexie v2、`question-stats-store.ts`、`memory-retention.ts` を実装する**
  - `src/db/index.ts`: `this.version(2).stores({ ...v1Tables, questionStats: 'questionId, subject, *skillIds, nextReviewAt, examMistakePriority, lastReviewedAt' })` を追加。
  - `src/utils/question-stats-store.ts`: `db.questionStats` の CRUD、インメモリキャッシュ（`statsMap: Map<string, QuestionStat>`）、バックフィル（フラグ `junior_vet_qstats_backfilled_v1`）、`getDueReviewCount`（`examMistakePriority || nextReviewAt <= nowMs` 件数）を実装。
  - `src/utils/memory-retention.ts`: `TS_STORAGE_PREFIX = 'junior_vet_memory_retention_ts_'` を追加し、`getMemoryRetention` を `Math.max(statRetention, boostRetention)` に更新。`boostMemoryRetention` は現在の表示値 `current` を基準に `Math.min(100, current + boostAmount)` を保存し、同時に現在時刻を `_ts_` へ保存する。

- [ ] **Step 4: テストを実行しパスを確認してコミットする**
  - Run: `npx vitest run src/utils/__tests__/question-stats-store.test.ts`
  - Expected: PASS
  - Commit: `feat: IndexedDB v2 questionStats ストアと減衰対応の記憶定着メーターを実装`

---

### Task 3: 「本日の診察」優先出題エンジン＆全学習モードからの記録統合

**Files:**
- Create: `junior-vet-exam-chart/src/domain/daily-selector.ts`
- Modify: [src/store/appStore.ts](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/store/appStore.ts)
- Modify: [src/pages/FinalChallengePage.tsx](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/pages/FinalChallengePage.tsx#L330-L355)
- Modify: [src/components/ReferenceBookQuizModal.tsx](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/components/ReferenceBookQuizModal.tsx#L90-L110)
- Modify: [src/components/ImageMaskStudyModal.tsx](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/components/ImageMaskStudyModal.tsx#L140-L160)
- Modify: [src/App.tsx](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/App.tsx)（起動時の `backfillQuestionStatsIfNeeded` → `refreshQuestionStatsCache` 呼び出し）
- Test: `junior-vet-exam-chart/src/domain/__tests__/daily-selector.test.ts`

**Interfaces:**
- Consumes: Task 1 (`calculateRetention`, `DailyQuestionReason`), Task 2 (`getQuestionStatsCache`, `recordQuestionStat`, `recordExamResultStats`, `recordRefBookQuestionStat`, `backfillQuestionStatsIfNeeded`, `refreshQuestionStatsCache`), `selectBalancedDailyExamQuestions` (`src/data/past-exam-questions.ts`)
- Produces:
  - `selectSmartDailyQuestions(params: { pool: SampleQuestion[]; statsMap: Record<string, QuestionStat>; targetCount: number; nowMs?: number }): { questions: SampleQuestion[]; reasons: Record<string, DailyQuestionReason> }`
  - `useAppStore`: `currentSessionReasons: Record<string, DailyQuestionReason>` 状態を追加

- [ ] **Step 1: 失敗する単体テストを書く (`src/domain/__tests__/daily-selector.test.ts`)**
  - テストケース:
    1. 10問編成時: 枠1（`examMistakePriority: true` が最優先 → 次に `nextReviewAt <= now` の低定着順）が最大4問、枠2（枠1以外の直近誤答）が最大2問、残りが未学習・年度バランスで補完され合計10問になる。
    2. 5問・15問スケーリング: 5問時は枠1最大2問・枠2最大1問、15問時は枠1最大6問・枠2最大3問。
    3. 各問題に正しい `reasons[q.id]`（`'exam_revenge' | 'review_due' | 'recent_mistake' | 'new_balanced'`）が付与される。
    4. **Review Focus (極端な条件)**: プール数が `targetCount` 未満、全問既習、全問未学習、空プールのいずれでも重複ID・クラッシュなしで安全に返ること。

- [ ] **Step 2: テストを実行し失敗を確認する**
  - Run: `npx vitest run src/domain/__tests__/daily-selector.test.ts`
  - Expected: FAIL

- [ ] **Step 3: `daily-selector.ts` を実装し、全学習モードからの記録統合を配線する**
  - `src/domain/daily-selector.ts`: Spec 4.4 の3枠アルゴリズムを実装。
  - `src/store/appStore.ts`:
    - `startDailySession` で `getQuestionStatsCache()` からマップを構築し `selectSmartDailyQuestions` を呼んで `currentSessionQuestions` と `currentSessionReasons` をセット。
    - `recordAnswer` で `recordQuestionStat` を非同期発火（`questionId: currentQ.id`, `subject: currentQ.subject`, `skillIds`, `isCorrect`, `directRecall`, `label: currentQ.source || currentQ.skillTitle`）。
  - `src/pages/FinalChallengePage.tsx`: `db.finalChallengeResults.add` の直後に `recordExamResultStats({ examId, timestamp, questionScores })` を呼び出す。
  - `src/components/ReferenceBookQuizModal.tsx`: `saveRefBookAnswer` の直後に `recordRefBookQuestionStat` を呼び出す（`subject: 'shakai'` 等、book情報から設定）。
  - `src/components/ImageMaskStudyModal.tsx`: `recordRefBookSrsReview` の直後に `recordRefBookQuestionStat` を呼び出す（`rating === 'good'` を `isCorrect: true, directRecall: true`、`rating === 'hard'` を `isCorrect: true, directRecall: false`、`rating === 'again'` を `isCorrect: false` として記録）。
  - `src/App.tsx`: 起動時 `useEffect` で `backfillQuestionStatsIfNeeded().then(() => refreshQuestionStatsCache())` を実行。

- [ ] **Step 4: テストを実行しパスを確認してコミットする**
  - Run: `npx vitest run src/domain/__tests__/daily-selector.test.ts src/components/ImageMaskStudyModal.test.tsx`
  - Expected: PASS
  - Commit: `feat: 本日の診察の忘却優先出題と全学習モードからの問題統計記録を統合`

---

### Task 4: ホーム画面（ポジティブ忘却メーター＆復習チャンスバッジ）＋学習画面バッジ

**Files:**
- Modify: [src/pages/HomePage.tsx](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/pages/HomePage.tsx)
- Modify: [src/pages/StudyPage.tsx](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/pages/StudyPage.tsx)
- Test: `junior-vet-exam-chart/src/__tests__/home-forgetting-ui.test.tsx`

**Interfaces:**
- Consumes: `getRetentionStatusMeta` (Task 1), `getDueReviewCount` (Task 2), `useAppStore.currentSessionReasons` (Task 3)
- Produces: `HomePage` → `ParentDashboardModal` への `onOpenRefBook={(bookId) => setActiveRefBookId(bookId)}` prop 受け渡し

- [ ] **Step 1: 失敗するUIテストを書く (`src/__tests__/home-forgetting-ui.test.tsx`)**
  - `HomePage` をレンダリングし、以下を検証:
    1. 復習期限到来済み問題が `questionStats` に2件ある場合、ホームの「本日の診察」周辺に `data-testid="daily-due-review-badge"` で `復習チャンス 2問` が表示されること。
    2. 定着度に応じたポジティブ状態ラベル（`✨ バッチリ定着` / `🌱 そろそろ復習チャンス！` / `🔋 記憶チャージしよう！` / `🐣 これからチャレンジ`）が単元カードに表示されること。

- [ ] **Step 2: テストを実行し失敗を確認する**
  - Run: `npx vitest run src/__tests__/home-forgetting-ui.test.tsx`
  - Expected: FAIL

- [ ] **Step 3: `HomePage.tsx` と `StudyPage.tsx` を更新する**
  - `HomePage.tsx`:
    - `memory-retention-updated` イベント購読時に `dueReviewCount`（`getDueReviewCount()`）を再取得。
    - 「🩺 本日の診察」CTA 付近に `dueReviewCount > 0` のとき `🔁 復習チャンス {dueReviewCount}問`（`data-testid="daily-due-review-badge"`）を表示。
    - 単元カードの記憶定着ゲージに `getRetentionStatusMeta(retention)` のラベル・色を使用。
    - `<ParentDashboardModal ... onOpenRefBook={(bookId) => setActiveRefBookId(bookId)} />` を接続。
  - `StudyPage.tsx`:
    - `currentSessionReasons[currentQ.id]` が `'exam_revenge'` なら `🏆 過去問リベンジ！`、`'review_due'` なら `🔁 復習チャンス！`、`'recent_mistake'` なら `🔥 もういちどチャレンジ！` のポジティブバッジを問題ヘッダーに表示。

- [ ] **Step 4: テストを実行しパスを確認してコミットする**
  - Run: `npx vitest run src/__tests__/home-forgetting-ui.test.tsx`
  - Expected: PASS
  - Commit: `feat: ホーム画面のポジティブ忘却メーター・復習チャンスバッジと学習画面バッジを実装`

---

### Task 5: 保護者カルテ「📊 問題別正答率＆弱点ランキング」セクション

**Files:**
- Create: `junior-vet-exam-chart/src/components/QuestionStatsPanel.tsx`
- Create: `junior-vet-exam-chart/src/components/QuestionStatsPanel.module.css`
- Modify: [src/components/ParentDashboardModal.tsx](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/components/ParentDashboardModal.tsx)
- Test: `junior-vet-exam-chart/src/components/__tests__/QuestionStatsPanel.test.tsx`

**Interfaces:**
- Consumes: `QuestionStat`, `calculateRetention`, `getRetentionStatusMeta` (Task 1), `db.questionStats` (Task 2), `ALL_CURRICULUM_QUESTIONS` (`src/data/curriculum`)
- Produces:
  - `QuestionStatsPanelProps = { stats: QuestionStat[]; onInspectQuestion?: (questionId: string) => void; onOpenRefBook?: (bookId: string) => void; nowMs?: number }`
  - `ParentDashboardModalProps` に `onOpenRefBook?: (bookId: string) => void` を追加

- [ ] **Step 1: 失敗するコンポーネントテストを書く (`src/components/__tests__/QuestionStatsPanel.test.tsx`)**
  - テストケース:
    1. サマリー指標（記録済み問題数 / 復習チャンス件数 / 過去問ミス未克服件数）が正しく表示される。
    2. フィルター切り替え（`すべて` / `🏆 過去問ミス` / `🔁 復習チャンス` / `⚠️ 要強化`、および教科フィルター）が正しく行を絞り込む。
    3. 各行に累計正答率（例: `2/5 (40%)`）、直近5回の○×ドット、推定定着度 $R(t)$、最終学習日時（JST `Asia/Tokyo`）が表示される。
    4. 通常/過去問行の `🎯 この問題を特訓` クリックで `onInspectQuestion(questionId)` が呼ばれる。
    5. `refbook-pokederu-shakai-seiji-card1` 行では `📖 知識の処方箋で復習` が表示され、クリックで `onOpenRefBook('pokederu-shakai-seiji')` が呼ばれる。

- [ ] **Step 2: テストを実行し失敗を確認する**
  - Run: `npx vitest run src/components/__tests__/QuestionStatsPanel.test.tsx`
  - Expected: FAIL

- [ ] **Step 3: `QuestionStatsPanel.tsx` / CSS を作成し、`ParentDashboardModal.tsx` に組み込む**
  - 並び順デフォルト: `examMistakePriority` 優先 → 直近正答率が低い順 → 推定定着度 $R(t)$ が低い順（弱点ランキング順）。
  - `refbook-<bookId>-<itemId>` から `REFERENCE_BOOKS` の既知 `bookId` を安全に抽出して `onOpenRefBook(bookId)` へ渡す。
  - `ParentDashboardModal.tsx` で `db.questionStats.toArray()` をロードし、`QuestionStatsPanel` を適切なセクション（またはタブ）として表示する。

- [ ] **Step 4: テストを実行しパスを確認してコミットする**
  - Run: `npx vitest run src/components/__tests__/QuestionStatsPanel.test.tsx`
  - Expected: PASS
  - Commit: `feat: 保護者カルテに問題別正答率＆弱点ランキングパネルを追加`

---

### Task 6: 設定画面バックアップ／復元／リセット対応＆全体検証

**Files:**
- Modify: [src/pages/SettingsPage.tsx](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/exam_forgetting_curve_stats/junior-vet-exam-chart/src/pages/SettingsPage.tsx#L30-L180)
- Test: `junior-vet-exam-chart/src/pages/__tests__/settings-question-stats-backup.test.tsx`

**Interfaces:**
- Consumes: `db.questionStats`, `refreshQuestionStatsCache`, `backfillQuestionStatsIfNeeded` (Task 2)
- Produces: 完全な双方向バックアップ（`questionStats` 含む）および完全リセット

- [ ] **Step 1: 失敗するテストを書く (`src/pages/__tests__/settings-question-stats-backup.test.tsx`)**
  - テストケース:
    1. `questionStats` を含むバックアップJSONをインポートすると `db.questionStats` に復元されキャッシュも更新される。
    2. **Review Focus (旧バックアップJSON互換)**: `questionStats` キーが存在しない旧JSONをインポートしてもエラーにならず、既存テーブル復元後に `junior_vet_qstats_backfilled_v1` がクリアされてバックフィルが再実行される。
    3. 学習履歴リセットを実行すると `db.questionStats` が空になり、`junior_vet_qstats_backfilled_v1` と `junior_vet_memory_retention_ts_*` も削除される。

- [ ] **Step 2: テストを実行し失敗を確認する**
  - Run: `npx vitest run src/pages/__tests__/settings-question-stats-backup.test.tsx`
  - Expected: FAIL

- [ ] **Step 3: `SettingsPage.tsx` を更新する**
  - `handleExportHistory`: `const questionStats = await db.questionStats.toArray();` を取得して JSON に含める。
  - `handleImportHistory`: `Array.isArray(data.questionStats)` なら `await db.questionStats.bulkPut(data.questionStats)`、無ければ `localStorage.removeItem('junior_vet_qstats_backfilled_v1')` して `await backfillQuestionStatsIfNeeded()` を実行。最後に `await refreshQuestionStatsCache()` を呼ぶ。
  - `handleResetHistory`: `await db.questionStats.clear()`、`localStorage.removeItem('junior_vet_qstats_backfilled_v1')`、および `junior_vet_memory_retention_ts_*` の削除を追加し、`await refreshQuestionStatsCache()` を呼ぶ。

- [ ] **Step 4: 全テストスイートと本番ビルドで最終検証してコミットする**
  - Run: `npm test && npm run build`
  - Expected: 全テスト PASS、TypeScript / Vite ビルドエラー 0 件
  - Commit: `feat: 設定画面のバックアップ・復元・リセットに問題統計(questionStats)を対応`
