/**
 * FleetSync domain barrel export.
 * Re-exports focused domain modules for both browser and Node shared-server imports.
 */
export * from './domain/types.ts'
export type {
  Role,
  VehicleKind,
  VehicleStatus,
  ReportStatus,
  VehicleCondition,
  Severity,
  MaintenanceSystem,
  TicketStatus,
  Vehicle,
  MonthlyReport,
  MaintenanceTicket,
  DepartmentProfile,
  FollowUp,
  ReportHistoryEntry,
  LegacyTicketStatus,
  TicketHistorySnapshot,
  TicketHistoryEntry,
  AuditEntry,
  FleetState,
  ReportInput,
  TicketInput,
  MaintenanceHandoffUpdate,
  VehicleInput,
  FleetException,
  FollowUpUpdate,
  DepartmentScorecardRow,
  QuarterReportStatus,
  QuarterVehicleRow,
} from './domain/types.ts'
export {
  currentPeriod,
  shiftPeriod,
  displayPeriod,
  parsePeriod,
  localDay,
  daysAfter,
  validDay,
  reportDueDate,
  requiresMonthlyReport,
  fiscalQuarterForPeriod,
  fiscalQuarterMonths,
  quarterDueDate,
  quarterWindowStartDate,
} from './domain/calendar.ts'
export {
  getDepartmentProfile,
  migrateFleetState,
  createDemoFleet,
  loadFleetState,
  saveFleetState,
} from './domain/migrations.ts'
export {
  activeReportFor,
  getReportHistory,
  getTicketHistory,
  isActiveMaintenanceHandoff,
  getOdometerWarnings,
  submitMonthlyReport,
  reviewMonthlyReport,
  reopenApprovedReportForCorrection,
  addMaintenanceTicket,
  updateMaintenanceHandoff,
  addVehicle,
  updateDepartmentProfile,
  recordReportFollowUp,
  updateReportFollowUp,
  getOpenFollowUps,
  recordExportPreparation,
  updateVehicleRecord,
  setVehicleStatus,
} from './domain/workflows.ts'
export {
  getExceptions,
  fleetMetrics,
  getDepartmentScorecard,
  monthlyTrends,
  getReportQualityIssues,
  quarterReadiness,
} from './domain/reporting.ts'
export {
  buildReviewCsv,
  buildQuarterReviewCsv,
} from './domain/exports.ts'
