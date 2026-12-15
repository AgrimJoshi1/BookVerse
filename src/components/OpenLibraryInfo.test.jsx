import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getBookDetails } from '../api/openLibrary';
import OpenLibraryInfo from './OpenLibraryInfo';

jest.mock('../api/openLibrary');

const DETAILS = {
  title: 'Clean Code',
  authors: ['Robert C. Martin'],
  year: 2008,
  pages: 431,
  description: 'A handbook of agile software craftsmanship.',
  subjects: ['Software engineering'],
  url: 'https://openlibrary.org/works/OL1W',
};

test('shows a loading message, then the details', async () => {
  getBookDetails.mockResolvedValue(DETAILS);
  render(<OpenLibraryInfo isbn="9780132350884" />);

  expect(screen.getByRole('status')).toHaveTextContent('Loading details');
  expect(await screen.findByText(DETAILS.description)).toBeInTheDocument();
  expect(screen.getByText('2008')).toBeInTheDocument();
  expect(screen.getByText('Software engineering')).toBeInTheDocument();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('says so when Open Library has no record', async () => {
  getBookDetails.mockResolvedValue(null);
  render(<OpenLibraryInfo isbn="9780000000000" />);
  expect(await screen.findByText('Open Library has no record of ISBN 9780000000000.')).toBeInTheDocument();
});

test('shows the error, and Try again loads the details', async () => {
  getBookDetails.mockRejectedValueOnce(new Error('No connection.')).mockResolvedValueOnce(DETAILS);
  render(<OpenLibraryInfo isbn="9780132350884" />);

  expect(await screen.findByRole('alert')).toHaveTextContent('No connection.');
  await userEvent.click(screen.getByRole('button', { name: /try again/i }));
  expect(await screen.findByText(DETAILS.description)).toBeInTheDocument();
});
