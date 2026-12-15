import { memo } from 'react';
import { Link } from 'react-router-dom';
import BookCover from './BookCover';
import { pad, plural } from '../api/engine';

const VISUALS = ['visual-one', 'visual-two', 'visual-three', 'visual-four', 'visual-five', 'visual-six'];

function availability(book) {
  if (book.available === 0) return { className: 'unavailable', label: 'Unavailable' };
  if (book.available === 1) return { className: 'limited', label: '1 copy left' };
  return { className: 'available', label: 'Available' };
}

// One book on the Browse Books page. Wrapped in memo: typing in the search box
// or the progress bar appearing re-renders the page, but a card is only
// rendered again when one of its own props changes.
function BookCard({ book, index, borrowed, reserved, suspended, onReserve }) {
  const badge = availability(book);

  return (
    <article className="book-card">
      <Link
        to={`/student/books/${book.id}`}
        className={`book-visual ${VISUALS[index % VISUALS.length]}`}
        aria-label={`Details for ${book.title}`}
      >
        <BookCover book={book} index={index} className="card-cover" />
        <span className={`availability ${badge.className}`}>{badge.label}</span>{' '}
        <span className="book-spine">{pad(index + 1)}</span>
      </Link>
      <div className="book-card-content">
        <span className="book-category">{book.category}</span>
        <h3>
          <Link to={`/student/books/${book.id}`}>{book.title}</Link>
        </h3>
        <p className="author">{book.author}</p>
        <div className="book-meta">
          <span>
            <i className="fa-regular fa-copy" /> {plural(book.available, 'copy', 'copies')}
          </span>{' '}
          <span>
            <i className="fa-solid fa-location-dot" /> {book.shelf}
          </span>
        </div>
        {borrowed ? (
          <Link to="/student/my-books" className="details-link">
            You're reading this <i className="fa-solid fa-arrow-right" />
          </Link>
        ) : reserved ? (
          <Link to="/student/reservations" className="details-link">
            Reserved · view hold <i className="fa-solid fa-arrow-right" />
          </Link>
        ) : (
          <button
            type="button"
            className="details-link as-link"
            disabled={suspended}
            title={suspended ? 'Your account is suspended' : undefined}
            onClick={() => onReserve(book.id)}
          >
            {book.available > 0 ? 'Reserve a copy' : 'Join the waitlist'}{' '}
            <i className="fa-solid fa-bookmark" />
          </button>
        )}
      </div>
    </article>
  );
}

export default memo(BookCard);
