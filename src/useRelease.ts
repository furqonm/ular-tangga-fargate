import { useEffect, useState } from 'react';

export interface Release { version: string; color: string; commit: string; task: string; zone: string }

/** Asks every 3 seconds which container answers: during a deployment the answers move from the old version to the new one */
export function useRelease() {
  const [release, setRelease] = useState<Release | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);   // the last 20: a version, or "error"
  useEffect(() => {
    let open = true;
    const ask = async () => {
      let answer = 'error';
      try {
        const r = await fetch('/api/info', { cache: 'no-store' });
        if (r.ok) {
          const info = (await r.json()) as Release;
          answer = info.version;
          if (open) setRelease(info);
        }
      } catch { /* counted as an error */ }
      if (open) setAnswers((a) => [...a, answer].slice(-20));
    };
    void ask();
    const timer = window.setInterval(() => void ask(), 3000);
    return () => { open = false; window.clearInterval(timer); };
  }, []);
  return { release, answers };
}
