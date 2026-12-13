import { useCallback, useEffect, useState } from 'react';

const IDLE = { status: 'idle', data: null, error: null };
const nothing = (data) => data == null || (Array.isArray(data) && data.length === 0);

// Runs an async request and tracks where it is, so a page can render each case:
//   'idle'    no request to make (request is null)
//   'loading' waiting for the answer
//   'success' got data
//   'empty'   got an answer with nothing in it (isEmpty(data) is true)
//   'error'   it failed; `error.message` says why and `retry()` tries again
//
// `request(signal)` must return a promise. Pass it through useCallback: the
// hook runs it again whenever it changes (that is, when its inputs change).
// The previous request is aborted when that happens or the page unmounts, so
// a slow old answer can never overwrite a newer one.
export default function useFetch(request, { isEmpty = nothing } = {}) {
  const [result, setResult] = useState(IDLE);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!request) {
      setResult(IDLE);
      return undefined;
    }

    const controller = new AbortController();
    setResult({ status: 'loading', data: null, error: null });

    request(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ status: 'done', data, error: null });
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ status: 'error', data: null, error });
      },
    );

    return () => controller.abort();
  }, [request, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const { status, data, error } = result;
  return {
    status: status === 'done' ? (isEmpty(data) ? 'empty' : 'success') : status,
    data,
    error,
    retry,
  };
}
