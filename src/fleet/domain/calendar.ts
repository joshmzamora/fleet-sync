import type { Vehicle } from './types.ts'

export function currentPeriod(date = new Date()): string {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0')
}

export function shiftPeriod(period: string, delta: number): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) throw new Error('Invalid report month.')
  const [y, m] = period.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return currentPeriod(d)
}

export function displayPeriod(period: string): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return period
  const [y, m] = period.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

export function parsePeriod(period: string): [number, number] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) throw new Error('Choose a valid reporting month.')
  const [year, month] = period.split('-').map(Number)
  return [year, month]
}

export function localDay(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

export function daysAfter(date: string, now = new Date()): number {
  const [year, month, day] = date.split('-').map(Number)
  const midnight = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.floor((midnight - Date.UTC(year, month - 1, day)) / 86400000)
}

export function validDay(value: string, field: string): string {
  const day = String(value ?? '').trim()
  const parsed = new Date(day + 'T12:00:00')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(parsed.getTime()) || localDay(parsed) !== day) {
    throw new Error(field + ' must be a real YYYY-MM-DD calendar date.')
  }
  return day
}

/** Institution-specific demo policy, default fifth of the following month. */
export function reportDueDate(period: string, dueDay = 5): string {
  const [year, month] = parsePeriod(period)
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) throw new Error('The monthly due day must be from 1 to 28.')
  return localDay(new Date(year, month, dueDay))
}

/** Reporting coverage is month-scoped, so newly added/retired assets do not rewrite older quarters. */
export function requiresMonthlyReport(vehicle: Vehicle, period: string): boolean {
  parsePeriod(period)
  if (vehicle.reportingStartPeriod && period < vehicle.reportingStartPeriod) return false
  if (vehicle.retiredAfterPeriod && period > vehicle.retiredAfterPeriod) return false
  if (vehicle.status === 'Retired' && !vehicle.retiredAfterPeriod) return false
  return true
}

export function fiscalQuarterForPeriod(period: string): { fiscalYear: number; quarter: 1 | 2 | 3 | 4 } {
  const [year, month] = parsePeriod(period)
  const fiscalYear = month >= 9 ? year + 1 : year
  const quarter = (month >= 9 ? Math.floor((month - 9) / 3) + 1 : Math.floor((month + 3) / 3) + 1) as 1 | 2 | 3 | 4
  return { fiscalYear, quarter }
}

export function fiscalQuarterMonths(fiscalYear: number, quarter: number): string[] {
  if (!Number.isInteger(fiscalYear) || fiscalYear < 2000 || fiscalYear > 2200 || !Number.isInteger(quarter) || quarter < 1 || quarter > 4) {
    throw new Error('Choose a valid fiscal year and quarter.')
  }
  return Array.from({ length: 3 }, (_, i) => currentPeriod(new Date(fiscalYear - 1, 8 + (quarter - 1) * 3 + i, 1)))
}

export function quarterDueDate(fiscalYear: number, quarter: number): string {
  const months = fiscalQuarterMonths(fiscalYear, quarter)
  const [year, month] = parsePeriod(months[2])
  // End-of-quarter date plus sixty calendar days, per OVFM's published maximum.
  return localDay(new Date(year, month, 60))
}

export function quarterWindowStartDate(fiscalYear: number, quarter: number): string {
  const months = fiscalQuarterMonths(fiscalYear, quarter)
  const [year, month] = parsePeriod(months[2])
  // Texas Government Code §2171.101(a): not before day 45 after quarter end.
  return localDay(new Date(year, month, 45))
}
