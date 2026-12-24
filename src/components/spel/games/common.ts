import { useEffect, useRef, useState } from 'react';

/** Een stopwatch die loopt vanaf het eerste beeld. `stop` geeft de tijd in ms. */
export function useStopwatch() {
  const start = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const running = useRef(true);
  useEffect(() => {
    start.current = Date.now();
    const timer = setInterval(() => {
      if (running.current) setElapsed(Date.now() - start.current);
    }, 100);
    return () => clearInterval(timer);
  }, []);
  return {
    elapsed,
    stop: () => {
      running.current = false;
      return Date.now() - start.current;
    },
  };
}
