import { Database, RotateCcw, Truck, X } from 'lucide-react'
import type { FleetWorkspace } from '../hooks/useFleetWorkspace'

export function Sidebar({ ws }: { ws: FleetWorkspace }) {
  return (
    <aside className={'fleet-sidebar ' + (ws.mobileNavOpen ? 'is-open' : '')} aria-label="FleetSync navigation">
      <div className="fleet-brand">
        <span className="fleet-brand-mark fleet-brand__mark"><Truck size={21} /></span>
        <span className="fleet-brand-copy fleet-brand__copy">
          <strong>FleetSync</strong>
          <small>FLEET OPERATIONS</small>
        </span>
        {ws.mobileNavOpen && (
          <button type="button" className="fleet-icon-button fleet-sidebar__close" aria-label="Close navigation" onClick={() => ws.setMobileNavOpen(false)}>
            <X size={19} />
          </button>
        )}
      </div>

      <div className="fleet-sidebar__body">
        <div className="fleet-nav-label fleet-nav__eyebrow">WORKSPACES</div>
        <nav className="fleet-nav" aria-label="Main navigation">
          {ws.navItems.map((item) => {
            const Icon = item.icon
            const badge =
              item.id === 'reports' && ws.metrics.pending > 0
                ? ws.metrics.pending
                : item.id === 'overview' && ws.exceptions.length > 0
                  ? ws.exceptions.length
                  : item.id === 'maintenance' && ws.metrics.tickets > 0
                    ? ws.metrics.tickets
                    : null
            return (
              <button
                type="button"
                disabled={ws.sharedBusy}
                key={item.id}
                className={'fleet-nav__item ' + (ws.view === item.id ? 'is-active' : '')}
                aria-current={ws.view === item.id ? 'page' : undefined}
                onClick={() => ws.changePage(item.id)}
              >
                <Icon size={18} strokeWidth={1.85} />
                <span>{item.label}</span>
                {badge !== null && <span className="fleet-nav__count">{badge}</span>}
              </button>
            )
          })}
        </nav>

        <div className="fleet-sidebar__fleet-pulse">
          <div className="fleet-sidebar__pulse-head">
            <span>Fleet readiness</span>
            <strong>{ws.metrics.vehicles ? Math.round((100 * ws.metrics.approved) / ws.metrics.vehicles) : 100}%</strong>
          </div>
          <div className="fleet-sidebar__pulse-bar">
            <span style={{ width: (ws.metrics.vehicles ? Math.round((100 * ws.metrics.approved) / ws.metrics.vehicles) : 100) + '%' }} />
          </div>
          <small>{ws.metrics.approved} of {ws.metrics.vehicles} approved · {ws.metrics.serviceHolds} on hold</small>
        </div>
      </div>

      <div className="fleet-sidebar__footer">
        <div className="fleet-sidebar__demo">
          <span className={'fleet-sidebar__status-dot ' + (ws.sharedMode ? 'is-shared' : 'is-demo')} />
          <strong>{ws.sharedMode ? 'Shared records' : 'Browser Demo'}</strong>
        </div>
        <p>
          {ws.sharedMode
            ? 'Authenticated local SQLite server. Changes sync across signed-in sessions.'
            : 'Fictional fleet data stored in this browser until imported.'}
        </p>
        {ws.sharedMode ? (
          <div className="fleet-sidebar__session-actions">
            <small>{ws.sharedUser?.displayName} · {ws.sharedUser?.role}</small>
            <button type="button" className="fleet-sidebar__reset" disabled={ws.sharedBusy} onClick={ws.logoutFromShared}>Log out</button>
            <button type="button" className="fleet-sidebar__reset" disabled={ws.sharedBusy} onClick={ws.leaveSharedRecords}>Back to Demo</button>
          </div>
        ) : (
          <div className="fleet-sidebar__session-actions">
            <button type="button" className="fleet-sidebar__reset" onClick={ws.openSharedRecords}><Database size={14} /> Open Shared records</button>
            <button type="button" className="fleet-sidebar__reset" onClick={ws.resetDemo}><RotateCcw size={14} /> Reset demo data</button>
          </div>
        )}
        <span className="fleet-sidebar__version">TxFS staging · vendor-neutral</span>
      </div>
    </aside>
  )
}
