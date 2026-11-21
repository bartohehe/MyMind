'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import { CheckGlyph } from '@/components/glyphs';

/** Krótki komunikat na dole ekranu („Zapisano w notatkach"). */
const ToastContext = createContext<(message: string) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback((text: string) => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(''), 2600);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* Region istnieje zawsze — czytniki ekranu ogłaszają zmianę treści. */}
      <div role="status" aria-live="polite" className={message ? 'toast' : 'sr'}>
        {message ? <CheckGlyph size={18} /> : null}
        {message}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
