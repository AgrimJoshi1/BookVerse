import {
  addDays,
  availableCopies,
  canIssue,
  canRenew,
  daysBetween,
  lateness,
  passwordProblem,
  reducer,
  today,
  validateBook,
  validateMember,
  waitingFor,
} from './engine';
import { makeLibrary, makeLoan } from '../test/library';

describe('dates', () => {
  test('addDays crosses months and leap days', () => {
    expect(addDays('2026-12-25', 14)).toBe('2027-01-08');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  test('daysBetween counts whole days, negative when going back', () => {
    expect(daysBetween('2026-12-01', '2026-12-16')).toBe(15);
    expect(daysBetween('2026-12-16', '2026-12-01')).toBe(-15);
  });
});

describe('canIssue', () => {
  test('allows an active student to borrow a book on the shelf', () => {
    expect(canIssue(makeLibrary(), 'S1', 'B1')).toEqual({ ok: true, reason: '' });
  });

  test('refuses a suspended student', () => {
    const state = makeLibrary({ students: [{ id: 'S1', status: 'suspended' }] });
    expect(canIssue(state, 'S1', 'B1')).toEqual({ ok: false, reason: 'Member is suspended' });
  });

  test('refuses a second copy of the same title', () => {
    const state = makeLibrary({ loans: [makeLoan('S1', 'B2')] });
    expect(canIssue(state, 'S1', 'B2').reason).toBe('Student already has this title');
  });

  test('refuses while the student has an overdue book', () => {
    const state = makeLibrary({ loans: [makeLoan('S1', 'B2', -1)] });
    expect(canIssue(state, 'S1', 'B1').reason).toBe('Student has an overdue book');
  });

  test('a book due today is not overdue yet', () => {
    const state = makeLibrary({ loans: [makeLoan('S1', 'B2', 0)] });
    expect(canIssue(state, 'S1', 'B1').ok).toBe(true);
  });

  test('refuses once the student reaches the limit from Settings', () => {
    const library = makeLibrary({ loans: [makeLoan('S1', 'B2')] });
    const state = { ...library, settings: { ...library.settings, maxBooks: 1 } };
    expect(canIssue(state, 'S1', 'B1').reason).toBe('Student has reached the limit of 1 book');
  });

  test('refuses when the only copy is out', () => {
    const state = makeLibrary({ loans: [makeLoan('S2', 'B1')] });
    expect(canIssue(state, 'S1', 'B1').reason).toBe('No copies available');
  });

  test('a copy on hold goes to the student it is held for, and nobody else', () => {
    const state = makeLibrary({
      students: [{ id: 'S1', status: 'active' }, { id: 'S2', status: 'active' }],
      reservations: [{ id: 'R1', studentId: 'S1', bookId: 'B1', status: 'ready', placedOn: today() }],
    });
    expect(canIssue(state, 'S1', 'B1').ok).toBe(true);
    expect(canIssue(state, 'S2', 'B1').reason).toBe('No copies available');
  });
});

describe('fines and renewals', () => {
  const settings = { graceDays: 2, fineRate: 10, maxRenewals: 1, loanDays: 14 };

  test('charges only the days after the grace period', () => {
    expect(lateness({ dueOn: '2026-12-01' }, '2026-12-06', settings)).toEqual({ days: 5, chargeable: 3, fine: 30 });
  });

  test('an early return costs nothing', () => {
    expect(lateness({ dueOn: '2026-12-10' }, '2026-12-06', settings).fine).toBe(0);
  });

  test('a loan cannot be renewed when overdue or over the renewal limit', () => {
    expect(canRenew(makeLoan('S1', 'B1'), settings).ok).toBe(true);
    expect(canRenew(makeLoan('S1', 'B1', -2), settings).reason).toBe('Return overdue books first');
    expect(canRenew({ ...makeLoan('S1', 'B1'), renewals: 1 }, settings).reason).toBe('Renewal limit reached');
  });
});

describe('reservations', () => {
  const waiting = (id, studentId, placedOn) => ({ id, studentId, bookId: 'B1', status: 'waiting', placedOn });

  test('the queue is oldest request first', () => {
    const state = makeLibrary({
      reservations: [waiting('R2', 'S2', '2026-12-05'), waiting('R1', 'S1', '2026-12-01')],
    });
    expect(waitingFor(state, 'B1').map((r) => r.id)).toEqual(['R1', 'R2']);
  });

  test('reserving a free book sets a copy aside', () => {
    const next = reducer(makeLibrary(), { type: 'reserve', actorId: 'S1', bookId: 'B1', id: 'R1' });
    expect(next.reservations[0].status).toBe('ready');
    expect(availableCopies(next, 'B1')).toBe(0);
  });

  test('reserving a book that is out joins the queue, without changing the old state', () => {
    const state = makeLibrary({ loans: [makeLoan('S2', 'B1')] });
    const next = reducer(state, { type: 'reserve', actorId: 'S1', bookId: 'B1', id: 'R1' });
    expect(next.reservations[0].status).toBe('waiting');
    expect(state.reservations).toHaveLength(0);
  });

  test('cancelling a hold passes the copy to the next person waiting', () => {
    const state = makeLibrary({
      reservations: [
        { id: 'R1', studentId: 'S1', bookId: 'B1', status: 'ready', placedOn: '2026-12-01' },
        waiting('R2', 'S2', '2026-12-02'),
      ],
    });
    const next = reducer(state, { type: 'cancelReservation', id: 'R1', actorId: 'S1' });
    expect(next.reservations).toHaveLength(1);
    expect(next.reservations[0]).toMatchObject({ id: 'R2', status: 'ready' });
  });
});

describe('input validation', () => {
  const book = {
    title: 'Code Complete',
    author: 'Steve McConnell',
    category: 'Programming',
    isbn: '978-0735619678',
    copies: '2',
    shelf: 'P-03',
    addedOn: '2026-01-10',
  };

  test('accepts a complete book', () => {
    expect(validateBook(makeLibrary(), book)).toEqual({});
  });

  test.each([
    ['title', '   '],
    ['author', ''],
    ['category', 'Cooking'],
    ['isbn', '12345'],
    ['copies', '0'],
    ['copies', '1.5'],
    ['shelf', ''],
    ['addedOn', '2999-01-01'],
  ])('rejects a book whose %s is "%s"', (field, value) => {
    expect(Object.keys(validateBook(makeLibrary(), { ...book, [field]: value }))).toEqual([field]);
  });

  test('rejects an ISBN already in the catalog, but not on the book being edited', () => {
    const copy = { ...book, isbn: '978-0132350884' };
    expect(validateBook(makeLibrary(), copy).isbn).toBe('Another book already uses this ISBN.');
    expect(validateBook(makeLibrary(), copy, 'B1')).toEqual({});
  });

  test('rejects an email that is already registered, whatever its case', () => {
    const fields = { name: 'A', email: 'ASHA@college.edu', phone: '1', department: 'CSE', year: '2nd year' };
    expect(validateMember(makeLibrary(), fields)).toEqual({ email: 'This email is already registered.' });
  });

  test.each(['short1!', 'alllowercase1!', 'ALLUPPERCASE1!', 'NoNumbers!!', 'NoSymbol123'])(
    'rejects the weak password "%s"',
    (password) => expect(passwordProblem(password)).not.toBe(''),
  );

  test('accepts a strong password', () => {
    expect(passwordProblem('Library@2026')).toBe('');
  });
});
