# 2026年度 関東学院中学校（一期A・一期B・一期C）過去問追加 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 2026年度 関東学院中学校の3回分（一期A・一期B・一期C、計10科目）を「🏆 獣医師チャレンジ（過去問本番・見直し・模範解答・成績表・認定証）」および「🩺 本日の診察（単問学習）」の双方へ完全追加し、複数学校・複数回次に対応したUIとデータ基盤を確立する。

**Architecture:** 既存の安田学園中学校（数値年度 `2022`〜`2026`）の保存キー・URL・テストとの100%後方互換を保つため、`ExamYear` 型を `YasudaExamYear | KantoGakuinExamKey`（`'kantogakuin-2026-1a' | '1b' | '1c'`）へユニオン拡張する。学校・回次メタデータを `EXAM_SCHOOLS` / `EXAM_META_BY_KEY` に集約し、原本PDFは左右見開き分割（国語は縦書き逆順）＋WebP化して `public/pages/<examKey>/<subject>/` へ配置、模範解答起点で全10科目のスロットおよび単問学習データを構築する。

**Architecture Diagram:**

```mermaid
graph TD
    subgraph "原本リソース"
        PDF["docs/2026年度 関東学院中学校 一期A/B/C.pdf"] -->|"Python見開き分割・国語逆順"| WEBP["public/pages/kantogakuin-2026-1{a,b,c}/{subject}/*.webp"]
    end
    subgraph "データ・メタデータ層"
        META["EXAM_SCHOOLS / EXAM_META_BY_KEY"]
        DATA["final-challenge-kantogakuin-2026-1{a,b,c}.ts"]
        SCAN["exam-scan-helper.ts (SCAN_PAGE_COUNTS)"]
        PAST["past-exam-questions.ts (単問変換)"]
        DATA --> PAST
        META --> PAST
        WEBP --> SCAN
    end
    subgraph "UI・スコア層"
        HOME["HomePage.tsx (学校タブ: 安田学園 / 関東学院)"]
        EXAM["FinalChallengePage.tsx / ExamReviewPage.tsx"]
        SCORE["exam-scores.ts (学校間非混線ガード)"]
        STUDY["StudyPage.tsx / OriginalScanModal.tsx"]
        META --> HOME
        META --> EXAM
        DATA --> EXAM
        SCAN --> EXAM
        SCAN --> STUDY
        PAST --> STUDY
        SCORE --> HOME
    end
```

**Tech Stack:** TypeScript, React 18, Vite, Vitest, React Testing Library, Python (PyMuPDF / Pillow)

**Spec:** [2026-12-09-kantogakuin-2026-exams-design.md](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/add_kantogakuin_exam_questions/junior-vet-exam-chart/docs/superpowers/specs/2026-12-09-kantogakuin-2026-exams-design.md)

## Global Constraints
- 会話・PR・コミットメッセージ・コード内コメントは日本語（丁寧語）。
- 原本完全忠実性およびネタバレ禁止（ルール⑨⑪㉞）：原本の表記を改変せず、`stage2Prompt` に正解語句を括弧書き等で混入させない。
- 模範解答起点原則（ルール⑩）：解答ページの枠割り・記号・記述・数値と `ChallengeSlot` を1対1で一致させる。
- 選択肢ランダム化（ルール㉒）：選択問題は `options` / `stage2Options` を2件以上（内容テキスト付き）で定義し、単問変換時のシャッフルを保証する。
- 条件付きリソース（ルール⑤）：一期B（算数・国語の2教科）で未実施教科（理科・社会）の無効ボタンを表示しない。
- 後方互換性：安田学園（2022〜2026年度）の既存保存データ・URL・テストを一切破壊しない。

