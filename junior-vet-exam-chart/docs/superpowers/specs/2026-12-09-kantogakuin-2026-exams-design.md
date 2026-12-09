# 2026年度 関東学院中学校（一期A・一期B・一期C）過去問追加 設計書

## 1. 目的と背景
配置された「2026年度 関東学院中学校」の3回分（一期A・一期B・一期C、全10科目）の試験問題・解答PDFを、アプリ「みならい獣医さんの中学受験カルテ」へ取り込む。
これまで本アプリは安田学園中学校（2022〜2026年度）の「年度（数値）× 科目」前提で構築されていたため、今回の追加に合わせて**複数学校・複数回次に対応できる後方互換アーキテクチャ**へ拡張する。

## 2. 対象PDFと教科構成（実測確認済み）
原本PDF（メインリポジトリ `junior-vet-exam-chart/docs/` 配下）の構成は以下の通り。

| 回次 | PDFファイル | 実施教科 | 試験時間 / 満点 | 問題ページ構成（ノンブル順） | 解答ページ |
|---|---|---|---|---|---|
| 一期A | `2026年度 関東学院中学校 一期A.pdf` (20p) | 算数・社会・理科・国語 | 算50分(100) / 社30分(60) / 理30分(60) / 国50分(100) | 算(1)-(3) 3p / 社(4)-(12) 9p / 理(13)-(20) 8p / 国(28)→(21) 8p（縦書き逆順） | 解説解答(1)-(11) |
| 一期B | `2026年度 関東学院中学校 一期B.pdf` (9p) | 算数・国語（2教科） | 算50分(100) / 国50分(100) | 算(1)-(2) 2p / 国(11)→(3) 9p（縦書き逆順） | 解説解答(1)-(6) |
| 一期C | `2026年度 関東学院中学校 一期C.pdf` (23p) | 算数・社会・理科・国語 | 算50分(100) / 社30分(60) / 理30分(60) / 国50分(100) | 算(1)-(4) 4p / 社(5)-(19) 15p / 理(20)-(27) 8p / 国(43)→(28) 16p（縦書き逆順） | 解答(1)-(2) ※解説省略版 |

## 3. 確定アプローチ
ユーザー承認済みの以下2方針を採用する。

1. **ホーム画面UI（案A：学校切り替えタブ方式）**
   - 「🏆 獣医師チャレンジ」カード上部に学校切り替えセグメントタブ（`🏫 安田学園` / `🏫 関東学院`）を追加する。
   - 選択した学校の年度・回次リストのみを表示し、縦スクロール爆発を防ぐ（ルール㉖）。
   - 一期Bのように2教科のみの回次は、実施教科ボタンのみを表示し、未実施教科の無効ボタンは表示しない（ルール⑤）。
   - 初期選択タブは `yasuda` とし、既存の操作感および既存テストと100%互換を維持する。

2. **収録範囲（案2：獣医師チャレンジ＋本日の診察の両対応）**
   - **🏆 獣医師チャレンジ**: 全10科目の原本スキャン画像（問題・解答）、解答入力スロット、自動採点・記述自己採点ルーブリック、見直しページ、成績表・認定証を完全実装する。
   - **🩺 本日の診察（単問学習）**: `past-exam-questions.ts` を通じて関東学院3回分の全設問も単問クイズプールへ登録する。各スロットに独立して解答可能な `stage2Prompt`（ネタバレ禁止）、選択問題には `options` / `stage2Options`（2件以上）、出典・原本スキャン参照（`originalScan`）を完備する。

## 4. アーキテクチャ設計

### 4.1 識別子と型設計（完全後方互換）
既存の安田学園データ（`localStorage` キー、IndexedDB の `FinalChallengeResult.examId`、URLクエリ、テスト）を一切壊さないため、既存の数値年度を維持しつつ文字列キーをユニオン拡張する。

