import { describe, it, expect, beforeEach } from 'vitest';
import { hashPin } from '../../src/utils/mental-care/crypto';
import {
  recordMentalCheckin,
  getMondayOfWeek,
  sendCareCardToParent,
} from '../../src/utils/mental-care/core-store';
import {
  getSharedParentRequests,
  getSharedWeatherMap,
  getSharedWeeklySummaries,
  getSharedCareCards,
  resetParentPinAndSharedData,
  getParentAuditLogs,
} from '../../src/utils/mental-care/shared-store';
import { evaluateSlotAnswer } from '../../src/utils/exam-grading';
import { promoteSkillStage, getSkillStage, setSkillStage } from '../../src/utils/mastery-helper';
import type { ChallengeSlot } from '../../src/data/final-challenge-data';

describe('UX Audit Tier1/Tier2 回帰防止テスト', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('crypto.hashPin は渡された iterations 引数を実際に使用する', async () => {
    const salt = '0123456789abcdef0123456789abcdef';
    const h1 = await hashPin('1234', salt, 100);
    const h2 = await hashPin('1234', salt, 200);
    expect(h1).not.toBe(h2);
  });

  it('おうちの人へのお願い解除時に sharedRequests から削除され、同日のお天気変更で週サマリーが二重カウントされない', async () => {
    await recordMentalCheckin({
      date: '2026-12-28',
      weather: 'rainy',
      shareWithParent: true,
      parentRequest: 'listen',
    });
    expect(getSharedParentRequests()['2026-12-28']?.request).toBe('listen');

    const mon = getMondayOfWeek('2026-12-28');
    expect(getSharedWeeklySummaries()[mon]?.weatherCounts.rainy).toBe(1);

    // 同日に「はれ」＋お願い解除へ変更
    await recordMentalCheckin({
      date: '2026-12-28',
      weather: 'sunny',
      shareWithParent: true,
      parentRequest: undefined,
    });
    expect(getSharedParentRequests()['2026-12-28']).toBeUndefined();
    expect(getSharedWeeklySummaries()[mon]?.weatherCounts.rainy).toBe(0);
    expect(getSharedWeeklySummaries()[mon]?.weatherCounts.sunny).toBe(1);
  });

  it('保護者PINリセット時に天気共有データと週サマリーも確実に削除され監査ログが残る', async () => {
    await recordMentalCheckin({
      date: '2026-12-28',
      weather: 'cloudy',
      shareWithParent: true,
    });
    sendCareCardToParent('custom', 'ちょっと休憩したいな');
    expect(Object.keys(getSharedWeatherMap())).toHaveLength(1);
    expect(getSharedCareCards()[0].customText).toBe('ちょっと休憩したいな');

    resetParentPinAndSharedData();
    expect(Object.keys(getSharedWeatherMap())).toHaveLength(0);
    expect(Object.keys(getSharedWeeklySummaries())).toHaveLength(0);
    expect(getSharedCareCards()).toHaveLength(0);
    expect(getParentAuditLogs()[0]?.action).toBe('pin_reset');
  });

  it('exam-grading: 語句問題でのひらがな⇔カタカナ表記ゆれと数値の接頭語「約」を許容する', () => {
    const termSlot = {
      id: 't1',
      answerType: 'term',
      correctAnswer: 'アブラナ',
    } as unknown as ChallengeSlot;
    expect(evaluateSlotAnswer(termSlot, 'あぶらな', 1)).toBe(true);

    const numSlot = {
      id: 'n1',
      answerType: 'numeric',
      correctAnswer: '36g',
    } as unknown as ChallengeSlot;
    expect(evaluateSlotAnswer(numSlot, '約36.0g', 1)).toBe(true);
  });

  it('mastery-helper: M4からM5へ昇格でき、M6は維持される', () => {
    const id = 'skill-test-m4-to-m5';
    setSkillStage(id, 'M4');
    const promo = promoteSkillStage(id, 'テスト');
    expect(promo.newStage).toBe('M5');
    expect(getSkillStage(id)).toBe('M5');

    setSkillStage(id, 'M6');
    const promo6 = promoteSkillStage(id, 'テスト');
    expect(promo6.newStage).toBe('M6');
  });
});
