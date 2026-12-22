import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import LoginPage from '../app/login/page';
import { LeaderboardPanel } from '../components/match/LeaderboardPanel';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/login',
}));

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <AuthProvider>
      <ToastProvider>{ui}</ToastProvider>
    </AuthProvider>
  );
}

describe('Frontend Components', () => {
  it('validates login form and toggles password visibility', () => {
    renderWithProviders(<LoginPage />);
    const submitBtn = screen.getByRole('button', { name: /sign in/i });
    fireEvent.click(submitBtn);
    expect(screen.getByRole('alert')).toHaveTextContent('Email and password are required.');

    const pwdInput = screen.getByLabelText('Password') as HTMLInputElement;
    expect(pwdInput.type).toBe('password');
    const toggleBtn = screen.getByRole('button', { name: /show password/i });
    fireEvent.click(toggleBtn);
    expect(pwdInput.type).toBe('text');
  });

  it('renders LeaderboardPanel empty state and populated podium', () => {
    const { rerender } = renderWithProviders(<LeaderboardPanel entries={[]} />);
    expect(screen.getByText(/no predictions scored yet/i)).toBeInTheDocument();

    rerender(
      <AuthProvider>
        <ToastProvider>
          <LeaderboardPanel
            entries={[
              {
                rank: 1,
                userId: 'u1',
                userName: 'Top Fan',
                totalPoints: 20,
                correctPredictions: 2,
                totalPredictions: 2,
                accuracy: 100,
              },
            ]}
          />
        </ToastProvider>
      </AuthProvider>
    );
    expect(screen.getAllByText('Top Fan').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/20/).length).toBeGreaterThan(0);
  });
});
