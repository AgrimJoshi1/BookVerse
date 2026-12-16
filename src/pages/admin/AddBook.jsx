import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Field from '../../components/admin/Field';
import OpenLibraryLookup from '../../components/admin/OpenLibraryLookup';
import PageHeader from '../../components/admin/PageHeader';
import { today } from '../../api/engine';
import { ApiError, copiesOut, plural, useLibrary } from '../../context/LibraryContext';

const BLANK = {
  title: '',
  author: '',
  category: '',
  isbn: '',
  copies: '1',
  shelf: '',
  addedOn: today(),
  description: '',
};

// One form for both "Add book" and "Edit book".
export default function AddBook() {
  const { id } = useParams();
  const { state, categories, getBook, addBook, updateBook } = useLibrary();
  const navigate = useNavigate();

  const existing = id ? getBook(id) : null;
  const [fields, setFields] = useState(() =>
    existing ? { ...BLANK, ...existing, copies: String(existing.copies) } : BLANK,
  );
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const shelfRef = useRef(null);

  // ISBNs already in the catalog (removed books too), so the Open Library
  // results can mark them. Rebuilt only when the books change.
  const knownIsbns = useMemo(() => new Set(state.books.map((b) => b.isbn.replace(/[\s-]/g, ''))), [state.books]);

  if (id && (!existing || existing.archived)) {
    return (
      <main className="adm-main">
        <title>Book not found | BookVerse Admin</title>
        <div className="adm-empty">
          <h2>Book not found</h2>
          <p>There is no book in the catalog with the id “{id}”.</p>
          <Link to="/admin/books" className="btn">
            Back to books
          </Link>
        </div>
      </main>
    );
  }

  const set = (key) => (event) => setFields({ ...fields, [key]: event.target.value });
  const props = (key, label) => ({
    id: `book-${key}`,
    label,
    value: fields[key],
    onChange: set(key),
    error: errors[key],
  });
  const out = existing ? copiesOut(state, existing.id) : null;

  // A match picked on Open Library fills what it knows; shelf and copies are
  // ours to decide, so focus moves there next. The category is only guessed
  // when none is chosen yet, from the book's subjects.
  function fillFrom(match) {
    const words = (name) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    const guess = categories.find((c) => match.subjects.some((subject) => words(c.id).test(subject)))?.id;
    setFields((current) => ({
      ...current,
      title: match.title,
      author: match.authors.slice(0, 2).join(', '),
      isbn: match.isbn,
      description: match.description || current.description,
      category: current.category || guess || '',
    }));
    setErrors({});
    shelfRef.current?.focus();
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await (existing ? updateBook(existing.id, fields) : addBook(fields));
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setErrors(error.fields);
      setBusy(false);
      return;
    }
    const title = fields.title.trim();
    navigate('/admin/books', {
      state: { notice: existing ? `Saved changes to “${title}”.` : `Added “${title}” to the catalog.` },
    });
  }

  return (
    <>
      <title>{existing ? 'Edit book' : 'Add book'} | BookVerse Admin</title>
      <meta name="description" content="Add or edit a book in the BookVerse catalog." />
      <main className="adm-main">
        <PageHeader
          title={existing ? 'Edit book' : 'Add book'}
          meta={
            existing ? (
              <span className="mono">{existing.id}</span>
            ) : (
              'New titles are available to members straight away.'
            )
          }
        >
          <Link to="/admin/books" className="btn">
            Cancel
          </Link>
        </PageHeader>

        {!existing && <OpenLibraryLookup knownIsbns={knownIsbns} onPick={fillFrom} />}

        <form className="adm-form" onSubmit={submit} noValidate>
          {!existing && <h2 className="form-group-title">Book details</h2>}
          <div className="form-grid">
            <Field {...props('title', 'Title')} className="wide" />
            <Field {...props('author', 'Author')} />
            <Field as="select" {...props('category', 'Category')}>
              <option value="">Choose a category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id}
                </option>
              ))}
            </Field>
            <Field {...props('isbn', 'ISBN')} placeholder="978-0000000000" />
            <Field {...props('shelf', 'Shelf')} placeholder="A-12" ref={shelfRef} />
            <Field
              {...props('copies', 'Copies owned')}
              type="number"
              min="1"
              hint={out ? `${plural(out.total, 'copy', 'copies')} out or on hold right now.` : undefined}
            />
            <Field {...props('addedOn', 'Date added')} type="date" max={today()} />
            <Field as="textarea" {...props('description', 'Description')} className="wide" hint="Optional." />
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Saving…' : existing ? 'Save changes' : 'Add book'}
            </button>
            <Link to="/admin/books" className="btn">
              Cancel
            </Link>
          </div>
        </form>
      </main>
    </>
  );
}
