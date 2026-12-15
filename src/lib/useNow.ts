import { useEffect, useState } from 'react';
import { now } from './time';
export function useNow(ms = 15000) {
  const [t, setT] = useState(now());
  useEffect(() => { const i = setInterval(() => setT(now()), ms); return () => clearInterval(i); }, [ms]);
  return t;
}
