# 知識の処方箋 4教材追加 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 新たに用意した中学入試向け参考書PDF 4冊を「赤シート風ふせん＋忘却曲線SRS」方式で「💊 知識の処方箋」に組み込み、全6冊の参考書をホーム画面からシームレスに学習できるようにする。

**Architecture:** Pythonスクリプト（`build_refbooks_from_pdf.py`）で4冊のPDFからWebP画像と赤文字マスク座標JSONを生成し、`src/data/refbooks-registry.ts` で既存『ポケでる社会 政治・国際』を含む全5冊の `image_mask` 書籍を一元管理する。`ImageMaskStudyModal` をレジストリ参照・動的単元グルーピング・算数の左ページ早ワザ解法トグル対応へ汎用化し、`HomePage` の「知識の処方箋」カードを6冊折り返しセレクタ＆全冊動的メタ情報表示へ更新する。

**Architecture Diagram:**

```mermaid
graph TD
    subgraph "Build Pipeline (Python)"
        PDF["4冊の原本PDF (docs/*.pdf)"] --> Script["scripts/build_refbooks_from_pdf.py"]
        Script --> WebP["public/refbooks/<bookId>/*.webp"]
        Script --> JSON["src/data/<bookId>.json"]
    end

    subgraph "Data Layer"
        JSON --> Reg["src/data/refbooks-registry.ts"]
        Seiji["pokederu-shakai-seiji.json"] --> Reg
        Books["REFERENCE_BOOKS (extra-history-80.ts)"]
    end

    subgraph "UI Layer"
        Home["HomePage.tsx (6冊セレクタ)"] --> Books
        Home --> Reg
        Home --> Modal["ImageMaskStudyModal.tsx"]
        Modal --> Reg
        Modal --> SRS["reference-book-store.ts"]
    end
```

**Tech Stack:** Python 3 (PyMuPDF / Pillow / NumPy / SciPy), TypeScript, React 18, Vite, Vitest, Testing Library

