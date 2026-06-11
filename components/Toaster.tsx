"use client";

import { useEffect, useState } from "react";

export type ToastKind = "success" | "error" | "info" | "warn";

interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

type Listener = (toast: Toast) => void;
const listeners = new Set<Listener>();
let nextId = 1;

export function toast(kind: ToastKind, message: string): void {
  const item: Toast = { id: nextId++, kind, message };
  listeners.forEach((listener) => listener(item));
}

const ICONS: Record<ToastKind, string> = {
  success: "✓",
  error: "✕",
  info: "◈",
  warn: "△",
};

const TOAST_TTL_MS = 4200;

export function Toaster(): React.ReactElement {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const onToast: Listener = (item) => {
      setToasts((prev) => [...prev, item]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id));
      }, TOAST_TTL_MS);
    };
    listeners.add(onToast);
    return () => {
      listeners.delete(onToast);
    };
  }, []);

  return (
    <div className="toaster" aria-live="polite">
      {toasts.map((item) => (
        <div key={item.id} className={`toast toast-${item.kind}`}>
          <span className="toast-icon">{ICONS[item.kind]}</span>
          <span>{item.message}</span>
        </div>
      ))}
    </div>
  );
}
