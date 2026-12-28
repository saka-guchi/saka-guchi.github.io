import type { ChallengeSlot } from '../data/final-challenge-data';

/**
 * 全角英数字・記号を半角へ正規化し、比較用に整える
 */
export function normalizeAnswerText(raw: string): string {
  return (raw || '')
    .trim()
    .replace(/[！-～]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/　/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * 複数選択の解答文字列（例: "イ、オ", "ア, ウ", "C、E"）から記号配列を抽出する
 */
export function parseMultiChoiceSymbols(raw: string): string[] {
  const normalized = (raw || '')
    .trim()
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
  if (!normalized) return [];

  const parts = normalized
    .split(/[、,，・\s]+/)
    .map(p => p.trim())
    .filter(p => p.length > 0);

  return Array.from(new Set(parts));
}

/**
 * 複数選択ボタンのトグル操作（表示順を保って「、」区切りで結合する）
 */
export function toggleMultiChoiceSymbol(
  currentValue: string,
  symbol: string,
  orderedSymbols: string[]
): string {
  const current = parseMultiChoiceSymbols(currentValue);
  const exists = current.includes(symbol);
  const next = exists ? current.filter(s => s !== symbol) : [...current, symbol];

  // 選択肢の表示順（ア→イ→ウ… / A→B→C… / ①→②→③…）にソート
  next.sort((a, b) => {
    const ia = orderedSymbols.indexOf(a);
    const ib = orderedSymbols.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  return next.join('、');
}

/**
 * カタカナをひらがなへ正規化（語句問題での「アブラナ」vs「あぶらな」等のかな表記ゆれ吸収用）
 */
function kataToHira(text: string): string {
  return text.replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/**
 * 数値・分数文字列から純粋な数値部分（例: "約36g" -> "36", "毎秒20m" -> "20"）を取り出す補助関数
 */
function stripCommonUnits(normalized: string): string {
  return normalized
    .replace(/\s+/g, '')
    .replace(/^(約|およそ|毎[秒分時])/, '')
    .replace(
      /(cm\/秒|m\/秒|km\/時|cm²|cm2|cm³|cm3|cm|mm|km|m|kg|mg|g|ml|dl|l|ミリリットル|デシリットル|リットル|℃|°c|円|人|個|本|回転|回目|回|日目|日間|日|週間後|秒後|秒|分後|分|時間|度|°|種類|通り|か所|番目|試合|問|点|枚|歳|才|倍|組|匹|頭|羽|株|粒|つ|%|％)$/i,
      ''
    )
    .replace(/,/g, '')
    .trim();
}

function areNumericallyEqual(a: string, b: string): boolean {
  if (!/^-?\d+(\.\d+)?$/.test(a) || !/^-?\d+(\.\d+)?$/.test(b)) return false;
  return Number(a) === Number(b);
}

/**
 * 非記述スロット（choice / multi_choice / numeric / term）の共通自動採点関数
 * FinalChallengePage と ExamReviewPage で100%同一の判定ロジックを共有する
 */
export function evaluateSlotAnswer(
  slot: ChallengeSlot,
  userAnswer: string,
  stage: 1 | 2 = 1
): boolean {
  const userTrimmed = (userAnswer || '').trim();
  if (!userTrimmed) return false;

  const expectedRaw = (
    stage === 1 ? slot.correctAnswer : slot.stage2CorrectAnswer || slot.correctAnswer
  ).trim();

  const candidates = [expectedRaw, ...(slot.acceptableAnswers || [])].filter(Boolean);

  // 1. 複数選択（順序・区切り記号の違いを吸収し、完全集合一致で判定）
  if (slot.answerType === 'multi_choice') {
    const userSet = new Set(parseMultiChoiceSymbols(userTrimmed).map(s => s.toLowerCase()));
    if (userSet.size === 0) return false;

    return candidates.some(cand => {
      const expectedSet = new Set(parseMultiChoiceSymbols(cand).map(s => s.toLowerCase()));
      if (expectedSet.size !== userSet.size) return false;
      for (const sym of expectedSet) {
        if (!userSet.has(sym)) return false;
      }
      return true;
    });
  }

  // 2. 通常の一致判定（全角半角・大文字小文字・内部スペースを正規化）
  const normUser = normalizeAnswerText(userTrimmed);
  const compactUser = normUser.replace(/\s+/g, '');
  const hiraUser = kataToHira(compactUser);
  for (const cand of candidates) {
    const normCand = normalizeAnswerText(cand);
    const compactCand = normCand.replace(/\s+/g, '');
    if (normUser === normCand || compactUser === compactCand) {
      return true;
    }
    // 語句問題(term)ではひらがな⇔カタカナの表記ゆれを吸収（漢字書き取りは漢字とかなで不一致のまま保護）
    if (slot.answerType === 'term' && hiraUser === kataToHira(compactCand)) {
      return true;
    }
  }

  // 3. 数値問題（単位の省略・全角数字・カンマ区切り・小数同値 12.0===12 を許容）
  if (slot.answerType === 'numeric') {
    const userBare = stripCommonUnits(normUser);
    if (userBare.length > 0) {
      for (const cand of candidates) {
        const candBare = stripCommonUnits(normalizeAnswerText(cand));
        if (candBare.length > 0 && (userBare === candBare || areNumericallyEqual(userBare, candBare))) {
          return true;
        }
      }
    }
  }

  return false;
}
