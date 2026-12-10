#!/usr/bin/env python3
"""
『中学入試 でる順 ポケでる 社会 政治・国際（四訂版）』
ZIP内WebP画像から、最適リサイズ済みWebP画像と
赤文字（マゼンタ）個別タップめくりマスク座標JSONを自動生成するスクリプト。
"""

import argparse
import io
import json
import os
import sys
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

DEFAULT_ZIP = r"F:\Documents\GitHub\saka-guchi.github.io\junior-vet-exam-chart\docs\中学入試でる順ボケでる社会政治・国際四訂版中学入試ポ.zip"
BOOK_ID = "pokederu-shakai-seiji"
TARGET_WIDTH = 760
WEBP_QUALITY = 78

# 本のページ番号 -> ZIP内の page_XXXX.webp のオフセット（P8 = page_0012.webp）
PAGE_OFFSET = 4

# 重要ポイント攻略編（全7単元・84テーマ）
UNITS = [
    ("unit-1", "国会・内閣・裁判所", 1, [
        (1, "国会の地位", 3, 8),
        (2, "衆議院と参議院", 3, 10),
        (3, "国会の種類", 3, 12),
        (4, "国会の仕事", 3, 14),
        (5, "国会での審議・採決", 3, 16),
        (6, "法律の制定", 3, 18),
        (7, "衆議院の優越", 3, 20),
        (8, "衆議院の解散", 3, 22),
        (9, "内閣の地位としくみ", 3, 24),
        (10, "内閣の仕事", 3, 26),
        (11, "議院内閣制", 3, 28),
        (12, "内閣総辞職", 3, 30),
        (13, "国の行政機関のしくみ", 3, 32),
        (14, "裁判所の種類", 3, 34),
        (15, "司法権の独立", 3, 36),
        (16, "裁判官の任命", 3, 38),
        (17, "民事裁判", 3, 40),
        (18, "刑事裁判", 3, 42),
        (19, "三審制", 3, 44),
        (20, "裁判員制度", 3, 46),
        (21, "三権分立", 3, 48),
    ]),
    ("unit-2", "日本国憲法", 2, [
        (1, "日本国憲法と大日本帝国憲法", 3, 50),
        (2, "日本国憲法の原則", 3, 52),
        (3, "天皇の仕事", 2, 54),
        (4, "国民の権利と義務", 2, 56),
        (5, "基本的人権", 2, 58),
        (6, "基本的人権（平等権）", 2, 60),
        (7, "基本的人権（自由権）", 2, 62),
        (8, "基本的人権（社会権）", 2, 64),
        (9, "新しい権利", 2, 66),
        (10, "人権に関する国際条約", 2, 68),
        (11, "憲法第9条", 2, 70),
        (12, "日本の核兵器をめぐる動き", 2, 72),
        (13, "憲法の改正", 2, 74),
    ]),
    ("unit-3", "国際社会と平和", 3, [
        (1, "国際連盟", 3, 76),
        (2, "国際連合の成立", 3, 78),
        (3, "国際連合の目的", 3, 80),
        (4, "国際連合のしくみ", 3, 82),
        (5, "国際連合の総会", 3, 84),
        (6, "国際連合の安全保障理事会", 3, 86),
        (7, "国際連合のその他の機関", 3, 88),
        (8, "国際連合のおもな会議", 3, 90),
        (9, "国際連合と日本", 3, 92),
        (10, "東西対立", 1, 94),
        (11, "戦後の地域紛争", 1, 96),
        (12, "近年の地域紛争", 1, 98),
        (13, "各国の核実験", 1, 100),
        (14, "核軍縮に関する条約", 1, 102),
        (15, "冷戦の終結", 2, 104),
        (16, "戦後の国際会議", 1, 106),
        (17, "進む国際化・情報化", 1, 108),
        (18, "発展途上国への援助", 1, 110),
        (19, "民間の国際協力", 1, 112),
        (20, "地域的結びつき", 1, 114),
        (21, "日本の海外進出", 1, 116),
        (22, "日本の近隣諸国との結びつき", 1, 118),
        (23, "地球規模の環境問題", 3, 120),
    ]),
    ("unit-4", "日本の政治", 4, [
        (1, "世論と民主政治", 1, 122),
        (2, "選挙の原則・ルール", 3, 124),
        (3, "選挙権の拡大", 3, 126),
        (4, "選挙区制", 3, 128),
        (5, "選挙権と被選挙権", 3, 130),
        (6, "政党政治", 3, 132),
    ]),
    ("unit-5", "わたしたちの生活と経済", 5, [
        (1, "財政のはたらき", 1, 134),
        (2, "税金の種類", 1, 136),
        (3, "国の財政", 1, 138),
        (4, "地方の財政", 1, 140),
        (5, "家計", 1, 142),
        (6, "市場と価格", 3, 144),
        (7, "企業", 3, 146),
        (8, "銀行", 3, 148),
        (9, "円高・円安", 2, 150),
        (10, "貿易不均衡", 3, 152),
        (11, "世界貿易機関", 3, 154),
        (12, "少子高齢化への対応", 2, 156),
        (13, "社会保障制度", 2, 158),
        (14, "社会保険", 2, 160),
    ]),
    ("unit-6", "世界の国々", 6, [
        (1, "アジアの国々", 2, 162),
        (2, "ヨーロッパの国々", 2, 164),
        (3, "アメリカ合衆国", 2, 166),
    ]),
    ("unit-7", "地方自治", 7, [
        (1, "地方自治とそのしくみ", 2, 168),
        (2, "首長と地方議会", 2, 170),
        (3, "直接請求権", 2, 172),
        (4, "住民投票", 2, 174),
    ]),
]

