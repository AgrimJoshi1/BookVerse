# BookVerse

Library management app (public site, student, librarian and admin areas) built with React, React Router and Vite. The "backend" is plain JavaScript on top of localStorage, with Promises.

**Live:** https://bookverse-three-theta.vercel.app

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run preview  # serve the production build
npm test         # Jest + React Testing Library
npm run lint     # ESLint
```

**First login:** pick **Admin** on the login page and use `admin@bookverse.edu` / `Admin@123` (change it from Profile). The admin then adds books (or clicks **Add starter books** on Admin → Books for 33 real titles with covers), members and librarians. Students register themselves on the Register page and an admin approves them under Members.

**Passwords** must have 8+ characters with an uppercase letter, a lowercase letter, a number and a symbol; a live checklist shows under every password field. When an admin adds an account or resets a password, they set a temporary one and the person must choose their own (`/set-password`) the first time they log in.

**Departments:** students pick a department and year (the lists are edited in Admin → Settings, and "Other" lets them write one in). Librarians and admins have a staff department.

**Forgot password:** the link on Login opens `/forgot-password`. The request lands in Admin → Inbox (Reset requests tab) with the matching account, and the admin resets it with a temporary password.

**Book details:** Browse Books cards (students) and the Books list (librarians) open a details page with the cover (Open Library by ISBN, coloured placeholder when offline), availability and similar books. Librarians also see who has each copy and the hold queue. Unknown URLs show a 404 page.

**Captcha:** Login, Register, Forgot password and the Contact form ask for a picture captcha (`src/api/captcha.js` draws it and keeps the answer in memory, single use, expires after 5 minutes). Pages behind a login don't need one.

**Contact form:** messages sent from the public Contact page land in Admin → Inbox (unread badge in the top bar).

**Open Library (live REST API):** Admin → Add book has a **Find it on Open Library** search (title, author or ISBN) that fills the form from a match, and every book details page has a **From Open Library** section (description, first published, pages, subjects). Both call the public Open Library API with `fetch`, so they need internet; without it they show an error with **Try again**.

## Layout

```
public/assets/        images and background video
src/App.jsx           route table (pages are lazy-loaded, role areas are guarded)
src/api/              the "backend": engine.js (rules), db.js (localStorage), index.js (promise-based API),
                      openLibrary.js (REST client for the public Open Library API, with fetch)
