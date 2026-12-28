import React from 'react';
import type { ParentGuidance } from '../../utils/mental-care/parent-prescription';

export interface ParentAdviceTabProps {
  actionDoneToast: string | null;
  guidance: ParentGuidance;
  parentChecklist: Record<string, boolean>;
  onToggleParentAction: (actionId: string) => void;
  rewardGoal: string;
  rewardAchieved: boolean;
  isEditingGoal: boolean;
  editGoalText: string;
  onStartEditGoal: () => void;
  onCancelEditGoal: () => void;
  onChangeEditGoalText: (val: string) => void;
  onSaveGoal: () => void;
  onToggleRewardAchieved: () => void;
}

/**
 * 保護者カルテ: コミュニケーション＆お約束タブ
 */
export const ParentAdviceTab: React.FC<ParentAdviceTabProps> = ({
  actionDoneToast,
  guidance,
  parentChecklist,
  onToggleParentAction,
  rewardGoal,
  rewardAchieved,
  isEditingGoal,
  editGoalText,
  onStartEditGoal,
  onCancelEditGoal,
  onChangeEditGoalText,
  onSaveGoal,
  onToggleRewardAchieved,
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} data-testid="parent-communication-tab">
      {actionDoneToast && (
        <div
          style={{
            background: '#f0fdf4',
            border: '1.5px solid #86efac',
            borderRadius: '12px',
            padding: '12px 16px',
            fontSize: '13px',
            fontWeight: 700,
            color: '#166534',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            animation: 'fadeIn 0.2s ease',
          }}
          data-testid="parent-action-done-toast"
        >
          <span>🎉</span>
          <span>{actionDoneToast}</span>
        </div>
      )}

      {/* 1. ナース猫ミケちゃんからの「今日かけたい言葉（承認・共感フレーズ）」最適化統合カード */}
      <div
        style={{
          background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
          border: '1.5px solid #fde68a',
          borderRadius: '16px',
          padding: '18px 20px',
          boxShadow: '0 4px 12px rgba(245, 158, 11, 0.08)',
        }}
        data-testid="recommended-phrases-card"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
          <span style={{ fontSize: '32px' }}>🐱</span>
          <div>
            <h4 style={{ margin: 0, fontSize: '15px', color: '#92400e', fontWeight: 800 }}>
              ナース猫ミケちゃんからの「今日のお子さんへの声かけヒント」（今日かけたい言葉）
            </h4>
            <div style={{ fontSize: '11px', color: '#b45309' }}>
              中学受験のモチベーションを高める具体的なほめ言葉・承認フレーズ
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
          {guidance.recommendedPhrases && guidance.recommendedPhrases.length > 0 ? (
            guidance.recommendedPhrases.map(phrase => (
              <div
                key={phrase.id}
                style={{
                  background: '#ffffff',
                  borderLeft: '4px solid #f59e0b',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                }}
              >
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#b45309', marginBottom: '4px' }}>
                  💬 {phrase.title || phrase.situation}
                </div>
                <div style={{ fontSize: '13px', color: '#1e293b', fontWeight: 600, lineHeight: 1.5 }}>
                  {phrase.detail || phrase.phrase}
                </div>
              </div>
            ))
          ) : (
            <div
              style={{
                background: '#ffffff',
                borderLeft: '4px solid #f59e0b',
                borderRadius: '10px',
                padding: '12px 14px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#b45309', marginBottom: '4px' }}>
                💬 努力と継続を認める声かけ
              </div>
              <div style={{ fontSize: '13px', color: '#1e293b', fontWeight: 600, lineHeight: 1.5 }}>
                「毎日ちゃんと5分カルテを開いて解いているのが本当に偉いね！コツコツ続ける力は、入試本番で一番大きな武器になるよ。」
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            background: 'rgba(255, 255, 255, 0.7)',
            borderRadius: '8px',
            padding: '8px 12px',
            fontSize: '11px',
            color: '#78350f',
            lineHeight: 1.5,
          }}
        >
          💡 <strong>声かけのコツ:</strong> 結果（点数）だけでなく、「毎日机に向かった行動」や「途中で諦めず考え直したプロセス」を具体的に認めてあげると、自己肯定感と学習意欲が劇的に高まります。
        </div>
      </div>

      {/* 2. 家庭でできるケア行動（親のアクション・チェックリスト） */}
      <div
        style={{
          background: 'var(--surface, #ffffff)',
          border: '1.5px solid #fed7aa',
          borderRadius: '16px',
          padding: '18px 20px',
        }}
        data-testid="home-care-checklist-card"
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '22px' }}>🍵</span>
            <h4 style={{ margin: 0, fontSize: '15px', color: '#9a3412', fontWeight: 800 }}>
              家庭でできるケア行動（親のアクション・チェックリスト）
            </h4>
          </div>
          <span style={{ fontSize: '11px', color: '#c2410c', fontWeight: 700 }}>
            タップして実行をチェック ✅
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {guidance.careActions.map(action => {
            const isDone = !!parentChecklist[action.id];
            return (
              <div
                key={action.id}
                onClick={() => onToggleParentAction(action.id)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    onToggleParentAction(action.id);
                  }
                }}
                tabIndex={0}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '12px',
                  background: isDone ? '#f0fdf4' : '#fff7ed',
                  border: `1.5px solid ${isDone ? '#86efac' : '#fdba74'}`,
                  borderRadius: '10px',
                  padding: '10px 14px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                role="checkbox"
                aria-checked={isDone}
                data-testid={`parent-action-item-${action.id}`}
              >
                <span style={{ fontSize: '20px', lineHeight: 1 }}>
                  {isDone ? '✅' : '⬜'}
                </span>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: 800,
                      color: isDone ? '#166534' : '#7c2d12',
                      textDecoration: isDone ? 'line-through' : 'none',
                    }}
                  >
                    {action.title}
                  </div>
                  <div style={{ fontSize: '12px', color: '#4b5563', marginTop: '2px', lineHeight: 1.4 }}>
                    {action.desc || action.detail}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. 今は避けたほうがよいNGワード（理由と解説） */}
      <div
        style={{
          background: '#fff1f2',
          border: '1.5px solid #fecdd3',
          borderRadius: '16px',
          padding: '18px 20px',
        }}
        data-testid="ng-words-card"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <span style={{ fontSize: '22px' }}>⚠️</span>
          <h4 style={{ margin: 0, fontSize: '15px', color: '#9f1239', fontWeight: 800 }}>
            今は避けたほうがよいNGワード（理由と解説）
          </h4>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {guidance.avoidPhrases.map((phrase, idx) => (
            <div
              key={idx}
              style={{
                background: '#ffffff',
                border: '1px solid #ffe4e6',
                borderRadius: '10px',
                padding: '10px 14px',
              }}
            >
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#e11d48' }}>
                {phrase}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 親子のごほうび約束メモ */}
      <div style={{ background: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: '16px', padding: '16px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '24px' }}>🎁</span>
            <h4 style={{ margin: 0, fontSize: '15px', color: 'var(--text)', fontWeight: 'bold' }}>
              親子のごほうび約束メモ
            </h4>
          </div>
          {!isEditingGoal && (
            <button
              onClick={onStartEditGoal}
              style={{
                background: 'none',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                padding: '4px 8px',
                fontSize: '11px',
                cursor: 'pointer',
                color: 'var(--primary)',
              }}
            >
              ✏️ 編集する
            </button>
          )}
        </div>

        {isEditingGoal ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <input
              id="parent-goal-input"
              name="parentGoal"
              type="text"
              value={editGoalText}
              onChange={e => onChangeEditGoalText(e.target.value)}
              placeholder="例: 算数で80点取れたらケーキバイキング！"
              autoComplete="off"
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border: '1.5px solid var(--primary)',
                fontSize: '14px',
              }}
            />
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                onClick={onCancelEditGoal}
                style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--surface)', fontSize: '12px' }}
              >
                キャンセル
              </button>
              <button
                onClick={onSaveGoal}
                style={{ padding: '6px 16px', borderRadius: '6px', border: 'none', background: 'var(--primary)', color: '#fff', fontSize: '12px', fontWeight: 'bold' }}
              >
                保存する
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              background: rewardAchieved ? '#dcfce7' : 'var(--surface, #ffffff)',
              border: `1.5px solid ${rewardAchieved ? '#86efac' : 'var(--border)'}`,
              borderRadius: '12px',
              padding: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>現在の約束目標：</div>
              <div style={{ fontSize: '15px', fontWeight: 'bold', color: rewardAchieved ? '#15803d' : 'var(--text)', marginTop: '2px' }}>
                {rewardGoal}
              </div>
            </div>

            <button
              onClick={onToggleRewardAchieved}
              style={{
                background: rewardAchieved ? '#16a34a' : 'var(--surface-subtle)',
                color: rewardAchieved ? '#ffffff' : 'var(--text)',
                border: `1.5px solid ${rewardAchieved ? '#15803d' : 'var(--border)'}`,
                borderRadius: 'var(--radius-pill)',
                padding: '8px 16px',
                fontSize: '12px',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              {rewardAchieved ? '🎉 約束達成！おめでとう！' : '⬜ 達成したらチェック！'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
