import { ArrowRight } from 'lucide-react'
import type { FleetWorkspace } from '../hooks/useFleetWorkspace'

export function SharedImportPanel({ ws }: { ws: FleetWorkspace }) {
  if (!ws.sharedMode || !ws.canManageFleet) return null

  return (
    <section className="fleet-shared-import" aria-label="Import browser Demo records">
      <div className="fleet-shared-import__header">
        <div>
          <strong>Shared database</strong>
          <span>{ws.fleet.vehicles.length} vehicles · {ws.fleet.reports.length} reports · {ws.fleet.tickets.length} maintenance handoffs</span>
        </div>
        <button
          type="button"
          className="fleet-button fleet-button--small fleet-button--quiet"
          aria-expanded={ws.importPanelOpen}
          onClick={() => {
            ws.setImportPanelOpen((open) => !open)
            ws.setImportPreview(null)
            ws.setImportConfirmed(false)
          }}
        >
          {ws.importPanelOpen ? 'Close import' : 'Import browser Demo data'}
        </button>
      </div>
      {ws.importPanelOpen && (
        <div className="fleet-shared-import__body">
          <h2>Optional one-time import to an empty shared database</h2>
          <p>Copy a snapshot of this browser's separate Demo records into shared storage. Nothing is copied automatically. Import never merges or overwrites an existing shared fleet, and it does not submit data to TxFS.</p>
          <p className="fleet-text-muted">
            Available Demo snapshot: {ws.demoSnapshotRef.current.vehicles.length} vehicles · {ws.demoSnapshotRef.current.reports.length} reports · {ws.demoSnapshotRef.current.tickets.length} maintenance handoffs.
          </p>
          {!ws.importPreview && (
            <button type="button" className="fleet-button fleet-button--quiet" disabled={ws.sharedBusy} onClick={ws.previewDemoImport}>
              Preview import with server <ArrowRight size={16} />
            </button>
          )}
          {ws.importPreview && (
            <div className="fleet-shared-import__preview">
              <strong>{ws.importPreview.allowed ? 'Server preview: eligible for one-time import' : 'Server preview: import blocked'}</strong>
              <p>{ws.importPreview.reason}</p>
              <div className="fleet-shared-import__counts">
                <span>{ws.importPreview.counts.vehicles} vehicles</span>
                <span>{ws.importPreview.counts.reports} reports</span>
                <span>{ws.importPreview.counts.tickets} maintenance handoffs</span>
                <span>{ws.importPreview.counts.followUps} follow-ups</span>
              </div>
              {ws.importPreview.allowed && (
                <>
                  <label className="fleet-checkbox-field fleet-shared-import__confirm">
                    <input type="checkbox" checked={ws.importConfirmed} onChange={(event) => ws.setImportConfirmed(event.target.checked)} />
                    I understand this copies my browser Demo snapshot into the empty shared database and makes it visible to signed-in users.
                  </label>
                  <button className="fleet-button fleet-button--primary" type="button" disabled={!ws.importConfirmed || ws.sharedBusy} onClick={ws.importDemoData}>
                    Confirm import to shared records
                  </button>
                </>
              )}
              <button className="fleet-button fleet-button--quiet" type="button" disabled={ws.sharedBusy} onClick={() => { ws.setImportPreview(null); ws.setImportConfirmed(false) }}>
                Preview again
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