## Review Focus
- **安田2026と関東学院2026のスコア混線**: `exam-scores.ts` の `id.includes('2026')` が `kantogakuin-2026-1a-sansu-stage1` に誤マッチしないこと（Task 2 のテストで固定）。
- **国語縦書きのページ順序逆転**: 声の教育社PDFの国語はノンブル降順が読む順であるため、`mondai_p001.webp` が大問一の冒頭ページになっていること（Task 1 で実画像確認＋テスト固定）。
- **一期Bの未実施教科ガード**: `/final-challenge?year=kantogakuin-2026-1b&subject=rika` 等の不正URLやホーム画面表示でクラッシュせず、実施教科（算数・国語）へ安全フォールバック／非表示制御されること（Task 6・Task 7 でテスト固定）。
- **跨ぎ解答ページの欠落**: 解説解答が1見開きに複数科目またがる場合、両方の科目フォルダに該当ページを `kaito_p*.webp` として漏れなく配置すること（Task 1 のテストで固定）。
- **単問クイズの原本スキャン解決**: `StudyPage` / `OriginalScanModal` で `past-exam-kantogakuin-2026-1a-sansu-...` を開いた際に `resolveQuestionScanMeta` が正しく文字列 `year` を返し画像が表示されること（Task 1・Task 7 でテスト固定）。

---

### Task 1: 3つのPDFの見開き分割・WebP画像生成と `exam-scan-helper.ts` 拡張

**Files:**
- Create: `junior-vet-exam-chart/public/pages/kantogakuin-2026-1{a,b,c}/{subject}/mondai_p*.webp` & `kaito_p*.webp`
- Modify: `junior-vet-exam-chart/src/utils/exam-scan-helper.ts`
- Modify: `junior-vet-exam-chart/src/data/sample-data.ts` (`OriginalScanRef.year` を `number | string` 対応)
- Test: `junior-vet-exam-chart/tests/unit/exam-scan-kaito-coverage.test.ts`

**Interfaces:**
- Produces:
  - `SCAN_PAGE_COUNTS: Record<string | number, Partial<Record<Subject, ScanPageInfo>>>`
  - `getExamScanImageUrl(type: 'mondai' | 'kaito', year: number | string, subject: Subject, pageNumber: number, storedImages?: Record<string, string>): string`
  - `getExamScanPageCount(type: 'mondai' | 'kaito', year: number | string, subject: Subject): number`
  - `resolveQuestionScanMeta(question?: Partial<SampleQuestion> | null): OriginalScanRef | null`

- [ ] **Step 1: 解答・問題PDFの正確なページ境界（特に跨ぎ解答ページ）を確認し、Pythonスクリプトで全10科目のWebP画像を生成する**
  - 一期A・B・Cの各PDFを150dpi程度でレンダリングし、見開き（`width > height`）は中央で左右分割、単ページはそのまま WebP（quality=82）保存。
  - 国語はノンブル降順（読む順）で `mondai_p001.webp` から連番保存。
  - 跨ぎ解答ページは該当する両科目へ配置。
- [ ] **Step 2: `exam-scan-kaito-coverage.test.ts` に関東学院3回分（10科目）の全WebP実体存在・`SCAN_PAGE_COUNTS` 一致・URL解決・`resolveQuestionScanMeta` テストを追加する**
- [ ] **Step 3: テストを実行し、未実装のため失敗することを確認する**
  - Run: `npx vitest run tests/unit/exam-scan-kaito-coverage.test.ts`
- [ ] **Step 4: `src/utils/exam-scan-helper.ts` および `src/data/sample-data.ts` を更新し、全10科目の `SCAN_PAGE_COUNTS` と文字列キー対応を実装する**
- [ ] **Step 5: テストを実行してパスを確認し、コミットする**
  - Run: `npx vitest run tests/unit/exam-scan-kaito-coverage.test.ts`

---

### Task 2: 複数学校・回次対応の型・メタデータ・スコア集計・ストレージ基盤

**Files:**
- Modify: `junior-vet-exam-chart/src/data/final-challenge-data.ts`
- Modify: `junior-vet-exam-chart/src/utils/exam-scores.ts`
- Modify: `junior-vet-exam-chart/src/utils/final-challenge-storage.ts`
- Test: `junior-vet-exam-chart/tests/unit/exam-scores.test.ts`

