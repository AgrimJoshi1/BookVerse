import { act, renderHook, waitFor } from '@testing-library/react';
import useFetch from './useFetch';

test('stays idle when there is no request', () => {
  const { result } = renderHook(() => useFetch(null));
  expect(result.current.status).toBe('idle');
});

test('goes from loading to success', async () => {
  const request = jest.fn().mockResolvedValue(['a book']);
  const { result } = renderHook(() => useFetch(request));

  expect(result.current.status).toBe('loading');
  await waitFor(() => expect(result.current.status).toBe('success'));
  expect(result.current.data).toEqual(['a book']);
});

test('reports an answer with nothing in it as empty', async () => {
  const request = jest.fn().mockResolvedValue([]);
  const { result } = renderHook(() => useFetch(request));
  await waitFor(() => expect(result.current.status).toBe('empty'));
});

test('reports a failure, and retry() tries again', async () => {
  const request = jest.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(['a book']);
  const { result } = renderHook(() => useFetch(request));

  await waitFor(() => expect(result.current.status).toBe('error'));
  expect(result.current.error.message).toBe('Offline');

  act(() => result.current.retry());
  await waitFor(() => expect(result.current.status).toBe('success'));
  expect(request).toHaveBeenCalledTimes(2);
});

test('a slow old answer never replaces a newer one', async () => {
  let answerOld;
  const oldRequest = jest.fn(() => new Promise((resolve) => (answerOld = resolve)));
  const newRequest = jest.fn().mockResolvedValue(['new']);

  const { result, rerender } = renderHook(({ request }) => useFetch(request), {
    initialProps: { request: oldRequest },
  });
  rerender({ request: newRequest });
  await waitFor(() => expect(result.current.data).toEqual(['new']));

  expect(oldRequest.mock.calls[0][0].aborted).toBe(true); // its signal was cancelled
  await act(async () => answerOld(['old']));
  expect(result.current.data).toEqual(['new']);
});