# ピンポイント攻略編（切り出し座標: (x1, y1, x2, y2) は元画像比率 0.0〜1.0）
PINPOINT_ITEMS = [
    # よくでる日本国憲法条文 1〜7
    ("pp-kenpo-01", "pinpoint-kenpo", "よくでる日本国憲法条文", 1, "憲法条文1：第1条（天皇の地位と国民主権）", 178, (0.05, 0.155, 0.92, 0.365)),
    ("pp-kenpo-02", "pinpoint-kenpo", "よくでる日本国憲法条文", 2, "憲法条文2：第9条第1項（戦争の放棄）", 178, (0.05, 0.365, 0.92, 0.625)),
    ("pp-kenpo-03", "pinpoint-kenpo", "よくでる日本国憲法条文", 3, "憲法条文3：第11条（基本的人権の享有）", 178, (0.05, 0.625, 0.92, 0.915)),
    ("pp-kenpo-04", "pinpoint-kenpo", "よくでる日本国憲法条文", 4, "憲法条文4：第14条第1項（法の下の平等）", 179, (0.08, 0.155, 0.94, 0.395)),
    ("pp-kenpo-05", "pinpoint-kenpo", "よくでる日本国憲法条文", 5, "憲法条文5：第25条第1項（生存権）", 179, (0.08, 0.390, 0.94, 0.545)),
    ("pp-kenpo-06", "pinpoint-kenpo", "よくでる日本国憲法条文", 6, "憲法条文6：第41条（国会の地位）", 179, (0.08, 0.540, 0.94, 0.695)),
    ("pp-kenpo-07", "pinpoint-kenpo", "よくでる日本国憲法条文", 7, "憲法条文7：第96条第1項（憲法改正）", 179, (0.08, 0.690, 0.94, 0.930)),
    # よくでるグラフ 1〜6
    ("pp-graph-01", "pinpoint-graph", "よくでるグラフ", 1, "グラフ1：国の財政（歳出・歳入）", 180, (0.05, 0.155, 0.92, 0.565)),
    ("pp-graph-02", "pinpoint-graph", "よくでるグラフ", 2, "グラフ2：地方財政の歳入と歳出", 180, (0.05, 0.565, 0.92, 0.955)),
    ("pp-graph-03", "pinpoint-graph", "よくでるグラフ", 3, "グラフ3：二酸化炭素排出量の国別割合", 181, (0.08, 0.165, 0.515, 0.565)),
    ("pp-graph-04", "pinpoint-graph", "よくでるグラフ", 4, "グラフ4：国際連合の分担金の割合", 181, (0.505, 0.165, 0.945, 0.565)),
    ("pp-graph-05", "pinpoint-graph", "よくでるグラフ", 5, "グラフ5：おもな国の政府開発援助（ODA）の割合", 181, (0.08, 0.565, 0.515, 0.955)),
    ("pp-graph-06", "pinpoint-graph", "よくでるグラフ", 6, "グラフ6：日本の年齢別人口の割合", 181, (0.505, 0.565, 0.945, 0.955)),
    # よくでるしくみ図 1〜4（1ページ丸ごと）
    ("pp-diagram-01", "pinpoint-diagram", "よくでるしくみ図", 1, "しくみ図1：三権分立", 182, None),
    ("pp-diagram-02", "pinpoint-diagram", "よくでるしくみ図", 2, "しくみ図2：裁判のしくみ", 183, None),
    ("pp-diagram-03", "pinpoint-diagram", "よくでるしくみ図", 3, "しくみ図3：法律ができるまで", 184, None),
    ("pp-diagram-04", "pinpoint-diagram", "よくでるしくみ図", 4, "しくみ図4：国際連合", 185, None),
    # よくでる用語 1〜16
    ("pp-term-01", "pinpoint-term", "よくでる用語", 1, "よくでる用語1：平和主義", 186, (0.05, 0.155, 0.92, 0.365)),
    ("pp-term-02", "pinpoint-term", "よくでる用語", 2, "よくでる用語2：京都議定書", 186, (0.05, 0.365, 0.92, 0.545)),
    ("pp-term-03", "pinpoint-term", "よくでる用語", 3, "よくでる用語3：三権分立", 186, (0.05, 0.545, 0.92, 0.725)),
    ("pp-term-04", "pinpoint-term", "よくでる用語", 4, "よくでる用語4：与党・野党", 186, (0.05, 0.725, 0.92, 0.915)),
    ("pp-term-05", "pinpoint-term", "よくでる用語", 5, "よくでる用語5：PKO", 187, (0.08, 0.155, 0.94, 0.360)),
    ("pp-term-06", "pinpoint-term", "よくでる用語", 6, "よくでる用語6：衆議院の優越", 187, (0.08, 0.355, 0.94, 0.560)),
    ("pp-term-07", "pinpoint-term", "よくでる用語", 7, "よくでる用語7：小選挙区比例代表並立制", 187, (0.08, 0.555, 0.94, 0.785)),
    ("pp-term-08", "pinpoint-term", "よくでる用語", 8, "よくでる用語8：非核三原則", 187, (0.08, 0.780, 0.94, 0.945)),
    ("pp-term-09", "pinpoint-term", "よくでる用語", 9, "よくでる用語9：累進課税", 188, (0.05, 0.155, 0.92, 0.365)),
    ("pp-term-10", "pinpoint-term", "よくでる用語", 10, "よくでる用語10：食料自給率", 188, (0.05, 0.365, 0.92, 0.565)),
    ("pp-term-11", "pinpoint-term", "よくでる用語", 11, "よくでる用語11：バリアフリー", 188, (0.05, 0.565, 0.92, 0.765)),
    ("pp-term-12", "pinpoint-term", "よくでる用語", 12, "よくでる用語12：少子高齢社会", 188, (0.05, 0.765, 0.92, 0.960)),
    ("pp-term-13", "pinpoint-term", "よくでる用語", 13, "よくでる用語13：ODA", 189, (0.08, 0.155, 0.94, 0.360)),
    ("pp-term-14", "pinpoint-term", "よくでる用語", 14, "よくでる用語14：NGO", 189, (0.08, 0.355, 0.94, 0.585)),
    ("pp-term-15", "pinpoint-term", "よくでる用語", 15, "よくでる用語15：UNESCO", 189, (0.08, 0.580, 0.94, 0.790)),
    ("pp-term-16", "pinpoint-term", "よくでる用語", 16, "よくでる用語16：UNICEF", 189, (0.08, 0.785, 0.94, 0.945)),
    # よくでる数字 1〜4
    ("pp-num-01", "pinpoint-number", "よくでる数字", 1, "よくでる数字1：衆議院と参議院", 190, None),
    ("pp-num-02", "pinpoint-number", "よくでる数字", 2, "よくでる数字2：地方自治の直接請求権", 191, None),
    ("pp-num-03", "pinpoint-number", "よくでる数字", 3, "よくでる数字3・4：国会の議案成立・種類と会期", 192, None),
]


