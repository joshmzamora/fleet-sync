import { AlertTriangle, ArrowLeft, ArrowRight, Clock3, ShieldCheck, Truck } from 'lucide-react'
import { Field } from './ui'
import type { FleetWorkspace } from '../hooks/useFleetWorkspace'

export function AuthScreen({ ws }: { ws: FleetWorkspace }) {
  return (
    <div className="fleet-app fleet-app--auth" data-mode="shared" data-role={ws.role}>
      <main className="fleet-auth-layout" id="fleet-main">
        <div className="fleet-auth-panel">
          <div className="fleet-auth-heading">
            <span className="fleet-brand-mark"><Truck size={22} /></span>
            <span>
              <strong>FleetSync</strong>
              <small>SHARED RECORDS · LOCAL WORKSPACE</small>
            </span>
          </div>
          <div className="fleet-auth-intro">
            <span className="fleet-auth-badge"><ShieldCheck size={14} /> Role-scoped local session</span>
            <h1>
              {ws.sharedStatus === 'checking'
                ? 'Connecting to shared records'
                : ws.sharedStatus === 'error'
                  ? 'Shared records unavailable'
                  : 'Sign in to shared records'}
            </h1>
            <p className="fleet-text-muted">
              Shared records use a local SQLite server with authenticated users, department scoping, and server-verified permissions. Browser-local Demo data is never uploaded automatically.
            </p>
          </div>
          {ws.sharedError && (
            <div className="fleet-banner fleet-banner--warning" role="alert">
              <AlertTriangle size={18} />
              <span>{ws.sharedError}</span>
            </div>
          )}
          {ws.sharedStatus === 'checking' && (
            <p className="fleet-auth-loading" role="status">
              <Clock3 size={18} /> Checking local server and session…
            </p>
          )}
          {ws.sharedStatus === 'login' && (
            <form className="fleet-form fleet-auth-form" onSubmit={ws.loginToShared} aria-label="Shared records login">
              <Field htmlFor="fleet-shared-username" label="Username">
                <input
                  id="fleet-shared-username"
                  className="fleet-input"
                  autoComplete="username"
                  placeholder="e.g. fleet-admin"
                  value={ws.sharedUsername}
                  onChange={(event) => ws.setSharedUsername(event.target.value)}
                  required
                  maxLength={100}
                  disabled={ws.sharedBusy}
                />
              </Field>
              <Field htmlFor="fleet-shared-password" label="Password">
                <input
                  id="fleet-shared-password"
                  className="fleet-input"
                  type="password"
                  autoComplete="current-password"
                  value={ws.sharedPassword}
                  onChange={(event) => ws.setSharedPassword(event.target.value)}
                  required
                  disabled={ws.sharedBusy}
                />
              </Field>
              <button type="submit" className="fleet-button fleet-button--primary" disabled={ws.sharedBusy || !ws.sharedUsername.trim() || !ws.sharedPassword}>
                {ws.sharedBusy ? 'Signing in…' : 'Sign in'} <ArrowRight size={16} />
              </button>
              <p className="fleet-text-muted">Local development accounts only — not university SSO credentials.</p>
            </form>
          )}
          <div className="fleet-auth-actions">
            {ws.sharedStatus === 'error' && (
              <button className="fleet-button fleet-button--primary" type="button" disabled={ws.sharedBusy} onClick={ws.openSharedRecords}>
                Retry shared connection
              </button>
            )}
            <button className="fleet-button fleet-button--quiet" type="button" disabled={ws.sharedBusy} onClick={ws.leaveSharedRecords}>
              <ArrowLeft size={16} /> Back to browser Demo
            </button>
          </div>
        </div>
        <p className="fleet-auth-footnote">
          Loopback-only local server. Neither workspace connects to institutional ERP, TMA, AssetWorks/AiM, or TxFS.
        </p>
      </main>
    </div>
  )
}
