import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from '../api/defaults';
import { addDays, today } from '../api/engine';

// A small library to test against: one active student, two books, nothing on
// loan. Pass the tables a test wants to change.
export function makeLibrary(changes = {}) {
  return {
    students: [{ id: 'S1', name: 'Asha Rao', email: 'asha@college.edu', status: 'active' }],
    staff: [],
    books: [
      { id: 'B1', title: 'Clean Code', author: 'Robert C. Martin', category: 'Programming', isbn: '9780132350884', copies: 1 },
      { id: 'B2', title: 'Refactoring', author: 'Martin Fowler', category: 'Programming', isbn: '9780201485677', copies: 2 },
    ],
    loans: [],
    history: [],
    reservations: [],
    fines: [],
    activity: [],
    messages: [],
    categories: DEFAULT_CATEGORIES,
    settings: DEFAULT_SETTINGS,
    ...changes,
  };
}

// A loan that is due `dueIn` days from today (negative = overdue).
export const makeLoan = (studentId, bookId, dueIn = 7) => ({
  id: `L-${studentId}-${bookId}`,
  studentId,
  bookId,
  issuedOn: addDays(today(), dueIn - 14),
  dueOn: addDays(today(), dueIn),
  renewals: 0,
});
