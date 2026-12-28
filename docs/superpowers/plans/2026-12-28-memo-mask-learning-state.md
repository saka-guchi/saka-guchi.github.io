# 画像マスク暗記カード：マスク単位の覚え具合記録＆自動オープンUI 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `ImageMaskStudyModal` でマスク（ふせん）単位の忘却曲線（SRS）と4色ステータスを永続化し、1タップ仮「◯」＋右側 `[◯][✕]` ミニバー、プレビュー分離、下部1ボタン＋未めくり確認ポップアップを実現する。

**Architecture:** `reference-book-store.ts` にマスク単位のSRSマップ（`junior_vet_refbook_mask_srs_${bookId}`）と自動カード評価ロジックを追加し、既存のバックアップ基盤（`junior_vet_refbook_` プレフィックス）へ自動統合する。`ImageMaskStudyModal.tsx` では永続化状態と今回のセッション操作状態、および成績に影響しないプレビュー表示状態を明確に分離して管理する。

**Architecture Diagram:**

```mermaid
graph TD
    subgraph "Storage & Domain (reference-book-store.ts)"
        LS[(localStorage<br/>junior_vet_refbook_mask_srs_bookId)]
        MS[Mask SRS Functions<br/>getMaskLearningStatus / recordRefBookMaskSrsBatch]
        CA[Card Auto Review<br/>recordRefBookCardAutoReview]
        CS[Existing Card SRS<br/>recordRefBookSrsReview]
        LS <--> MS
        MS --> CA
        CA --> CS
    end

    subgraph "UI Component (ImageMaskStudyModal.tsx)"
        TB[Toolbar<br/>3色カウンター + プレビュー切替]
        MV[Mask Overlay Viewer<br/>4色マスク + 右側フローティング ◯/✕]
        FT[Footer<br/>1ボタンCTA + 未めくり確認ポップアップ]
        TB -.プレビュー専用.-> MV
        MV -->|今回操作したmask結果のみ| FT
        FT -->|カード確定時| CA
    end
```

**Tech Stack:** React 19, TypeScript, CSS Modules, Vitest, Testing Library

**Spec:** [2026-12-28-memo-mask-learning-state-design.md](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/memo_mask_learning_state/docs/superpowers/specs/2026-12-28-memo-mask-learning-state-design.md)

## Global Constraints

- すべてのコメント・UI文言・コミットメッセージは日本語（小学生向け・丁寧でわかりやすい表現）にする。
- ブラウザネイティブの `alert()` / `confirm()` は使用禁止（確認ポップアップはアプリ内モーダルで実装）。
- 日時文字列は日本標準時（`timeZone: 'Asia/Tokyo'`）で記録する。
- マスクSRSの `localStorage` キーは `junior_vet_refbook_mask_srs_${bookId}` とし、既存の `SettingsPage.tsx` バックアップ／復元対象に自動対応させる。
- 「🙈 ぜんぶ隠す」「👀 ぜんぶ見る」は純粋な表示プレビュー専用とし、成績・SRS記録には一切関与させない。

## Review Focus

1. **プレビュー操作中の誤記録防止**: 「👀 ぜんぶ見る」で全マスクを開いた直後に「つぎのカードへ →」を押しても、未学習マスクは「覚えた」にならず未めくり確認ポップアップが表示されること（Task 3）。
2. **「前のカードへ」復帰時の状態反映と二重加算防止**: 前のカードに戻ったとき直前に保存したマスク状態（緑オープン／黄ふせん）が反映され、`goodCount` が二重加算されないこと（Task 3）。
3. **画面右端マスクでのミニバー配置回避**: `mask.x + mask.w > 72` のマスクでは `[◯][✕]` ミニバーが左側（`data-placement="left"`）に配置されて画面外にはみ出さないこと（Task 2）。
4. **忘却期限到来の再出現とステージ昇格**: `nextReviewAt <= nowMs` になったマスクが `review`（黄色ふせん）に戻り、再正解で `stageIndex` が1段階上がること（Task 1）。
5. **破損した `localStorage` データの安全フォールバック**: `junior_vet_refbook_mask_srs_${bookId}` に不正なJSONが入っていても例外を投げず空マップとして動作すること（Task 1）。

