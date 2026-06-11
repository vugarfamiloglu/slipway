"use client";

import { useEffect, useState } from "react";
import { Modal } from "./Modal";

interface Props {
  open: boolean;
  title: string;
  label: string;
  placeholder?: string;
  initialValue?: string;
  multiline?: boolean;
  password?: boolean;
  confirmLabel?: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}

export function PromptModal({
  open,
  title,
  label,
  placeholder = "",
  initialValue = "",
  multiline = false,
  password = false,
  confirmLabel = "Save",
  onSubmit,
  onCancel,
}: Props) {
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (open) setValue(initialValue);
  }, [open, initialValue]);

  const submit = () => onSubmit(value.trim());

  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <label className="field">
        <span>{label}</span>
        {multiline ? (
          <textarea
            className="input"
            rows={4}
            value={value}
            placeholder={placeholder}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
          />
        ) : (
          <input
            className="input"
            type={password ? "password" : "text"}
            value={value}
            placeholder={placeholder}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
            autoFocus
          />
        )}
      </label>
      <div className="modal-actions">
        <button className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn btn-primary" onClick={submit}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
