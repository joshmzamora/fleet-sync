import {
  AlertTriangle,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Info,
  Plus,
} from 'lucide-react'
import { currentPeriod, displayPeriod, shiftPeriod } from './domain'
import { AuthScreen } from './components/AuthScreen'
import { SharedImportPanel } from './components/SharedImportPanel'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { ToastStack } from './components/ui'
import { useFleetWorkspace } from './hooks/useFleetWorkspace'
import { blankTicketDraft, NAV, preferredReportVehicle, reportDraftFor } from './types'
import { ExportsView } from './views/ExportsView'
import { MaintenanceView } from './views/MaintenanceView'
import { OverviewView } from './views/OverviewView'
import { ReportsView } from './views/ReportsView'
import { VehiclesView } from './views/VehiclesView'
import './styles.css'

export default function FleetApp() {
  const ws = useFleetWorkspace()
  const navCurrent = NAV.find((item) => item.id === ws.view) ?? NAV[0]

  if (ws.sharedMode && ws.sharedStatus !== 'ready') {
    return <AuthScreen ws={ws} />
  }

  return (
    <div className="fleet-app" data-mode={ws.connectionMode} data-role={ws.role} data-pending={ws.sharedBusy ? 'true' : 'false'}>
      <a className="fleet-skip-link" href="#fleet-main">Skip to main content</a>
      {ws.mobileNavOpen && (
        <button
          type="button"
          className="fleet-overlay is-visible"
          onClick={() => ws.setMobileNavOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <Sidebar ws={ws} />

      <div className="fleet-workspace">
        <Topbar ws={ws} />

        <main id="fleet-main" className="fleet-main" tabIndex={-1} aria-busy={ws.sharedBusy}>
          <div className="fleet-demo-notice" role="note">
            <Info size={16} />
            {ws.sharedMode
              ? <span><strong>Shared records · authenticated local server.</strong> Signed in as {ws.sharedUser?.displayName} ({ws.sharedUser?.role}). The server enforces permissions and records changes. No university, TMA, AssetWorks/AiM or TxFS connection is configured.</span>
              : <span><strong>Browser-local Demo · roles are not access control.</strong> Sample records and workflows are fictional. This prototype does not connect to UT Dallas systems, TMA, AssetWorks/AiM or TxFS.</span>}
          </div>

          {ws.sharedMode && ws.sharedError && (
            <div className="fleet-banner fleet-banner--warning fleet-shared-error" role="alert">
              <AlertTriangle size={18} />
              <span>{ws.sharedError}</span>
              <button type="button" className="fleet-button fleet-button--small fleet-button--quiet" onClick={ws.leaveSharedRecords}>Back to Demo</button>
              <button type="button" className="fleet-button fleet-button--small fleet-button--quiet" onClick={() => ws.setSharedError('')}>Dismiss</button>
            </div>
          )}

          <div className="fleet-page" data-workspace={ws.role === 'Driver' ? 'driver' : ws.role === 'Supervisor' ? 'supervisor' : ws.role === 'Maintenance' ? 'maintenance' : 'admin'} inert={ws.sharedMode && ws.sharedBusy}>
            <SharedImportPanel ws={ws} />

            <div className="fleet-page-heading fleet-header">
              <div className="fleet-page-heading__copy">
                <span className="fleet-eyebrow">
                  {ws.sharedMode ? (ws.sharedUser?.role + (ws.sharedUser?.department ? ' · ' + ws.sharedUser.department : ' · Cross-department')) : 'DEMO ROLE · ' + ws.role}{' · '}{displayPeriod(ws.period)}
                </span>
                <h1>
                  {ws.view === 'reports' && ws.role === 'Driver' ? 'My monthly report'
                    : ws.view === 'reports' && ws.role === 'Supervisor' ? 'Department review queue'
                      : ws.view === 'maintenance' && ws.role === 'Maintenance' ? 'Maintenance handoffs'
                        : ws.view === 'overview' ? (ws.sharedMode ? 'Fleet exceptions and assignments' : 'Exceptions and reporting') : navCurrent.label}
                </h1>
                <p>
                  {ws.view === 'overview' && 'Resolve reporting, department accountability, follow-ups, and service exceptions.'}
                  {ws.view === 'reports' && ws.role === 'Driver' && 'Record your department vehicle mileage and condition, then track approval or corrections.'}
                  {ws.view === 'reports' && ws.role === 'Supervisor' && 'Review department submissions, return corrections, and track missing reports.'}
                  {ws.view === 'reports' && ws.role !== 'Driver' && ws.role !== 'Supervisor' && 'Review submitted reports, corrections and approval history.'}
                  {ws.view === 'vehicles' && 'Vehicle details, assigned departments, custodians, and service status.'}
                  {ws.view === 'maintenance' && 'Capture vehicle condition issues, copy a complete handoff into TMA or AssetWorks/AiM, and record the external work-order reference. Repairs stay in the maintenance system.'}
                  {ws.view === 'exports' && 'Reconcile three monthly periods and prepare review-only CSV worksheets.'}
                </p>
              </div>
              <div className="fleet-page-heading__actions">
                {ws.view === 'overview' && ws.canSubmit && (
                  <button
                    className="fleet-button fleet-button--primary"
                    type="button"
                    onClick={() => {
                      const vehicle = preferredReportVehicle(ws.fleetRef.current, ws.period, ws.department)
                      ws.setReportVehicleId(vehicle?.id ?? '')
                      ws.setReportDraft(reportDraftFor(ws.fleetRef.current, vehicle, ws.period))
                      ws.setReportsTab('submit')
                      ws.changePage('reports')
                    }}
                  >
                    <Plus size={16} /> New report
                  </button>
                )}
                {ws.view === 'vehicles' && ws.canManageFleet && (
                  <button className="fleet-button fleet-button--primary" type="button" onClick={() => ws.setVehicleFormOpen(true)}>
                    <Plus size={16} /> Add vehicle
                  </button>
                )}
                {ws.view === 'maintenance' && ws.canManageService && (
                  <button className="fleet-button fleet-button--primary" type="button" onClick={() => { ws.setTicketDraft(blankTicketDraft(ws.filteredVehicles[0]?.id)); ws.setTicketFormOpen(true) }}>
                    <Plus size={16} /> New handoff
                  </button>
                )}
                {ws.view === 'exports' && ws.canManageFleet && (
                  <button className="fleet-button fleet-button--primary" type="button" disabled={!ws.exportData.count || ws.sharedBusy} onClick={ws.downloadCsv}>
                    <Download size={16} /> Download monthly CSV
                  </button>
                )}
              </div>
            </div>

            <div className="fleet-filters" aria-label="Fleet scope filters">
              <div className="fleet-filter">
                <CalendarDays size={16} />
                <label htmlFor="fleet-period">Reporting month</label>
                <div className="fleet-month-controls">
                  <button type="button" aria-label="Previous month" title="Previous month" onClick={() => ws.changePeriod(shiftPeriod(ws.period, -1))}><ChevronLeft size={16} /></button>
                  <input id="fleet-period" className="fleet-input fleet-input--month" type="month" value={ws.period} max={currentPeriod()} onChange={(event) => ws.changePeriod(event.target.value)} />
                  <button type="button" aria-label="Next month" title="Next month" disabled={ws.period >= currentPeriod()} onClick={() => ws.changePeriod(shiftPeriod(ws.period, 1))}><ChevronRight size={16} /></button>
                </div>
              </div>
              <div className="fleet-filter">
                <Building2 size={16} />
                <label htmlFor="fleet-department">Department</label>
                <select
                  id="fleet-department"
                  className="fleet-select"
                  value={ws.department}
                  disabled={ws.sharedMode && ws.sharedUser?.role !== 'Fleet Admin' && ws.sharedUser?.role !== 'Maintenance'}
                  onChange={(event) => ws.setDepartment(event.target.value)}
                >
                  {(!ws.sharedMode || ws.sharedUser?.role === 'Fleet Admin' || ws.sharedUser?.role === 'Maintenance') && <option>All departments</option>}
                  {ws.departments.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>
              <span className="fleet-filter__scope">
                <Filter size={14} /> {ws.filteredVehicles.length} directory units ({ws.filteredVehicles.filter((vehicle) => vehicle.status !== 'Retired').length} expected to report)
              </span>
            </div>

            {ws.view === 'overview' && <OverviewView ws={ws} />}
            {ws.view === 'reports' && <ReportsView ws={ws} />}
            {ws.view === 'vehicles' && <VehiclesView ws={ws} />}
            {ws.view === 'maintenance' && <MaintenanceView ws={ws} />}
            {ws.view === 'exports' && ws.canManageFleet && <ExportsView ws={ws} />}
          </div>
        </main>
      </div>

      <ToastStack toasts={ws.toasts} onDismiss={ws.dismissToast} />
    </div>
  )
}