def detect_magenta_masks(
    img: Image.Image,
    page_type: str,
    is_cropped: bool = False,
) -> List[Dict[str, Any]]:
    """
    画像内の赤シート対応マゼンタ文字（RGB ≈ 220, 90, 145）を自動検出し、
    タップでめくれる個別マスクの相対座標（0〜100%）配列を返す。
    """
    arr = np.array(img.convert("RGB"), dtype=np.int16)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # 赤シート対応マゼンタ文字のコア色域（純赤・オレンジ・見出しクリムゾン・点線枠を除外）
    # 答えのマゼンタ文字は G >= 55, B >= 115, B - G >= 28 のピンクマゼンタ帯域に集中する
    magenta = (
        (r >= 180)
        & (g >= 55)
        & (g <= 170)
        & (b >= 115)
        & ((r - g) >= 50)
        & ((b - g) >= 28)
        & ((r - b) <= 105)
    )

    # ページ上部のタイトル帯・外周の点線枠を除外（切り出し済みの場合は除外しない）
    if not is_cropped:
        if page_type == "summary":
            magenta[: int(h * 0.20), :] = False
            magenta[int(h * 0.935) :, :] = False
            magenta[:, : int(w * 0.095)] = False
            magenta[:, int(w * 0.875) :] = False
        elif page_type == "drill":
            magenta[: int(h * 0.18), :] = False
            magenta[int(h * 0.945) :, :] = False
            magenta[:, : int(w * 0.08)] = False
            magenta[:, int(w * 0.93) :] = False
        elif page_type == "crossword":
            # クロスワード盤面のみ（上部のピンク見出し・ヨコのかぎ枠を除外）
            magenta[: int(h * 0.51), :] = False
            magenta[int(h * 0.92) :, :] = False
            magenta[:, : int(w * 0.18)] = False
            magenta[:, int(w * 0.78) :] = False
        elif page_type == "pinpoint":
            magenta[: int(h * 0.14), :] = False
            magenta[int(h * 0.955) :, :] = False
            magenta[:, : int(w * 0.05)] = False
            magenta[:, int(w * 0.94) :] = False

    # 細長い水平枠線・垂直枠線・吹き出し枠線・ピンク背景ベタ塗りを除去するため、連結成分でフィルタ
    labeled_raw, num_raw = ndimage.label(magenta)
    if num_raw == 0:
        return []

    slices_raw = ndimage.find_objects(labeled_raw)
    cleaned = np.zeros_like(magenta)
    for idx, slc in enumerate(slices_raw, start=1):
        if slc is None:
            continue
        ys, xs = slc
        bh = ys.stop - ys.start
        bw = xs.stop - xs.start
        # 巨大すぎるピンク背景ボックスや吹き出し枠を除外
        if bh > h * 0.22 or bw > w * 0.45:
            continue
        comp_mask = labeled_raw[ys, xs] == idx
        area = int(comp_mask.sum())
        if area < 5:
            continue
        # 極端に細長い枠線（水平線・垂直線）を除外
        if (bh <= 6 and bw >= 45) or (bw <= 6 and bh >= 45):
            continue
        # 吹き出しの枠線・中空矩形（外周だけで中身が空洞）を除外
        fill_ratio = area / max(1, bw * bh)
        if (bw > 55 or bh > 55) and fill_ratio < 0.14:
            continue
        # 大きな塗りつぶし図形（ピンクの矢印等：高密度かつ面積大）を除外
        if bw > 70 and bh > 35 and fill_ratio > 0.65:
            continue
        cleaned[ys, xs] |= comp_mask

    if not cleaned.any():
        return []

    # 同じ語句内の文字同士・ルビと本体文字を1つのマスク枠に結合
    # maximum_filter は分離可能フィルタのため binary_dilation より桁違いに高速
    if page_type == "crossword":
        dy = max(3, int(h * 0.008))
        dx = max(3, int(w * 0.012))
    else:
        dy = max(5, int(h * 0.009))
        dx = max(6, int(w * 0.017))

    dilated = ndimage.maximum_filter(cleaned.astype(np.uint8), size=(dy, dx)) > 0
    labeled, num_features = ndimage.label(dilated)
    slices = ndimage.find_objects(labeled)

    boxes: List[Tuple[int, int, int, int]] = []
    for idx, slc in enumerate(slices, start=1):
        if slc is None:
            continue
        ys, xs = slc
        # dilated のラベル領域内にある元の cleaned ピクセルの正確な外接矩形を取得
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

        # 極小ゴミ（点線1ドットや装飾の欠片）を除外
        if area < 28 or (bw < 10 and bh < 10):
            continue
        # 異常に大きい枠（イラスト全体等）を除外
        if bw > w * 0.65 and bh > h * 0.30:
            continue

        # わずかな余白（文字＋ルビを完全に隠すパディング）を追加
        pad_x = max(3, int(w * 0.005))
        pad_y = max(3, int(h * 0.004))
        x1 = max(0, x1 - pad_x)
        y1 = max(0, y1 - pad_y)
        x2 = min(w, x2 + pad_x)
        y2 = min(h, y2 + pad_y)
        boxes.append((x1, y1, x2, y2))

    # 重なり合う小さなボックス同士をマージ（ルビだけ分離した場合などの救済）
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
                # 重なっている、またはルビが真上にある（横方向が重なり、縦隙間が小さい）
                overlap_x = min(ax2, bx2) - max(ax1, bx1)
                overlap_y = min(ay2, by2) - max(ay1, by1)
                if overlap_x >= -2 and overlap_y >= -2:
                    ax1, ay1 = min(ax1, bx1), min(ay1, by1)
                    ax2, ay2 = max(ax2, bx2), max(ay2, by2)
                    used[j] = True
                    merged = True
            new_boxes.append((ax1, ay1, ax2, ay2))
            used[i] = True
        boxes = new_boxes

    # 読み順（上から下、同じ行なら左から右）にソート
    boxes.sort(key=lambda b: (b[1] // max(1, int(h * 0.025)), b[0]))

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


def save_debug_overlay(img: Image.Image, masks: List[Dict[str, Any]], out_path: Path) -> None:
    overlay = img.convert("RGBA")
    draw = ImageDraw.Draw(overlay, "RGBA")
    w, h = overlay.size
    for m in masks:
        x1 = int(m["x"] / 100 * w)
        y1 = int(m["y"] / 100 * h)
        x2 = int((m["x"] + m["w"]) / 100 * w)
        y2 = int((m["y"] + m["h"]) / 100 * h)
        draw.rectangle([x1, y1, x2, y2], fill=(225, 29, 72, 130), outline=(190, 18, 60, 255), width=2)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    overlay.convert("RGB").save(out_path, format="WEBP", quality=80)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--zip", default=DEFAULT_ZIP, help="ソースZIPファイルパス")
    parser.add_argument("--debug-dir", default=None, help="マスク重畳チェック画像の出力先")
    args = parser.parse_args()

    repo_app_dir = Path(__file__).resolve().parent.parent
    out_img_dir = repo_app_dir / "public" / "refbooks" / BOOK_ID
    out_json_path = repo_app_dir / "src" / "data" / "pokederu-shakai-seiji.json"

    if out_img_dir.exists():
        for f in out_img_dir.glob("*.webp"):
            f.unlink()
    out_img_dir.mkdir(parents=True, exist_ok=True)

    debug_dir = Path(args.debug_dir) if args.debug_dir else None
    debug_targets = {
        "pk-01-20-L", "pk-01-20-R", "pk-01-21-L", "pk-02-01-L",
        "pk-crossword-01", "pp-kenpo-01", "pp-graph-01", "pp-graph-03",
        "pp-diagram-01", "pp-term-01", "pp-num-01",
    }

    cards: List[Dict[str, Any]] = []
    sections: List[Dict[str, Any]] = []
    zero_mask_cards: List[str] = []

    with zipfile.ZipFile(args.zip, "r") as zf:
        def load_book_page(book_page: int) -> Image.Image:
            fname = f"page_{book_page + PAGE_OFFSET:04d}.webp"
            data = zf.read(fname)
            return Image.open(io.BytesIO(data)).convert("RGB")

        # 1. 重要ポイント攻略編（全7単元・84テーマ＝168カード）
        for unit_id, unit_title, rank, themes in UNITS:
            sections.append({
                "id": unit_id,
                "title": unit_title,
                "category": "main",
                "badge": f"でる順{rank}位",
                "cardCount": len(themes) * 2,
            })
            for theme_no, theme_title, stars, left_page in themes:
                for side, page_no, page_type, suffix in [
                    ("L", left_page, "summary", "まとめ図"),
                    ("R", left_page + 1, "drill", "でる問題"),
                ]:
                    card_id = f"pk-{rank:02d}-{theme_no:02d}-{side}"
                    img = load_book_page(page_no)
                    masks = detect_magenta_masks(img, page_type=page_type, is_cropped=False)
                    if not masks:
                        zero_mask_cards.append(card_id)

                    rel_file = f"{card_id}.webp"
                    nw, nh = save_resized_webp(img, out_img_dir / rel_file)
                    if debug_dir and card_id in debug_targets:
                        save_debug_overlay(img, masks, debug_dir / f"{card_id}.webp")

                    cards.append({
                        "id": card_id,
                        "bookId": BOOK_ID,
                        "sectionId": unit_id,
                        "sectionTitle": unit_title,
                        "themeNumber": theme_no,
                        "title": f"{theme_no}. {theme_title}（{suffix}）",
                        "pageType": page_type,
                        "stars": stars,
                        "bookPage": page_no,
                        "imagePath": f"/refbooks/{BOOK_ID}/{rel_file}",
                        "aspectRatio": round(nw / nh, 4),
                        "masks": masks,
                    })

        # 2. 重要略語クロスワード（P176）
        sections.append({
            "id": "crossword",
            "title": "重要略語クロスワード",
            "category": "pinpoint",
            "badge": "お楽しみ",
            "cardCount": 1,
        })
        cw_img = load_book_page(176)
        cw_masks = detect_magenta_masks(cw_img, page_type="crossword", is_cropped=False)
        nw, nh = save_resized_webp(cw_img, out_img_dir / "pk-crossword-01.webp")
        if debug_dir:
            save_debug_overlay(cw_img, cw_masks, debug_dir / "pk-crossword-01.webp")
        cards.append({
            "id": "pk-crossword-01",
            "bookId": BOOK_ID,
            "sectionId": "crossword",
            "sectionTitle": "重要略語クロスワード",
            "themeNumber": 1,
            "title": "重要略語 クロスワード",
            "pageType": "crossword",
            "stars": 2,
            "bookPage": 176,
            "imagePath": f"/refbooks/{BOOK_ID}/pk-crossword-01.webp",
            "aspectRatio": round(nw / nh, 4),
            "masks": cw_masks,
        })

        # 3. ピンポイント攻略編（全36カード）
        pp_sec_counts: Dict[str, Tuple[str, int]] = {}
        for card_id, sec_id, sec_title, item_no, title, page_no, crop_norm in PINPOINT_ITEMS:
            pp_sec_counts[sec_id] = (sec_title, pp_sec_counts.get(sec_id, (sec_title, 0))[1] + 1)
            img = load_book_page(page_no)
            is_cropped = crop_norm is not None
            if crop_norm is not None:
                iw, ih = img.size
                cx1, cy1, cx2, cy2 = crop_norm
                img = img.crop((int(iw * cx1), int(ih * cy1), int(iw * cx2), int(ih * cy2)))

            masks = detect_magenta_masks(img, page_type="pinpoint", is_cropped=is_cropped)
            if not masks:
                zero_mask_cards.append(card_id)

            rel_file = f"{card_id}.webp"
            nw, nh = save_resized_webp(img, out_img_dir / rel_file)
            if debug_dir and card_id in debug_targets:
                save_debug_overlay(img, masks, debug_dir / f"{card_id}.webp")

            cards.append({
                "id": card_id,
                "bookId": BOOK_ID,
                "sectionId": sec_id,
                "sectionTitle": sec_title,
                "themeNumber": item_no,
                "title": title,
                "pageType": "pinpoint",
                "stars": 3,
                "bookPage": page_no,
                "imagePath": f"/refbooks/{BOOK_ID}/{rel_file}",
                "aspectRatio": round(nw / nh, 4),
                "masks": masks,
            })

        for sec_id, (sec_title, cnt) in pp_sec_counts.items():
            sections.append({
                "id": sec_id,
                "title": sec_title,
                "category": "pinpoint",
                "badge": "ピンポイント",
                "cardCount": cnt,
            })

    payload = {
        "bookId": BOOK_ID,
        "title": "中学入試 でる順 ポケでる 社会 政治・国際（四訂版）",
        "shortTitle": "ポケでる社会 政治・国際",
        "sections": sections,
        "cards": cards,
    }
    out_json_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_json_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    total_bytes = sum(p.stat().st_size for p in out_img_dir.glob("*.webp"))
    total_masks = sum(len(c["masks"]) for c in cards)
    print(f"Generated {len(cards)} cards, {total_masks} masks total.")
    print(f"Total WebP size: {total_bytes / (1024 * 1024):.2f} MB")
    print(f"Zero-mask cards ({len(zero_mask_cards)}): {zero_mask_cards}")


if __name__ == "__main__":
    main()
