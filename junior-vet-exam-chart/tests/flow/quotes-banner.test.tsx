import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from '../../src/pages/HomePage';

describe('HomePage - ナース猫からのエールバナー UI結合テスト', () => {
  it('renders cheer banner with heading, switch button, quote, author, and explanation without removed labels/filters', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    const banner = screen.getByTestId('mentor-quote-bar');
    const withinBanner = within(banner);

    // 見出しが「ナース猫からのエール」であること
    expect(withinBanner.getByText('ナース猫からのエール')).toBeInTheDocument();

    // 旧カテゴリフィルターピル（すべて・喝！気合・心のお守り・入試でよく出る）は削除されていること
    expect(withinBanner.queryByRole('button', { name: '🌟 すべて' })).not.toBeInTheDocument();
    expect(withinBanner.queryByRole('button', { name: '🔥 喝！気合' })).not.toBeInTheDocument();
    expect(withinBanner.queryByRole('button', { name: '🌸 心のお守り' })).not.toBeInTheDocument();
    expect(withinBanner.queryByRole('button', { name: '📚 入試でよく出る' })).not.toBeInTheDocument();

    // 「ほかのエール」切替ボタンが表示されていること
    const nextBtn = withinBanner.getByRole('button', { name: 'ほかのエールを聞く' });
    expect(nextBtn).toBeInTheDocument();
    expect(nextBtn).toHaveTextContent('ほかのエール');

    // 「ミケちゃんの言葉」ラベルは削除され、言葉の本文のみが残っていること
    expect(withinBanner.queryByText(/ミケちゃんの言葉/)).not.toBeInTheDocument();
    expect(withinBanner.queryByText(/「先生！/)).not.toBeInTheDocument();
    expect(banner.textContent).toContain('「');
  });

  it('switches cheer when clicking "ほかのエール" or avatar', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    const banner = screen.getByTestId('mentor-quote-bar');
    const initialText = banner.textContent || '';

    // ボタンをクリック
    const nextBtn = screen.getByRole('button', { name: 'ほかのエールを聞く' });
    fireEvent.click(nextBtn);

    // 名言または解説が変わる（ランダムだが自分以外から選ばれるので必ず変わる）
    const updatedText = banner.textContent || '';
    expect(updatedText).not.toBe(initialText);

    // 猫アバターをクリックしても切り替わる
    const avatar = screen.getByLabelText('ナース猫からのエール（クリックでほかのエール）');
    fireEvent.click(avatar);
    const thirdText = banner.textContent || '';
    expect(thirdText).not.toBe(updatedText);
  });
});
