import { useEffect, useState } from 'react';

export type ToastType = 'success' | 'error';
export type ToastMessage = { message: string; type: ToastType } | null;

export function emitToast(message: string, type: ToastType = 'success') {
  window.dispatchEvent(new CustomEvent<ToastMessage>('greenhill:toast', { detail: { message, type } }));
}

export function useToast() {
  const [toast, setToast] = useState<ToastMessage>(null);
  useEffect(() => {
    const handleToast = (event: Event) => {
      const detail = (event as CustomEvent<ToastMessage>).detail;
      if (detail?.message) setToast(detail);
    };
    window.addEventListener('greenhill:toast', handleToast);
    return () => window.removeEventListener('greenhill:toast', handleToast);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const notify = (message: string, type: ToastType = 'success') => setToast({ message, type });
  return { toast, notify };
}
