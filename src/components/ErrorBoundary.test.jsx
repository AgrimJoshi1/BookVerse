import { render, screen } from '@testing-library/react';
import ErrorBoundary from './ErrorBoundary';

const Broken = () => {
  throw new Error('Boom');
};

test('shows a message instead of a blank page, and clears on the next page', () => {
  // React logs the error it caught; keep the test output quiet
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});

  const { rerender } = render(
    <ErrorBoundary resetKey="/broken">
      <Broken />
    </ErrorBoundary>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong on this page');

  rerender(
    <ErrorBoundary resetKey="/fine">
      <p>Fine</p>
    </ErrorBoundary>,
  );
  expect(screen.getByText('Fine')).toBeInTheDocument();
  log.mockRestore();
});
