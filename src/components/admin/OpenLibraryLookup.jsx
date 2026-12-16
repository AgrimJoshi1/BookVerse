import { useCallback, useEffect, useRef, useState } from 'react';
import { coverUrl, getWork, isAbort, searchBooks } from '../../api/openLibrary';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import useFetch from '../../hooks/useFetch';
import Notice from './Notice';

const MIN_CHARS = 3;
const noResults = (data) => !data?.results.length;

// "Find it on Open Library" on the Add book page. Searches the public Open
// Library catalog (REST, with fetch) once typing pauses, and fills the form
// from the result the admin picks. Picking makes a second request for the
// book's description before handing everything to `onPick`.
export default function OpenLibraryLookup({ knownIsbns, onPick }) {
  const [query, setQuery] = useState('');
  const [filling, setFilling] = useState(''); // key of the result being loaded
  const [note, setNote] = useState(null); // { tone, text } after a pick
  const pickController = useRef(null); // lets a newer pick, or leaving, cancel the last one

  const settled = useDebouncedValue(query.trim(), 400);
  const search = useCallback((signal) => searchBooks(settled, { signal }), [settled]);
  const { status, data, error, retry } = useFetch(settled.length >= MIN_CHARS ? search : null, {
    isEmpty: noResults,
  });

  useEffect(() => () => pickController.current?.abort(), []);

  async function pick(book) {
    pickController.current?.abort();
    const controller = new AbortController();
    pickController.current = controller;
    setFilling(book.key);
    setNote(null);

    let description = '';
    let warning = '';
    try {
      const work = await getWork(book.key, { signal: controller.signal });
      description = work?.description ?? '';
    } catch (err) {
      if (isAbort(err)) return;
      warning = `Its description couldn't be loaded: ${err.message}`;
    } finally {
      if (pickController.current === controller) {
        pickController.current = null;
        setFilling('');
      }
    }

    onPick({ ...book, description });
    const aboutDescription = warning || (description ? '' : 'Open Library has no description for it.');
    setNote({
      tone: warning ? 'warn' : '',
      text: `Filled in “${book.title}”. ${aboutDescription} Check the details, then add the shelf and copies.`.replace(/\s+/g, ' '),
    });
  }

  return (
    <section className="ol-lookup" aria-labelledby="ol-lookup-title">
      <h2 id="ol-lookup-title" className="form-group-title">
        Find it on Open Library
      </h2>
      <label htmlFor="ol-query" className="ol-label">
        Search the public Open Library catalog by title, author or ISBN, then fill the form from a match.
      </label>
      <input
        id="ol-query"
        type="search"
        className="adm-input"
        placeholder="e.g. Clean Code, or 9780132350884"
        autoComplete="off"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      <div className="ol-status" aria-live="polite">
        {status === 'idle' && <p className="field-hint">Type at least {MIN_CHARS} characters to search.</p>}
        {status === 'loading' && (
          <p className="ol-muted">
            <span className="ol-spinner" aria-hidden="true" /> Searching Open Library…
          </p>
        )}
        {status === 'empty' && (
          <p className="ol-muted">Nothing on Open Library matches “{settled}”. You can fill the form in by hand.</p>
        )}
        {status === 'success' && (
          <p className="ol-muted">
            Showing {data.results.length} of {data.total.toLocaleString()} matches for “{settled}”.
          </p>
        )}
      </div>

      {status === 'error' && (
        <div className="adm-notice bad" role="alert">
          <p>{error.message}</p>
          <button type="button" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {status === 'success' && (
        <ul className="ol-results">
          {data.results.map((book) => {
            const inCatalog = book.isbn && knownIsbns.has(book.isbn);
            return (
              <li key={book.key} className="ol-result">
                {book.coverId ? (
                  <img src={coverUrl(book.coverId, 'S')} alt="" loading="lazy" />
                ) : (
                  <span className="ol-nocover" aria-hidden="true">
                    <i className="fa-solid fa-book" />
                  </span>
                )}
                <div className="ol-meta">
                  <strong>{book.title}</strong>
                  <span>
                    {book.authors.slice(0, 2).join(', ') || 'Unknown author'}
                    {book.year ? ` · ${book.year}` : ''}
                  </span>
                  <span className="mono">{book.isbn || 'No ISBN on record'}</span>
                </div>
                {inCatalog ? (
                  <span className="ol-tag">Already in the catalog</span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={!book.isbn || Boolean(filling)}
                    title={book.isbn ? undefined : 'Open Library has no ISBN for this one'}
                    onClick={() => pick(book)}
                  >
                    {filling === book.key ? 'Filling…' : 'Use this'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {note && (
        <Notice tone={note.tone} onClose={() => setNote(null)}>
          {note.text}
        </Notice>
      )}
    </section>
  );
}
