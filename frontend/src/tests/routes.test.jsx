import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RoleRoute from '../routes/RoleRoute';
import ProtectedRoute from '../routes/ProtectedRoute';
import { AuthProvider } from '../contexts/AuthContext';

vi.mock('../api/auth', () => ({
  authApi: {
    me: vi.fn(async () => ({ id: 2, name: 'Tess Tester', role: 'tester' })),
    login: vi.fn(),
    register: vi.fn(),
  },
}));

function renderApp(initialPath) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<div>login page</div>} />
          <Route path="/forbidden" element={<div>forbidden page</div>} />
          <Route
            path="/private"
            element={
              <ProtectedRoute>
                <div>private page</div>
              </ProtectedRoute>
            }
          />
          <Route
            path="/users"
            element={
              <RoleRoute permission="manageUsers">
                <div>users page</div>
              </RoleRoute>
            }
          />
          <Route
            path="/work"
            element={
              <RoleRoute permission="executeTests">
                <div>work page</div>
              </RoleRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('route guards', () => {
  it('redirects anonymous visitors to the login page', async () => {
    renderApp('/private');
    expect(await screen.findByText('login page')).toBeInTheDocument();
  });

  it('allows an authenticated tester into permitted routes', async () => {
    localStorage.setItem('tcm_token', 'test-token');
    renderApp('/work');
    expect(await screen.findByText('work page')).toBeInTheDocument();
  });

  it('sends a tester away from admin-only routes', async () => {
    localStorage.setItem('tcm_token', 'test-token');
    renderApp('/users');
    expect(await screen.findByText('forbidden page')).toBeInTheDocument();
    expect(screen.queryByText('users page')).not.toBeInTheDocument();
  });
});
