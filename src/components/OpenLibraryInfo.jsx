import { useCallback, useState } from 'react';
import { getBookDetails } from '../api/openLibrary';
import useFetch from '../hooks/useFetch';

const LONG = 420; // characters shown before "Read more"

// "From Open Library" on the book details pages: the work's description, first
// publication year, page count and subjects, fetched live by ISBN. Render it
// with key={book.id} so moving to another book starts it fresh.
export default function OpenLibraryInfo({ isbn }) {
  const load = useCallback((signal) => getBookDetails(isbn, { signal }), [isbn]);
  const { status, data, error, retry } = useFetch(isbn ? load : null);
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="bd-block ol-info" aria-labelledby="ol-heading" aria-busy={status === 'loading'}>
      <h2 id="ol-heading">From Open Library</h2>

      {status === 'idle' && <p className="bd-empty">This book has no ISBN, so there is nothing to look up.</p>}

      {status === 'loading' && (
        <div className="ol-skeleton" role="status">
          <p className="bd-empty">Loading details from Open Library…</p>
          <span />
          <span />
          <span />
        </div>
      )}

      {status === 'error' && (
        <div className="ol-error" role="alert">
          <p>{error.message}</p>
          <button type="button" className="bd-button" onClick={retry}>
            <i className="fa-solid fa-rotate-right" /> Try again
          </button>
        </div>
      )}

      {status === 'empty' && <p className="bd-empty">Open Library has no record of ISBN {isbn}.</p>}

      {status === 'success' && (
        <>
          {data.description ? (
            <>
              <p className="ol-description">
                {expanded || data.description.length <= LONG
                  ? data.description
                  : `${data.description.slice(0, LONG).trimEnd()}…`}
              </p>
              {data.description.length > LONG && (
                <button type="button" className="ol-more" onClick={() => setExpanded(!expanded)}>
                  {expanded ? 'Show less' : 'Read more'}
                </button>
              )}
            </>
          ) : (
            <p className="bd-empty">Open Library has this book but no description for it.</p>
          )}

          <dl className="bd-facts ol-facts">
            <div>
              <dt>First published</dt>
              <dd>{data.year ?? 'Unknown'}</dd>
            </div>
            <div>
              <dt>Pages</dt>
              <dd>{data.pages ?? 'Unknown'}</dd>
            </div>
            <div>
              <dt>{data.authors.length > 1 ? 'Authors' : 'Author'}</dt>
              <dd>{data.authors.join(', ') || 'Unknown'}</dd>
            </div>
          </dl>

          {data.subjects.length > 0 && (
            <ul className="ol-subjects" aria-label="Subjects">
              {data.subjects.map((subject) => (
                <li key={subject}>{subject}</li>
              ))}
            </ul>
          )}

          <a className="bd-button" href={data.url} target="_blank" rel="noreferrer">
            View on Open Library <i className="fa-solid fa-arrow-up-right-from-square" />
          </a>
        </>
      )}
    </section>
  );
}
