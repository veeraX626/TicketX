import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../src/context/AuthContext';
import { ProtectedRoute } from '../src/components/ProtectedRoute';
import { LoginPage } from '../src/pages/LoginPage';
import { RegisterPage } from '../src/pages/RegisterPage';
import * as authService from '../src/services/auth.service';

vi.mock('../src/services/auth.service');

describe('Frontend Authentication Flows', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('logs in a user, persists session, and navigates to dashboard', async () => {
    vi.mocked(authService.loginUser).mockResolvedValueOnce({
      user: { id: 'u1', name: 'Veera', email: 'veera@example.com', role: 'USER' },
      token: 'mock-jwt-token',
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<div>Events Dashboard</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), 'veera@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('Events Dashboard')).toBeInTheDocument();
    });
    expect(localStorage.getItem('ticketx_token')).toBe('mock-jwt-token');
  });

  it('shows error alert when login fails with invalid credentials', async () => {
    vi.mocked(authService.loginUser).mockRejectedValueOnce(
      new Error('Invalid email or password'),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), 'bad@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('validates registration password length and submits valid registration', async () => {
    vi.mocked(authService.registerUser).mockResolvedValueOnce({
      user: { id: 'u2', name: 'New User', email: 'new@example.com', role: 'USER' },
      token: 'new-jwt',
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/register']}>
        <AuthProvider>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/" element={<div>Events Dashboard</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/full name/i), 'New User');
    await user.type(screen.getByLabelText(/email/i), 'new@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 8 characters/i);
    expect(authService.registerUser).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/^password$/i));
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText('Events Dashboard')).toBeInTheDocument();
    });
  });

  it('redirects unauthenticated users to /login and blocks non-ADMIN users from admin routes', () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Login Screen</div>} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <div>Admin Panel</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Login Screen')).toBeInTheDocument();

    localStorage.setItem('ticketx_token', 'tok');
    localStorage.setItem(
      'ticketx_user',
      JSON.stringify({ id: 'u1', name: 'User', email: 'u@x.com', role: 'USER' }),
    );

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<div>Home Redirect</div>} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <div>Admin Panel</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Home Redirect')).toBeInTheDocument();
  });
});