**Spec:** [2026-12-27-prescription-4books-design.md](file:///C:/Users/sho/.gemini/antigravity/worktrees/saka-guchi.github.io/add_junior_exam_materials/junior-vet-exam-chart/docs/superpowers/specs/2026-12-27-prescription-4books-design.md)

## Global Constraints

- 会話・コードコメント・コミットメッセージは日本語で記述すること。
- 小学生向け用語統制: 教科表記は `📖 国語`・`📐 算数`・`🧪 理科`・`🗾 社会`（全科は `📚 全4教科`）に統一し、高校理科分類を混ぜないこと。
- レスポンシブ幅でボタン・バッジの文字縦割れを防ぐため、`white-space: nowrap` と `flex-shrink: 0` を徹底すること。
- PDF原本ファイルはGitにコミットしない（変換済みのWebPとJSONのみ）。
- 既存の第1弾『歴史人物80』および第2弾『ポケでる社会 政治・国際』の `bookId`・ストレージキー・挙動を破壊しないこと。

## Review Focus

- **0マスクページの混入**: 扉ページ・目次ページ・コラムページなど赤文字が存在しないページがカード化されると「かくし中 0 / 0 か所」となり学習体験が壊れる → ビルド時に0マスクページを自動除外し、データ整合性テストで全カード `masks.length > 0` を必須検証する。
- **一問一答の左カラム誤検出**: 『一問一答』の「出る」バッジやオレンジ枠線を答えとしてマスクしてしまう恐れ → 右カラム（`x >= 65%`）限定フィルタで完全遮断し、デバッグ重畳画像で目視確認する。
- **ポケでる算数の解法切替リセット漏れ**: 「💡 早ワザ解法を見る」を開いたまま評価ボタンを押して次のカードへ進むと、次のカードも解法表示のままになる恐れ → カード遷移・新規セッション開始時に必ず `showGuide = false` へリセットし、テストで固定する。
- **存在しない `bookId` / `guideImagePath` 参照**: 不正な `bookId` や未設定の `guideImagePath` で画面がクラッシュしないこと → レジストリ取得の安全フォールバックと、全 `guideImagePath` のファイル実在テストを設ける。
- **6冊切替時の復習待ち・進捗・一時中断の混線**: 別の本へ切り替えた際に前の本の `dueCount` や `subjectLabel` が残る恐れ → 選択中の `selectedRefBook.id` に連動して動的計算し、HomePageテストで検証する。

---

### Task 1: PDF→WebP＆赤シート自動マスク生成スクリプトの実装と4冊ビルド

**Files:**
- Create: `junior-vet-exam-chart/scripts/build_refbooks_from_pdf.py`
- Output: `junior-vet-exam-chart/public/refbooks/pokederu-shakai-chiri/*.webp`
- Output: `junior-vet-exam-chart/public/refbooks/pokederu-kokugo-kanji/*.webp`
- Output: `junior-vet-exam-chart/public/refbooks/pokederu-sansu-hayawaza/*.webp`
- Output: `junior-vet-exam-chart/public/refbooks/ichimon-itto-all/*.webp`
- Output: `junior-vet-exam-chart/src/data/pokederu-shakai-chiri.json`
- Output: `junior-vet-exam-chart/src/data/pokederu-kokugo-kanji.json`
- Output: `junior-vet-exam-chart/src/data/pokederu-sansu-hayawaza.json`
- Output: `junior-vet-exam-chart/src/data/ichimon-itto-all.json`

**Interfaces:**
- Produces: 各書籍JSONは `ImageMaskBookData` 形式（`bookId`, `title`, `shortTitle`, `sections: { id, title, category, groupTitle?, badge, cardCount }[]`, `cards: { id, bookId, sectionId, sectionTitle, themeNumber?, title, pageType, stars, bookPage, imagePath, guideImagePath?, aspectRatio, masks: { id, x, y, w, h }[] }[]`）。

- [ ] **Step 1: 4冊のPDF構造（TOC全件・ページ範囲・見開き対応）を調査スクリプトで確認する**

各PDFのTOCエントリ全体と扉・奥付・解説ページの境界を確認し、カード化対象ページ範囲を確定する。

- [ ] **Step 2: `junior-vet-exam-chart/scripts/build_refbooks_from_pdf.py` を実装する**

以下4つのビルダー関数を実装し、`--book all|chiri|kokugo|sansu|ichimon` および `--debug-dir` オプションに対応する：
1. `build_pokederu_chiri(pdf_path, out_img_dir, out_json_path, debug_dir)` — マゼンタ検出、重要ポイント攻略編（10単元）＋ピンポイント攻略編（用語・グラフ・数字）。
2. `build_pokederu_kokugo(pdf_path, out_img_dir, out_json_path, debug_dir)` — マゼンタ／赤文字検出、縦書き右→左ソート、漢字編（でる順1〜8位）＋熟語編（3単元）。
3. `build_pokederu_sansu(pdf_path, out_img_dir, out_json_path, debug_dir)` — 見開き左ページを `guide-<id>.webp` として保存し、右ページ（練習問題）の赤文字をマスク検出して `guideImagePath` に紐付け。
4. `build_ichimon_all(pdf_path, out_img_dir, out_json_path, debug_dir)` — 右カラム（`x >= 65%`）限定でサーモンピンク／オレンジ赤文字を検出し、社会（地理・歴史・政治国際）・理科（化学物理・生物地学）・算数・国語の7セクションを生成。

共通ルール: 幅760pxリサイズ・WebP quality=78、マスクが0件のページ（扉・コラム等）は安全にスキップ。

- [ ] **Step 3: 4冊一括ビルドを実行し、デバッグ重畳画像を目視検証する**

Run: `python junior-vet-exam-chart/scripts/build_refbooks_from_pdf.py --book all --debug-dir C:\Users\sho\.gemini\antigravity\brain\cfbe519f-a9eb-49b2-958a-29a94c32cef0\scratch\debug_masks`
Expected: 4冊すべてのJSONとWebPが生成され、各冊の代表デバッグ画像を `read_file` で目視確認してマスク位置のズレ・左カラム誤爆・過度な結合がないことを確認する（必要に応じて閾値を微調整して再実行）。

- [ ] **Step 4: Commit**

```bash
git add junior-vet-exam-chart/scripts/build_refbooks_from_pdf.py junior-vet-exam-chart/src/data/*.json junior-vet-exam-chart/public/refbooks/
git commit -m "feat: 知識の処方箋4教材のPDFビルドスクリプトとWebP・マスクデータを追加"
```

---

### Task 2: 参考書レジストリ作成・`REFERENCE_BOOKS` 6冊化・データ整合性テスト

**Files:**
- Modify: `junior-vet-exam-chart/src/data/pokederu-shakai-seiji.ts`
- Create: `junior-vet-exam-chart/src/data/refbooks-registry.ts`
- Modify: `junior-vet-exam-chart/src/data/extra-history-80.ts:1215-1296`
- Modify: `junior-vet-exam-chart/src/data/pokederu-data-integrity.test.ts`

**Interfaces:**
- Produces:
  - `ImageMaskCard`（`guideImagePath?: string` 追加）
  - `ImageMaskSection`（`groupTitle?: string` 追加）
  - `IMAGE_MASK_BOOKS: Record<string, ImageMaskBookData>`
  - `getImageMaskBook(bookId: string): ImageMaskBookData | undefined`
  - `REFERENCE_BOOKS: ReferenceBookInfo[]`（6冊すべて `status: 'available'`、`subject: 'shakai' | 'rika' | 'sansu' | 'kokugo' | 'all'`、`tabLabel: string` 追加）

- [ ] **Step 1: `pokederu-data-integrity.test.ts` に全5冊の整合性検証テストを記述する**

`IMAGE_MASK_BOOKS` の全5冊（`pokederu-shakai-seiji`, `pokederu-shakai-chiri`, `pokederu-kokugo-kanji`, `pokederu-sansu-hayawaza`, `ichimon-itto-all`）について以下を検証するテストを追加：
- 各冊のカード件数が期待値（> 0）であり、ID重複がないこと
- 全カードの `imagePath` および（存在する場合）`guideImagePath` が `public/` 配下に実在すること
- 全カードに1件以上の有効なマスク（`0 <= x,y`, `w,h > 0`, `x+w <= 100.1`, `y+h <= 100.1`）があること
- `pokederu-sansu-hayawaza` のカードに `guideImagePath` が紐付いていること
- `REFERENCE_BOOKS` の各 `image_mask` 書籍の `availableQuestionsCount` が実カード件数と完全一致すること

- [ ] **Step 2: テストを実行し失敗することを確認する**

Run: `cd junior-vet-exam-chart && npx vitest run src/data/pokederu-data-integrity.test.ts`
Expected: FAIL (`refbooks-registry` 未作成のため)

- [ ] **Step 3: 型拡張・レジストリ作成・`REFERENCE_BOOKS` 更新を実装する**

- `pokederu-shakai-seiji.ts`: `ImageMaskCard` に `guideImagePath?: string`、`ImageMaskSection` に `groupTitle?: string` を追加。
- `refbooks-registry.ts`: 全5冊のJSONをインポートし `IMAGE_MASK_BOOKS` と `getImageMaskBook(bookId)` をエクスポート。
- `extra-history-80.ts`: `ReferenceBookInfo` に `subject: 'shakai' | 'rika' | 'sansu' | 'kokugo' | 'all'` と `tabLabel: string` を追加し、6冊を登録（第1弾: 歴史人物80、第2弾: ポケでる社会 政治・国際、第3弾: ポケでる社会 地理、第4弾: ポケでる国語 漢字・熟語、第5弾: ポケでる算数 早ワザ解法、第6弾: 一問一答 完全版 全科）。

- [ ] **Step 4: テストを実行し通過することを確認する**

Run: `cd junior-vet-exam-chart && npx vitest run src/data/pokederu-data-integrity.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add junior-vet-exam-chart/src/data/
git commit -m "feat: 全5冊の参考書レジストリとREFERENCE_BOOKS 6冊定義を追加"
```

---

### Task 3: `ImageMaskStudyModal` の複数書籍対応・動的単元グループ・早ワザ解法トグル実装

**Files:**
- Modify: `junior-vet-exam-chart/src/components/ImageMaskStudyModal.tsx`
- Modify: `junior-vet-exam-chart/src/components/ImageMaskStudyModal.module.css`
- Modify: `junior-vet-exam-chart/src/components/ImageMaskStudyModal.test.tsx`

**Interfaces:**
- Consumes: `getImageMaskBook(bookId)` from `src/data/refbooks-registry.ts`, `REFERENCE_BOOKS` from `src/data/extra-history-80.ts`
- Produces: `<ImageMaskStudyModal bookId={string} onClose={...} onUpdate={...} />`（全5冊の `image_mask` 書籍に対応）

- [ ] **Step 1: `ImageMaskStudyModal.test.tsx` に新規仕様の失敗テストを追加する**

追加するテストケース：
1. `ichimon-itto-all` を開くと単元えらびに4教科（社会・理科・算数・国語）のセクションが表示され、切り替えて出題できること。
2. `pokederu-sansu-hayawaza` を開くとツールバーに `data-testid="toggle-guide-btn"`（「💡 早ワザ解法を見る」）が表示され、クリックで解法画像へ切り替わりマスクが非表示になること。また、評価ボタンを押して次のカードへ進むと自動で練習問題表示（マスクあり）へリセットされること。
3. 既存の `pokederu-shakai-seiji` では `toggle-guide-btn` が表示されないこと（無効UI非表示ルール準拠）。

- [ ] **Step 2: テストを実行し失敗することを確認する**

Run: `cd junior-vet-exam-chart && npx vitest run src/components/ImageMaskStudyModal.test.tsx`
Expected: FAIL

- [ ] **Step 3: `ImageMaskStudyModal.tsx` と CSS を実装する**

- `bookData = getImageMaskBook(bookId) ?? POKEDERU_SHAKAI_DATA` に変更。
- 単元えらびのセクション一覧を `groupTitle` ベースで動的グルーピング表示（`groupTitle` 未設定の既存 `pokederu-shakai-seiji` は従来通り `main` / `pinpoint` の見出しを維持）。
- `showGuide` ステートを追加し、`currentCard.guideImagePath` がある場合のみ `toggle-guide-btn` を表示。`showGuide === true` 時は `guideImagePath` を表示しマスクを描画せず、隠す／見るボタンの代わりに「早ワザ解法を表示中」の案内を出す。カード遷移・セッション再開始時に `setShowGuide(false)` でリセット。

- [ ] **Step 4: テストを実行し通過することを確認する**

Run: `cd junior-vet-exam-chart && npx vitest run src/components/ImageMaskStudyModal.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add junior-vet-exam-chart/src/components/ImageMaskStudyModal.tsx junior-vet-exam-chart/src/components/ImageMaskStudyModal.module.css junior-vet-exam-chart/src/components/ImageMaskStudyModal.test.tsx
git commit -m "feat: ImageMaskStudyModalを全5冊・動的単元グループ・算数早ワザ解法トグル対応へ拡張"
```

---

### Task 4: `HomePage` の6冊セレクタUI改修・統合検証・リフレクション

**Files:**
- Modify: `junior-vet-exam-chart/src/pages/HomePage.tsx`
- Modify: `junior-vet-exam-chart/src/pages/HomePage.module.css`
- Modify: `junior-vet-exam-chart/tests/flow/extra-study-history80.test.tsx`
- Modify: `AGENTS.md`（自動リフレクション追記）

**Interfaces:**
- Consumes: `REFERENCE_BOOKS`, `getImageMaskBook(bookId)`, `ImageMaskStudyModal`, `ReferenceBookQuizModal`

- [ ] **Step 1: `HomePage.tsx` と `HomePage.module.css` を6冊対応へ改修する**

- `selectedRefBookDueCount`: `selectedRefBook.mode === 'image_mask'` のとき `getImageMaskBook(selectedRefBook.id)` から全5冊共通で復習待ち枚数を算出。
- タブ一覧（`refBookSelectorTray`）: `book.tabLabel` を使い、6冊が2列×3行（またはレスポンシブ折り返し）で見やすく収まるグリッドレイアウトに調整。`white-space: nowrap`・`overflow: hidden`・`text-overflow: ellipsis`（または適切な短縮ラベル）で文字縦割れを防止。
- 科目ピル: ハードコードの `🗾 社会` を削除し、`selectedRefBook.subjectLabel` を表示。
- モーダル起動分岐: `activeRefBookId === 'pokederu-shakai-seiji'` のハードコード分岐を廃止し、`REFERENCE_BOOKS.find(b => b.id === activeRefBookId)?.mode === 'image_mask'` で `ImageMaskStudyModal` を起動するように変更。

- [ ] **Step 2: 統合テストを追加し、全テスト＆ビルドを実行する**

- `tests/flow/extra-study-history80.test.tsx` に6冊タブが表示され、新規追加本（例: `pokederu-sansu-hayawaza`, `ichimon-itto-all`）を選択すると科目ラベルが切り替わり `ImageMaskStudyModal` が開くテストを追加。
- 全テストおよびプロダクションビルドを実行：
  Run: `cd junior-vet-exam-chart && npm run test && npm run build`
  Expected: 全テスト PASS、TypeScript / Vite ビルドエラー 0件。

- [ ] **Step 3: 自己リフレクションを `AGENTS.md` へ追記しコミットする**

本タスクで確立した知見（複数PDF教材の一括赤シートマスク生成パイプライン、一問一答の右カラム限定オレンジ赤検出、見開き解説 `guideImagePath` パターン、レジストリ管理）を `AGENTS.md` に追記する。

```bash
git add junior-vet-exam-chart/src/pages/ junior-vet-exam-chart/tests/ AGENTS.md
git commit -m "feat: ホーム画面の知識の処方箋を6冊セレクタへ拡張し全テスト検証を完了"
```