---

### Task 1: マスク単位SRSストアと自動カード評価ロジック

**Files:**
- Modify: `junior-vet-exam-chart/src/utils/reference-book-store.ts`
- Test: `junior-vet-exam-chart/src/utils/reference-book-store.test.ts`

**Interfaces:**
- Consumes: `REVIEW_INTERVALS_MS` from `../domain/review`, existing `recordRefBookSrsReview`, `getRefBookSrsMap`, `formatNowJst`
- Produces:
  - `export type MaskLearningStatus = 'unseen' | 'review' | 'mastered'`
  - `export type MaskReviewResult = 'good' | 'again'`
  - `export interface RefBookMaskSrsEntry { maskId: string; stageIndex: number; nextReviewAt: number; forgetCount: number; lastResult: MaskReviewResult; lastReviewedAt: string; }`
  - `export type RefBookMaskSrsMap = Record<string, Record<string, RefBookMaskSrsEntry>>`
  - `export function getRefBookMaskSrsMap(bookId: string): RefBookMaskSrsMap`
  - `export function getCardMaskSrsMap(bookId: string, cardId: string): Record<string, RefBookMaskSrsEntry>`
  - `export function getMaskLearningStatus(entry: RefBookMaskSrsEntry | undefined, nowMs?: number): MaskLearningStatus`
  - `export function recordRefBookMaskSrsBatch(bookId: string, cardId: string, results: Record<string, MaskReviewResult>, nowMs?: number): Record<string, RefBookMaskSrsEntry>`
  - `export function recordRefBookCardAutoReview(bookId: string, cardId: string, allMaskIds: string[], results: Record<string, MaskReviewResult>, nowMs?: number): { cardRating: RefBookSrsRating; cardEntry: RefBookSrsEntry; maskMap: Record<string, RefBookMaskSrsEntry> }`

- [ ] **Step 1: マスク単位SRSと自動カード評価の失敗するテストを記述する**

`junior-vet-exam-chart/src/utils/reference-book-store.test.ts` に以下を検証するテストケースを追加する：
- `getMaskLearningStatus`: エントリなし → `'unseen'`、`lastResult: 'good'` かつ期限前 → `'mastered'`、`lastResult: 'good'` かつ `nextReviewAt <= nowMs` → `'review'`、`lastResult: 'again'` → `'review'`。
- `recordRefBookMaskSrsBatch`:
  - 初回 `'good'` で `stageIndex = 1`（1日後）、再正解（期限到来後）で `stageIndex = 2`（3日後）へ昇格。
  - `'again'` で `stageIndex = 0`、`forgetCount` 加算、2回以上で間隔 0.7倍短縮。
  - `results` に含まれない未操作マスクのエントリは変更・追加されないこと。
  - `localStorage` キー `junior_vet_refbook_mask_srs_${BOOK_ID}` に保存されること。
  - 破損JSONが入っている場合は空オブジェクトを返しクラッシュしないこと。
- `recordRefBookCardAutoReview`:
  - 全マスクが `'mastered'` になった場合、`cardRating === 'good'` となり、`cardEntry.nextReviewAt` がカード内マスクの最短 `nextReviewAt` を超えないこと。
  - 1件でも `'unseen'` または `'review'`（`'again'`含む）が残っている場合、`cardRating === 'again'` となること。

- [ ] **Step 2: テストを実行し、未実装で失敗することを確認する**

Run: `npm --prefix junior-vet-exam-chart run test -- src/utils/reference-book-store.test.ts`
Expected: FAIL（エクスポート未定義）

- [ ] **Step 3: `junior-vet-exam-chart/src/utils/reference-book-store.ts` にマスク単位SRS機能を実装する**

