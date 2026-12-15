import { getBookDetails, looksLikeIsbn, searchBooks } from './openLibrary';

// No test touches the network: fetch is replaced and told what to answer.
const answer = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

const DOC = {
  key: '/works/OL1W',
  title: 'Clean Code',
  author_name: ['Robert C. Martin'],
  first_publish_year: 2008,
  isbn: ['0132350882', '9780132350884'],
};

beforeEach(() => {
  globalThis.fetch = jest.fn();
});

test('looksLikeIsbn accepts 10 and 13 digits, with or without dashes', () => {
  expect(looksLikeIsbn('978-0-13-235088-4')).toBe(true);
  expect(looksLikeIsbn('080442957X')).toBe(true);
  expect(looksLikeIsbn('clean code')).toBe(false);
});

test('searches by title and reshapes the results', async () => {
  fetch.mockResolvedValue(answer({ numFound: 1, docs: [DOC] }));

  const { total, results } = await searchBooks(' clean code ');

  const url = new URL(fetch.mock.calls[0][0]);
  expect(url.pathname).toBe('/search.json');
  expect(url.searchParams.get('q')).toBe('clean code');
  expect(total).toBe(1);
  expect(results[0]).toMatchObject({ title: 'Clean Code', authors: ['Robert C. Martin'], isbn: '9780132350884' });
});

test('searches by ISBN when the text is one', async () => {
  fetch.mockResolvedValue(answer({ numFound: 0, docs: [] }));
  await searchBooks('978-0132350884');
  expect(new URL(fetch.mock.calls[0][0]).searchParams.get('isbn')).toBe('9780132350884');
});

test('getBookDetails finds the work first, then loads its description', async () => {
  fetch
    .mockResolvedValueOnce(answer({ numFound: 1, docs: [DOC] }))
    .mockResolvedValueOnce(answer({ description: { value: 'A handbook.' }, subjects: ['Software'] }));

  const details = await getBookDetails('9780132350884');

  expect(new URL(fetch.mock.calls[1][0]).pathname).toBe('/works/OL1W.json');
  expect(details).toMatchObject({ description: 'A handbook.', subjects: ['Software'], year: 2008 });
});

test('getBookDetails gives null when Open Library has no such book', async () => {
  fetch.mockResolvedValue(answer({ numFound: 0, docs: [] }));
  expect(await getBookDetails('9780000000000')).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
});

test('a server error or no connection becomes a readable HttpError', async () => {
  fetch.mockResolvedValueOnce(answer({}, 500));
  await expect(searchBooks('clean code')).rejects.toMatchObject({ name: 'HttpError', status: 500 });

  fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  await expect(searchBooks('clean code')).rejects.toMatchObject({ name: 'HttpError' });
});
