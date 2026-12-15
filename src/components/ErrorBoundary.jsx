import { Component } from 'react';
import PageStyles from './PageStyles';

const css = `
.crash{min-height:70vh;display:grid;place-content:center;justify-items:center;gap:12px;padding:24px;text-align:center;font-family:system-ui,sans-serif;color:#4a3f37;background:#f7f2ea}
.crash h1{margin:0;font-size:1.5rem}
.crash p{margin:0;max-width:44ch;line-height:1.5}
.crash button{padding:10px 18px;border:0;border-radius:8px;background:#4a3f37;color:#fff;font:inherit;cursor:pointer}
`;

// Catches an error thrown while a page renders (or a page file that failed to
// download) and shows a message instead of a blank screen. React only supports
// this in a class component. Moving to another page (`resetKey` changes) clears it.
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(previous) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="crash" role="alert">
        <PageStyles css={css} />
        <h1>Something went wrong on this page</h1>
        <p>Your library data is safe. Reload to try again, or go back to the home page.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Reload
        </button>
        <a href="/">Home</a>
      </main>
    );
  }
}