- `MASK_SRS_STORAGE_KEY_PREFIX = 'junior_vet_refbook_mask_srs_'` を定義。
- `getRefBookMaskSrsMap` / `getCardMaskSrsMap` / `getMaskLearningStatus` / `recordRefBookMaskSrsBatch` / `recordRefBookCardAutoReview` を実装。
- `recordRefBookCardAutoReview` で全マスクが `mastered` かつ `cardEntry.nextReviewAt` がカード内マスクの最短 `nextReviewAt` より大きい場合、カードSRSマップの `nextReviewAt` をその最短値に丸めて保存し、期限到来のマスクがあるカードが確実に再出題されるようにする。

- [ ] **Step 4: テストを実行し、全件パスすることを確認する**

Run: `npm --prefix junior-vet-exam-chart run test -- src/utils/reference-book-store.test.ts`
Expected: PASS

- [ ] **Step 5: コミットする**

```bash
git add junior-vet-exam-chart/src/utils/reference-book-store.ts junior-vet-exam-chart/src/utils/reference-book-store.test.ts
git commit -m "feat: 参考書画像マスク単位の忘却曲線(SRS)ストアと自動カード評価を追加"
```

---

### Task 2: マスク4色表示・フローティング `[◯][✕]` ミニバー・プレビュー分離のUI実装

**Files:**
- Modify: `junior-vet-exam-chart/src/components/ImageMaskStudyModal.tsx`
- Modify: `junior-vet-exam-chart/src/components/ImageMaskStudyModal.module.css`

**Interfaces:**
- Consumes: `getCardMaskSrsMap`, `getMaskLearningStatus`, `MaskLearningStatus`, `MaskReviewResult` from `../utils/reference-book-store`
- Produces:
  - `sessionMaskResults: Record<string, MaskReviewResult>`（今回カードで操作したマスクのみ記録）
  - `activeMaskId: string | null`（現在 `[◯][✕]` ミニバーを表示中のマスクID）
  - `previewMode: 'none' | 'hide_all' | 'reveal_all'`（成績に一切関与しない表示プレビュー状態）
  - マスクDOM属性: `data-testid="mask-box-${mask.id}"`, `data-status="unseen" | "review" | "mastered" | "session-good" | "session-again"`
  - ミニバーDOM属性: `data-testid="mask-action-bar"`, `data-placement="right" | "left"`, `data-testid="mask-action-good"`, `data-testid="mask-action-again"`
  - ツールバー内訳: `data-testid="mask-counter"` 内に `覚えた` / `復習` / `未学習` の件数表示

- [ ] **Step 1: `ImageMaskStudyModal.tsx` にマスク状態管理・フローティング `[◯][✕]` ミニバー・プレビュー分離を実装する**

実装仕様:
- カード表示開始時の基準時刻 `cardOpenedAt`（カード切替時に更新）で各マスクの初期状態（`getMaskLearningStatus(cardMaskSrs[mask.id], cardOpenedAt)`）を算出する。
- 各マスクの論理状態:
  - `sessionMaskResults[mask.id] === 'good'` → 今回 `◯`（答え表示＋緑枠）
  - `sessionMaskResults[mask.id] === 'again'` → 今回 `✕`（答え表示＋黄枠）
  - 上記未設定 → 初期状態に従う（`'mastered'` はオープン＋緑枠、`'review'` は黄ふせん、`'unseen'` は赤ふせん）
- `previewMode`:
  - `'hide_all'`: 全マスクを一時的に不透明ふせんで隠す（`sessionMaskResults` は変更しない）。
  - `'reveal_all'`: 全マスクを一時的にオープン表示する（`sessionMaskResults` は変更しない）。
  - プレビュー中に同じボタンを押すと `'none'` に戻る。個別マスクをタップしたときも `'none'` に戻したうえでそのマスクの通常タップ処理を行う。
- 個別マスクタップ（`handleMaskTap(maskId)`）:
  - 隠れているマスク（`unseen` / `review`）をタップ → `sessionMaskResults[maskId] = 'good'`（仮◯）にし、`activeMaskId = maskId` でミニバー表示、`sound.playPop()`。
  - すでに開いているマスク（`mastered` / `session-good` / `session-again`）をタップ → `activeMaskId = maskId` でミニバー表示（すでに開いている同じマスクならトグルで閉じてもよい、`sound.playPop()`）。
