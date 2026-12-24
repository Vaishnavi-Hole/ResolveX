import { createContext, useContext } from 'react';
import type { ToastVariant } from '../types/ui';

export interface ToastContextValue {
  notify: (input: { title: string; description?: string; variant?: ToastVariant }) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
