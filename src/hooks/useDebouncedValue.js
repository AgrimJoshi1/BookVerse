import { useEffect, useState } from 'react';

// `value`, but only once it has stopped changing for `delay` ms. Used so a
// search box sends one request when the user pauses, not one per keystroke.
export default function useDebouncedValue(value, delay = 400) {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return settled;
}
