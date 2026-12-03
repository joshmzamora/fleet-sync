import {
  CarFront,
  Check,
  ChevronRight,
  FileText,
  History,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Truck,
  Wrench,
  X,
} from 'lucide-react'
import {
  activeReportFor,
  displayPeriod,
  getReportHistory,
  isActiveMaintenanceHandoff,
  VEHICLE_KINDS,
} from '../domain'
import type { VehicleKind, VehicleStatus } from '../domain'
import {
  Empty,
  Field,
  FleetCard,
  MetaLine,
  SectionTitle,
  Tone,
} from '../components/ui'
import type { FleetWorkspace } from '../hooks/useFleetWorkspace'
import { whole } from '../types'

export function VehiclesView({ ws }: { ws: FleetWorkspace }) {
  const matches = ws.filteredVehicles.filter((vehicle) =>
    [vehicle.unit, vehicle.make, vehicle.model, vehicle.plate, vehicle.custodian, vehicle.department]
      .some((field) => field.toLowerCase().includes(ws.vehicleSearch.trim().toLowerCase())),
  )

  return (
    <>
      {ws.vehicleFormOpen && (
        <FleetCard className="fleet-create-card">
          <SectionTitle
            eyebrow="DIRECTORY MANAGEMENT"
            title="Add a vehicle or campus asset"
            description={ws.sharedMode ? 'Adds a server-stored vehicle record. No official campus asset register is connected.' : "Adds a fictional record to this browser's Demo fleet."}
            action={
              <button type="button" className="fleet-icon-button" aria-label="Close new vehicle form" onClick={() => ws.setVehicleFormOpen(false)}>
                <X size={19} />
              </button>
            }
          />
          <form className="fleet-form" onSubmit={ws.handleAddVehicle}>
            <div className="fleet-form-grid fleet-form-grid--wide">
              <Field htmlFor="fleet-new-unit" label="Unit ID">
                <input className="fleet-input" id="fleet-new-unit" value={ws.vehicleDraft.unit} maxLength={40} required placeholder="DEMO-1001" onChange={(event) => ws.setVehicleDraft((draft) => ({ ...draft, unit: event.target.value }))} />
              </Field>
              <Field htmlFor="fleet-new-department" label="Department">
                <select className="fleet-select" id="fleet-new-department" value={ws.vehicleDraft.department} onChange={(event) => ws.setVehicleDraft((draft) => ({ ...draft, department: event.target.value }))}>
                  {ws.departments.map((item) => <option key={item}>{item}</option>)}
                </select>
              </Field>
              <Field htmlFor="fleet-new-year" label="Model year">
                <input className="fleet-input" id="fleet-new-year" type="number" min="1990" max={new Date().getFullYear() + 1} step="1" value={ws.vehicleDraft.year} onChange={(event) => ws.setVehicleDraft((draft) => ({ ...draft, year: event.target.value }))} required />
              </Field>
              <Field htmlFor="fleet-new-make" label="Make">
                <input className="fleet-input" id="fleet-new-make" maxLength={80} value={ws.vehicleDraft.make} onChange={(event) => ws.setVehicleDraft((draft) => ({ ...draft, make: event.target.value }))} required />
              </Field>
              <Field htmlFor="fleet-new-model" label="Model">
                <input className="fleet-input" id="fleet-new-model" maxLength={80} value={ws.vehicleDraft.model} onChange={(event) => ws.setVehicleDraft((draft) => ({ ...draft, model: event.target.value }))} required />
              </Field>
              <Field htmlFor="fleet-new-kind" label="Vehicle type">
                <select className="fleet-select" id="fleet-new-kind" value={ws.vehicleDraft.kind} onChange={(event) => ws.setVehicleDraft((draft) => ({ ...draft, kind: event.target.value as VehicleKind }))}>
                  {VEHICLE_KINDS.map((kind) => <option key={kind}>{kind}</option>)}
                </select>
              </Field>
              <Field htmlFor="fleet-new-plate" label="License plate / asset tag">
                <input className="fleet-input" id="fleet-new-plate" maxLength={30} value={ws.vehicleDraft.plate} onChange={(event) => ws.setVehicleDraft((draft) => ({ ...draft, plate: event.target.value }))} required />
              </Field>
              <Field htmlFor="fleet-new-odometer" label="Current odometer">
                <input className="fleet-input" id="fleet-new-odometer" type="number" min="0" step="1" value={ws.vehicleDraft.odometer} onChange={(event) => ws.setVehicleDraft((draft) => ({ ...draft, odometer: event.target.value }))} required />
              </Field>
              <Field htmlFor="fleet-new-custodian" label="Assigned custodian">
                <input className="fleet-input" id="fleet-new-custodian" maxLength={80} value={ws.vehicleDraft.custodian} onChange={(event) => ws.setVehicleDraft((draft) => ({ ...draft, custodian: event.target.value }))} required />
              </Field>
              <label className="fleet-checkbox-field">
                <input type="checkbox" checked={ws.vehicleDraft.licensed} onChange={(event) => ws.setVehicleDraft((draft) => ({ ...draft, licensed: event.target.checked }))} />
                <span>State licensed vehicle</span>
              </label>
            </div>
            <div className="fleet-form-actions fleet-form__actions">
              <button className="fleet-button fleet-button--primary" type="submit"><Plus size={17} /> Add vehicle</button>
              <button className="fleet-button fleet-button--quiet" type="button" onClick={() => ws.setVehicleFormOpen(false)}>Cancel</button>
            </div>
          </form>
        </FleetCard>
      )}

      <div className="fleet-grid fleet-vehicles-layout">
        <FleetCard className="fleet-vehicle-list-card">
          <SectionTitle eyebrow="FLEET DIRECTORY" title="Vehicle inventory" action={<Tone tone="muted">{ws.filteredVehicles.length} units</Tone>} />
          <div className="fleet-search">
            <Search size={17} />
            <label className="fleet-sr-only" htmlFor="fleet-vehicle-search">Search units, makes, plates, or custodians</label>
            <input id="fleet-vehicle-search" className="fleet-input" type="search" placeholder="Search vehicles, plates, people..." value={ws.vehicleSearch} onChange={(event) => ws.setVehicleSearch(event.target.value)} />
            {ws.vehicleSearch && (
              <button type="button" aria-label="Clear vehicle search" onClick={() => ws.setVehicleSearch('')}>
                <X size={16} />
              </button>
            )}
          </div>
          <div className="fleet-vehicle-list">
            {matches.map((vehicle) => {
              const report = activeReportFor(ws.fleet, vehicle.id, ws.period)
              return (
                <button
                  type="button"
                  key={vehicle.id}
                  className={'fleet-vehicle-row ' + (ws.selectedVehicleId === vehicle.id ? 'is-active' : '')}
                  onClick={() => { ws.setSelectedVehicleId(vehicle.id); ws.setVehicleStatusDraft(vehicle.status); ws.setVehicleEditId(null) }}
                  aria-pressed={ws.selectedVehicleId === vehicle.id}
                >
                  <span className="fleet-vehicle-row__icon"><CarFront size={20} /></span>
                  <span className="fleet-vehicle-row__copy">
                    <strong className="fleet-mono">{vehicle.unit}</strong>
                    <small>{vehicle.year} {vehicle.make} {vehicle.model}</small>
                    <small>{vehicle.department} · <span className="fleet-mono">{vehicle.plate}</span></small>
                  </span>
                  <span className="fleet-vehicle-row__status">
                    <Tone tone={report?.status.toLowerCase() ?? 'muted'}>{report?.status ?? 'Missing'}</Tone>
                    <ChevronRight size={16} />
                  </span>
                </button>
              )
            })}
          </div>
          {!ws.filteredVehicles.length && <Empty icon={Truck} title="No vehicles in this scope" description="Select another department or add a vehicle." />}
          {ws.filteredVehicles.length > 0 && !matches.length && <Empty icon={Search} title="No matching vehicles" description="Try another search or clear the search field." />}
        </FleetCard>

        <FleetCard id="fleet-vehicle-detail" className="fleet-vehicle-detail">
          {ws.selectedVehicle && ws.filteredIds.has(ws.selectedVehicle.id) ? (
            <>
              <div className="fleet-vehicle-detail__hero">
                <div className="fleet-vehicle-detail__hero-left">
                  <span className="fleet-vehicle-detail__icon"><Truck size={28} strokeWidth={1.6} /></span>
                  <div>
                    <span className="fleet-eyebrow">UNIT PROFILE</span>
                    <h2 className="fleet-mono">{ws.selectedVehicle.unit}</h2>
                    <p className="fleet-vehicle-detail__subtitle">{ws.selectedVehicle.year} {ws.selectedVehicle.make} {ws.selectedVehicle.model} · {ws.selectedVehicle.kind}</p>
                  </div>
                </div>
                <Tone tone={ws.selectedVehicle.status === 'Active' ? 'approved' : ws.selectedVehicle.status === 'Retired' ? 'muted' : 'medium'}>
                  {ws.selectedVehicle.status}
                </Tone>
              </div>

              <div className="fleet-vehicle-detail__meta">
                <MetaLine label="Department" value={ws.selectedVehicle.department} />
                <MetaLine label="Custodian" value={ws.selectedVehicle.custodian} />
                <MetaLine label="License / asset tag" value={<span className="fleet-mono">{ws.selectedVehicle.plate}</span>} />
                <MetaLine label="Licensed" value={ws.selectedVehicle.licensed ? 'Yes' : 'No · campus asset'} />
                <MetaLine label="Odometer" value={<span className="fleet-mono">{whole(ws.selectedVehicle.odometer)} mi</span>} />
                {ws.selectedVehicle.notes && <MetaLine label="Unit notes" value={ws.selectedVehicle.notes} />}
                <MetaLine
                  label={displayPeriod(ws.period) + ' report'}
                  value={activeReportFor(ws.fleet, ws.selectedVehicle.id, ws.period)
                    ? <Tone tone={activeReportFor(ws.fleet, ws.selectedVehicle.id, ws.period)!.status.toLowerCase()}>{activeReportFor(ws.fleet, ws.selectedVehicle.id, ws.period)!.status}</Tone>
                    : <Tone tone="muted">Missing</Tone>}
                />
                <MetaLine label="Maintenance handoffs" value={ws.fleet.tickets.filter((ticket) => ticket.vehicleId === ws.selectedVehicle!.id && isActiveMaintenanceHandoff(ticket)).length + ' open'} />
              </div>

              <div className="fleet-vehicle-detail__actions">
                {ws.canSubmit && (
                  <button type="button" className="fleet-button fleet-button--primary" onClick={() => ws.openReport(ws.selectedVehicle!.id)}>
                    <FileText size={16} /> Monthly report
                  </button>
                )}
                {ws.canManageService && (
                  <button type="button" className="fleet-button fleet-button--quiet" onClick={() => ws.openTicket(undefined, ws.selectedVehicle!.id)}>
                    <Wrench size={16} /> Report condition
                  </button>
                )}
                {ws.canManageFleet && (
                  <button type="button" className="fleet-button fleet-button--quiet" onClick={() => ws.vehicleEditId === ws.selectedVehicle!.id ? ws.setVehicleEditId(null) : ws.beginVehicleEdit(ws.selectedVehicle!)} aria-expanded={ws.vehicleEditId === ws.selectedVehicle.id}>
                    <Pencil size={16} /> Edit vehicle
                  </button>
                )}
              </div>

              <section className="fleet-vehicle-report-history" aria-label={'Monthly report versions for ' + ws.selectedVehicle.unit}>
                <div className="fleet-profile-form__heading">
                  <h3>Monthly report versions</h3>
                  <span className="fleet-text-muted">Latest six months</span>
                </div>
                {ws.fleet.reports.some((report) => report.vehicleId === ws.selectedVehicle!.id) ? (
                  <div className="fleet-table-wrap">
                    <table className="fleet-table">
                      <thead>
                        <tr>
                          <th scope="col">Month</th>
                          <th scope="col">Status</th>
                          <th scope="col">Revision</th>
                          <th scope="col">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ws.fleet.reports
                          .filter((report) => report.vehicleId === ws.selectedVehicle!.id)
                          .sort((a, b) => b.period.localeCompare(a.period))
                          .slice(0, 6)
                          .map((report) => (
                            <tr key={report.id}>
                              <td>{displayPeriod(report.period)}</td>
                              <td><Tone tone={report.status.toLowerCase()}>{report.status}</Tone></td>
                              <td><span className="fleet-mono">v{report.revision}</span><small className="fleet-table__meta">{getReportHistory(ws.fleet, report.id).length} events</small></td>
                              <td>
                                <button type="button" className="fleet-button fleet-button--quiet fleet-button--small" onClick={() => ws.openReportHistory(report.id)}>
                                  <History size={14} /> Open ledger
                                </button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="fleet-text-muted">No monthly reports have been recorded for this vehicle.</p>}
              </section>

              {ws.vehicleEditId === ws.selectedVehicle.id && ws.canManageFleet && (
                <form className="fleet-form fleet-vehicle-edit-form" onSubmit={ws.handleVehicleEdit}>
                  <div className="fleet-profile-form__heading">
                    <h3>Edit {ws.selectedVehicle.unit} details</h3>
                    <button type="button" className="fleet-icon-button" aria-label="Cancel vehicle edit" onClick={() => ws.setVehicleEditId(null)}>
                      <X size={18} />
                    </button>
                  </div>
                  <div className="fleet-form-grid fleet-form-grid--wide">
                    <Field htmlFor="fleet-edit-unit" label="Unit ID">
                      <input id="fleet-edit-unit" className="fleet-input" value={ws.vehicleEditDraft.unit} minLength={3} maxLength={40} required onChange={(event) => ws.setVehicleEditDraft((draft) => ({ ...draft, unit: event.target.value }))} />
                    </Field>
                    <Field htmlFor="fleet-edit-department" label="Department">
                      <select id="fleet-edit-department" className="fleet-select" value={ws.vehicleEditDraft.department} onChange={(event) => ws.setVehicleEditDraft((draft) => ({ ...draft, department: event.target.value }))}>
                        {ws.departments.map((item) => <option key={item}>{item}</option>)}
                      </select>
                    </Field>
                    <Field htmlFor="fleet-edit-year" label="Year">
                      <input id="fleet-edit-year" className="fleet-input" type="number" min={1990} max={new Date().getFullYear() + 1} step={1} value={ws.vehicleEditDraft.year} required onChange={(event) => ws.setVehicleEditDraft((draft) => ({ ...draft, year: event.target.value }))} />
                    </Field>
                    <Field htmlFor="fleet-edit-make" label="Make">
                      <input id="fleet-edit-make" className="fleet-input" maxLength={80} value={ws.vehicleEditDraft.make} required onChange={(event) => ws.setVehicleEditDraft((draft) => ({ ...draft, make: event.target.value }))} />
                    </Field>
                    <Field htmlFor="fleet-edit-model" label="Model">
                      <input id="fleet-edit-model" className="fleet-input" maxLength={80} value={ws.vehicleEditDraft.model} required onChange={(event) => ws.setVehicleEditDraft((draft) => ({ ...draft, model: event.target.value }))} />
                    </Field>
                    <Field htmlFor="fleet-edit-kind" label="Vehicle type">
                      <select id="fleet-edit-kind" className="fleet-select" value={ws.vehicleEditDraft.kind} onChange={(event) => ws.setVehicleEditDraft((draft) => ({ ...draft, kind: event.target.value as VehicleKind }))}>
                        {VEHICLE_KINDS.map((kind) => <option key={kind}>{kind}</option>)}
                      </select>
                    </Field>
                    <Field htmlFor="fleet-edit-plate" label="Plate / asset tag">
                      <input id="fleet-edit-plate" className="fleet-input" maxLength={30} value={ws.vehicleEditDraft.plate} required onChange={(event) => ws.setVehicleEditDraft((draft) => ({ ...draft, plate: event.target.value }))} />
                    </Field>
                    <Field htmlFor="fleet-edit-odometer" label="Recorded odometer">
                      <input id="fleet-edit-odometer" className="fleet-input" type="number" min={0} step={1} value={ws.vehicleEditDraft.odometer} required onChange={(event) => ws.setVehicleEditDraft((draft) => ({ ...draft, odometer: event.target.value }))} />
                    </Field>
                    <Field htmlFor="fleet-edit-custodian" label="Custodian">
                      <input id="fleet-edit-custodian" className="fleet-input" maxLength={80} value={ws.vehicleEditDraft.custodian} required onChange={(event) => ws.setVehicleEditDraft((draft) => ({ ...draft, custodian: event.target.value }))} />
                    </Field>
                    <label className="fleet-checkbox-field">
                      <input type="checkbox" checked={ws.vehicleEditDraft.licensed} onChange={(event) => ws.setVehicleEditDraft((draft) => ({ ...draft, licensed: event.target.checked }))} />
                      <span>Licensed vehicle (eligible for state reporting review)</span>
                    </label>
                    <Field htmlFor="fleet-edit-notes" label="Unit notes" className="fleet-field--full">
                      <textarea id="fleet-edit-notes" className="fleet-textarea" maxLength={600} rows={3} value={ws.vehicleEditDraft.notes} onChange={(event) => ws.setVehicleEditDraft((draft) => ({ ...draft, notes: event.target.value }))} placeholder="Record use restrictions, handoff guidance or other internal notes" />
                    </Field>
                  </div>
                  <div className="fleet-form-actions">
                    <button type="submit" className="fleet-button fleet-button--primary"><Check size={16} /> Save vehicle details</button>
                    <button type="button" className="fleet-button fleet-button--quiet" onClick={() => ws.setVehicleEditId(null)}>Cancel</button>
                  </div>
                </form>
              )}

              {ws.canManageFleet && (
                <section className="fleet-vehicle-status-actions" aria-label="Vehicle service status">
                  <h3>Availability & service hold</h3>
                  <p className="fleet-text-muted">Status changes are logged in the local audit. Releasing a vehicle is a manual administrative action, separate from resolving repair tickets.</p>
                  {ws.selectedVehicle.status === 'In maintenance' && (
                    <div className="fleet-banner fleet-banner--warning">
                      <ShieldAlert size={18} />
                      <span>This unit is held out of service. Resolve high-priority issues before marking it active. Complete real-world safety release procedures outside FleetSync.</span>
                    </div>
                  )}
                  <Field htmlFor="fleet-vehicle-status" label="New status">
                    <select id="fleet-vehicle-status" className="fleet-select" value={ws.vehicleStatusDraft} onChange={(event) => ws.setVehicleStatusDraft(event.target.value as VehicleStatus)}>
                      {(['Active', 'In maintenance', 'Retired'] as VehicleStatus[]).map((status) => <option key={status}>{status}</option>)}
                    </select>
                  </Field>
                  {ws.vehicleStatusDraft !== ws.selectedVehicle.status && (
                    <>
                      <Field htmlFor="fleet-vehicle-status-note" label="Reason for status change (required)">
                        <textarea id="fleet-vehicle-status-note" className="fleet-textarea" minLength={5} maxLength={400} required rows={2} value={ws.vehicleStatusNote} placeholder="Record the hold, release review, or retirement reason" onChange={(event) => ws.setVehicleStatusNote(event.target.value)} />
                      </Field>
                      <button type="button" className="fleet-button fleet-button--primary" disabled={ws.vehicleStatusNote.trim().length < 5} onClick={() => ws.handleVehicleStatus(ws.selectedVehicle!)}>
                        <Check size={16} /> Save vehicle status
                      </button>
                    </>
                  )}
                </section>
              )}
            </>
          ) : <Empty icon={Truck} title="Select a vehicle" description="Choose a unit from the directory to inspect its profile." />}
        </FleetCard>
      </div>
    </>
  )
}
