import React from 'react';
import {
  toggleReportResolved,
  deleteQuestionReport,
  type QuestionReportItem,
} from '../../utils/question-reports';
import { sound } from '../../utils/sound-effects';

export interface ParentReportsTabProps {
  reports: QuestionReportItem[];
  onReportsChange: (updated: QuestionReportItem[]) => void;
  onCloseModal: () => void;
  onInspectQuestion?: (questionId: string) => void;
}

/**
 * 保護者カルテ: 問題チェック・修正依頼タブ
 */
export const ParentReportsTab: React.FC<ParentReportsTabProps> = ({
  reports,
  onReportsChange,
  onCloseModal,
  onInspectQuestion,
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} data-testid="parent-reports-tab">
      <div
        style={{
          background: 'var(--surface-subtle)',
          border: '1px solid var(--border)',
          borderRadius: '12px',
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div>
          <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text)' }}>
            🛠️ お子様からの問題チェック・修正依頼一覧
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-subtle)', marginTop: '2px' }}>
            お子様が学習中に「おかしいかも？」と指摘した問題がここに届きます。ワンタップで直接該当問題を解いて確認できます。
          </div>
        </div>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 800,
            padding: '4px 10px',
            borderRadius: 'var(--radius-pill)',
            background: reports.filter(r => !r.resolved).length > 0 ? '#fee2e2' : 'var(--surface)',
            color: reports.filter(r => !r.resolved).length > 0 ? '#b91c1c' : 'var(--text-subtle)',
            border: '1px solid var(--border)',
            whiteSpace: 'nowrap',
          }}
        >
          未対応: {reports.filter(r => !r.resolved).length} 件 / 全 {reports.length} 件
        </span>
      </div>

      {reports.length === 0 ? (
        <div
          style={{
            background: 'var(--surface)',
            border: '1px dashed var(--border)',
            borderRadius: '16px',
            padding: '40px 20px',
            textAlign: 'center',
          }}
          data-testid="no-reports-message"
        >
          <div style={{ fontSize: '40px', marginBottom: '8px' }}>🐾</div>
          <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text)', marginBottom: '4px' }}>
            現在、問題や解答の指摘はありません
          </div>
          <p style={{ fontSize: '12px', color: 'var(--text-subtle)', margin: 0 }}>
            お子様が学習画面で「おうちの人に相談」ボタンを押すと、ここにメモが届きます。
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {reports.map(item => {
            const formattedDate = new Intl.DateTimeFormat('ja-JP', {
              timeZone: 'Asia/Tokyo',
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            }).format(new Date(item.reportedAt));

            return (
              <div
                key={item.id}
                style={{
                  background: item.resolved ? 'var(--surface-subtle)' : 'var(--surface)',
                  border: item.resolved ? '1px solid var(--border)' : '1.5px solid #fda4af',
                  borderRadius: '14px',
                  padding: '16px',
                  boxShadow: item.resolved ? 'none' : '0 4px 12px rgba(244, 63, 94, 0.08)',
                  opacity: item.resolved ? 0.8 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
                data-testid={`report-card-${item.id}`}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: '6px',
                        background:
                          item.subject === 'rika'
                            ? '#ecfdf5'
                            : item.subject === 'sansu'
                            ? '#eff6ff'
                            : item.subject === 'kokugo'
                            ? '#fff1f2'
                            : '#fff7ed',
                        color:
                          item.subject === 'rika'
                            ? '#065f46'
                            : item.subject === 'sansu'
                            ? '#1e40af'
                            : item.subject === 'kokugo'
                            ? '#9f1239'
                            : '#9a3412',
                        border: '1px solid var(--border)',
                      }}
                    >
                      {item.subject === 'rika' ? '🧪 理科' : item.subject === 'sansu' ? '📐 算数' : item.subject === 'kokugo' ? '📖 国語' : '🗾 社会'}
                    </span>
                    <span style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text)' }}>
                      {item.skillTitle || item.category || '学習問題'}
                    </span>
                  </div>

                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: 'var(--radius-pill)',
                      background: item.resolved ? '#ecfdf5' : '#fee2e2',
                      color: item.resolved ? '#047857' : '#b91c1c',
                      border: `1px solid ${item.resolved ? '#a7f3d0' : '#fecdd3'}`,
                    }}
                  >
                    {item.resolved ? '✅ 確認・対応済み' : '⚠️ 未確認'}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                  <span
                    style={{
                      fontWeight: 700,
                      background: '#fdf2f8',
                      color: '#9d174d',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      border: '1px solid #fbcfe8',
                    }}
                  >
                    {item.reasonLabel}
                  </span>
                  <span style={{ color: 'var(--text-subtle)', fontSize: '11px' }}>
                    {formattedDate}（日本時間）
                  </span>
                </div>

                {item.comment && (
                  <div
                    style={{
                      background: 'var(--surface-subtle)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      fontSize: '12px',
                      color: 'var(--text)',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '6px',
                    }}
                  >
                    <span style={{ fontSize: '14px' }}>💬</span>
                    <div>
                      <div style={{ fontSize: '10px', color: 'var(--text-subtle)', fontWeight: 700 }}>お子様からのメモ:</div>
                      <div style={{ marginTop: '2px' }}>{item.comment}</div>
                    </div>
                  </div>
                )}

                <div
                  style={{
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    fontSize: '11px',
                    color: 'var(--text-subtle)',
                    lineHeight: '1.4',
                  }}
                >
                  <strong style={{ color: 'var(--text)' }}>設問: </strong>
                  {item.prompt.length > 80 ? `${item.prompt.slice(0, 80)}...` : item.prompt}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '6px',
                    borderTop: '1px solid var(--border-subtle)',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      sound.playChime();
                      onCloseModal();
                      if (onInspectQuestion) {
                        onInspectQuestion(item.questionId);
                      }
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 14px',
                      background: 'var(--primary)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 2px 6px rgba(37, 99, 235, 0.2)',
                    }}
                    title="この問題を保護者自身が解いて内容・解答を確認する"
                    data-testid={`inspect-question-btn-${item.id}`}
                  >
                    <span>🔍</span>
                    <span>この問題を直接開いて解く（確認）</span>
                    <span style={{ fontSize: '10px' }}>❯</span>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        onReportsChange(toggleReportResolved(item.id));
                      }}
                      style={{
                        padding: '5px 10px',
                        background: item.resolved ? 'var(--surface)' : '#ecfdf5',
                        border: `1px solid ${item.resolved ? 'var(--border)' : '#a7f3d0'}`,
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        color: item.resolved ? 'var(--text-subtle)' : '#065f46',
                        cursor: 'pointer',
                      }}
                      data-testid={`toggle-resolved-btn-${item.id}`}
                    >
                      {item.resolved ? '未対応に戻す' : '✓ 解決済みにする'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        onReportsChange(deleteQuestionReport(item.id));
                      }}
                      style={{
                        padding: '5px 8px',
                        background: 'transparent',
                        border: 'none',
                        fontSize: '13px',
                        cursor: 'pointer',
                        color: 'var(--text-subtle)',
                      }}
                      title="この依頼を削除"
                      aria-label="削除"
                      data-testid={`delete-report-btn-${item.id}`}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