**Interfaces:**
- Produces:
  - `export type SchoolId = 'yasuda' | 'kantogakuin';`
  - `export type YasudaExamYear = 2026 | 2025 | 2024 | 2023 | 2022;`
  - `export type KantoGakuinExamKey = 'kantogakuin-2026-1a' | 'kantogakuin-2026-1b' | 'kantogakuin-2026-1c';`
  - `export type ExamYear = YasudaExamYear | KantoGakuinExamKey;`
  - `export interface ExamMeta { key: ExamYear; schoolId: SchoolId; schoolName: string; shortSchoolName: string; yearNumber: number; sessionLabel: string; displayLabel: string; availableSubjects: Subject[]; }`
  - `export const EXAM_SCHOOLS: { id: SchoolId; name: string; shortName: string; years: ExamYear[] }[]`
  - `export const EXAM_META_BY_KEY: Record<ExamYear, ExamMeta>`
  - `export function parseExamYearParam(raw: string | null): ExamYear`
  - `export function getExamMeta(year: ExamYear): ExamMeta`

- [ ] **Step 1: `tests/unit/exam-scores.test.ts` に「安田学園2026と関東学院2026のスコアが混線しないこと」「関東学院一期A/B/Cのスコアが独立集計されること」のテストを追加する**
- [ ] **Step 2: テストを実行し失敗を確認する**
  - Run: `npx vitest run tests/unit/exam-scores.test.ts`
- [ ] **Step 3: `final-challenge-data.ts` に型・メタデータ・`parseExamYearParam` を追加し、`exam-scores.ts` に学校間非混線ガードを実装する**
- [ ] **Step 4: テストを実行してパスを確認し、コミットする**
  - Run: `npx vitest run tests/unit/exam-scores.test.ts`

---

### Task 3: 関東学院 2026年度 一期B（算数・国語）データ作成

**Files:**
- Create: `junior-vet-exam-chart/src/data/final-challenge-kantogakuin-2026-1b.ts`

**Interfaces:**
- Produces:
  - `FINAL_CHALLENGE_KANTOGAKUIN_2026_1B_SANSU_SECTIONS: ChallengeSection[]`
  - `FINAL_CHALLENGE_KANTOGAKUIN_2026_1B_KOKUGO_SECTIONS: ChallengeSection[]`
  - `FINAL_CHALLENGE_KANTOGAKUIN_2026_1B_DATA_BY_SUBJECT: Partial<Record<Subject, SubjectChallengeData>>`

- [ ] **Step 1: 一期Bの解説解答WebP（算数・国語）および問題WebPをすべて目視精読し、全解答欄・正解・選択肢・記述要素・該当ページ番号を抽出する**
- [ ] **Step 2: `src/data/final-challenge-kantogakuin-2026-1b.ts` を原本忠実・ネタバレゼロ・単問学習対応（`stage2Prompt` / `options` / `rubricItems`）で作成する**
- [ ] **Step 3: TypeScript型チェック（`npx tsc --noEmit`）を確認し、コミットする**

---

### Task 4: 関東学院 2026年度 一期A（算数・社会・理科・国語）データ作成

**Files:**
- Create: `junior-vet-exam-chart/src/data/final-challenge-kantogakuin-2026-1a.ts`

**Interfaces:**
- Produces:
  - `FINAL_CHALLENGE_KANTOGAKUIN_2026_1A_{SANSU,SHAKAI,RIKA,KOKUGO}_SECTIONS: ChallengeSection[]`
  - `FINAL_CHALLENGE_KANTOGAKUIN_2026_1A_DATA_BY_SUBJECT: Record<Subject, SubjectChallengeData>`

- [ ] **Step 1: 一期Aの解説解答WebPおよび問題WebP（全4教科）を精読し、全解答欄・正解・選択肢・記述要素・該当ページ番号を抽出する**
- [ ] **Step 2: `src/data/final-challenge-kantogakuin-2026-1a.ts` を原本忠実・ネタバレゼロ・単問学習対応で作成する**
- [ ] **Step 3: TypeScript型チェック（`npx tsc --noEmit`）を確認し、コミットする**

---

### Task 5: 関東学院 2026年度 一期C（算数・社会・理科・国語）データ作成

**Files:**
- Create: `junior-vet-exam-chart/src/data/final-challenge-kantogakuin-2026-1c.ts`