- `export type SchoolId = 'yasuda' | 'kantogakuin';`
- `export type YasudaExamYear = 2026 | 2025 | 2024 | 2023 | 2022;`
- `export type KantoGakuinExamKey = 'kantogakuin-2026-1a' | 'kantogakuin-2026-1b' | 'kantogakuin-2026-1c';`
- `export type ExamYear = YasudaExamYear | KantoGakuinExamKey;`
- URLクエリ: `/final-challenge?year=kantogakuin-2026-1a&subject=sansu`（数値・文字列どちらも `parseExamYearParam()` で安全に解決）
- ストレージキー（`final-challenge-storage.ts`）: 既存フォーマット `jvet:final-challenge-*:${year}:${subject}` をそのまま流用可能（キー衝突ゼロ）。
- 試験結果 `examId`:
  - 安田学園: 既存形式そのまま（例: `yasuda-2026-rika-stage1` 等）
  - 関東学院: `kantogakuin-2026-1a-sansu-stage1` 等
  - **`exam-scores.ts` の混線防止ガード**: 安田学園の2026年度集計時に `id.includes('2026')` が `kantogakuin-2026-*` に誤マッチしないよう、数値年度集計時は `!id.includes('kantogakuin-')` を条件に加える。

### 4.2 学校・回次メタデータレジストリ
`src/data/final-challenge-data.ts` に学校・回次メタデータ定義を集約する。
- `EXAM_SCHOOLS`: `{ id: 'yasuda', name: '安田学園中学校', shortName: '安田学園', years: [2026, 2025, 2024, 2023, 2022] }` および `{ id: 'kantogakuin', name: '関東学院中学校', shortName: '関東学院', years: ['kantogakuin-2026-1a', 'kantogakuin-2026-1b', 'kantogakuin-2026-1c'] }`
- `EXAM_META_BY_KEY`: 各キーに対し `schoolId`, `schoolName`, `displayLabel`（例: `2026年度 一期A`）, `shortLabel`（例: `2026 一期A`）, `availableSubjects` を保持する。
- `past-exam-questions.ts`、`FinalChallengePage.tsx`、`FinalExamHistoryModal.tsx`、`DoctorCertificateModal.tsx`、`OriginalScanModal.tsx`、`ParentDashboardModal.tsx` はこのメタデータを参照し、ハードコードの「安田学園中学校」を排除する。

### 4.3 原本画像パイプライン（ルール㊵準拠）
- 配置先: `junior-vet-exam-chart/public/pages/<examKey>/<subject>/mondai_p001.webp`, `kaito_p001.webp` 等
- 見開き分割ルール:
  - 横長（見開き）ページは中央で左右分割。
  - 算数・社会・理科（横書き）はノンブル昇順（左→右）。
  - **国語（縦書き）は読む順（ノンブル降順：右→左）に連番を振る**（`mondai_p001.webp` が国語の1ページ目＝表紙・大問一になる）。
  - 解答ページは科目ごとに該当ページ（科目をまたぐ見開き・単ページを含む）を漏れなく `kaito_p001.webp`〜 として配置する（ルール⑩・過去の跨ぎページ欠落知見を踏襲）。
- `SCAN_PAGE_COUNTS`（`src/utils/exam-scan-helper.ts`）に全10科目の問題・解答実体ページ数を100%同期登録する。

### 4.4 データファイル構成と模範解答起点スロット構築
- 新規データファイル:
  - `src/data/final-challenge-kantogakuin-2026-1a.ts`（算数・社会・理科・国語）
  - `src/data/final-challenge-kantogakuin-2026-1b.ts`（算数・国語）
  - `src/data/final-challenge-kantogakuin-2026-1c.ts`（算数・社会・理科・国語）
- 模範解答起点原則（ルール⑩）に従い、解答ページの枠割り・記号・数値・語句・記述要素を起点として全スロットを1対1で構築する。
- 原本忠実性・ネタバレ禁止（ルール⑨⑪㉞）および選択肢ランダム化（ルール㉒）を厳守する。

### 4.5 テスト・検証計画
- 既存の全テスト（Vitest / RTL）の無破壊・全件パス。
- 新規・拡張テスト:
  - `exam-scan-kaito-coverage.test.ts` 拡張: 関東学院3回分・全10科目の `mondai_p*.webp` / `kaito_p*.webp` 実体存在と `SCAN_PAGE_COUNTS` 完全一致を検証。
  - `prompt-leakage.test.ts` 拡張: 関東学院全スロットのネタバレ不在・選択肢2件以上を自動検証。
  - `kantogakuin-2026-integration.test.tsx` 新設: ホーム画面の学校タブ切り替え、一期Bの2教科表示、スコア集計の学校間非混線、`past-exam-questions.ts` 単問変換・出典表示・原本スキャン解決を検証。
- `npm run build` による型チェック＆本番ビルド検証。
- 完了後、`package.json` のバージョン引き上げ、`AGENTS.md` / `docs/LESSONS_LEARNED.md` へのリフレクション追記を実施する。
