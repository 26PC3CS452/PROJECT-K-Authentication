import type { ReactNode } from "react";
import GemstoneStage from "@/components/gemstone-stage";

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <section className="hero-stage" aria-label="PROJECT K introduction">
        <div className="architectural-grid" aria-hidden="true" />
        <div className="ambient-glow" aria-hidden="true" />
        <div className="core-flare" aria-hidden="true" />
        <GemstoneStage />

        <header className="brand-header">
          <div className="brand-lockup">
            <div className="brand-mark" aria-hidden="true">K</div>
            <div className="brand-copy">
              <div className="brand-title-row">
                <span className="brand-title">PROJECT K</span>
                <span className="version-pill">OS 4.0</span>
              </div>
              <span className="eyebrow brand-subtitle">INSTITUTIONAL INTELLIGENCE</span>
            </div>
          </div>
          <div className="core-status">
            <span className="status-dot" aria-hidden="true" />
            <span className="eyebrow">CAMPUS CORE ONLINE</span>
          </div>
        </header>

        <div className="hero-copy">
          <div className="eyebrow hero-kicker">
            <span className="kicker-line" aria-hidden="true" />
            UNIFIED ACADEMIC ARCHITECTURE
          </div>
          <h1>
            One Campus.
            <br />
            <em>Endless Possibilities.</em>
          </h1>
          <p>
            A unified academic operating system built for modern institutions—connecting
            language mastery, faculty workflows, and institutional intelligence in one
            seamless environment.
          </p>
        </div>

        <div className="figure-caption eyebrow">FIG 01. / ARCHITECTURAL CORE</div>
      </section>

      <aside className="auth-side">
        <div className="auth-ambient auth-ambient-top" aria-hidden="true" />
        <div className="auth-ambient auth-ambient-bottom" aria-hidden="true" />
        <main className="auth-card">{children}</main>
      </aside>
    </div>
  );
}
