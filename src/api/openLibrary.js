// Open Library's public REST API (https://openlibrary.org/developers/api).
// It needs no key and allows cross-origin requests, so the browser calls it
// directly with fetch. This is the one real network service in BookVerse; the
// library's own data still lives in localStorage (see ./index.js).
//
// Every function takes an AbortSignal, so a component can cancel a request it
// no longer needs (the user typed another letter, or left the page).

const BASE = 'https://openlibrary.org';
const TIMEOUT_MS = 10000;
// `editions` asks for the one edition that best matches the search (English
// first, see `lang` below), so a result carries that edition's ISBN rather than
// whichever translation happens to be listed first.
const SEARCH_FIELDS =
  'key,title,author_name,first_publish_year,isbn,cover_i,subject,number_of_pages_median,editions,editions.isbn,editions.cover_i';

export class HttpError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export const isAbort = (error) => error?.name === 'AbortError';

// GET a JSON resource. Resolves to the parsed body, or null on 404.
// Rejects with an HttpError the UI can show, or with the AbortError itself
// when the caller cancelled (so the caller can ignore it).
async function getJson(path, params, signal) {
  const url = new URL(path, BASE);
  Object.entries(params ?? {}).forEach(([key, value]) => url.searchParams.set(key, value));

  // Stop waiting after TIMEOUT_MS as well as when the caller aborts.
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const both = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response;
  try {
    response = await fetch(url, { signal: both, headers: { Accept: 'application/json' } });
  } catch (error) {
    if (signal?.aborted) throw error;
    if (timeout.aborted) throw new HttpError('Open Library took too long to answer. Try again.');
    throw new HttpError('Could not reach Open Library. Check your internet connection.');
  }

  if (response.status === 404) return null;
  if (!response.ok) throw new HttpError(`Open Library answered with an error (${response.status}).`, response.status);
  return response.json();
}

const digits = (isbn) => String(isbn ?? '').replace(/[\s-]/g, '');
export const looksLikeIsbn = (text) => /^(\d{9}[\dX]|\d{13})$/i.test(digits(text));

// Prefer a 13-digit ISBN, then a 10-digit one.
function pickIsbn(list = []) {
  return list.find((isbn) => /^97[89]\d{10}$/.test(isbn)) ?? list.find((isbn) => /^\d{9}[\dX]$/i.test(isbn)) ?? '';
}

// Open Library's search documents, reshaped into what the pages use.
function toBook(doc, isbn = '') {
  const edition = doc.editions?.docs?.[0];
  return {
    key: doc.key, // "/works/OL893414W"
    title: doc.title ?? 'Untitled',
    authors: doc.author_name ?? [],
    year: doc.first_publish_year ?? null,
    isbn: isbn || pickIsbn(edition?.isbn) || pickIsbn(doc.isbn),
    coverId: edition?.cover_i ?? doc.cover_i ?? null,
    pages: doc.number_of_pages_median ?? null,
    subjects: (doc.subject ?? []).filter((s) => !s.includes(':')).slice(0, 12),
  };
}

export function coverUrl(coverId, size = 'S') {
  return coverId ? `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg` : '';
}

// GET /search.json: by ISBN when the text is one, otherwise by title/author.
export async function searchBooks(text, { signal, limit = 8 } = {}) {
  const query = text.trim();
  const isbn = looksLikeIsbn(query) ? digits(query) : '';
  const body = await getJson(
    '/search.json',
    { ...(isbn ? { isbn } : { q: query }), fields: SEARCH_FIELDS, lang: 'en', limit },
    signal,
  );
  return {
    total: body?.numFound ?? 0,
    results: (body?.docs ?? []).map((doc) => toBook(doc, isbn)),
  };
}

// The description on a work comes as a string or as { type, value }, and is
// often followed by a "----------" block of source links. Keep the prose.
function cleanDescription(raw) {
  const text = typeof raw === 'string' ? raw : (raw?.value ?? '');
  return text
    .split(/\r?\n-{3,}/)[0]
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // [label](url) -> label
    .replace(/\(\[source\]\[\d+\]\)/gi, '')
    .replace(/^\s*\[\d+\]:.*$/gm, '')
    .trim();
}

// GET /works/{id}.json: the description and subjects of one work.
export async function getWork(key, { signal } = {}) {
  const body = await getJson(`${key}.json`, null, signal);
  if (!body) return null;
  return {
    description: cleanDescription(body.description),
    subjects: (body.subjects ?? []).filter((s) => !s.includes(':')).slice(0, 12),
  };
}

// Everything the book details page shows, in two steps that depend on each
// other: find the work by ISBN, then load that work. Resolves to null when
// Open Library has no record of the ISBN.
export async function getBookDetails(isbn, { signal } = {}) {
  const { results } = await searchBooks(digits(isbn), { signal, limit: 1 });
  const match = results[0];
  if (!match) return null;

  const work = await getWork(match.key, { signal });
  return {
    ...match,
    description: work?.description ?? '',
    subjects: work?.subjects.length ? work.subjects : match.subjects,
    url: `${BASE}${match.key}`,
  };
}
