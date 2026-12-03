import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  addMaintenanceTicket,
  addVehicle,
  activeReportFor,
  buildQuarterReviewCsv,
  buildReviewCsv,
  createDemoFleet,
  currentPeriod,
  DEPARTMENTS,
  displayPeriod,
  fiscalQuarterForPeriod,
  fleetMetrics,
  getDepartmentScorecard,
  getExceptions,
  getOpenFollowUps,
  isActiveMaintenanceHandoff,
  loadFleetState,
  monthlyTrends as getMonthlyTrends,
  quarterReadiness,
  recordExportPreparation,
  recordReportFollowUp,
  reopenApprovedReportForCorrection,
  reportDueDate,
  requiresMonthlyReport,
  reviewMonthlyReport,
  saveFleetState,
  setVehicleStatus,
  submitMonthlyReport,
  updateDepartmentProfile,
  updateMaintenanceHandoff,
  updateReportFollowUp,
  updateVehicleRecord,
} from '../domain'
import type {
  FleetException,
  FleetState,
  FollowUp,
  MaintenanceHandoffUpdate,
  MaintenanceTicket,
  ReportInput,
  Role,
  Severity,
  TicketInput,
  Vehicle,
  VehicleInput,
  VehicleStatus,
} from '../domain'
import { sharedClient, SharedApiError } from '../shared-client'
import type { SharedCommand, SharedImportPreview, SharedUser } from '../shared-client'
import {
  blankTicketDraft,
  blankVehicleDraft,
  currency,
  elapsedDays,
  fiscalQuarterLabel,
  handoffEditFor,
  localDateOffset,
  mileageWarnings,
  NAV,
  preferredReportVehicle,
  reportDraftFor,
  restoreFilters,
  UI_STORAGE_KEY,
  vehicleEditFor,
  whole,
} from '../types'
import type {
  DepartmentDraft,
  ExceptionFilter,
  HandoffEdit,
  ReportDraft,
  ReportsTab,
  TicketDraft,
  TicketFilter,
  Toast,
  VehicleDraft,
  View,
} from '../types'

