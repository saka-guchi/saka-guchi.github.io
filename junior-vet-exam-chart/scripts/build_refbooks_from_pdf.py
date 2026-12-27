#!/usr/bin/env python3
"""
中学入試向け参考書PDF 4冊から、最適リサイズ済みWebP画像と
赤シート（マゼンタ／オレンジ赤）個別タップめくりマスク座標JSONを自動生成するスクリプト。

対象教材:
1. pokederu-shakai-chiri  : 中学入試でる順ポケでる 社会 地理 四訂版
2. pokederu-kokugo-kanji  : 中学入試でる順ポケでる 国語 漢字・熟語 四訂版
3. pokederu-sansu-hayawaza: 中学入試でる順ポケでる 算数 文章題・図形早ワザ解法テクニック 四訂版
4. ichimon-itto-all       : 中学入試 一問一答 完全版 全科(国語・算数・理科・社会)
"""

import argparse
import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import fitz
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

DEFAULT_DOCS_DIR = Path(r"F:\Documents\GitHub\saka-guchi.github.io\junior-vet-exam-chart\docs")
TARGET_WIDTH = 760
WEBP_QUALITY = 78
RENDER_DPI = 150


def render_pdf_page(doc: fitz.Document, page_1based: int, dpi: int = RENDER_DPI) -> Image.Image:
    page = doc[page_1based - 1]
    pix = page.get_pixmap(dpi=dpi, alpha=False)
    return Image.frombytes("RGB", [pix.width, pix.height], pix.samples)


def save_resized_webp(img: Image.Image, out_path: Path) -> Tuple[int, int]:
    w, h = img.size
    if w > TARGET_WIDTH:
        new_w = TARGET_WIDTH
        new_h = int(round(h * (TARGET_WIDTH / w)))
        img_resized = img.resize((new_w, new_h), Image.Resampling.LANCZOS)
    else:
        img_resized = img
        new_w, new_h = w, h
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img_resized.save(out_path, format="WEBP", quality=WEBP_QUALITY, method=4)
    return new_w, new_h


def crop_white_margins(
    img: Image.Image,
    masks: List[Dict[str, Any]],
) -> Tuple[Image.Image, List[Dict[str, Any]]]:
    """
    PDFの印刷用外周白余白（US Letter余白等）を自動トリミングし、
    検出済みマスク座標をトリミング後の相対座標(%)へ正確に射影変換する。
    """
    arr = np.array(img.convert("RGB"))
    h, w, _ = arr.shape
    nonwhite = (arr < 245).any(axis=2)
    ys, xs = np.where(nonwhite)
    if len(xs) == 0 or len(ys) == 0:
        return img, masks

    x1, x2 = int(xs.min()), int(xs.max()) + 1
    y1, y2 = int(ys.min()), int(ys.max()) + 1

    # 端の文字や枠線が欠けないよう最小限の安全マージン（約1.5%）を残す
    pad_x = max(6, int((x2 - x1) * 0.015))
    pad_y = max(6, int((y2 - y1) * 0.012))
    cx1 = max(0, x1 - pad_x)
    cy1 = max(0, y1 - pad_y)
    cx2 = min(w, x2 + pad_x)
    cy2 = min(h, y2 + pad_y)

    # 全マスク領域を確実に包含する
    for m in masks:
        mx1 = int(m["x"] / 100.0 * w)
        my1 = int(m["y"] / 100.0 * h)
        mx2 = int(np.ceil((m["x"] + m["w"]) / 100.0 * w))
        my2 = int(np.ceil((m["y"] + m["h"]) / 100.0 * h))
        cx1 = min(cx1, max(0, mx1))
        cy1 = min(cy1, max(0, my1))
        cx2 = max(cx2, min(w, mx2))
        cy2 = max(cy2, min(h, my2))

    cw = max(1, cx2 - cx1)
    ch = max(1, cy2 - cy1)
    cropped = img.crop((cx1, cy1, cx2, cy2))

    new_masks: List[Dict[str, Any]] = []
    for m in masks:
        ox1 = m["x"] / 100.0 * w
        oy1 = m["y"] / 100.0 * h
        ow = m["w"] / 100.0 * w
        oh = m["h"] / 100.0 * h
        nx = max(0.0, (ox1 - cx1) / cw * 100.0)
        ny = max(0.0, (oy1 - cy1) / ch * 100.0)
        nw = min(100.0 - nx, ow / cw * 100.0)
        nh = min(100.0 - ny, oh / ch * 100.0)
        new_masks.append({
            "id": m["id"],
            "x": round(nx, 2),
            "y": round(ny, 2),
            "w": round(nw, 2),
            "h": round(nh, 2),
        })
    return cropped, new_masks


