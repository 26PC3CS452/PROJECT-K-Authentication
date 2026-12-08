"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function PasswordUpdateForm() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    if (password !== confirmation) {
      setFeedback({ type: "error", text: "Your passwords don’t match. Please check and try again." });
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setFeedback({ type: "error", text: "Authentication is not configured for this deployment." });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setFeedback({ type: "success", text: "Your password has been updated. You can now sign in." });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "We couldn’t update your password. Request a new reset link.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card-content">
      <div className="panel-topbar">
        <Link href="/" className="text-button back-button">← Back to sign in</Link>
        <div className="unified-id"><span className="eyebrow">UNIFIED ID</span></div>
      </div>
      <div className="panel-heading">
        <h2>Choose a New Password</h2>
        <p>Set a new password for your campus workspace.</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="new-password">New Password</label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="confirm-new-password">Confirm New Password</label>
          <input
            id="confirm-new-password"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            minLength={8}
            required
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </div>
        {feedback && (
          <p className={`feedback ${feedback.type}`} role={feedback.type === "error" ? "alert" : "status"}>
            {feedback.text}
          </p>
        )}
        <button className="primary-button" type="submit" disabled={loading || feedback?.type === "success"}>
          <span>{loading ? "Updating…" : feedback?.type === "success" ? "Password Updated" : "Update Password"}</span>
          {!loading && <span aria-hidden="true">→</span>}
          {loading && <span className="button-spinner" aria-hidden="true" />}
        </button>
      </form>
      <footer className="auth-footer">
        <span>Reset links are time-limited and can only be used once.</span>
      </footer>
    </div>
  );
}
