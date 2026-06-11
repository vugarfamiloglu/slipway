"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { BrandMark } from "@/components/BrandMark";
import { PasswordInput } from "@/components/PasswordInput";
import { toast } from "@/components/Toaster";

const HOME_BY_ROLE: Record<string, string> = {
  admin: "/admin",
  developer: "/dev",
  investor: "/investor",
};

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [passcode, setPasscode] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await api<{ role: string; name: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, passcode }),
      });
      router.replace(HOME_BY_ROLE[result.role] ?? "/");
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Login failed");
      setBusy(false);
    }
  };

  return (
    <div className="login-scene">
      <div className="login-card">
        <div className="login-brand">
          <BrandMark size={52} />
          <h1>Slipway</h1>
          <p className="login-tagline">build ashore · launch anywhere</p>
        </div>
        <form onSubmit={submit} className="login-form">
          <label className="field">
            <span>Username</span>
            <input
              className="input"
              value={username}
              autoComplete="username"
              autoFocus
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Passcode</span>
            <PasswordInput value={passcode} onChange={setPasscode} />
          </label>
          <button
            className="btn btn-primary btn-block"
            disabled={busy || !username || !passcode}
          >
            {busy ? "Casting off ..." : "Enter the harbor"}
          </button>
        </form>
      </div>
      <div className="login-horizon" aria-hidden="true" />
    </div>
  );
}
