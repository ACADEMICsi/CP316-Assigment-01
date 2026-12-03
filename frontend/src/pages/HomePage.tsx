import { useEffect, useState } from 'react';
import { BackendHealth, getBackendHealth } from '../api/health';

export function HomePage() {
  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    getBackendHealth()
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to reach backend API');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="page">
      <header className="page-header">
        <p className="eyebrow">SDSS · Sprint 0 Workspace</p>
        <h1>Secure Document Submission System</h1>
        <p className="subtitle">
          Malware-scanned document intake, text extraction, OCR fallback, and audit tracking.
        </p>
      </header>

      <section className="card" aria-live="polite">
        <h2>Backend Connectivity</h2>
        {loading && <p className="status status-muted">Checking backend API at localhost:8080...</p>}
        {!loading && error && (
          <p className="status status-error">Backend unreachable: {error}</p>
        )}
        {!loading && health && (
          <dl className="meta-grid">
            <div>
              <dt>Status</dt>
              <dd className="status status-ok">{health.status}</dd>
            </div>
            <div>
              <dt>Service</dt>
              <dd>{health.service}</dd>
            </div>
            <div>
              <dt>Checked At</dt>
              <dd>{new Date(health.timestamp).toLocaleString()}</dd>
            </div>
          </dl>
        )}
      </section>
    </main>
  );
}
