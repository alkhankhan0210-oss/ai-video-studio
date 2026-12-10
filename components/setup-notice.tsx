export function SetupNotice() {
  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="tally" aria-hidden="true" />
          AI Video Studio
        </div>
      </header>
      <main className="auth">
        <div className="auth-card">
          <h1>Studio is offline.</h1>
          <p className="notice">
            Supabase is not configured for this environment. Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (and <code>RUNWAY_API_KEY</code> for rendering) to the
            Development environment, then reload.
          </p>
        </div>
      </main>
    </div>
  );
}
