import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useLibrary } from '../context/LibraryContext';
import RequireRole from './RequireRole';

jest.mock('../context/LibraryContext', () => ({ useLibrary: jest.fn() }));

const student = { session: { role: 'student' }, me: { status: 'active' } };

function openAdminPage(library, role = 'admin') {
  useLibrary.mockReturnValue({ ready: true, ...library });
  render(
    <MemoryRouter initialEntries={['/private']}>
      <Routes>
        <Route path="/private" element={<RequireRole role={role}>Private page</RequireRole>} />
        <Route path="/login" element="Login page" />
        <Route path="/set-password" element="Set password page" />
      </Routes>
    </MemoryRouter>,
  );
}

test('lets the right role in', () => {
  openAdminPage(student, 'student');
  expect(screen.getByText('Private page')).toBeInTheDocument();
});

test('sends a logged-in student away from an admin page', () => {
  openAdminPage(student);
  expect(screen.getByText('Login page')).toBeInTheDocument();
});

test('sends a suspended account to login', () => {
  openAdminPage({ ...student, me: { status: 'suspended' } }, 'student');
  expect(screen.getByText('Login page')).toBeInTheDocument();
});

test('asks for a new password first when the current one is temporary', () => {
  openAdminPage({ ...student, me: { status: 'active', mustChangePassword: true } }, 'student');
  expect(screen.getByText('Set password page')).toBeInTheDocument();
});

test('shows why the library did not load, with a way to try again', async () => {
  const retryLoad = jest.fn();
  openAdminPage({ ready: false, loadError: new Error('Storage is blocked.'), retryLoad });
  expect(screen.getByRole('alert')).toHaveTextContent('Storage is blocked.');
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(retryLoad).toHaveBeenCalled();
});
