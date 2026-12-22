import { useEffect } from 'react';

export interface ToastData {
  id: number;
  text: string;
}

interface ToastProps {
  toast: ToastData | null;
  onDone: () => void;
}

export function Toast({ toast, onDone }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(onDone, 3200);
    return () => window.clearTimeout(t);
  }, [toast, onDone]);

  return (
    <div className="toast-wrap" aria-live="polite" aria-atomic="true">
      {toast && (
        <div key={toast.id} className="toast">
          {toast.text}
        </div>
      )}
    </div>
  );
}