def save_debug_overlay(img: Image.Image, masks: List[Dict[str, Any]], out_path: Path) -> None:
    overlay = img.convert("RGBA")
    draw = ImageDraw.Draw(overlay, "RGBA")
    w, h = overlay.size
    for m in masks:
        x1 = int(m["x"] / 100 * w)
        y1 = int(m["y"] / 100 * h)
        x2 = int((m["x"] + m["w"]) / 100 * w)
        y2 = int((m["y"] + m["h"]) / 100 * h)
        draw.rectangle(
            [x1, y1, x2, y2],
            fill=(225, 29, 72, 130),
            outline=(190, 18, 60, 255),
            width=2,
        )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    overlay.convert("RGB").save(out_path, format="WEBP", quality=80)


def merge_and_format_boxes(
    boxes: List[Tuple[int, int, int, int]],
    w: int,
    h: int,
    reading_order: str = "horizontal",
) -> List[Dict[str, Any]]:
    """重なり合うボックスを統合し、読み順でソートして相対座標(%)リストを返す"""
    merged = True
    while merged:
        merged = False
        new_boxes: List[Tuple[int, int, int, int]] = []
        used = [False] * len(boxes)
        for i in range(len(boxes)):
            if used[i]:
                continue
            ax1, ay1, ax2, ay2 = boxes[i]
            for j in range(i + 1, len(boxes)):
                if used[j]:
                    continue
                bx1, by1, bx2, by2 = boxes[j]
                overlap_x = min(ax2, bx2) - max(ax1, bx1)
                overlap_y = min(ay2, by2) - max(ay1, by1)
                if overlap_x >= 0 and overlap_y >= 0:
                    ax1, ay1 = min(ax1, bx1), min(ay1, by1)
                    ax2, ay2 = max(ax2, bx2), max(ay2, by2)
                    used[j] = True
                    merged = True
            new_boxes.append((ax1, ay1, ax2, ay2))
            used[i] = True
        boxes = new_boxes

    if reading_order == "vertical":
        # 縦書き: 右から左へ、同じ列なら上から下
        col_unit = max(1, int(w * 0.04))
        boxes.sort(key=lambda b: (-(b[0] // col_unit), b[1]))
    else:
        row_unit = max(1, int(h * 0.025))
        boxes.sort(key=lambda b: (b[1] // row_unit, b[0]))

    masks: List[Dict[str, Any]] = []
    for i, (x1, y1, x2, y2) in enumerate(boxes, start=1):
        masks.append({
            "id": f"m{i}",
            "x": round(x1 / w * 100, 2),
            "y": round(y1 / h * 100, 2),
            "w": round((x2 - x1) / w * 100, 2),
            "h": round((y2 - y1) / h * 100, 2),
        })
    return masks


def detect_pokederu_masks(
    img: Image.Image,
    mode: str = "chiri_summary",
    reading_order: str = "horizontal",
) -> List[Dict[str, Any]]:
    """
    ポケでるシリーズ共通の赤シート対応マゼンタ／赤文字検出。
    mode:
      - chiri_summary / chiri_drill / chiri_pinpoint
      - kokugo_kanji
      - sansu_drill
    """
    arr = np.array(img.convert("RGB"), dtype=np.int16)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    if mode == "kokugo_kanji":
        # 国語ポケでるの答えはピンクマゼンタ（RGB≈234,79,148）で、花番号バッジ（RGB≈232,68,115）とB値で完全分離する
        target = (
            (r >= 175)
            & (g >= 45)
            & (g <= 170)
            & (b >= 128)
            & ((r - g) >= 50)
            & ((b - g) >= 48)
            & ((r - b) <= 102)
        )
        # 上下余白・右端の縦帯（でる順）・下部「入試で差がつくポイント」枠を除外
        target[: int(h * 0.14), :] = False
        target[int(h * 0.65) :, :] = False
        target[:, : int(w * 0.12)] = False
        target[:, int(w * 0.78) :] = False
    elif mode == "sansu_drill":
        # 算数ポケでるの右ページ（練習問題・解き方）のピンクマゼンタ答え文字（茶色・肌色キャラを完全除外）
        target = (
            (r >= 175)
            & (g >= 45)
            & (g <= 170)
            & (b >= 105)
            & ((r - g) >= 50)
            & ((b - g) >= 18)
            & ((r - b) <= 115)
        )
        # 上部の帯＋問題文枠（上36%）と下部余白・右端帯を除外
        target[: int(h * 0.36), :] = False
        target[int(h * 0.88) :, :] = False
        target[:, : int(w * 0.14)] = False
        target[:, int(w * 0.85) :] = False
    else:
        # 社会地理ポケでる（政治・国際と同一のピンクマゼンタ帯域）
        target = (
            (r >= 175)
            & (g >= 50)
            & (g <= 170)
            & (b >= 95)
            & ((r - g) >= 50)
            & ((b - g) >= 18)
            & ((r - b) <= 115)
        )
        if mode == "chiri_summary":
            target[: int(h * 0.21), :] = False
            target[int(h * 0.92) :, :] = False
            target[:, : int(w * 0.11)] = False
            target[:, int(w * 0.86) :] = False
        elif mode == "chiri_drill":
            target[: int(h * 0.20), :] = False
            target[int(h * 0.92) :, :] = False
            target[:, : int(w * 0.12)] = False
            target[:, int(w * 0.86) :] = False
        elif mode == "chiri_pinpoint":
            # 上部のピンク斜線バナー（y < 21.5%）を確実に除外
            target[: int(h * 0.215), :] = False
            target[int(h * 0.93) :, :] = False
            target[:, : int(w * 0.10)] = False
            target[:, int(w * 0.88) :] = False
        elif mode == "chiri_pref":
            # 都道府県の位置と形: 上部ピンク見出し帯＋地方名見出し（y < 27.5%）を除外
            target[: int(h * 0.275), :] = False
            target[int(h * 0.87) :, :] = False
            target[:, : int(w * 0.16)] = False
            target[:, int(w * 0.84) :] = False

    labeled_raw, num_raw = ndimage.label(target)
    if num_raw == 0:
        return []

    slices_raw = ndimage.find_objects(labeled_raw)
    cleaned = np.zeros_like(target)
    for idx, slc in enumerate(slices_raw, start=1):
        if slc is None:
            continue
        ys, xs = slc
        bh = ys.stop - ys.start
        bw = xs.stop - xs.start
        if bh > h * 0.22 or bw > w * 0.45:
            continue
        comp_mask = labeled_raw[ys, xs] == idx
        area = int(comp_mask.sum())
        if area < 5:
            continue
        # 細長い枠線・吹き出し線を除外
        if (bh <= 6 and bw >= 40) or (bw <= 6 and bh >= 40):
            continue
        fill_ratio = area / max(1, bw * bh)
        if (bw > 50 or bh > 50) and fill_ratio < 0.14:
            continue
        # 大きな塗りつぶし装飾を除外
        if bw > w * 0.09 and bh > h * 0.03 and fill_ratio > 0.65:
            continue
        cleaned[ys, xs] |= comp_mask

    if not cleaned.any():
        return []

    if mode == "kokugo_kanji":
        # 縦書きの答えは縦方向に結合し、横方向は隣の列とくっつかないよう狭くする
        dy = max(6, int(h * 0.015))
        dx = max(4, int(w * 0.008))
    elif mode == "sansu_drill":
        dy = max(4, int(h * 0.008))
        dx = max(5, int(w * 0.014))
    elif mode == "chiri_summary":
        # 表形式の複数行（世界の都市・世界の地形など）が縦に巨大結合しないよう dy を抑制
        dy = max(3, int(h * 0.0045))
        dx = max(6, int(w * 0.016))
    else:
        dy = max(4, int(h * 0.007))
        dx = max(6, int(w * 0.016))

    dilated = ndimage.maximum_filter(cleaned.astype(np.uint8), size=(dy, dx)) > 0
    labeled, _ = ndimage.label(dilated)
    slices = ndimage.find_objects(labeled)

    boxes: List[Tuple[int, int, int, int]] = []
    min_area = 24 if mode == "sansu_drill" else 30
    for idx, slc in enumerate(slices, start=1):
        if slc is None:
            continue
        ys, xs = slc
        sub_cleaned = cleaned[ys, xs] & (labeled[ys, xs] == idx)
        if not sub_cleaned.any():
            continue
        cy, cx = np.where(sub_cleaned)
        y1 = ys.start + int(cy.min())
        y2 = ys.start + int(cy.max()) + 1
        x1 = xs.start + int(cx.min())
        x2 = xs.start + int(cx.max()) + 1
        bw = x2 - x1
        bh = y2 - y1
        area = int(sub_cleaned.sum())

        if area < min_area or (bw < 10 and bh < 10):
            continue
        if bw > w * 0.60 and bh > h * 0.25:
            continue

        pad_x = max(3, int(w * 0.005))
        pad_y = max(3, int(h * 0.004))
        boxes.append((
            max(0, x1 - pad_x),
            max(0, y1 - pad_y),
            min(w, x2 + pad_x),
            min(h, y2 + pad_y),
        ))

    return merge_and_format_boxes(boxes, w, h, reading_order=reading_order)


def detect_ichimon_masks(img: Image.Image) -> List[Dict[str, Any]]:
    """
    『中学入試 一問一答 完全版 全科』専用マスク検出。
    右カラム「答」（x: 66.5%〜90.5%, y: 22%〜85%）に限定し、
    サーモンピンク／オレンジ赤の解答文字（RGB ≈ 252, 160, 142）を1項目ずつ検出する。
    """
    arr = np.array(img.convert("RGB"), dtype=np.int16)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    orange_red = (
        (r >= 195)
        & (g >= 80)
        & (g <= 210)
        & (b >= 60)
        & (b <= 190)
        & ((r - g) >= 35)
        & ((r - b) >= 48)
    )

    # 右カラム「答」のみ対象（左の「問」カラムや下部「入試の重要点」を完全除外）
    mask = np.zeros_like(orange_red)
    y_top, y_bot = int(h * 0.22), int(h * 0.84)
    x_left, x_right = int(w * 0.675), int(w * 0.895)
    mask[y_top:y_bot, x_left:x_right] = orange_red[y_top:y_bot, x_left:x_right]

    if not mask.any():
        return []

    # 同じ解答行内の文字・ルビを1枠に結合（隣接行同士・算数の途中式と次問の結合を抑制）
    dy = max(1, int(h * 0.0016))
    dx = max(8, int(w * 0.025))
    dilated = ndimage.maximum_filter(mask.astype(np.uint8), size=(dy, dx)) > 0
    labeled, _ = ndimage.label(dilated)
    slices = ndimage.find_objects(labeled)

    boxes: List[Tuple[int, int, int, int]] = []
    for idx, slc in enumerate(slices, start=1):
        if slc is None:
            continue
        ys, xs = slc
        sub = mask[ys, xs] & (labeled[ys, xs] == idx)
        if not sub.any():
            continue
        cy, cx = np.where(sub)
        y1 = ys.start + int(cy.min())
        y2 = ys.start + int(cy.max()) + 1
        x1 = xs.start + int(cx.min())
        x2 = xs.start + int(cx.max()) + 1
        bw = x2 - x1
        bh = y2 - y1
        area = int(sub.sum())

        if area < 16 or (bw < 6 and bh < 8):
            continue

        pad_x = max(4, int(w * 0.006))
        pad_y = max(1, int(h * 0.002))
        boxes.append((
            max(0, x1 - pad_x),
            max(0, y1 - pad_y),
            min(w, x2 + pad_x),
            min(h, y2 + pad_y),
        ))

    return merge_and_format_boxes(boxes, w, h, reading_order="horizontal")


def clean_stars_from_title(title: str) -> Tuple[str, int]:
    stars = title.count("★")
    cleaned = re.sub(r"[★☆\s]+$", "", title).strip()
    return cleaned, max(1, min(3, stars)) if stars > 0 else 2


def build_pokederu_chiri(
    pdf_path: Path, out_img_dir: Path, out_json_path: Path, debug_dir: Optional[Path]
) -> Dict[str, Any]:
    book_id = "pokederu-shakai-chiri"
    doc = fitz.open(pdf_path)
    toc = doc.get_toc()

    if out_img_dir.exists():
        for f in out_img_dir.glob("*.webp"):
            f.unlink()
    out_img_dir.mkdir(parents=True, exist_ok=True)

    # TOCから単元・テーマ・ピンポイントを解析
    # 重要ポイント攻略編: でる順1位〜10位 (p.12〜160)
    # ピンポイント攻略編: p.162〜196
    sections_meta: List[Dict[str, Any]] = []
    cards: List[Dict[str, Any]] = []

    current_sec_id = ""
    current_sec_title = ""
    current_group = ""
    current_cat = "main"
    sec_card_counts: Dict[str, int] = {}

    # 1. 重要ポイント攻略編のテーマリストを抽出
    main_themes: List[Tuple[str, str, int, str, int, int]] = []  # (sec_id, sec_title, theme_num, title, stars, start_page)
    pinpoint_ranges: List[Tuple[str, str, int, int]] = []  # (sec_id, title, start_page, end_page)

    pinpoint_starts: List[Tuple[str, str, int]] = []
    theme_counter = 0

    for _, title, pg in toc:
        t = title.strip()
        if t.startswith("でる順"):
            m = re.match(r"でる順([０-９0-9]+)位\s*(.+)", t)
            if m:
                rank_num = int(m.group(1).translate(str.maketrans("０１２３４５６７８９", "0123456789")))
                sec_name = m.group(2).strip()
                current_sec_id = f"unit-{rank_num}"
                current_sec_title = sec_name
                current_group = "📘 重要ポイント攻略編（全10単元）"
                current_cat = "main"
                sections_meta.append({
                    "id": current_sec_id,
                    "title": current_sec_title,
                    "category": "main",
                    "groupTitle": current_group,
                    "badge": f"でる順{rank_num}位",
                })
                theme_counter = 0
        elif t in ("よくでる用語", "よくでるグラフ", "よくでる数字"):
            slug = {"よくでる用語": "pinpoint-term", "よくでるグラフ": "pinpoint-graph", "よくでる数字": "pinpoint-number"}[t]
            pinpoint_starts.append((slug, t, pg))
            sections_meta.append({
                "id": slug,
                "title": t,
                "category": "pinpoint",
                "groupTitle": "🎯 ピンポイント攻略編",
                "badge": "ピンポイント",
            })
        elif current_sec_id and current_cat == "main" and pg < 161 and re.match(r"^[①-⑳㉑-㉟㊱-㊿❶-❿0-9０-９]", t):
            clean_t, stars = clean_stars_from_title(t)
            theme_counter += 1
            main_themes.append((current_sec_id, current_sec_title, theme_counter, clean_t, stars, pg))

    # 重要ポイント攻略編（各テーマ2ページ：左=まとめ図、右=でる問題）
    for i, (sec_id, sec_title, theme_num, t_title, stars, start_pg) in enumerate(main_themes):
        next_pg = main_themes[i + 1][5] if i + 1 < len(main_themes) else 161
        for offset, (suffix, ptype, pmode) in enumerate([
            ("L", "summary", "chiri_summary"),
            ("R", "drill", "chiri_drill"),
        ]):
            pg = start_pg + offset
            if pg >= next_pg or pg > len(doc):
                continue
            img = render_pdf_page(doc, pg)
            masks = detect_pokederu_masks(img, mode=pmode)
            if not masks:
                continue
            img, masks = crop_white_margins(img, masks)
            card_id = f"chiri-{sec_id}-{theme_num:02d}-{suffix}"
            out_webp = out_img_dir / f"{card_id}.webp"
            nw, nh = save_resized_webp(img, out_webp)
            cards.append({
                "id": card_id,
                "bookId": book_id,
                "sectionId": sec_id,
                "sectionTitle": sec_title,
                "themeNumber": theme_num,
                "title": f"{t_title}（{'まとめ図' if suffix == 'L' else 'でる問題'}）",
                "pageType": ptype,
                "stars": stars,
                "bookPage": pg - 4,
                "imagePath": f"/refbooks/{book_id}/{card_id}.webp",
                "aspectRatio": round(nw / nh, 4),
                "masks": masks,
            })
            sec_card_counts[sec_id] = sec_card_counts.get(sec_id, 0) + 1
            if debug_dir and len(cards) <= 4:
                save_debug_overlay(img, masks, debug_dir / f"{card_id}.webp")

    # ピンポイント攻略編（1ページ＝1カード）
    # よくでる数字は p.189 まで、p.190〜195 は「都道府県の位置と形」として独立セクション化
    sections_meta.append({
        "id": "pinpoint-pref",
        "title": "都道府県の位置と形",
        "category": "pinpoint",
        "groupTitle": "🎯 ピンポイント攻略編",
        "badge": "ピンポイント",
    })
    pinpoint_ranges = [
        ("pinpoint-term", "よくでる用語", 162, 174, "chiri_pinpoint"),
        ("pinpoint-graph", "よくでるグラフ", 174, 186, "chiri_pinpoint"),
        ("pinpoint-number", "よくでる数字", 186, 190, "chiri_pinpoint"),
        ("pinpoint-pref", "都道府県の位置と形", 190, 196, "chiri_pref"),
    ]
    for sec_id, sec_title, start_pg, end_pg, pmode in pinpoint_ranges:
        idx_in_sec = 0
        for pg in range(start_pg, min(end_pg, len(doc))):
            img = render_pdf_page(doc, pg)
            masks = detect_pokederu_masks(img, mode=pmode)
            if not masks:
                continue
            img, masks = crop_white_margins(img, masks)
            idx_in_sec += 1
            card_id = f"chiri-{sec_id}-{idx_in_sec:02d}"
            out_webp = out_img_dir / f"{card_id}.webp"
            nw, nh = save_resized_webp(img, out_webp)
            cards.append({
                "id": card_id,
                "bookId": book_id,
                "sectionId": sec_id,
                "sectionTitle": sec_title,
                "themeNumber": idx_in_sec,
                "title": f"{sec_title}（{idx_in_sec}）",
                "pageType": "pinpoint",
                "stars": 3,
                "bookPage": pg - 4,
                "imagePath": f"/refbooks/{book_id}/{card_id}.webp",
                "aspectRatio": round(nw / nh, 4),
                "masks": masks,
            })
            sec_card_counts[sec_id] = sec_card_counts.get(sec_id, 0) + 1
            if debug_dir and idx_in_sec == 1:
                save_debug_overlay(img, masks, debug_dir / f"{card_id}.webp")

    doc.close()

    sections = []
    for s in sections_meta:
        cnt = sec_card_counts.get(s["id"], 0)
        if cnt > 0:
            sections.append({**s, "cardCount": cnt})

    data = {
        "bookId": book_id,
        "title": "中学入試 でる順 ポケでる 社会 地理（四訂版）",
        "shortTitle": "ポケでる社会 地理",
        "sections": sections,
        "cards": cards,
    }
    out_json_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[chiri] sections={len(sections)}, cards={len(cards)}")
    return data


def build_pokederu_kokugo(
    pdf_path: Path, out_img_dir: Path, out_json_path: Path, debug_dir: Optional[Path]
) -> Dict[str, Any]:
    book_id = "pokederu-kokugo-kanji"
    doc = fitz.open(pdf_path)

    if out_img_dir.exists():
        for f in out_img_dir.glob("*.webp"):
            f.unlink()
    out_img_dir.mkdir(parents=True, exist_ok=True)

    # TOCに基づく明確なページ範囲
    section_defs = [
        ("kanji-1", "書き取り", "main", "📖 漢字編（でる順1〜8位）", "でる順1位", 3, 20, 49),
        ("kanji-2", "読み取り", "main", "📖 漢字編（でる順1〜8位）", "でる順2位", 3, 50, 75),
        ("kanji-3", "部首", "main", "📖 漢字編（でる順1〜8位）", "でる順3位", 2, 76, 83),
        ("kanji-4", "同音異義語", "main", "📖 漢字編（でる順1〜8位）", "でる順4位", 3, 84, 99),
        ("kanji-5", "送り仮名", "main", "📖 漢字編（でる順1〜8位）", "でる順5位", 2, 100, 109),
        ("kanji-6", "画数・筆順", "main", "📖 漢字編（でる順1〜8位）", "でる順6位", 2, 110, 117),
        ("kanji-7", "同訓異字", "main", "📖 漢字編（でる順1〜8位）", "でる順7位", 2, 118, 133),
        ("kanji-8", "音読みと訓読み", "main", "📖 漢字編（でる順1〜8位）", "でる順8位", 1, 134, 140),
        ("jukugo-1", "熟語の読み方", "pinpoint", "🎯 熟語編", "熟語1", 2, 148, 157),
        ("jukugo-2", "熟語の組み立て", "pinpoint", "🎯 熟語編", "熟語2", 2, 158, 161),
        ("jukugo-3", "打ち消しの漢字がつく熟語", "pinpoint", "🎯 熟語編", "熟語3", 2, 162, 164),
    ]

    sections: List[Dict[str, Any]] = []
    cards: List[Dict[str, Any]] = []

    for sec_id, sec_title, cat, group_title, badge, stars, start_pg, end_pg in section_defs:
        idx_in_sec = 0
        for pg in range(start_pg, min(end_pg + 1, len(doc))):
            img = render_pdf_page(doc, pg)
            masks = detect_pokederu_masks(img, mode="kokugo_kanji", reading_order="vertical")
            if not masks:
                continue
            img, masks = crop_white_margins(img, masks)
            idx_in_sec += 1
            card_id = f"kokugo-{sec_id}-{idx_in_sec:02d}"
            out_webp = out_img_dir / f"{card_id}.webp"
            nw, nh = save_resized_webp(img, out_webp)
            cards.append({
                "id": card_id,
                "bookId": book_id,
                "sectionId": sec_id,
                "sectionTitle": sec_title,
                "themeNumber": idx_in_sec,
                "title": f"{sec_title}（{idx_in_sec}）",
                "pageType": "drill",
                "stars": stars,
                "bookPage": pg - 4,
                "imagePath": f"/refbooks/{book_id}/{card_id}.webp",
                "aspectRatio": round(nw / nh, 4),
                "masks": masks,
            })
            if debug_dir and idx_in_sec == 1 and sec_id in ("kanji-1", "kanji-2", "kanji-4", "jukugo-1"):
                save_debug_overlay(img, masks, debug_dir / f"{card_id}.webp")

        if idx_in_sec > 0:
            sections.append({
                "id": sec_id,
                "title": sec_title,
                "category": cat,
                "groupTitle": group_title,
                "badge": badge,
                "cardCount": idx_in_sec,
            })

    doc.close()
    data = {
        "bookId": book_id,
        "title": "中学入試 でる順 ポケでる 国語 漢字・熟語（四訂版）",
        "shortTitle": "ポケでる国語 漢字・熟語",
        "sections": sections,
        "cards": cards,
    }
    out_json_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[kokugo] sections={len(sections)}, cards={len(cards)}")
    return data


def build_pokederu_sansu(
    pdf_path: Path, out_img_dir: Path, out_json_path: Path, debug_dir: Optional[Path]
) -> Dict[str, Any]:
    book_id = "pokederu-sansu-hayawaza"
    doc = fitz.open(pdf_path)
    toc = doc.get_toc()

    if out_img_dir.exists():
        for f in out_img_dir.glob("*.webp"):
            f.unlink()
    out_img_dir.mkdir(parents=True, exist_ok=True)

    # TOCから編・単元・テーマ（2ページ見開き: 左=早ワザ解法、右=練習問題）を解析
    group_map = {
        "文章題編": ("📐 文章題編", "main", "bunsho"),
        "平面図形編": ("📐 平面図形編", "main", "heimen"),
        "空間図形編": ("📐 空間図形編", "main", "kukan"),
        "注目問題編": ("🎯 注目問題編", "pinpoint", "chumoku"),
    }

    current_group_title = ""
    current_cat = "main"
    current_group_slug = ""
    current_sec_id = ""
    current_sec_title = ""
    current_stars = 3

    sections_meta: List[Dict[str, Any]] = []
    themes: List[Tuple[str, str, int, str, int, int]] = []  # (sec_id, sec_title, num, title, stars, left_pg)
    theme_num = 0
    seen_pages = set()

    for _, title, pg in toc:
        t = title.strip()
        if t in group_map:
            current_group_title, current_cat, current_group_slug = group_map[t]
            continue
        if not current_group_slug or pg < 14 or pg >= len(doc):
            continue

        if t.startswith("でる順"):
            m = re.match(r"でる順([０-９0-9]+)位\s*(.+)", t)
            if m:
                rank = int(m.group(1).translate(str.maketrans("０１２３４５６７８９", "0123456789")))
                sec_name = m.group(2).strip()
                current_sec_id = f"{current_group_slug}-{rank}"
                current_sec_title = sec_name
                current_stars = 3 if rank <= 2 else (2 if rank <= 5 else 1)
                sections_meta.append({
                    "id": current_sec_id,
                    "title": current_sec_title,
                    "category": current_cat,
                    "groupTitle": current_group_title,
                    "badge": f"でる順{rank}位",
                })
                theme_num = 0
                # 注目問題編は「でる順N位」自体が1見開きテーマになっている
                if current_group_slug == "chumoku" and pg not in seen_pages:
                    seen_pages.add(pg)
                    themes.append((current_sec_id, current_sec_title, 1, sec_name, 3, pg))
            continue

        # 単ページコラム「●おもしろ問題」はそのページ自体をスキップ対象に登録（子見出しも除外）
        if t.startswith("●"):
            seen_pages.add(pg)
            continue
        # ❶ のう度 などのサブ見出しを除外
        if re.match(r"^[❶-❿①-⑳]", t):
            continue
        if current_sec_id and pg not in seen_pages:
            seen_pages.add(pg)
            theme_num += 1
            themes.append((current_sec_id, current_sec_title, theme_num, t, current_stars, pg))

    cards: List[Dict[str, Any]] = []
    sec_counts: Dict[str, int] = {}

    for sec_id, sec_title, t_num, t_title, stars, left_pg in themes:
        right_pg = left_pg + 1
        if right_pg > len(doc):
            continue
        right_img = render_pdf_page(doc, right_pg)
        masks = detect_pokederu_masks(right_img, mode="sansu_drill")
        if not masks:
            continue
        right_img, masks = crop_white_margins(right_img, masks)

        left_img = render_pdf_page(doc, left_pg)
        left_img, _ = crop_white_margins(left_img, [])
        card_id = f"sansu-{sec_id}-{t_num:02d}"
        guide_id = f"guide-{card_id}"

        nw, nh = save_resized_webp(right_img, out_img_dir / f"{card_id}.webp")
        save_resized_webp(left_img, out_img_dir / f"{guide_id}.webp")

        cards.append({
            "id": card_id,
            "bookId": book_id,
            "sectionId": sec_id,
            "sectionTitle": sec_title,
            "themeNumber": t_num,
            "title": t_title,
            "pageType": "drill",
            "stars": stars,
            "bookPage": right_pg - 4,
            "imagePath": f"/refbooks/{book_id}/{card_id}.webp",
            "guideImagePath": f"/refbooks/{book_id}/{guide_id}.webp",
            "aspectRatio": round(nw / nh, 4),
            "masks": masks,
        })
        sec_counts[sec_id] = sec_counts.get(sec_id, 0) + 1
        if debug_dir and len(cards) <= 4:
            save_debug_overlay(right_img, masks, debug_dir / f"{card_id}.webp")

    doc.close()

    sections = []
    for s in sections_meta:
        cnt = sec_counts.get(s["id"], 0)
        if cnt > 0:
            sections.append({**s, "cardCount": cnt})

    data = {
        "bookId": book_id,
        "title": "中学入試 でる順 ポケでる 算数 文章題・図形早ワザ解法テクニック（四訂版）",
        "shortTitle": "ポケでる算数 早ワザ解法",
        "sections": sections,
        "cards": cards,
    }
    out_json_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[sansu] sections={len(sections)}, cards={len(cards)}")
    return data


def build_ichimon_all(
    pdf_path: Path, out_img_dir: Path, out_json_path: Path, debug_dir: Optional[Path]
) -> Dict[str, Any]:
    book_id = "ichimon-itto-all"
    doc = fitz.open(pdf_path)

    if out_img_dir.exists():
        for f in out_img_dir.glob("*.webp"):
            f.unlink()
    out_img_dir.mkdir(parents=True, exist_ok=True)

    # 小学生向け用語統制に準拠した7セクション構成
    section_defs = [
        ("shakai-chiri", "地理", "main", "🗾 社会", "社会・地理", 12, 42),
        ("shakai-rekishi", "歴史", "main", "🗾 社会", "社会・歴史", 44, 76),
        ("shakai-seiji", "政治・国際", "main", "🗾 社会", "社会・政治", 78, 90),
        ("rika-mono", "物質・エネルギー", "main", "🧪 理科", "理科①", 92, 130),
        ("rika-ikimono", "生き物・地球", "main", "🧪 理科", "理科②", 132, 170),
        ("sansu", "算数 一問一答", "main", "📐 算数", "算数", 172, 202),
        ("kokugo", "国語 一問一答", "main", "📖 国語", "国語", 204, 233),
    ]

    sections: List[Dict[str, Any]] = []
    cards: List[Dict[str, Any]] = []

    for sec_id, sec_title, cat, group_title, badge, start_pg, end_pg in section_defs:
        idx_in_sec = 0
        for pg in range(start_pg, min(end_pg + 1, len(doc))):
            img = render_pdf_page(doc, pg)
            masks = detect_ichimon_masks(img)
            if not masks:
                continue
            img, masks = crop_white_margins(img, masks)
            idx_in_sec += 1
            card_id = f"ichimon-{sec_id}-{idx_in_sec:02d}"
            out_webp = out_img_dir / f"{card_id}.webp"
            nw, nh = save_resized_webp(img, out_webp)
            cards.append({
                "id": card_id,
                "bookId": book_id,
                "sectionId": sec_id,
                "sectionTitle": sec_title,
                "themeNumber": idx_in_sec,
                "title": f"{badge} 第{idx_in_sec}回",
                "pageType": "drill",
                "stars": 2,
                "bookPage": pg - 2,
                "imagePath": f"/refbooks/{book_id}/{card_id}.webp",
                "aspectRatio": round(nw / nh, 4),
                "masks": masks,
            })
            if debug_dir and idx_in_sec == 1:
                save_debug_overlay(img, masks, debug_dir / f"{card_id}.webp")

        if idx_in_sec > 0:
            sections.append({
                "id": sec_id,
                "title": sec_title,
                "category": cat,
                "groupTitle": group_title,
                "badge": badge,
                "cardCount": idx_in_sec,
            })

    doc.close()
    data = {
        "bookId": book_id,
        "title": "中学入試 一問一答 完全版 全科（国語・算数・理科・社会）",
        "shortTitle": "一問一答 完全版 全科",
        "sections": sections,
        "cards": cards,
    }
    out_json_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[ichimon] sections={len(sections)}, cards={len(cards)}")
    return data


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--docs-dir", default=str(DEFAULT_DOCS_DIR))
    parser.add_argument("--book", default="all", choices=["all", "chiri", "kokugo", "sansu", "ichimon"])
    parser.add_argument("--debug-dir", default=None)
    args = parser.parse_args()

    docs_dir = Path(args.docs_dir)
    repo_app_dir = Path(__file__).resolve().parent.parent
    debug_dir = Path(args.debug_dir) if args.debug_dir else None

    targets = ["chiri", "kokugo", "sansu", "ichimon"] if args.book == "all" else [args.book]

    if "chiri" in targets:
        build_pokederu_chiri(
            docs_dir / "中学入試でる順ポケでる 社会 地理 四訂版 中学入試ポケでるシリーズ.pdf",
            repo_app_dir / "public" / "refbooks" / "pokederu-shakai-chiri",
            repo_app_dir / "src" / "data" / "pokederu-shakai-chiri.json",
            debug_dir,
        )
    if "kokugo" in targets:
        build_pokederu_kokugo(
            docs_dir / "中学入試でる順ポケでる 国語 漢字・熟語 四訂版 中学入試ポケでるシリーズ.pdf",
            repo_app_dir / "public" / "refbooks" / "pokederu-kokugo-kanji",
            repo_app_dir / "src" / "data" / "pokederu-kokugo-kanji.json",
            debug_dir,
        )
    if "sansu" in targets:
        build_pokederu_sansu(
            docs_dir / "中学入試でる順ポケでる 算数 文章題・図形早ワザ解法テクニック 四訂版 中学入試ポケでるシリーズ.pdf",
            repo_app_dir / "public" / "refbooks" / "pokederu-sansu-hayawaza",
            repo_app_dir / "src" / "data" / "pokederu-sansu-hayawaza.json",
            debug_dir,
        )
    if "ichimon" in targets:
        build_ichimon_all(
            docs_dir / "中学入試 一問一答 完全版 全科(国語・算数・理科・社会).pdf",
            repo_app_dir / "public" / "refbooks" / "ichimon-itto-all",
            repo_app_dir / "src" / "data" / "ichimon-itto-all.json",
            debug_dir,
        )


if __name__ == "__main__":
    main()
