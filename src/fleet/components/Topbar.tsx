import { ChevronDown, ChevronRight, Database, Menu, RotateCcw, UserRound } from 'lucide-react'
import { ROLES } from '../domain'
import type { Role } from '../domain'
import { NAV } from '../types'
import type { FleetWorkspace } from '../hooks/useFleetWorkspace'

export function Topbar({ ws }: { ws: FleetWorkspace }) {
  const navCurrent = NAV.find((item) => item.id === ws.view) ?? NAV[0]

  return (
    <header className="fleet-topbar">
      <div className="fleet-topbar-left fleet-topbar__left">
        <button
          type="button"
          className="fleet-mobile-menu fleet-menu-button"
          aria-label="Open navigation"
          aria-expanded={ws.mobileNavOpen}
          onClick={() => ws.setMobileNavOpen(true)}
        >
          <Menu size={20} />
        </button>
        <span className="fleet-breadcrumbs fleet-topbar__breadcrumb">
          <span>FleetSync</span>
          <ChevronRight size={14} />
          <strong>{navCurrent.label}</strong>
        </span>
      </div>

      <div className="fleet-topbar-right fleet-topbar__right">
        {ws.sharedMode ? (
          <div className="fleet-shared-identity" title={ws.sharedUser?.department ?? 'All departments'}>
            <span className="fleet-workspace-badge">Shared records</span>
            <UserRound size={15} />
            <span className="fleet-shared-identity__text">
              <strong>{ws.sharedUser?.displayName}</strong>
              <small>{ws.sharedUser?.role}{ws.sharedUser?.department ? ' · ' + ws.sharedUser.department : ''}</small>
            </span>
            <button className="fleet-button fleet-button--small fleet-button--quiet" type="button" disabled={ws.sharedBusy} onClick={ws.refreshSharedRecords}>
              <RotateCcw size={14} /> Refresh
            </button>
            <button className="fleet-button fleet-button--small fleet-button--quiet" type="button" disabled={ws.sharedBusy} onClick={ws.logoutFromShared}>
              Log out
            </button>
            <button className="fleet-button fleet-button--small fleet-button--quiet" type="button" disabled={ws.sharedBusy} onClick={ws.leaveSharedRecords}>
              Demo
            </button>
          </div>
        ) : (
          <>
            <button className="fleet-button fleet-button--small fleet-button--quiet fleet-shared-open" type="button" onClick={ws.openSharedRecords}>
              <Database size={14} /> Shared records
            </button>
            <div className="fleet-role-switch">
              <UserRound size={15} />
              <label className="fleet-sr-only" htmlFor="fleet-role">Switch demo role</label>
              <select id="fleet-role" value={ws.role} onChange={(event) => ws.changeRole(event.target.value as Role)}>
                {ROLES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </div>
          </>
        )}
      </div>
    </header>
  )
}
