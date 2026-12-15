import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import BookCard from './BookCard';

const book = { id: 'B1', title: 'Clean Code', author: 'Robert C. Martin', category: 'Programming', shelf: 'P-01', available: 2 };

const show = (props) =>
  render(
    <MemoryRouter>
      <BookCard book={book} index={0} onReserve={() => {}} {...props} />
    </MemoryRouter>,
  );

test('reserves the book when the button is clicked', async () => {
  const onReserve = jest.fn();
  show({ onReserve });
  await userEvent.click(screen.getByRole('button', { name: 'Reserve a copy' }));
  expect(onReserve).toHaveBeenCalledWith('B1');
});

test('offers the waitlist when no copy is left', () => {
  show({ book: { ...book, available: 0 } });
  expect(screen.getByText('Unavailable')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Join the waitlist' })).toBeEnabled();
});

test('a suspended student cannot reserve', () => {
  show({ suspended: true });
  expect(screen.getByRole('button', { name: 'Reserve a copy' })).toBeDisabled();
});

test('links to My Books instead when the student already has it', () => {
  show({ borrowed: true });
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /reading this/i })).toHaveAttribute('href', '/student/my-books');
});
