import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import * as db from './api/db';

// Integration tests: the real router, context, API and rules together, on
// jsdom's localStorage. Only the captcha is replaced, because jsdom has no
// canvas to draw it on.
jest.mock('./api/captcha', () => ({
  createCaptcha: () => ({ id: 'test', image: 'data:,' }),
  captchaProblem: (captcha) => (captcha?.answer === 'ABCDE' ? '' : 'The characters did not match.'),
}));

// Each page is loaded lazily and each API call takes about 300 ms.
const WAIT = { timeout: 5000 };
jest.setTimeout(20000);

const open = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

async function logInAsAdmin(user, { password = 'Admin@123', captcha = 'ABCDE' } = {}) {
  await user.click(await screen.findByRole('radio', { name: /admin/i }, WAIT));
  await user.type(screen.getByPlaceholderText('you@example.com'), 'admin@bookverse.edu');
  await user.type(screen.getByPlaceholderText('Enter your password'), password);
  await user.type(screen.getByLabelText(/type the characters/i), captcha);
  await user.click(screen.getByRole('button', { name: /login & access portal/i }));
}

beforeEach(() => {
  db.reset();
  window.sessionStorage.clear();
});

test('an unknown address shows the 404 page', async () => {
  open('/no-such-page');
  expect(await screen.findByRole('heading', { name: 'Page not found' }, WAIT)).toBeInTheDocument();
});

test('a visitor who opens an admin page is sent to login', async () => {
  open('/admin/books');
  expect(await screen.findByRole('button', { name: /login & access portal/i }, WAIT)).toBeInTheDocument();
});

test('login refuses a wrong captcha and a wrong password', async () => {
  const user = userEvent.setup();
  open('/login');
  await logInAsAdmin(user, { captcha: 'WRONG' });
  expect(await screen.findByText('The characters did not match.', {}, WAIT)).toBeInTheDocument();

  await user.clear(screen.getByPlaceholderText('you@example.com'));
  await user.clear(screen.getByPlaceholderText('Enter your password'));
  await logInAsAdmin(user, { password: 'Wrong@123' });
  expect(await screen.findByText('Incorrect email or password.', {}, WAIT)).toBeInTheDocument();
});

test('an admin logs in, fixes the form errors and adds a book', async () => {
  const user = userEvent.setup();
  open('/admin/add-book');
  await logInAsAdmin(user); // ...and is sent back to the page they asked for

  const save = await screen.findByRole('button', { name: 'Add book' }, WAIT);
  await user.click(save);
  expect(await screen.findByText('Enter the book title.', {}, WAIT)).toBeInTheDocument();
  expect(screen.getByText('ISBN must be 10 or 13 digits.')).toBeInTheDocument();
  expect(db.load().books).toHaveLength(0);

  await user.type(screen.getByLabelText('Title'), 'Clean Code');
  await user.type(screen.getByLabelText('Author'), 'Robert C. Martin');
  await user.selectOptions(screen.getByLabelText('Category'), 'Programming');
  await user.type(screen.getByLabelText('ISBN'), '9780132350884');
  await user.type(screen.getByLabelText('Shelf'), 'P-01');
  await user.click(save);

  expect(await screen.findByText('Added “Clean Code” to the catalog.', {}, WAIT)).toBeInTheDocument();
  await waitFor(() => expect(db.load().books[0]).toMatchObject({ title: 'Clean Code', shelf: 'P-01', copies: 1 }));
});
