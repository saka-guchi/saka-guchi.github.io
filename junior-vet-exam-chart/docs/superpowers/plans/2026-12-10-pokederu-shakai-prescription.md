# ポケでる社会 政治・国際（知識の処方箋）実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 「💊 知識の処方箋」に『中学入試 でる順 ポケでる 社会 政治・国際（四訂版）』の全205カード（重要ポイント攻略編84テーマ168枚＋クロスワード1枚＋ピンポイント攻略編大問切り出し36枚）を、個別タップめくりマスク＆忘却曲線（SRS）対応で追加する。

**Architecture:** Python前処理スクリプトでZIP内WebPを幅760pxに最適化しつつ、マゼンタ赤文字ピクセルの連結成分解析から個別マスク座標JSON（`src/data/pokederu-shakai-seiji.json`）を自動生成する。フロントエンドでは `reference-book-store.ts` に既存の `REVIEW_INTERVALS_MS` を用いた忘却曲線SRSを統合し、新規の `ImageMaskStudyModal.tsx`（ピンチズーム・単元選択・3段階自己評価・中断再開対応）と `HomePage.tsx` の参考書切り替えUIを構築する。

```mermaid
graph TD
    A[ZIP WebP 197p] -->|build_pokederu_shakai.py| B[public/refbooks/pokederu-shakai-seiji/*.webp]
    A -->|赤文字自動検出| C[src/data/pokederu-shakai-seiji.json]
    C --> D[ImageMaskStudyModal.tsx]
    B --> D
    E[src/domain/review.ts REVIEW_INTERVALS_MS] --> F[src/utils/reference-book-store.ts]
    F --> D
    F --> G[src/pages/HomePage.tsx]
    D --> G
```

**Tech Stack:** Python (Pillow, NumPy, SciPy), TypeScript, React, Vite, Vitest, CSS Modules

**Spec:** `junior-vet-exam-chart/docs/superpowers/specs/2026-12-10-pokederu-shakai-prescription-design.md`

## Global Constraints
- 会話・UI・コメント・コミットメッセージは日本語（小学生にわかりやすい表現）。
- `alert()` / `confirm()` 禁止。全画面左上「← 戻る」ボタン常設。
- 日時は日本時間（`Asia/Tokyo`）。
- `localStorage` キーは `junior_vet_` プレフィックスで既存バックアップ・復元対象に含める。
- 重要更新のため `package.json` バージョン引き上げ＆注釈付きGitタグ作成＆Push。

## Tasks
- [ ] **Task 1**: Python画像最適化＆赤文字マスク自動検出スクリプト作成・実行・目視検証
- [ ] **Task 2**: `reference-book-store.ts` 忘却曲線SRS拡張＆ `REFERENCE_BOOKS` 登録＆ユニットテスト
- [ ] **Task 3**: `ImageMaskStudyModal.tsx` + CSS Modules 実装＆コンポーネントテスト
- [ ] **Task 4**: `HomePage.tsx` 知識の処方箋・参考書切り替えUI統合
- [ ] **Task 5**: データ整合性テスト追加・全テスト＆ビルド検証・バージョン更新・Gitタグ＆Push・`AGENTS.md` リフレクション追記