src/context/          LibraryContext: React client of the API (hooks and actions)
src/hooks/            useFetch (loading / success / empty / error for a request), useDebouncedValue
src/layouts/          PublicLayout, and Student/Librarian/AdminLayout
src/components/       navbars, footers, burger menu, PageStyles, RequireRole, admin/ widgets
src/pages/<area>/     one component per page
src/styles/           one stylesheet per page, plus student-common / librarian-common / admin
src/utils/            csv export
src/test/             Jest setup and test data (tests sit next to the file they test, as *.test.js/jsx)
```

Each page's stylesheet is rendered through `<PageStyles>` so it only applies while that page is mounted. Several of the stylesheets redefine the same selectors (`.container`, `.navbar`, `body`), so they can't all be loaded at once.

## How the backend works

There is no server. `src/api` plays that role:

- **localStorage is the database.** One key per table (`bookverse:books`, `bookverse:students`, `bookverse:loans`, ...), written by `db.js`. Open DevTools > Application > Local Storage to see them. Clear the site data to start from scratch.
- **Every API call returns a Promise** that settles after about 300 ms (`request()` in `index.js`), like a network round trip, and rejects with an `ApiError` that carries field messages. Pages `await` the calls and show a busy state or the errors. A thin progress bar shows at the top while anything is in flight.
- **Passwords are hashed with bcrypt** (`bcryptjs`, async) and kept apart from the tables. The session lives in `bookverse:session`.
- **Roles are enforced in the API** (`requireRole`) and in the router (`RequireRole`). The role card chosen on the login page must match the account.
- **The rules** (borrowing limits, fines, grace days, the reservation queue) live in `engine.js` as pure functions, shared by the API and by the UI previews. Dates use the real current date.
- **Accounts:** students sign up and wait for approval; librarians and admins are created by an admin, who sets a temporary password.

## Where the rubric topics live

### React architecture, components, routing and state

| Topic | Where |
| --- | --- |
| JSX, functional components | every file in `src/pages` and `src/components` |
| Props and composition | `Field`, `PageHeader`, `Modal`/`FormDialog` (`children`), `RequireRole` wrapping each area's layout, layouts rendering pages through `<Outlet />` |
| `useState` | everywhere; e.g. the form in `pages/admin/AddBook.jsx` |
| `useEffect` | `context/LibraryContext.jsx` (first load, follow other tabs), `hooks/useFetch.js` (request + abort on cleanup), `hooks/useDebouncedValue.js`, `components/admin/Modal.jsx` |
| `useRef` | captcha id in `Login`/`Register`/`Contact`, the dialog element in `Modal`, focus moved to Shelf in `AddBook`, the in-flight `AbortController` in `OpenLibraryLookup` |
| `React.memo` | `components/BookCard.jsx`: turning on a filter or the progress bar appearing doesn't re-render the cards that stayed the same |
| `useMemo` | the actions, the derived data and the context value in `LibraryContext`, filter + sort + category counts in `pages/student/BrowseBooks.jsx`, known ISBNs in `AddBook` |
| `useCallback` | `run` in `LibraryContext`, `Captcha` reload, the request functions handed to `useFetch` (so it refetches only when the query or ISBN changes) |
| Custom hooks | `useLibrary` / `useStudent`, `useFetch`, `useDebouncedValue`, `usePaging`, `useMobileMenu` |
| Nested and dynamic routing | `App.jsx`: `/student/*`, `/librarian/*`, `/admin/*` nested under their layouts; dynamic `books/:id`, `students/:id`, `members/:id`, `books/:id/edit`; lazy-loaded pages with `Suspense`; 404 catch-all; search kept in the URL with `useSearchParams` |
| Global vs local state | global: Context API (`LibraryContext`); local: `useState` in each page; URL: search query |
| Controlled forms with validation | `Register` (live password checklist), `AddBook` (per-field errors from `validateBook`), `Contact`, `Settings`, dialogs in `components/admin` |

### REST API integration and asynchronous workflows

| Topic | Where |
| --- | --- |
| REST calls with `fetch` | `src/api/openLibrary.js`: `GET /search.json`, `GET /works/{id}.json`; 10 s timeout, `response.ok` checks, readable error messages |
| Loading, success, empty, error | `hooks/useFetch.js` returns the status; `components/admin/OpenLibraryLookup.jsx` (spinner, results, "Nothing matches", error + Try again) and `components/OpenLibraryInfo.jsx` (skeleton, details, "no record", error + Try again) |
| Async workflows | debounced search (one request per pause, not per key); stale requests cancelled with `AbortController`; two dependent requests (find the work by ISBN, then load it) in `getBookDetails`; picking a result loads its description before filling the form; the in-house API is promise-based too (`src/api/index.js`, about 300 ms per call, async bcrypt) |
| Dynamic data rendering | result list with covers, "Already in the catalog" marking, subject chips, "Read more" |

**Demo:** log in as admin → Books → Add book → type `clean code` or an ISBN in *Find it on Open Library* → **Use this** → add a shelf → **Add book**. Then open that book's details page to see *From Open Library*. Switch DevTools → Network to *Offline* to show the error state and **Try again**.

### Testing, code quality and deployment

| Topic | Where |
| --- | --- |
| Unit tests | `api/engine.test.js` (who may borrow, fines, renewals, the hold queue, form validation, password rules), `api/openLibrary.test.js` (with a fake `fetch`) |
| Hook and component tests | `hooks/useFetch.test.jsx`, and `OpenLibraryInfo`, `BookCard`, `RequireRole`, `ErrorBoundary` in `components/` |
| Integration tests | `App.test.jsx`: the real router, context and API together (404, redirect to login, wrong captcha and password, log in and add a book) |
| Error handling | `components/ErrorBoundary.jsx` around the routes; `RequireRole` shows a failed first load with **Try again**; `ApiError` messages per field |
| Production optimisation | lazy-loaded pages (one chunk each) with `Suspense`, `React.memo`/`useMemo`/`useCallback`, lazy-loaded covers, WebP hero image |
| Deployment | Vercel; `vercel.json` sends every path to `index.html` so refreshing `/admin/books` works |

The tests run in jsdom, which has no canvas, so `App.test.jsx` replaces the captcha picture with a fixed answer.
