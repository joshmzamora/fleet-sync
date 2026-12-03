import type { ReactNode } from 'react'
import { AlertCircle, CheckCircle2, ClipboardList, Info, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReportHistoryEntry, TicketHistoryEntry, Vehicle } from '../domain'
import { timestamp, whole } from '../types'
import type { Toast } from '../types'

export function Tone({
  children,
  tone,
  icon,
}: {
  children: ReactNode
  tone?: string
  icon?: ReactNode
}) {
  return <span className={'fleet-chip fleet-chip--' + (tone ?? String(children).toLowerCase().replace(/\s+/g, '-'))}>{icon}{children}</span>
}

export function Empty({
  icon: Icon = ClipboardList,
  title,
  description,
  action,
}: {
  icon?: LucideIcon
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="fleet-empty" role="status">
      <span className="fleet-empty__icon"><Icon size={25} strokeWidth={1.65} /></span>
      <strong>{title}</strong>
      <p>{description}</p>
      {action}
    </div>
  )
}

export function SectionTitle({
  eyebrow,
  title,
  action,
  description,
}: {
  eyebrow?: string
  title: string
  action?: ReactNode
  description?: string
}) {
  return (
    <div className="fleet-section-title fleet-card__header">
      <div>
        {eyebrow && <span className="fleet-eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="fleet-section-title__action">{action}</div>}
    </div>
  )
}

export function FleetCard({ className = '', children, role, id }: { className?: string; children: ReactNode; role?: 'tabpanel'; id?: string }) {
  return <section id={id} tabIndex={id ? -1 : undefined} role={role} className={'fleet-card ' + className + (id ? ' fleet-record-anchor' : '')}>{children}</section>
}

export function Field({
  label,
  htmlFor,
  hint,
  children,
  className = '',
}: {
  label: string
  htmlFor: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={'fleet-field ' + className + (className.includes('fleet-field--full') ? ' full' : '')}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <span className="fleet-field__hint">{hint}</span>}
    </div>
  )
}

export function VehicleName({ vehicle }: { vehicle?: Vehicle }) {
  if (!vehicle) return <span className="fleet-text-muted">Unknown vehicle</span>
  return (
    <span className="fleet-vehicle-name">
      <strong className="fleet-mono">{vehicle.unit}</strong>
      <small>{vehicle.year} {vehicle.make} {vehicle.model}</small>
    </span>
  )
}

export function MetaLine({ label, value }: { label: string; value: ReactNode }) {
  return <div className="fleet-meta-line"><span>{label}</span><strong>{value}</strong></div>
}

export function ReportHistoryLedger({ entries }: { entries: ReportHistoryEntry[] }) {
  return (
    <section className="fleet-history-ledger" aria-label="Report correction and approval history">
      <h3>Submission and correction history</h3>
      <p className="fleet-text-muted">Saved snapshots, newest first. Prior revisions are retained when reports are returned and resubmitted.</p>
      {entries.length ? (
        <ol className="fleet-history-ledger__entries">
          {entries.map((entry) => (
            <li className="fleet-history-entry" key={entry.id}>
              <div className="fleet-history-entry__heading">
                <strong>Revision {entry.revision} · {entry.action}</strong>
                <time dateTime={entry.at}>{timestamp(entry.at)}</time>
              </div>
              <div className="fleet-history-entry__meta">
                <span>By {entry.actor}</span>
                <Tone tone={entry.snapshot.status.toLowerCase()}>{entry.snapshot.status}</Tone>
                <span className="fleet-mono">{whole(entry.snapshot.startOdometer)} → {whole(entry.snapshot.endOdometer)} mi</span>
                <span>{entry.snapshot.condition}</span>
              </div>
              {entry.snapshot.reviewNote && <p><strong>Review feedback:</strong> {entry.snapshot.reviewNote}</p>}
              {entry.snapshot.notes && <p><strong>Report notes:</strong> {entry.snapshot.notes}</p>}
            </li>
          ))}
        </ol>
      ) : <p className="fleet-text-muted">No saved history snapshots are available for this record.</p>}
    </section>
  )
}

export function TicketHistoryLedger({ entries }: { entries: TicketHistoryEntry[] }) {
  return (
    <section className="fleet-history-ledger fleet-handoff-history" aria-label="External maintenance handoff history">
      <h4>Handoff activity</h4>
      {entries.length ? (
        <ol className="fleet-history-ledger__entries">
          {entries.map((entry) => (
            <li className="fleet-history-entry" key={entry.id}>
              <div className="fleet-history-entry__heading"><strong>{entry.action}</strong><time dateTime={entry.at}>{timestamp(entry.at)}</time></div>
              <div className="fleet-history-entry__meta">
                <span>By {entry.actor}</span>
                <Tone tone={entry.snapshot.status === 'Needs handoff' ? 'pending' : entry.snapshot.status === 'Linked to system' ? 'medium' : entry.snapshot.status === 'Closed in system' ? 'approved' : 'muted'}>{entry.snapshot.status}</Tone>
                {entry.snapshot.externalWorkOrderId && <span className="fleet-mono">{entry.snapshot.maintenanceSystem === 'Other' ? entry.snapshot.maintenanceSystemName : entry.snapshot.maintenanceSystem} · {entry.snapshot.externalWorkOrderId}</span>}
              </div>
              {entry.snapshot.handoffNote && <p><strong>Handoff note:</strong> {entry.snapshot.handoffNote}</p>}
              {entry.snapshot.closureNote && <p><strong>External closure:</strong> {entry.snapshot.closureNote}</p>}
            </li>
          ))}
        </ol>
      ) : <p className="fleet-text-muted">No handoff changes have been recorded.</p>}
    </section>
  )
}

export function ToastStack({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  if (!toasts.length) return null
  return (
    <div className="fleet-toast-stack" aria-live="polite" aria-atomic="false">
      {toasts.map((item) => (
        <div className={'fleet-toast fleet-toast--' + item.kind} role={item.kind === 'error' ? 'alert' : 'status'} key={item.id}>
          {item.kind === 'error' ? <AlertCircle size={18} /> : item.kind === 'success' ? <CheckCircle2 size={18} /> : <Info size={18} />}
          <span>{item.message}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => onDismiss(item.id)}><X size={15} /></button>
        </div>
      ))}
    </div>
  )
}