**Interfaces:**
- Produces:
  - `FINAL_CHALLENGE_KANTOGAKUIN_2026_1C_{SANSU,SHAKAI,RIKA,KOKUGO}_SECTIONS: ChallengeSection[]`
  - `FINAL_CHALLENGE_KANTOGAKUIN_2026_1C_DATA_BY_SUBJECT: Record<Subject, SubjectChallengeData>`

- [ ] **Step 1: 一期Cの解答WebPおよび問題WebP（全4教科）を精読し、全解答欄・正解・選択肢・記述要素・該当ページ番号を抽出する**
- [ ] **Step 2: `src/data/final-challenge-kantogakuin-2026-1c.ts` を原本忠実・ネタバレゼロ・単問学習対応で作成する**
- [ ] **Step 3: TypeScript型チェック（`npx tsc --noEmit`）を確認し、コミットする**

---

### Task 6: 単問学習統合と複数学校UI（Home / FinalChallenge / モーダル群）実装

**Files:**
- Modify: `junior-vet-exam-chart/src/data/final-challenge-data.ts`
- Modify: `junior-vet-exam-chart/src/data/past-exam-questions.ts`
- Modify: `junior-vet-exam-chart/src/pages/HomePage.tsx` & `HomePage.module.css`
- Modify: `junior-vet-exam-chart/src/pages/FinalChallengePage.tsx`
- Modify: `junior-vet-exam-chart/src/components/DoctorCertificateModal.tsx`
- Modify: `junior-vet-exam-chart/src/components/FinalExamHistoryModal.tsx`
- Modify: `junior-vet-exam-chart/src/components/OriginalScanModal.tsx`
- Modify: `junior-vet-exam-chart/src/components/ParentDashboardModal.tsx`

- [ ] **Step 1: `final-challenge-data.ts` に一期A/B/Cを登録し、`SUPPORTED_EXAM_YEARS` および `FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT` を統合する**
- [ ] **Step 2: `past-exam-questions.ts` の出典・解説を `getExamMeta(year)` ベースの動的表記へ更新し、関東学院3回分の全設問を単問学習プールへ含める**
- [ ] **Step 3: `HomePage.tsx` (+ CSS) に学校切り替えタブ（`🏫 安田学園` / `🏫 関東学院`）を追加し、選択学校の回次・実施教科のみ表示する（初期選択は `yasuda`）**
- [ ] **Step 4: `FinalChallengePage.tsx` および各モーダルで `parseExamYearParam`・`getExamMeta` を使用し、関東学院の学校名・回次名・未実施教科フォールバック・原本スキャン表示を完全対応する**
- [ ] **Step 5: `npx tsc --noEmit` を実行し型エラーゼロを確認する**

---

### Task 7: 結合テスト・ネタバレ検証・ビルド・バージョン更新・リフレクション

**Files:**
- Modify: `junior-vet-exam-chart/tests/unit/prompt-leakage.test.ts`
- Create: `junior-vet-exam-chart/tests/flow/kantogakuin-2026-integration.test.tsx`
- Modify: `junior-vet-exam-chart/package.json`
- Modify: `AGENTS.md` & `junior-vet-exam-chart/docs/LESSONS_LEARNED.md`

- [ ] **Step 1: `prompt-leakage.test.ts` に関東学院3回分の全スロット検証（ネタバレ不在・選択肢2件以上）を統合する**
- [ ] **Step 2: `tests/flow/kantogakuin-2026-integration.test.tsx` を作成し、ホーム画面学校タブ切り替え・一期B 2教科表示・URL直リンク・未実施教科フォールバック・単問変換と出典表示を検証する**
- [ ] **Step 3: 全テスト実行（`npm test`）および本番ビルド（`npm run build`）を実行し、100%通過を確認する**
- [ ] **Step 4: `package.json` のバージョンを引き上げ（`1.42.0` → `1.43.0`）、`AGENTS.md` および `docs/LESSONS_LEARNED.md` に複数学校・複数回次追加ワークフローの知見を追記する**
- [ ] **Step 5: 最終テスト・ビルド・`npm ci` 確認後、全変更を整理してコミットする**
