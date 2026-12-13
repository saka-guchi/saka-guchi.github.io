import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { FinalChallengePage } from '../../src/pages/FinalChallengePage';
import { FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT } from '../../src/data/final-challenge-data';
import { evaluateSlotAnswer, parseMultiChoiceSymbols, toggleMultiChoiceSymbol } from '../../src/utils/exam-grading';

describe('出題形式と解答UI・採点ロジックの総点検テスト', () => {
  afterEach(async () => {
    cleanup();
    await new Promise(resolve => setTimeout(resolve, 0));
  });

  describe('1. 複数選択(multi_choice)のトグル選択と採点', () => {
    it('複数選択問題で2つ以上の記号を同時選択・個別解除でき、表示順に整列されること', async () => {
      render(
        <MemoryRouter initialEntries={['/final-challenge?year=kantogakuin-2026-1a&subject=rika']}>
          <Routes>
            <Route path="/final-challenge" element={<FinalChallengePage />} />
          </Routes>
        </MemoryRouter>
      );

      const slotId = 'kg-2026-1a-rika-01-01-4'; // 正解: イ、オ (複数選択・2つ)
      const slotEl = screen.getByTestId(`slot-${slotId}`);
      const btnI = screen.getByTestId(`quick-btn-${slotId}-イ`);
      const btnO = screen.getByTestId(`quick-btn-${slotId}-オ`);
      const btnA = screen.getByTestId(`quick-btn-${slotId}-ア`);

      // オ → イ の順で押しても表示順「イ、オ」で両方選択状態になること
      await act(async () => {
        fireEvent.click(btnO);
      });
      expect(btnO).toHaveAttribute('aria-pressed', 'true');
      expect(slotEl).toHaveAttribute('data-value', 'オ');

      await act(async () => {
        fireEvent.click(btnI);
      });
      expect(btnI).toHaveAttribute('aria-pressed', 'true');
      expect(btnO).toHaveAttribute('aria-pressed', 'true');
      expect(btnA).toHaveAttribute('aria-pressed', 'false');
      expect(slotEl).toHaveAttribute('data-value', 'イ、オ');

      // イを再度押すとイだけ解除され、オは選択のまま残ること
      await act(async () => {
        fireEvent.click(btnI);
      });
      expect(btnI).toHaveAttribute('aria-pressed', 'false');
      expect(btnO).toHaveAttribute('aria-pressed', 'true');
      expect(slotEl).toHaveAttribute('data-value', 'オ');
    });

    it('evaluateSlotAnswer が複数選択の順序・区切り記号の違いを吸収し、過不足を正確に不正解と判定すること', () => {
      const slot = FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1a'].rika!.sections[0].slots.find(
        s => s.id === 'kg-2026-1a-rika-01-01-4'
      )!;

      expect(evaluateSlotAnswer(slot, 'イ、オ')).toBe(true);
      expect(evaluateSlotAnswer(slot, 'オ、イ')).toBe(true);
      expect(evaluateSlotAnswer(slot, 'イ, オ')).toBe(true);
      expect(evaluateSlotAnswer(slot, 'イ')).toBe(false);
      expect(evaluateSlotAnswer(slot, 'ア、イ、オ')).toBe(false);
      expect(evaluateSlotAnswer(slot, '')).toBe(false);

      // トグル・パース関数の単体検証
      expect(parseMultiChoiceSymbols('ア, オ')).toEqual(['ア', 'オ']);
      expect(toggleMultiChoiceSymbol('オ', 'イ', ['ア', 'イ', 'ウ', 'エ', 'オ'])).toBe('イ、オ');
      expect(toggleMultiChoiceSymbol('イ、オ', 'イ', ['ア', 'イ', 'ウ', 'エ', 'オ'])).toBe('オ');
    });
  });

  describe('2. 国語大問1の誤った漢字グリッド適用防止', () => {
    it('関東学院 一期A 国語の大問一（読解）が漢字テキスト欄にならず、選択ボタン・記述テキストエリアで表示されること', () => {
      render(
        <MemoryRouter initialEntries={['/final-challenge?year=kantogakuin-2026-1a&subject=kokugo']}>
          <Routes>
            <Route path="/final-challenge" element={<FinalChallengePage />} />
          </Routes>
        </MemoryRouter>
      );

      // 問1(選択)は選択ボタン群が表示されること
      expect(screen.getByTestId('quick-btn-kg-2026-1a-kokugo-01-01-ウ')).toBeInTheDocument();
      // 問3(3)(記述)はtextareaが表示されること
      const openInput = screen.getByTestId('slot-kg-2026-1a-kokugo-01-03-3');
      expect(openInput.tagName).toBe('TEXTAREA');
    });
  });

  describe('3. 数値・分数・単位付き問題の入力と許容解答採点', () => {
    it('分数(1/6)や単位付き数値(36g)がテキスト入力可能で、単位省略・全角数字でも正解判定されること', () => {
      render(
        <MemoryRouter initialEntries={['/final-challenge?year=kantogakuin-2026-1a&subject=sansu']}>
          <Routes>
            <Route path="/final-challenge" element={<FinalChallengePage />} />
          </Routes>
        </MemoryRouter>
      );

      // 大問1(4) 正解: 1/6 -> type="number" ではなく分数が入力できること
      const fracInput = screen.getByTestId('slot-kg-2026-1a-sansu-01-04') as HTMLInputElement;
      expect(fracInput.type).toBe('text');
      fireEvent.change(fracInput, { target: { value: '1/6' } });
      expect(fracInput.value).toBe('1/6');

      const fracSlot = FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1a'].sansu!.sections[0].slots.find(
        s => s.id === 'kg-2026-1a-sansu-01-04'
      )!;
      expect(evaluateSlotAnswer(fracSlot, '1/6')).toBe(true);
      expect(evaluateSlotAnswer(fracSlot, '6分の1')).toBe(true);
      expect(evaluateSlotAnswer(fracSlot, '１／６')).toBe(true);

      const unitSlot = FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT['kantogakuin-2026-1a'].sansu!.sections[2].slots.find(
        s => s.id === 'kg-2026-1a-sansu-03-01'
      )!;
      expect(evaluateSlotAnswer(unitSlot, '36g')).toBe(true);
      expect(evaluateSlotAnswer(unitSlot, '36')).toBe(true);
      expect(evaluateSlotAnswer(unitSlot, '３６')).toBe(true);
      expect(evaluateSlotAnswer(unitSlot, '35')).toBe(false);
    });
  });

  describe('4. ラベル「大問N」の二重表示根絶', () => {
    it('解答用紙のラベルに「大問1 大問1」や「大問1 大問一」のような重複表示がないこと', () => {
      render(
        <MemoryRouter initialEntries={['/final-challenge?year=kantogakuin-2026-1a&subject=rika']}>
          <Routes>
            <Route path="/final-challenge" element={<FinalChallengePage />} />
          </Routes>
        </MemoryRouter>
      );

      const pageText = screen.getByTestId('final-challenge-page').textContent || '';
      expect(pageText).not.toMatch(/大問\d+\s+大問[\d一二三四五六七八九十]/);
    });
  });

  describe('5. 全学校・全年度・全スロットの形式整合性自動監査', () => {
    it('全スロットの選択問題に選択肢があり、ID重複・ページ範囲外・記述ルーブリック欠落がなく、全非記述スロットが自身の模範解答で正解判定されること', () => {
      const seenIds = new Set<string>();
      for (const [yr, subMap] of Object.entries(FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT)) {
        for (const [sub, data] of Object.entries(subMap || {})) {
          if (!data) continue;
          for (const sec of data.sections) {
            for (const slot of sec.slots) {
              expect(
                seenIds.has(slot.id),
                `[${yr}/${sub}] スロットIDが重複しています: ${slot.id}`
              ).toBe(false);
              seenIds.add(slot.id);

              expect(
                slot.pageNumber >= 1 && slot.pageNumber <= data.totalPages,
                `[${yr}/${sub} ${slot.id}] pageNumber(${slot.pageNumber}) が totalPages(${data.totalPages}) の範囲外です`
              ).toBe(true);

              if (slot.answerType === 'choice' || slot.answerType === 'multi_choice') {
                expect(
                  slot.options && slot.options.length >= 2,
                  `[${yr}/${sub} ${slot.id}] choice/multi_choice には2件以上の options が必須`
                ).toBe(true);
              }
              if (slot.answerType === 'choice') {
                expect(
                  /[、,]/.test(slot.correctAnswer),
                  `[${yr}/${sub} ${slot.id}] 単一選択(choice)の正解に複数記号が含まれています: ${slot.correctAnswer}`
                ).toBe(false);
              }
              if (slot.answerType === 'open') {
                expect(
                  slot.rubricItems && slot.rubricItems.length >= 1,
                  `[${yr}/${sub} ${slot.id}] open 記述問題には rubricItems が必須`
                ).toBe(true);
              } else {
                expect(
                  evaluateSlotAnswer(slot, slot.correctAnswer),
                  `[${yr}/${sub} ${slot.id}] 自身の模範解答(${slot.correctAnswer})が正解判定されること`
                ).toBe(true);
              }
            }
          }
        }
      }
    });
  });
});