- ミニバーの `◯` ボタン → `sessionMaskResults[maskId] = 'good'`、`activeMaskId = null`、`sound.playPop()`。
- ミニバーの `✕` ボタン → `sessionMaskResults[maskId] = 'again'`、`activeMaskId = null`、`sound.playStamp()`。
- 画像背景（マスク・ミニバー以外）クリック → `activeMaskId = null`。
- ミニバー配置計算:
  - `const placement = mask.x + mask.w > 72 ? 'left' : 'right';`
  - `top` は `Math.min(Math.max(mask.y + mask.h / 2, 6), 94)`% にクランプし、`transform: translateY(-50%)` で縦中央揃え。
- ツールバー:
  - `data-testid="mask-counter"` に `🟩 覚えた {masteredCount}` / `🟨 復習 {reviewCount}` / `🟥 未学習 {unseenCount}` を表示。
  - 「🙈 ぜんぶ隠す」「👀 ぜんぶ見る」は `previewMode` をトグルし、アクティブ時は強調スタイルを付与。

- [ ] **Step 2: `ImageMaskStudyModal.module.css` に4色マスク・フローティングミニバー・内訳バッジのスタイルを追加する**

- `.maskUnseen`（濃い赤ふせん）、`.maskReview`（黄色〜アンバーふせん）、`.maskMastered`（透明＋緑破線枠）、`.maskSessionAgain`（透明＋黄色強調破線枠）、`.maskActive`（ミニバー表示中のフォーカスリング）。
- `.maskActionBar`（白カード＋ドロップシャドウ、`z-index: 20`、横並びの `◯`（緑）と `✕`（黄/赤）ボタン、各 34×34px 以上）。
- `.maskStatsRow` / `.statChip` でツールバー内訳を見やすく表示。

- [ ] **Step 3: TypeScript ビルドエラーがないことを確認する**

Run: `npm --prefix junior-vet-exam-chart run build`
Expected: 成功（Exit code 0）

---

### Task 3: 下部フッター1ボタン化・未めくり確認ポップアップ・カード自動評価の結合とテスト

**Files:**
- Modify: `junior-vet-exam-chart/src/components/ImageMaskStudyModal.tsx`
- Modify: `junior-vet-exam-chart/src/components/ImageMaskStudyModal.module.css`
- Modify: `junior-vet-exam-chart/src/components/ImageMaskStudyModal.test.tsx`

**Interfaces:**
- Consumes: `recordRefBookCardAutoReview` from `../utils/reference-book-store`
- Produces:
  - 下部プライマリボタン: `data-testid="next-card-btn"`
  - 未めくり確認ポップアップ: `data-testid="unrevealed-confirm-modal"`, 戻るボタン `data-testid="unrevealed-stay-btn"`, 進むボタン `data-testid="unrevealed-proceed-btn"`

- [ ] **Step 1: 下部フッター1ボタン化と未めくり確認ポップアップを `ImageMaskStudyModal.tsx` / `.module.css` に実装する**

実装仕様:
- 未めくり隠れふせん数 `unrevealedHiddenCount`: 初期状態が `'unseen'` または `'review'` で、かつ `sessionMaskResults[mask.id]` が未設定のマスク件数（※ `previewMode` には一切依存しない！）。
- 不安（`✕`）マスク数 `sessionAgainCount`: `sessionMaskResults[mask.id] === 'again'` の件数。
- 下部フッターの既存3ボタン（`rate-again-btn`, `rate-hard-btn`, `rate-good-btn`）を1つのボタン（`data-testid="next-card-btn"`）へ置換する：
  - `unrevealedHiddenCount === 0 && sessionAgainCount === 0` のとき: 緑ボタン `✨ バッチリ！つぎのカードへ →`（最終カードなら `✨ バッチリ！結果を見る →`）
  - それ以外のとき: 青系ボタン `つぎのカードへ →（残り ${unrevealedHiddenCount + sessionAgainCount} か所は要復習）`
