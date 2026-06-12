"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { PasswordInput } from "@/components/PasswordInput";
import { toast } from "@/components/Toaster";
import { api } from "@/lib/client";

interface SettingsData {
  provider: string;
  openaiKey: string;
  anthropicKey: string;
  geminiKey: string;
  openaiModel: string;
  anthropicModel: string;
  geminiModel: string;
  smtpConfigured: boolean;
}

export default function AdminSettingsPage() {
  const [form, setForm] = useState<SettingsData | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<SettingsData>("/api/settings").then(setForm).catch(() => undefined);
  }, []);

  const set = (field: keyof SettingsData, value: string) =>
    setForm((prev) => (prev ? { ...prev, [field]: value } : prev));

  const save = async () => {
    if (!form) return;
    setBusy(true);
    try {
      await api("/api/settings", { method: "POST", body: JSON.stringify(form) });
      toast("success", "Settings saved");
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not save settings");
    } finally {
      setBusy(false);
    }
  };

  if (!form) {
    return (
      <AppShell header={{ crumb: "COMMAND", title: "Settings" }}>
        <p className="empty-state">Loading settings ...</p>
      </AppShell>
    );
  }

  return (
    <AppShell
      header={{
        crumb: "COMMAND",
        title: "Settings",
        subtitle: "AI assistant & integrations",
        action: (
          <button className="btn btn-primary" disabled={busy} onClick={save}>
            Save
          </button>
        ),
      }}
    >
      <div className="two-col">
        <section className="panel">
          <h2 className="panel-title">AI assistant</h2>
          <p className="hint">
            Powers project summaries, investor reports, failure analysis, and activity digests.
            Keys are sealed with AES-256-GCM in the local vault.
          </p>
          <div className="form-grid">
            <label className="field span-2">
              <span>Active provider</span>
              <select
                className="input"
                value={form.provider}
                onChange={(e) => set("provider", e.target.value)}
              >
                <option value="">— disabled —</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
                <option value="gemini">Google Gemini</option>
              </select>
            </label>
            <label className="field">
              <span>OpenAI API key</span>
              <PasswordInput value={form.openaiKey} autoComplete="off" onChange={(v) => set("openaiKey", v)} />
            </label>
            <label className="field">
              <span>OpenAI model</span>
              <input
                className="input input-mono"
                value={form.openaiModel}
                placeholder="gpt-4o-mini"
                onChange={(e) => set("openaiModel", e.target.value)}
              />
            </label>
            <label className="field">
              <span>Anthropic API key</span>
              <PasswordInput value={form.anthropicKey} autoComplete="off" onChange={(v) => set("anthropicKey", v)} />
            </label>
            <label className="field">
              <span>Anthropic model</span>
              <input
                className="input input-mono"
                value={form.anthropicModel}
                placeholder="claude-haiku-4-5-20251001"
                onChange={(e) => set("anthropicModel", e.target.value)}
              />
            </label>
            <label className="field">
              <span>Gemini API key</span>
              <PasswordInput value={form.geminiKey} autoComplete="off" onChange={(v) => set("geminiKey", v)} />
            </label>
            <label className="field">
              <span>Gemini model</span>
              <input
                className="input input-mono"
                value={form.geminiModel}
                placeholder="gemini-2.0-flash"
                onChange={(e) => set("geminiModel", e.target.value)}
              />
            </label>
          </div>
        </section>

        <section className="panel">
          <h2 className="panel-title">Email notifications</h2>
          <p className="hint">
            {form.smtpConfigured
              ? "SMTP is configured — users with an email address receive notification mirrors."
              : "SMTP is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM in .env.local to enable email delivery. In-app notifications work regardless."}
          </p>
        </section>
      </div>
    </AppShell>
  );
}