export function useFleetWorkspace() {
  const [fleet, setFleet] = useState<FleetState>(() => loadFleetState())
  const fleetRef = useRef(fleet)
  const demoSnapshotRef = useRef(fleet)
  const demoRoleRef = useRef<Role>('Fleet Admin')
  const importCandidateRef = useRef<FleetState | null>(null)
  const sharedRevisionRef = useRef<number | null>(null)
  const preserveDraftOnRefreshRef = useRef(false)
  const busyRef = useRef(false)

  const [connectionMode, setConnectionMode] = useState<'demo' | 'shared'>('demo')
  const sharedMode = connectionMode === 'shared'
  const [sharedStatus, setSharedStatus] = useState<'checking' | 'login' | 'ready' | 'error'>('login')
  const [sharedUser, setSharedUser] = useState<SharedUser | null>(null)
  const [sharedBusy, setSharedBusy] = useState(false)
  const [sharedError, setSharedError] = useState('')
  const [sharedUsername, setSharedUsername] = useState('')
  const [sharedPassword, setSharedPassword] = useState('')
  const [importPreview, setImportPreview] = useState<SharedImportPreview | null>(null)
  const [importConfirmed, setImportConfirmed] = useState(false)
  const [importPanelOpen, setImportPanelOpen] = useState(false)

  const [initialFilters] = useState(restoreFilters)
  const [role, setRole] = useState<Role>('Fleet Admin')
  const [view, setView] = useState<View>('overview')
  const [period, setPeriod] = useState(initialFilters.period)
  const [department, setDepartment] = useState(initialFilters.department)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextToastId = useRef(0)
  const toastTimers = useRef<ReturnType<typeof setTimeout>[]>([])

  const [reportsTab, setReportsTab] = useState<ReportsTab>('submit')
  const [reportVehicleId, setReportVehicleId] = useState(() => preferredReportVehicle(fleet, currentPeriod())?.id ?? '')
  const [reportDraft, setReportDraft] = useState<ReportDraft>(() => {
    const vehicle = preferredReportVehicle(fleet, currentPeriod())
    return reportDraftFor(fleet, vehicle)
  })
  const [reviewer, setReviewer] = useState('Demo Supervisor')
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({})
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null)
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null)

  const [vehicleSearch, setVehicleSearch] = useState(initialFilters.vehicleSearch)
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(fleet.vehicles[0]?.id ?? null)
  const [vehicleFormOpen, setVehicleFormOpen] = useState(false)
  const [vehicleDraft, setVehicleDraft] = useState<VehicleDraft>(blankVehicleDraft)
  const [vehicleEditId, setVehicleEditId] = useState<string | null>(null)
  const [vehicleEditDraft, setVehicleEditDraft] = useState<VehicleDraft>(blankVehicleDraft)
  const [vehicleStatusDraft, setVehicleStatusDraft] = useState<VehicleStatus>('Active')
  const [vehicleStatusNote, setVehicleStatusNote] = useState('')

  const [ticketFilter, setTicketFilter] = useState<TicketFilter>(initialFilters.ticketFilter)
  const [workSearch, setWorkSearch] = useState('')
  const [workPriority, setWorkPriority] = useState<'All' | Severity>('All')
  const [ticketFormOpen, setTicketFormOpen] = useState(false)
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null)
  const [expandedTicketHistoryId, setExpandedTicketHistoryId] = useState<string | null>(null)
  const [ticketDraft, setTicketDraft] = useState<TicketDraft>(() => blankTicketDraft(fleet.vehicles[0]?.id))
  const [handoffEditId, setHandoffEditId] = useState<string | null>(null)
  const [handoffEdit, setHandoffEdit] = useState<HandoffEdit>({
    status: 'Linked to system',
    maintenanceSystem: 'AssetWorks/AiM',
    maintenanceSystemName: '',
    externalWorkOrderId: '',
    handoffNote: '',
    closureNote: '',
  })

  const [auditSearch, setAuditSearch] = useState(initialFilters.auditSearch)
  const [showAllExceptions, setShowAllExceptions] = useState(false)
  const [exceptionFilter, setExceptionFilter] = useState<ExceptionFilter>(initialFilters.exceptionFilter)
  const [editingDepartment, setEditingDepartment] = useState<string | null>(null)
  const [departmentDraft, setDepartmentDraft] = useState<DepartmentDraft>({ coordinator: '', contact: '', monthlyDueDay: 5, notes: '' })
  const [followUpFor, setFollowUpFor] = useState<string | null>(null)
  const [followUpNote, setFollowUpNote] = useState('')
  const [followUpActor, setFollowUpActor] = useState('Demo Fleet Coordinator')
  const [followUpOwner, setFollowUpOwner] = useState('')
  const [followUpDueOn, setFollowUpDueOn] = useState(() => localDateOffset(3))
  const [editingFollowUpId, setEditingFollowUpId] = useState<string | null>(null)
  const [taskActor, setTaskActor] = useState('Demo Fleet Coordinator')
  const [taskOwner, setTaskOwner] = useState('')
  const [taskDueOn, setTaskDueOn] = useState(() => localDateOffset(3))
  const [taskOutcome, setTaskOutcome] = useState('')
  const [showClosedFollowUps, setShowClosedFollowUps] = useState(initialFilters.showClosedFollowUps)

  const [quarterScope, setQuarterScope] = useState(initialFilters.quarterScope)
  const [quarterQualityFilter, setQuarterQualityFilter] = useState<'All' | 'Incomplete' | 'Quality'>(initialFilters.quarterQualityFilter)
  const [expandedQualityVehicleId, setExpandedQualityVehicleId] = useState<string | null>(null)
  const [correctionRequest, setCorrectionRequest] = useState<{ reportId: string; vehicleId: string; period: string; reason: string } | null>(null)
  const [focusTarget, setFocusTarget] = useState<string | null>(null)

  const canSubmit = role === 'Driver' || (!sharedMode && role === 'Fleet Admin')
  const canReview = role === 'Supervisor' || role === 'Fleet Admin'
  const canManageFleet = role === 'Fleet Admin'
  const canManageService = role === 'Maintenance' || role === 'Fleet Admin'
  const canManageFollowUps = role === 'Supervisor' || role === 'Fleet Admin'

  const navItems = NAV.filter((item) => {
    if (role === 'Driver') return item.id === 'reports'
    if (item.id === 'exports') return canManageFleet
    if (item.id === 'reports') return canSubmit || canReview
    if (item.id === 'maintenance') return canManageService
    if (item.id === 'overview') return role === 'Fleet Admin' || role === 'Supervisor'
    return true
  })

  const toast = useCallback((message: string, kind: Toast['kind'] = 'success') => {
    const id = ++nextToastId.current
    setToasts((current) => [...current.slice(-2), { id, message, kind }])
    const timer = setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 5500)
    toastTimers.current.push(timer)
  }, [])

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id))
  }, [])

  useEffect(() => () => toastTimers.current.forEach(clearTimeout), [])

  useEffect(() => {
    if (department !== 'All departments' && !fleet.vehicles.some((vehicle) => vehicle.department === department) && !DEPARTMENTS.includes(department)) {
      setDepartment('All departments')
    }
  }, [department, fleet.vehicles])

  useEffect(() => {
    const filters = { period, department, vehicleSearch, auditSearch, exceptionFilter, ticketFilter, quarterScope, quarterQualityFilter, showClosedFollowUps }
    try {
      window.localStorage.setItem(UI_STORAGE_KEY, JSON.stringify(filters))
    } catch {
      // Filtering remains usable in private browsing even if preferences cannot persist.
    }
  }, [period, department, vehicleSearch, auditSearch, exceptionFilter, ticketFilter, quarterScope, quarterQualityFilter, showClosedFollowUps])

  useEffect(() => {
    const closeMobileDrawer = () => {
      if (window.innerWidth > 900) setMobileNavOpen(false)
    }
    const escapeDrawer = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false)
    }
    window.addEventListener('resize', closeMobileDrawer)
    window.addEventListener('keydown', escapeDrawer)
    return () => {
      window.removeEventListener('resize', closeMobileDrawer)
      window.removeEventListener('keydown', escapeDrawer)
    }
  }, [])

  useEffect(() => {
    if (!focusTarget) return
    const frame = window.requestAnimationFrame(() => {
      const element = document.getElementById(focusTarget)
      if (!element) return
      element.scrollIntoView({ behavior: 'smooth', block: 'center' })
      element.focus({ preventScroll: true })
      setFocusTarget(null)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [focusTarget, view, reportsTab, ticketFilter, department, period])

  const setCurrentFleet = (next: FleetState) => {
    fleetRef.current = next
    setFleet(next)
  }

  const applySharedState = (result: { revision: number; state: FleetState }, preserveDraft = false) => {
    if (!Number.isInteger(result.revision) || !result.state || !Array.isArray(result.state.vehicles)) {
      throw new SharedApiError('The shared server returned an invalid fleet snapshot.', 0)
    }
    sharedRevisionRef.current = result.revision
    if (preserveDraft) preserveDraftOnRefreshRef.current = true
    setCurrentFleet(result.state)
  }

  const activateSharedUser = async (user: SharedUser) => {
    const snapshot = await sharedClient.state()
    setSharedUser(user)
    setRole(user.role)
    setReviewer(user.displayName)
    setFollowUpActor(user.displayName)
    setTaskActor(user.displayName)
    setSharedError('')
    setSharedStatus('ready')
    setImportPreview(null)
    setImportConfirmed(false)
    applySharedState(snapshot)
    setDepartment(user.department && user.role !== 'Fleet Admin' ? user.department : 'All departments')
    const preferred = preferredReportVehicle(snapshot.state, period, user.department ?? 'All departments')
    setReportVehicleId(preferred?.id ?? '')
    setReportDraft({
      ...reportDraftFor(snapshot.state, preferred, period),
      ...(user.role === 'Driver' ? { operator: user.displayName } : {}),
    })
    setSelectedVehicleId(snapshot.state.vehicles[0]?.id ?? null)
    setTicketDraft(blankTicketDraft(snapshot.state.vehicles[0]?.id))
    setReportsTab(user.role === 'Supervisor' || user.role === 'Fleet Admin' ? 'review' : 'submit')
    setWorkPriority('All')
    setWorkSearch('')
    setView(user.role === 'Driver' || user.role === 'Supervisor' ? 'reports' : user.role === 'Maintenance' ? 'maintenance' : 'overview')
    setMobileNavOpen(false)
  }

  const openSharedRecords = async () => {
    if (busyRef.current) return
    setMobileNavOpen(false)
    if (!sharedMode) {
      demoSnapshotRef.current = fleetRef.current
      demoRoleRef.current = role
    }
    setConnectionMode('shared')
    setSharedStatus('checking')
    setSharedError('')
    busyRef.current = true
    setSharedBusy(true)
    try {
      const health = await sharedClient.health()
      if (health.shared !== true) throw new SharedApiError('Shared records are not enabled on this server.', 0)
      const session = await sharedClient.session()
      if (session.user) await activateSharedUser(session.user)
      else {
        setSharedStatus('login')
        setSharedUser(null)
      }
    } catch (error) {
      setSharedStatus('error')
      setSharedError(error instanceof Error ? error.message : 'Shared records could not be opened.')
    } finally {
      busyRef.current = false
      setSharedBusy(false)
    }
  }

  const loginToShared = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busyRef.current) return
    busyRef.current = true
    setSharedBusy(true)
    setSharedError('')
    try {
      const session = await sharedClient.login(sharedUsername.trim(), sharedPassword)
      setSharedPassword('')
      await activateSharedUser(session.user)
    } catch (error) {
      setSharedPassword('')
      setSharedStatus('login')
      setSharedError(error instanceof Error ? error.message : 'Could not sign in.')
    } finally {
      busyRef.current = false
      setSharedBusy(false)
    }
  }

  const leaveSharedRecords = () => {
    if (busyRef.current) return
    setConnectionMode('demo')
    setSharedUser(null)
    sharedRevisionRef.current = null
    setSharedStatus('login')
    setSharedError('')
    setSharedPassword('')
    setImportPreview(null)
    setImportConfirmed(false)
    setImportPanelOpen(false)
    importCandidateRef.current = null
    setCurrentFleet(demoSnapshotRef.current)
    setRole(demoRoleRef.current)
    setReviewer('Demo Supervisor')
    setFollowUpActor('Demo Fleet Coordinator')
    setTaskActor('Demo Fleet Coordinator')
    setDepartment('All departments')
    const preferred = preferredReportVehicle(demoSnapshotRef.current, period)
    setReportVehicleId(preferred?.id ?? '')
    setReportDraft(reportDraftFor(demoSnapshotRef.current, preferred, period))
    setSelectedVehicleId(demoSnapshotRef.current.vehicles[0]?.id ?? null)
    setTicketDraft(blankTicketDraft(demoSnapshotRef.current.vehicles[0]?.id))
    setView('overview')
    setMobileNavOpen(false)
    toast('Browser Demo restored. Shared sign-in remains active until you choose Log out; no records were copied.', 'info')
  }

  const logoutFromShared = async () => {
    if (busyRef.current) return
    busyRef.current = true
    setSharedBusy(true)
    setSharedError('')
    try {
      await sharedClient.logout()
      setSharedUser(null)
      setSharedStatus('login')
      sharedRevisionRef.current = null
      setSharedPassword('')
      setImportPreview(null)
      setImportConfirmed(false)
      setImportPanelOpen(false)
      importCandidateRef.current = null
      toast('Signed out of shared records. Local Demo data is unchanged.', 'info')
    } catch (error) {
      setSharedError(error instanceof Error ? error.message : 'Could not log out. Please retry.')
    } finally {
      busyRef.current = false
      setSharedBusy(false)
    }
  }

  const refreshSharedRecords = async () => {
    if (busyRef.current || !sharedMode || sharedStatus !== 'ready') return
    busyRef.current = true
    setSharedBusy(true)
    setSharedError('')
    try {
      applySharedState(await sharedClient.state(), true)
      toast('Shared records refreshed. Unsaved form inputs were preserved where possible.', 'info')
    } catch (error) {
      if (error instanceof SharedApiError && error.status === 401) {
        setSharedUser(null)
        setSharedStatus('login')
        sharedRevisionRef.current = null
      }
      setSharedError(error instanceof Error ? error.message : 'Shared records could not be refreshed. You can return to Demo.')
    } finally {
      busyRef.current = false
      setSharedBusy(false)
    }
  }

  const previewDemoImport = async () => {
    if (busyRef.current || !sharedUser || sharedUser.role !== 'Fleet Admin') return
    busyRef.current = true
    setSharedBusy(true)
    setSharedError('')
    setImportPreview(null)
    setImportConfirmed(false)
    try {
      const candidate = demoSnapshotRef.current
      const result = await sharedClient.importPreview(candidate)
      importCandidateRef.current = candidate
      setImportPreview(result)
    } catch (error) {
      importCandidateRef.current = null
      setSharedError(error instanceof Error ? error.message : 'Cannot preview browser data import.')
    } finally {
      busyRef.current = false
      setSharedBusy(false)
    }
  }

  const importDemoData = async () => {
    if (busyRef.current || !sharedUser || sharedUser.role !== 'Fleet Admin' || !importPreview?.allowed ||
      !importPreview.fingerprint || !importConfirmed || !importCandidateRef.current || sharedRevisionRef.current === null) return
    busyRef.current = true
    setSharedBusy(true)
    setSharedError('')
    try {
      const result = await sharedClient.importState(sharedRevisionRef.current, importCandidateRef.current, importPreview.fingerprint)
      applySharedState(result)
      setImportPreview(null)
      importCandidateRef.current = null
      setImportConfirmed(false)
      setImportPanelOpen(false)
      toast('Browser demo records imported into the previously empty shared database. This does not submit anything to TxFS.')
    } catch (error) {
      if (error instanceof SharedApiError && error.status === 409) {
        try {
          applySharedState(await sharedClient.state(), true)
          toast('Shared records changed while importing. Refreshed; preview again before retrying.', 'error')
        } catch {
          toast('The shared import conflicted and the latest shared records could not be loaded.', 'error')
        }
      } else setSharedError(error instanceof Error ? error.message : 'Shared import failed.')
      setImportPreview(null)
      importCandidateRef.current = null
      setImportConfirmed(false)
    } finally {
      busyRef.current = false
      setSharedBusy(false)
    }
  }

  const commit = async (
    change: (current: FleetState) => FleetState,
    message: string,
    command?: SharedCommand,
  ): Promise<boolean> => {
    if (busyRef.current) return false
    if (sharedMode) {
      if (sharedStatus !== 'ready' || !sharedUser || sharedRevisionRef.current === null || !command) {
        toast('Sign in to shared records before making a change.', 'error')
        return false
      }
      busyRef.current = true
      setSharedBusy(true)
      try {
        const result = await sharedClient.action(sharedRevisionRef.current, command)
        applySharedState(result)
        setSharedError('')
        toast(message.replace(/in (this |your )?local demo(?: fleet)?/ig, 'in shared records')
          .replace(/demo supervisor queue/ig, 'shared supervisor queue').replace(/saved locally/ig, 'saved to shared records'))
        return true
      } catch (error) {
        if (error instanceof SharedApiError && error.status === 409) {
          try {
            applySharedState(await sharedClient.state(), true)
            toast('Changes from another session; refreshed, retry. Your draft has been preserved where possible.', 'error')
          } catch (refreshError) {
            toast('Changes from another session. Refresh failed: ' + (refreshError instanceof Error ? refreshError.message : 'Server unavailable'), 'error')
          }
        } else {
          if (error instanceof SharedApiError && error.status === 401) {
            setSharedUser(null)
            setSharedStatus('login')
            sharedRevisionRef.current = null
          }
          if (error instanceof SharedApiError && error.status === 0) setSharedError(error.message)
          toast(error instanceof Error ? error.message : 'Could not save the shared change.', 'error')
        }
        return false
      } finally {
        busyRef.current = false
        setSharedBusy(false)
      }
    }
    try {
      const next = change(fleetRef.current)
      saveFleetState(next)
      demoSnapshotRef.current = next
      setCurrentFleet(next)
      toast(message)
      return true
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not save the change.', 'error')
      return false
    }
  }

  const departments = useMemo(
    () => sharedMode && sharedUser?.department && sharedUser.role !== 'Fleet Admin'
      ? [sharedUser.department]
      : Array.from(new Set([...DEPARTMENTS, ...fleet.vehicles.map((vehicle) => vehicle.department)])).sort(),
    [fleet.vehicles, sharedMode, sharedUser],
  )
  const filteredVehicles = useMemo(
    () => fleet.vehicles.filter((vehicle) => department === 'All departments' || vehicle.department === department),
    [fleet.vehicles, department],
  )
  const filteredIds = useMemo(() => new Set(filteredVehicles.map((vehicle) => vehicle.id)), [filteredVehicles])
  const filteredReports = useMemo(
    () => fleet.reports.filter((report) => report.period === period && filteredIds.has(report.vehicleId)),
    [fleet.reports, period, filteredIds],
  )
  const filteredTickets = useMemo(
    () => fleet.tickets.filter((ticket) => filteredIds.has(ticket.vehicleId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [fleet.tickets, filteredIds],
  )
  const visibleMaintenanceTickets = useMemo(() => filteredTickets.filter((ticket) => {
    if (ticketFilter === 'Active' ? !isActiveMaintenanceHandoff(ticket) : ticketFilter !== 'All' && ticket.status !== ticketFilter) return false
    if (workPriority !== 'All' && ticket.severity !== workPriority) return false
    const vehicle = fleet.vehicles.find((unit) => unit.id === ticket.vehicleId)
    const q = workSearch.trim().toLowerCase()
    return !q || [ticket.title, ticket.description, ticket.externalWorkOrderId, ticket.maintenanceSystem, ticket.maintenanceSystemName, vehicle?.unit, vehicle?.department, ticket.status]
      .some((value) => value?.toLowerCase().includes(q))
  }), [filteredTickets, ticketFilter, workPriority, workSearch, fleet.vehicles])

  const overviewTickets = useMemo(() => {
    const severityRank: Record<Severity, number> = { High: 0, Medium: 1, Low: 2 }
    return filteredTickets
      .filter(isActiveMaintenanceHandoff)
      .sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || a.createdAt.localeCompare(b.createdAt))
      .slice(0, 5)
  }, [filteredTickets])

  const metrics = useMemo(() => fleetMetrics(fleet, period, department), [fleet, period, department])
  const exceptions = useMemo(() => getExceptions(fleet, period, department), [fleet, period, department])
  const openFollowUpTasks = useMemo(() => getOpenFollowUps(fleet, undefined, department), [fleet, department])
  const closedFollowUpTasks = useMemo(() => fleet.followUps
    .filter((task) => task.status === 'Closed' && (department === 'All departments' || fleet.vehicles.some((vehicle) => vehicle.id === task.vehicleId && vehicle.department === department)))
    .sort((a, b) => (b.closedAt ?? b.at).localeCompare(a.closedAt ?? a.at)), [fleet, department])
  const visibleFollowUpTasks = showClosedFollowUps ? closedFollowUpTasks : openFollowUpTasks
  const overdueFollowUps = openFollowUpTasks.filter((task) => Boolean(task.dueOn && task.dueOn < localDateOffset(0))).length
  const displayedExceptions = useMemo(() => exceptions.filter((item) =>
    exceptionFilter === 'All' ||
    (exceptionFilter === 'Reports'
      ? !/maintenance|service hold|safety|TMA/i.test(item.type)
      : /maintenance|service hold|safety|TMA/i.test(item.type)),
  ), [exceptions, exceptionFilter])

  const pendingReports = useMemo(() => filteredReports.filter((report) => report.status === 'Pending'), [filteredReports])
  const selectedVehicle = fleet.vehicles.find((vehicle) => vehicle.id === selectedVehicleId)
  const reportVehicle = fleet.vehicles.find((vehicle) => vehicle.id === reportVehicleId)
  const reportExisting = reportVehicle ? activeReportFor(fleet, reportVehicle.id, period) : undefined
  const exportData = useMemo(() => buildReviewCsv(fleet, period, department), [fleet, period, department])
  const exportRecords = useMemo(
    () => fleet.reports.filter((report) => {
      const vehicle = fleet.vehicles.find((item) => item.id === report.vehicleId)
      return report.period === period && report.status === 'Approved' &&
        (report.licensedAtSubmission ?? vehicle?.licensed) &&
        (department === 'All departments' || (report.departmentAtSubmission ?? vehicle?.department) === department)
    }),
    [fleet.reports, fleet.vehicles, period, department],
  )
  const mileageAlerts = useMemo(
    () => mileageWarnings(fleet, reportVehicle, period, reportDraft),
    [fleet, reportVehicle, period, reportDraft],
  )
  const hardMileageError = mileageAlerts.some((warning) => warning.kind === 'error')
  const monthlyTrends = useMemo(() => getMonthlyTrends(fleet, period, 6, department), [fleet, period, department])
  const trendMaximum = Math.max(1, ...monthlyTrends.map((item) => item.submitted))
  const activeTicketAges = useMemo(
    () => filteredTickets.filter(isActiveMaintenanceHandoff).map((ticket) => elapsedDays(ticket.createdAt)),
    [filteredTickets],
  )
  const oldestTicketAge = Math.max(0, ...activeTicketAges)
  const departmentScorecard = useMemo(() => getDepartmentScorecard(fleet, period).map((row) => ({
    ...row,
    profile: fleet.departmentProfiles.find((item) => item.name === row.name),
    dueDate: reportDueDate(period, row.monthlyDueDay),
  })), [fleet, period])
  const scorecardVisible = departmentScorecard.filter((row) => department === 'All departments' || row.name === department)
  const quarterData = useMemo(
    () => quarterReadiness(fleet, quarterScope.fiscalYear, quarterScope.quarter, department),
    [fleet, quarterScope, department],
  )
  const quarterExport = useMemo(
    () => buildQuarterReviewCsv(fleet, quarterScope.fiscalYear, quarterScope.quarter, department),
    [fleet, quarterScope, department],
  )
  const quarterRows = useMemo(() => quarterData.vehicles
    .filter((row) => quarterQualityFilter === 'All' || (quarterQualityFilter === 'Incomplete'
      ? row.approvedMonths < row.expectedMonths : row.qualityIssues.length > 0))
    .slice()
    .sort((a, b) => Number(a.ready) - Number(b.ready) || b.qualityIssues.length - a.qualityIssues.length || a.vehicle.unit.localeCompare(b.vehicle.unit)), [quarterData.vehicles, quarterQualityFilter])

  const auditEntries = useMemo(() => {
    const query = auditSearch.trim().toLowerCase()
    return fleet.audit.filter((entry) => {
      if (department !== 'All departments' && entry.vehicleId && !filteredIds.has(entry.vehicleId)) return false
      return !query || [entry.actor, entry.action, entry.detail].some((item) => item.toLowerCase().includes(query))
    })
  }, [fleet.audit, auditSearch, department, filteredIds])

  useEffect(() => {
    if (preserveDraftOnRefreshRef.current) {
      preserveDraftOnRefreshRef.current = false
      if (filteredVehicles.some((vehicle) => vehicle.id === reportVehicleId && requiresMonthlyReport(vehicle, period))) return
    }
    const vehicle = filteredVehicles.find((item) => item.id === reportVehicleId && requiresMonthlyReport(item, period)) ??
      filteredVehicles.find((item) => requiresMonthlyReport(item, period))
    setReportVehicleId(vehicle?.id ?? '')
    setReportDraft({
      ...reportDraftFor(fleet, vehicle, period),
      ...(sharedMode && sharedUser?.role === 'Driver' ? { operator: sharedUser.displayName } : {}),
    })
  }, [department, period, reportVehicleId, fleet.vehicles, sharedMode, sharedUser])

  useEffect(() => {
    if (selectedVehicleId && filteredIds.has(selectedVehicleId)) return
    setSelectedVehicleId(filteredVehicles[0]?.id ?? null)
  }, [filteredIds, selectedVehicleId, filteredVehicles])

  useEffect(() => {
    setVehicleStatusDraft(selectedVehicle?.status ?? 'Active')
    setVehicleStatusNote('')
    setVehicleEditId(null)
  }, [selectedVehicleId, selectedVehicle?.status])

  useEffect(() => {
    setTicketDraft((draft) => {
      if (filteredIds.has(draft.vehicleId)) return draft
      const nextId = filteredVehicles[0]?.id ?? ''
      return draft.vehicleId === nextId ? draft : { ...draft, vehicleId: nextId }
    })
  }, [filteredIds, filteredVehicles])

  const changePage = (page: View) => {
    setView(page)
    setMobileNavOpen(false)
    if (page !== 'maintenance') setSelectedTicketId(null)
  }

  const changeRole = (next: Role) => {
    if (sharedMode) return
    setRole(next)
    if (next === 'Driver') {
      const vehicle = preferredReportVehicle(fleetRef.current, period, department)
      setReportVehicleId(vehicle?.id ?? '')
      setReportDraft(reportDraftFor(fleetRef.current, vehicle, period))
      setReportsTab('submit')
      changePage('reports')
    } else if (next === 'Supervisor') {
      setReportsTab('review')
      changePage('reports')
    } else if (next === 'Maintenance') {
      changePage('maintenance')
    } else {
      changePage('overview')
    }
  }

  const changePeriod = (next: string) => {
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(next) && next <= currentPeriod()) {
      setPeriod(next)
      setQuarterScope(fiscalQuarterForPeriod(next))
    }
  }

  const openReportHistory = (reportId: string) => {
    const report = fleetRef.current.reports.find((item) => item.id === reportId)
    if (!report) return
    const vehicle = fleetRef.current.vehicles.find((item) => item.id === report.vehicleId)
    if (vehicle && department !== 'All departments' && department !== vehicle.department) setDepartment('All departments')
    setPeriod(report.period)
    setExpandedReportId(reportId)
    setReportsTab('history')
    changePage('reports')
    setFocusTarget('fleet-history-report-' + reportId)
  }

  const openVehicle = (vehicleId: string) => {
    const vehicle = fleetRef.current.vehicles.find((item) => item.id === vehicleId)
    if (!vehicle) return
    if (department !== 'All departments' && department !== vehicle.department) setDepartment('All departments')
    setSelectedVehicleId(vehicleId)
    changePage('vehicles')
    setFocusTarget('fleet-vehicle-detail')
  }

  const openReport = (vehicleId: string, targetPeriod = period) => {
    const vehicle = fleetRef.current.vehicles.find((candidate) => candidate.id === vehicleId)
    if (!vehicle) return
    if (!canSubmit) {
      const existing = activeReportFor(fleetRef.current, vehicleId, targetPeriod)
      if (existing) openReportHistory(existing.id)
      else {
        openVehicle(vehicleId)
        toast('This record needs a Driver submission. Supervisors can create a follow-up task.', 'info')
      }
      return
    }
    if (department !== 'All departments' && department !== vehicle.department) setDepartment('All departments')
    if (targetPeriod !== period) setPeriod(targetPeriod)
    setReportVehicleId(vehicleId)
    setReportDraft({
      ...reportDraftFor(fleetRef.current, vehicle, targetPeriod),
      ...(sharedMode && sharedUser?.role === 'Driver' ? { operator: sharedUser.displayName } : {}),
    })
    setReportsTab('submit')
    changePage('reports')
    setFocusTarget('fleet-report-form')
  }

  const openReview = (reportId: string, targetPeriod = period) => {
    if (!canReview) {
      openReportHistory(reportId)
      return
    }
    const report = fleetRef.current.reports.find((item) => item.id === reportId)
    const vehicle = report && fleetRef.current.vehicles.find((item) => item.id === report.vehicleId)
    if (vehicle && department !== 'All departments' && department !== vehicle.department) setDepartment('All departments')
    if (targetPeriod !== period) setPeriod(targetPeriod)
    setSelectedReviewId(reportId)
    setReportsTab('review')
    changePage('reports')
    setFocusTarget('fleet-review-item-' + reportId)
  }

  const openTicket = (ticketId?: string, vehicleId?: string) => {
    if (ticketId) {
      setSelectedTicketId(ticketId)
      setExpandedTicketHistoryId(ticketId)
      setTicketFilter('All')
      setTicketFormOpen(false)
      const ticket = fleetRef.current.tickets.find((candidate) => candidate.id === ticketId)
      if (ticket) {
        if (canManageService && isActiveMaintenanceHandoff(ticket)) {
          setHandoffEditId(ticket.id)
          setHandoffEdit(handoffEditFor(ticket))
        } else setHandoffEditId(null)
        const vehicle = fleetRef.current.vehicles.find((candidate) => candidate.id === ticket.vehicleId)
        if (vehicle && department !== 'All departments' && department !== vehicle.department) setDepartment(vehicle.department)
      }
      setFocusTarget('fleet-ticket-' + ticketId)
    } else if (vehicleId && canManageService) {
      setTicketDraft(blankTicketDraft(vehicleId))
      setTicketFormOpen(true)
      setSelectedTicketId(null)
      setExpandedTicketHistoryId(null)
      setFocusTarget('fleet-new-ticket-form')
    }
    changePage('maintenance')
  }

  const exceptionAction = (item: FleetException) => {
    if (/missing|overdue report|returned/i.test(item.type)) openReport(item.vehicleId)
    else if (/approval/i.test(item.type) && item.reportId) openReview(item.reportId)
    else if (/maintenance|TMA/i.test(item.type)) openTicket(item.ticketId, item.ticketId ? undefined : item.vehicleId)
    else if (item.type === 'Safety alert') {
      const linkedTicket = fleetRef.current.tickets.find((ticket) =>
        ticket.vehicleId === item.vehicleId && ticket.sourceReportId === item.reportId && isActiveMaintenanceHandoff(ticket))
      openTicket(linkedTicket?.id, linkedTicket ? undefined : item.vehicleId)
    } else {
      openVehicle(item.vehicleId)
    }
  }

  const beginDepartmentEdit = (name: string) => {
    const profile = fleet.departmentProfiles.find((item) => item.name === name)
    setEditingDepartment(name)
    setDepartmentDraft({
      coordinator: profile?.coordinator ?? '',
      contact: profile?.contact ?? '',
      monthlyDueDay: profile?.monthlyDueDay ?? 5,
      notes: profile?.notes ?? '',
    })
  }

  const handleDepartmentSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingDepartment) return
    if (await commit(
      (current) => updateDepartmentProfile(current, editingDepartment, departmentDraft, 'Demo Fleet Admin'),
      editingDepartment + ' accountability settings saved.',
      { type: 'update-department', payload: { name: editingDepartment, input: departmentDraft } },
    )) setEditingDepartment(null)
  }

  const beginFollowUp = (item: FleetException) => {
    setFollowUpFor(item.id)
    setFollowUpNote('')
    setFollowUpOwner(item.owner ?? 'Demo Fleet Coordinator')
    setFollowUpDueOn(localDateOffset(3))
  }

  const handleFollowUp = async (event: FormEvent<HTMLFormElement>, item: FleetException) => {
    event.preventDefault()
    if (await commit(
      (current) => recordReportFollowUp(current, item.vehicleId, period, followUpActor, followUpNote, followUpDueOn, followUpOwner),
      'Internal follow-up task created. No reminder or message was sent.',
      { type: 'create-follow-up', payload: { vehicleId: item.vehicleId, period, note: followUpNote, dueOn: followUpDueOn, owner: followUpOwner } },
    )) {
      setFollowUpFor(null)
      setFollowUpNote('')
      setShowClosedFollowUps(false)
      const newest = fleetRef.current.followUps.find((task) => task.vehicleId === item.vehicleId && task.period === period && task.status !== 'Closed')
      if (newest) setFocusTarget('fleet-follow-up-task-' + newest.id)
    }
  }

  const beginTaskEdit = (task: FollowUp) => {
    setShowClosedFollowUps(false)
    setEditingFollowUpId(task.id)
    setTaskActor(task.actor || 'Demo Fleet Coordinator')
    setTaskOwner(task.owner || task.actor)
    setTaskDueOn(task.dueOn || localDateOffset(3))
    setTaskOutcome('')
    setFocusTarget('fleet-follow-up-task-' + task.id)
  }

  const saveTask = async (task: FollowUp, close = false) => {
    if (close && taskOutcome.trim().length < 5) {
      toast('Describe the outcome before closing the follow-up task.', 'error')
      return
    }
    const options = { owner: taskOwner, dueOn: taskDueOn, ...(close ? { outcome: taskOutcome } : {}) }
    if (await commit(
      (current) => updateReportFollowUp(current, task.id, close ? 'Closed' : 'Open', taskActor, options),
      close ? 'Internal follow-up closed with outcome. Nothing was sent.' : 'Internal follow-up owner and due date updated.',
      { type: 'update-follow-up', payload: { id: task.id, status: close ? 'Closed' : 'Open', options } },
    )) {
      setEditingFollowUpId(null)
      setTaskOutcome('')
      setShowClosedFollowUps(close)
      setFocusTarget('fleet-follow-up-task-' + task.id)
    }
  }

  const beginVehicleEdit = (vehicle: Vehicle) => {
    setVehicleEditId(vehicle.id)
    setVehicleEditDraft(vehicleEditFor(vehicle))
    setVehicleStatusDraft(vehicle.status)
    setVehicleStatusNote('')
  }

  const handleVehicleEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!vehicleEditId) return
    const patch: Partial<VehicleInput> = {
      unit: vehicleEditDraft.unit,
      department: vehicleEditDraft.department,
      year: Number(vehicleEditDraft.year),
      make: vehicleEditDraft.make,
      model: vehicleEditDraft.model,
      kind: vehicleEditDraft.kind,
      plate: vehicleEditDraft.plate,
      licensed: vehicleEditDraft.licensed,
      odometer: Number(vehicleEditDraft.odometer),
      custodian: vehicleEditDraft.custodian,
      notes: vehicleEditDraft.notes,
    }
    if (await commit(
      (current) => updateVehicleRecord(current, vehicleEditId, patch, 'Demo Fleet Admin'),
      'Vehicle record updated.',
      { type: 'update-vehicle', payload: { vehicleId: vehicleEditId, changes: patch } },
    )) {
      setVehicleEditId(null)
      if (department !== 'All departments' && department !== patch.department) setDepartment('All departments')
    }
  }

  const handleVehicleStatus = async (vehicle: Vehicle) => {
    if (vehicleStatusDraft === vehicle.status) return
    if (vehicleStatusDraft === 'Retired' && !window.confirm('Retire ' + vehicle.unit + '? This action affects ' + (sharedMode ? 'shared records' : 'the browser demo') + ' and stops future required reports.')) return
    if (vehicle.status === 'In maintenance' && vehicleStatusDraft === 'Active' && !window.confirm('Mark ' + vehicle.unit + ' active? Confirm the required real-world inspection or release is handled separately.')) return
    if (await commit(
      (current) => setVehicleStatus(current, vehicle.id, vehicleStatusDraft, 'Demo Fleet Admin', vehicleStatusNote),
      vehicle.unit + ' status updated to ' + vehicleStatusDraft.toLowerCase() + '.',
      { type: 'vehicle-status', payload: { vehicleId: vehicle.id, status: vehicleStatusDraft, note: vehicleStatusNote } },
    )) setVehicleStatusNote('')
  }

  const beginHandoffEdit = (ticket: MaintenanceTicket) => {
    setHandoffEditId(ticket.id)
    setSelectedTicketId(ticket.id)
    setHandoffEdit(handoffEditFor(ticket))
  }

  const handleHandoffUpdate = async (event: FormEvent<HTMLFormElement>, ticket: MaintenanceTicket) => {
    event.preventDefault()
    if (!handoffEdit.externalWorkOrderId.trim()) {
      toast('Enter the work-order ID from the maintenance system.', 'error')
      return
    }
    if (handoffEdit.maintenanceSystem === 'Other' && handoffEdit.maintenanceSystemName.trim().length < 2) {
      toast('Name the external maintenance system.', 'error')
      return
    }
    if (handoffEdit.status === 'Closed in system' && handoffEdit.closureNote.trim().length < 5) {
      toast('Record how closure was confirmed in the external system.', 'error')
      return
    }
    const details: MaintenanceHandoffUpdate = {
      maintenanceSystem: handoffEdit.maintenanceSystem,
      maintenanceSystemName: handoffEdit.maintenanceSystemName,
      externalWorkOrderId: handoffEdit.externalWorkOrderId,
      handoffNote: handoffEdit.handoffNote,
      closureNote: handoffEdit.closureNote,
    }
    if (await commit(
      (current) => updateMaintenanceHandoff(current, ticket.id, handoffEdit.status, 'Demo ' + role, details),
      ticket.title + (handoffEdit.status === 'Closed in system' ? ' marked closed in the external system.' : ' linked to the external maintenance system.'),
      { type: 'update-maintenance-handoff', payload: { ticketId: ticket.id, status: handoffEdit.status, details } },
    )) {
      setHandoffEditId(null)
      setTicketFilter('All')
      setExpandedTicketHistoryId(ticket.id)
      setSelectedTicketId(ticket.id)
      setFocusTarget('fleet-ticket-' + ticket.id)
    }
  }

  const handleReportSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!reportVehicleId) return toast('Choose a vehicle to report.', 'error')
    if (hardMileageError) return toast('Correct the odometer errors before submitting.', 'error')
    const input: ReportInput = {
      vehicleId: reportVehicleId,
      period,
      startOdometer: Number(reportDraft.startOdometer),
      endOdometer: Number(reportDraft.endOdometer),
      fuelGallons: Number(reportDraft.fuelGallons),
      fuelCost: Number(reportDraft.fuelCost),
      condition: reportDraft.condition,
      notes: reportDraft.notes,
      operator: reportDraft.operator,
    }
    if (await commit(
      (current) => submitMonthlyReport(current, input),
      sharedMode ? 'Monthly report submitted for supervisor review.' : 'Monthly report sent to the demo supervisor queue.',
      { type: 'submit-report', payload: input },
    )) {
      setReportsTab('history')
    }
  }

  const handleReview = async (reportId: string, decision: 'Approved' | 'Returned') => {
    const note = reviewNotes[reportId] ?? ''
    if (await commit(
      (current) => reviewMonthlyReport(current, reportId, decision, reviewer, note),
      decision === 'Approved' ? 'Report approved.' : 'Report returned for correction.',
      { type: 'review-report', payload: { reportId, decision, note } },
    )) {
      setSelectedReviewId(null)
      setReviewNotes((previous) => ({ ...previous, [reportId]: '' }))
    }
  }

  const handleAddVehicle = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const input: VehicleInput = {
      unit: vehicleDraft.unit,
      department: vehicleDraft.department,
      year: Number(vehicleDraft.year),
      make: vehicleDraft.make,
      model: vehicleDraft.model,
      kind: vehicleDraft.kind,
      plate: vehicleDraft.plate,
      licensed: vehicleDraft.licensed,
      odometer: Number(vehicleDraft.odometer),
      custodian: vehicleDraft.custodian,
      notes: vehicleDraft.notes,
    }
    if (await commit(
      (current) => addVehicle(current, input, 'Demo Fleet Admin'),
      'Vehicle added.',
      { type: 'add-vehicle', payload: { input } },
    )) {
      const added = fleetRef.current.vehicles.find((vehicle) => vehicle.unit === vehicleDraft.unit.trim())
      if (added) setSelectedVehicleId(added.id)
      if (department !== 'All departments' && department !== vehicleDraft.department) setDepartment(vehicleDraft.department)
      setVehicleFormOpen(false)
      setVehicleDraft(blankVehicleDraft())
    }
  }

  const handleAddTicket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const input: TicketInput = {
      vehicleId: ticketDraft.vehicleId,
      title: ticketDraft.title,
      description: ticketDraft.description,
      severity: ticketDraft.severity,
    }
    if (await commit(
      (current) => addMaintenanceTicket(current, input, 'Demo ' + role),
      'Condition handoff added. Create the work order in your maintenance system.',
      { type: 'create-maintenance-handoff', payload: { input } },
    )) {
      setTicketDraft(blankTicketDraft(ticketDraft.vehicleId))
      setTicketFormOpen(false)
      setTicketFilter('Active')
    }
  }

  const copyHandoffSummary = async (ticket: MaintenanceTicket) => {
    const current = fleetRef.current
    const vehicle = current.vehicles.find((item) => item.id === ticket.vehicleId)
    const report = ticket.sourceReportId
      ? current.reports.find((item) => item.id === ticket.sourceReportId)
      : undefined
    if (!vehicle) return toast('The vehicle record for this handoff is unavailable.', 'error')
    if (!navigator.clipboard?.writeText) return toast('Clipboard access is unavailable in this browser.', 'error')
    const lines = [
      'FleetSync maintenance handoff',
      'Vehicle: ' + vehicle.unit + ' · ' + vehicle.year + ' ' + vehicle.make + ' ' + vehicle.model,
      'Department: ' + vehicle.department,
      'License / asset tag: ' + vehicle.plate,
      'Custodian: ' + vehicle.custodian,
      'Vehicle status: ' + vehicle.status,
      ...(vehicle.status === 'In maintenance' ? ['Safety hold: vehicle is marked out of service pending an authorized release.'] : []),
      'Issue: ' + ticket.title,
      'Severity: ' + ticket.severity,
      'Description: ' + ticket.description,
      ...(ticket.handoffNote ? ['Additional handoff note: ' + ticket.handoffNote] : []),
      ...(report ? [
        'Source report: ' + displayPeriod(report.period) + ' · ' + report.operator,
        'Odometer: ' + whole(report.startOdometer) + ' to ' + whole(report.endOdometer) + ' mi (' + whole(report.endOdometer - report.startOdometer) + ' monthly miles)',
        'Fuel: ' + report.fuelGallons + ' gal · ' + currency(report.fuelCost),
        'Reported condition: ' + report.condition,
        'Driver notes: ' + (report.notes || 'None'),
      ] : ['Source: Manually recorded condition handoff']),
      'FleetSync handoff status: ' + ticket.status,
      ...(ticket.externalWorkOrderId ? ['External work order: ' + (ticket.maintenanceSystem === 'Other' ? ticket.maintenanceSystemName : ticket.maintenanceSystem) + ' · ' + ticket.externalWorkOrderId] : []),
      'FleetSync record: ' + ticket.id,
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      toast('Handoff details copied. Paste them into the existing maintenance system.')
    } catch {
      toast('Could not copy handoff details. Check browser clipboard permissions.', 'error')
    }
  }

  const downloadStagingCsv = async (csv: string, count: number, filename: string, scope: 'Monthly' | 'Quarterly', label: string) => {
    if (!count) return toast('No vehicles or reports match the selected review scope.', 'error')
    if (!await commit(
      (current) => recordExportPreparation(current, scope, label, count, 'Demo Fleet Admin'),
      scope + ' review-only CSV prepared and logged. No TxFS submission occurred.',
      { type: 'record-export', payload: { scope, label, recordCount: count } },
    )) return
    try {
      const file = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(file)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    } catch (error) {
      toast(error instanceof Error ? error.message : 'CSV download failed.', 'error')
    }
  }

  const downloadCsv = () => downloadStagingCsv(
    exportData.csv,
    exportData.count,
    'fleetsync-monthly-review-only-' + period + (department !== 'All departments' ? '-' + department.toLowerCase().replace(/[^a-z0-9]+/g, '-') : '') + '.csv',
    'Monthly',
    displayPeriod(period) + ' · ' + department + ' · internal review staging',
  )

  const downloadQuarterCsv = () => downloadStagingCsv(
    quarterExport.csv,
    quarterExport.count,
    'fleetsync-quarterly-reconciliation-FY' + quarterScope.fiscalYear + '-Q' + quarterScope.quarter + (department !== 'All departments' ? '-' + department.toLowerCase().replace(/[^a-z0-9]+/g, '-') : '') + '.csv',
    'Quarterly',
    fiscalQuarterLabel(quarterScope.fiscalYear, quarterScope.quarter) + ' · ' + department + ' · internal review staging',
  )

  const openQuarterGap = (vehicle: Vehicle, targetPeriod: string) => {
    const report = activeReportFor(fleetRef.current, vehicle.id, targetPeriod)
    if (report?.status === 'Approved') return
    if (report?.status === 'Pending') openReview(report.id, targetPeriod)
    else openReport(vehicle.id, targetPeriod)
  }

  const openQuarterQualityIssue = (vehicle: Vehicle, issue: string) => {
    const month = issue.match(/^(\d{4}-(?:0[1-9]|1[0-2])):/)?.[1]
    const report = month ? activeReportFor(fleetRef.current, vehicle.id, month) : undefined
    if (report) openReportHistory(report.id)
    else openVehicle(vehicle.id)
  }

  const beginApprovedCorrection = (vehicle: Vehicle, issue: string) => {
    const month = issue.match(/^(\d{4}-(?:0[1-9]|1[0-2])):/)?.[1]
    const report = month ? activeReportFor(fleetRef.current, vehicle.id, month) : undefined
    if (!report || report.status !== 'Approved') {
      toast('An approved source report could not be found for this quality finding.', 'error')
      return
    }
    setCorrectionRequest({ reportId: report.id, vehicleId: vehicle.id, period: report.period, reason: '' })
  }

  const submitApprovedCorrection = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!correctionRequest) return
    if (correctionRequest.reason.trim().length < 5) {
      toast('Record why the approved report needs a correction.', 'error')
      return
    }
    if (await commit(
      (current) => reopenApprovedReportForCorrection(current, correctionRequest.reportId, 'Demo ' + role, correctionRequest.reason),
      'Approved snapshot retained. Report reopened for correction.',
      { type: 'reopen-report', payload: { reportId: correctionRequest.reportId, reason: correctionRequest.reason } },
    )) {
      const { vehicleId, period: targetPeriod } = correctionRequest
      setCorrectionRequest(null)
      openReport(vehicleId, targetPeriod)
    }
  }

  const resetDemo = async () => {
    if (sharedMode) return
    if (!window.confirm('Reset FleetSync to fictional sample records? Your changes saved in this browser will be replaced.')) return
    const next = createDemoFleet(currentPeriod())
    if (!await commit(() => next, 'Fictional demo records restored.')) return
    setPeriod(currentPeriod())
    setDepartment('All departments')
    setView('overview')
    setReportsTab('submit')
    const firstReportable = preferredReportVehicle(next, currentPeriod())
    setReportVehicleId(firstReportable?.id ?? '')
    setReportDraft(reportDraftFor(next, firstReportable, currentPeriod()))
    setVehicleFormOpen(false)
    setTicketFormOpen(false)
    setEditingDepartment(null)
    setFollowUpFor(null)
    setExceptionFilter('All')
    setEditingFollowUpId(null)
    setShowClosedFollowUps(false)
    setVehicleEditId(null)
    setHandoffEditId(null)
    setQuarterScope(fiscalQuarterForPeriod(currentPeriod()))
    setQuarterQualityFilter('All')
    setExpandedQualityVehicleId(null)
    setCorrectionRequest(null)
    setExpandedReportId(null)
    setTicketFilter('Active')
    setWorkSearch('')
    setWorkPriority('All')
    setVehicleSearch('')
    setAuditSearch('')
    setShowAllExceptions(false)
    setSelectedVehicleId(next.vehicles[0]?.id ?? null)
    setSelectedTicketId(null)
    setExpandedTicketHistoryId(null)
    setTicketDraft(blankTicketDraft(next.vehicles[0]?.id))
    setMobileNavOpen(false)
  }

  return {
    fleet, fleetRef, demoSnapshotRef,
    connectionMode, sharedMode, sharedStatus, sharedUser, sharedBusy, sharedError, setSharedError,
    sharedUsername, setSharedUsername, sharedPassword, setSharedPassword,
    importPreview, setImportPreview, importConfirmed, setImportConfirmed, importPanelOpen, setImportPanelOpen,
    role, view, period, department, setDepartment, mobileNavOpen, setMobileNavOpen,
    toasts, dismissToast, toast,
    reportsTab, setReportsTab, reportVehicleId, setReportVehicleId, reportDraft, setReportDraft,
    reviewer, setReviewer, reviewNotes, setReviewNotes, selectedReviewId, expandedReportId, setExpandedReportId,
    vehicleSearch, setVehicleSearch, selectedVehicleId, setSelectedVehicleId, vehicleFormOpen, setVehicleFormOpen,
    vehicleDraft, setVehicleDraft, vehicleEditId, setVehicleEditId, vehicleEditDraft, setVehicleEditDraft,
    vehicleStatusDraft, setVehicleStatusDraft, vehicleStatusNote, setVehicleStatusNote,
    ticketFilter, setTicketFilter, workSearch, setWorkSearch, workPriority, setWorkPriority,
    ticketFormOpen, setTicketFormOpen, selectedTicketId, expandedTicketHistoryId, setExpandedTicketHistoryId,
    ticketDraft, setTicketDraft, handoffEditId, setHandoffEditId, handoffEdit, setHandoffEdit,
    auditSearch, setAuditSearch, showAllExceptions, setShowAllExceptions, exceptionFilter, setExceptionFilter,
    editingDepartment, setEditingDepartment, departmentDraft, setDepartmentDraft,
    followUpFor, setFollowUpFor, followUpNote, setFollowUpNote, followUpActor, setFollowUpActor,
    followUpOwner, setFollowUpOwner, followUpDueOn, setFollowUpDueOn,
    editingFollowUpId, setEditingFollowUpId, taskActor, setTaskActor, taskOwner, setTaskOwner,
    taskDueOn, setTaskDueOn, taskOutcome, setTaskOutcome, showClosedFollowUps, setShowClosedFollowUps,
    quarterScope, setQuarterScope, quarterQualityFilter, setQuarterQualityFilter,
    expandedQualityVehicleId, setExpandedQualityVehicleId, correctionRequest, setCorrectionRequest,
    setFocusTarget,
    canSubmit, canReview, canManageFleet, canManageService, canManageFollowUps, navItems,
    departments, filteredVehicles, filteredIds, filteredReports, filteredTickets, visibleMaintenanceTickets,
    overviewTickets, metrics, exceptions, openFollowUpTasks, closedFollowUpTasks, visibleFollowUpTasks,
    overdueFollowUps, displayedExceptions, pendingReports, selectedVehicle, reportVehicle, reportExisting,
    exportData, exportRecords, mileageAlerts, hardMileageError, monthlyTrends, trendMaximum,
    activeTicketAges, oldestTicketAge, scorecardVisible, quarterData, quarterExport, quarterRows, auditEntries,
    openSharedRecords, loginToShared, leaveSharedRecords, logoutFromShared, refreshSharedRecords,
    previewDemoImport, importDemoData,
    changePage, changeRole, changePeriod, openReport, openReview, openTicket, openVehicle, openReportHistory,
    exceptionAction, beginDepartmentEdit, handleDepartmentSave, beginFollowUp, handleFollowUp,
    beginTaskEdit, saveTask, beginVehicleEdit, handleVehicleEdit, handleVehicleStatus,
    beginHandoffEdit, handleHandoffUpdate, handleReportSubmit, handleReview,
    handleAddVehicle, handleAddTicket, copyHandoffSummary, downloadCsv, downloadQuarterCsv,
    openQuarterGap, openQuarterQualityIssue, beginApprovedCorrection, submitApprovedCorrection, resetDemo,
  }
}

export type FleetWorkspace = ReturnType<typeof useFleetWorkspace>