- `handleNextClick()`:
  - `unrevealedHiddenCount > 0` のとき: `setShowUnrevealedConfirm(true)` して確認ポップアップを開く（カード遷移しない）。
  - `unrevealedHiddenCount === 0` のとき: 即座に `commitCardAndAdvance()` を実行する。
- `commitCardAndAdvance()`:
  - `recordRefBookCardAutoReview(effectiveBookId, currentCard.id, currentCard.masks.map(m => m.id), sessionMaskResults)` を呼び出し、返却された `cardRating`（`'good'` | `'again'`）で `recordRefBookQuestionStat`、効果音、`goodCount`（`cardRatings` による二重加算防止を維持）を更新して次のカード（またはリザルト）へ進む。
  - 次のカード／前のカード／新規セッション遷移時に `sessionMaskResults = {}`, `activeMaskId = null`, `previewMode = 'none'`, `showUnrevealedConfirm = false`, `cardOpenedAt = Date.now()` をリセットする。
- アプリ内確認ポップアップ（`showUnrevealedConfirm`）:
  - タイトル: `まだめくっていないふせんが ${unrevealedHiddenCount} か所 あるよ！`
  - 説明: `このまま進むと、このカードは「要復習（不正解）」として記録されるよ。どうする？`
  - ボタン: `もどって続きをやる`（プライマリ・緑/青） / `このまま次へ進む`（セカンダリ）

- [ ] **Step 2: `ImageMaskStudyModal.test.tsx` を新仕様に合わせて更新し、全シナリオ＆Review Focusのテストを追加する**

テスト項目:
1. 初回は全マスクが未学習（`data-status="unseen"`）、1タップで仮 `◯`（`data-status="session-good"`）＋`mask-action-bar` 表示。
2. 次のマスクをタップすると前のマスクは `session-good` のままミニバーが移動する（1タップ完結）。
3. ミニバーの `✕` を押すと `session-again` になり、次へ進んで再表示（または前のカードへ戻る）すると黄色ふせん（`data-status="review"`）として表示される。
4. `◯` にしたマスクは次回表示時に最初からオープン（`data-status="mastered"`）になる。
5. 右端マスク（`x + w > 72`）をタップしたとき `mask-action-bar` が `data-placement="left"` になる。
6. 「👀 ぜんぶ見る」「🙈 ぜんぶ隠す」を押しても `sessionMaskResults` / 成績に影響せず、「👀 ぜんぶ見る」直後に `next-card-btn` を押すと未めくり確認ポップアップが表示される。
7. 確認ポップアップで「もどって続きをやる」を押すと留まり、「このまま次へ進む」を押すとカードが `again`（不正解）として記録されて次のカードへ進む。
8. 全マスクをオープンにして5枚終えるとリザルト画面でパーフェクト（5枚バッチリ！）が表示され、対象書籍名が正しく出ること。
9. 前のカードへ戻って再確定しても `goodCount` が二重加算されないこと。
10. 既存の単元えらび・一問一答4教科・ポケでる算数早ワザ解法トグルのテストが引き続きパスすること。

- [ ] **Step 3: テストスイート全体とビルドを実行して全件パスを確認する**

Run: `npm --prefix junior-vet-exam-chart run test -- src/components/ImageMaskStudyModal.test.tsx src/utils/reference-book-store.test.ts`
Expected: PASS
Run: `npm --prefix junior-vet-exam-chart run build`
Expected: Exit code 0

- [ ] **Step 4: コミットする**

```bash
git add junior-vet-exam-chart/src/components/ImageMaskStudyModal.tsx junior-vet-exam-chart/src/components/ImageMaskStudyModal.module.css junior-vet-exam-chart/src/components/ImageMaskStudyModal.test.tsx
git commit -m "feat: 画像マスクの4色状態表示・右側判定ミニバー・確認ポップアップを実装"
```
