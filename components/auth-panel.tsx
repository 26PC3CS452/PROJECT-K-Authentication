"use client";

import { useEffect, useState, type FormEvent } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";

type AuthMode = "login" | "signup" | "reset";

function pulse(kind: string) {
  window.dispatchEvent(new CustomEvent("projectk:pulse", { detail: { kind } }));
}

function AuthIcon({ name }: { name: "verified" | "lock" | "arrow" | "eye" }) {
  const paths = {
    verified: (
      <>
        <path d="M12 2.8 14.5 4l2.8-.1.9 2.7 2.2 1.7-.8 2.7.8 2.7-2.2 1.7-.9 2.7-2.8-.1-2.5 1.2-2.5-1.2-2.8.1-.9-2.7-2.2-1.7.8-2.7-.8-2.7 2.2-1.7.9-2.7 2.8.1L12 2.8Z" />
        <path d="m8.7 12.1 2.1 2.1 4.6-4.7" />
      </>
    ),
    lock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" />
      </>
    ),
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
    eye: (
      <>
        <path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function PasswordField({
  id,
  label,
  autoComplete,
  placeholder,
  value,
  onChange,
  minLength,
}: {
  id: string;
  label: string;
  autoComplete: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password-input">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          minLength={minLength}
          required
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            pulse("typing");
          }}
          onFocus={() => pulse("focus")}
        />
        <button
          className="visibility-toggle"
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => {
            setVisible((current) => !current);
            pulse("toggle");
          }}
        >
          <AuthIcon name="eye" />
        </button>
      </div>
    </div>
  );
}

export default function AuthPanel() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("authError")) {
      setFeedback({
        type: "error",
        text: "We couldn’t verify that authentication link. Request a new link and try again.",
      });
    }
  }, []);

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setFeedback(null);
    pulse("switch");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    pulse("submit");

    if (mode === "signup" && password !== confirmation) {
      setFeedback({ type: "error", text: "Your passwords don’t match. Please check and try again." });
      return;
    }

    const supabase = getSupabaseClient(rememberMe);
    if (!supabase) {
      setFeedback({
        type: "error",
        text: "Authentication is not configured. Add your Supabase URL and public anon or publishable key to the deployment environment.",
      });
      return;
    }

    setLoading(true);
    try {
      const callbackUrl = `${window.location.origin}/auth/callback`;
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setFeedback({ type: "success", text: "You’re signed in. Your campus workspace is ready." });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name.trim() },
            emailRedirectTo: `${callbackUrl}?next=/`,
          },
        });
        if (error) throw error;
        setFeedback({
          type: "success",
          text: data.session
            ? "Your account is ready. You can now access your campus workspace."
            : "Account created. Check your institutional email to confirm your account.",
        });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${callbackUrl}?next=/auth/update-password`,
        });
        if (error) throw error;
        setFeedback({
          type: "success",
          text: "If an account exists for this address, a password reset link is on its way.",
        });
      }
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Authentication failed. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }

  const isLogin = mode === "login";
  const isSignup = mode === "signup";
  const heading = isLogin ? "Sign In" : isSignup ? "Create Account" : "Reset Password";
  const description = isLogin
    ? "Access your campus workspace."
    : isSignup
      ? "Activate your unified campus workspace."
      : "We’ll send a secure reset link to your inbox.";
  const submitLabel = isLogin ? "Sign In" : isSignup ? "Create Account" : "Send Reset Link";

  return (
    <div className="card-content">
      <div className="panel-topbar">
        {mode !== "reset" ? (
          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              id="tab-login"
              type="button"
              role="tab"
              aria-selected={isLogin}
              className={isLogin ? "auth-tab active" : "auth-tab"}
              onClick={() => changeMode("login")}
            >
              Login
            </button>
            <button
              id="tab-signup"
              type="button"
              role="tab"
              aria-selected={isSignup}
              className={isSignup ? "auth-tab active" : "auth-tab"}
              onClick={() => changeMode("signup")}
            >
              Sign Up
            </button>
          </div>
        ) : (
          <button type="button" className="text-button back-button" onClick={() => changeMode("login")}>
            <span aria-hidden="true">←</span> Back to sign in
          </button>
        )}
        <div className="unified-id">
          <AuthIcon name="verified" />
          <span className="eyebrow">UNIFIED ID</span>
        </div>
      </div>

      <div className="panel-heading">
        <h2>{heading}</h2>
        <p>{description}</p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate={false}>
        {isSignup && (
          <div className="field">
            <label htmlFor="full-name">Full Name</label>
            <input
              id="full-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Dr. Aarav Sharma"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              onFocus={() => pulse("focus")}
            />
          </div>
        )}
        <div className="field">
          <label htmlFor="email">Institutional Email</label>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="name@institution.edu"
            required
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              pulse("typing");
            }}
            onFocus={() => pulse("focus")}
          />
        </div>
        {mode !== "reset" && (
          <PasswordField
            id="password"
            label="Password"
            autoComplete={isLogin ? "current-password" : "new-password"}
            placeholder={isLogin ? "Enter your password" : "Create a strong password"}
            value={password}
            onChange={setPassword}
            minLength={isSignup ? 8 : undefined}
          />
        )}
        {isSignup && (
          <PasswordField
            id="confirm-password"
            label="Confirm Password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={confirmation}
            onChange={setConfirmation}
            minLength={8}
          />
        )}
        {isLogin && (
          <div className="form-options">
            <label className="remember-option">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => {
                  setRememberMe(event.target.checked);
                  pulse("toggle");
                }}
              />
              <span>Remember Me</span>
            </label>
            <button type="button" className="text-button forgot-link" onClick={() => changeMode("reset")}>
              Forgot Password?
            </button>
          </div>
        )}

        {feedback && (
          <p className={`feedback ${feedback.type}`} role={feedback.type === "error" ? "alert" : "status"}>
            {feedback.text}
          </p>
        )}

        <button className="primary-button" type="submit" disabled={loading}>
          <span>{loading ? "Please wait…" : submitLabel}</span>
          {loading ? <span className="button-spinner" aria-hidden="true" /> : <AuthIcon name="arrow" />}
        </button>
      </form>

      {mode === "login" && (
        <div className="alternate-action">
          <span>Don’t have an institutional ID?</span>
          <button type="button" className="text-button" onClick={() => changeMode("signup")}>Create Account</button>
        </div>
      )}
      {mode === "signup" && (
        <div className="alternate-action">
          <span>Already have an institutional ID?</span>
          <button type="button" className="text-button" onClick={() => changeMode("login")}>Sign In</button>
        </div>
      )}
      {mode === "reset" && (
        <div className="alternate-action">
          <span>Remembered your password?</span>
          <button type="button" className="text-button" onClick={() => changeMode("login")}>Sign In</button>
        </div>
      )}

      <footer className="auth-footer">
        <AuthIcon name="lock" />
        <span>SSO &amp; Role-Verified Institutional Access • Encrypted Session</span>
      </footer>
    </div>
  );
}
