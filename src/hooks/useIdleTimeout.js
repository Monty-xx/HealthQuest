// src/hooks/useIdleTimeout.js
import { useEffect, useRef, useState } from 'react';

const ACTIVITY_EVENTS = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];

export function useIdleTimeout({ timeoutMs, warningMs = 60000, onTimeout }) {
  const [showWarning, setShowWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(Math.floor(warningMs / 1000));

  const warnTimerRef = useRef(null);
  const timeoutTimerRef = useRef(null);
  const countdownRef = useRef(null);

  const clearAllTimers = () => {
    if (warnTimerRef.current) clearTimeout(warnTimerRef.current);
    if (timeoutTimerRef.current) clearTimeout(timeoutTimerRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    warnTimerRef.current = null;
    timeoutTimerRef.current = null;
    countdownRef.current = null;
  };

  const reset = () => {
    clearAllTimers();
    setShowWarning(false);
    setSecondsLeft(Math.floor(warningMs / 1000));

    // Schedule the warning modal
    warnTimerRef.current = setTimeout(() => {
      setShowWarning(true);
      countdownRef.current = setInterval(() => {
        setSecondsLeft((s) => {
          if (s <= 1) {
            clearInterval(countdownRef.current);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    }, Math.max(timeoutMs - warningMs, 0));

    // Schedule the actual logout
    timeoutTimerRef.current = setTimeout(onTimeout, timeoutMs);
  };

  useEffect(() => {
    reset();
    const handler = () => reset();
    ACTIVITY_EVENTS.forEach((e) =>
      window.addEventListener(e, handler, { passive: true })
    );
    return () => {
      clearAllTimers();
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, handler));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeoutMs, warningMs]);

  const stayLoggedIn = () => reset();

  return { showWarning, secondsLeft, stayLoggedIn };
}