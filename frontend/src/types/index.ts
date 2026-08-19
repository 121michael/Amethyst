export type Role = 'ADMINISTRATOR' | 'DENTIST' | 'DENTAL_STAFF' | 'PATIENT';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  role: Role;
  status: string;
  systemId: string;
  avatarInitials?: string | null;
  operationalRole?: string | null;
  lastLoginAt?: string | null;
  createdAt?: string;
  dentistProfile?: unknown;
  staffProfile?: unknown;
  patientProfile?: unknown;
}

export interface DashboardStats {
  totalUsers: number;
  activePatients: number;
  activeDentists: number;
  activeStaff: number;
  pendingApprovals: number;
  todayAppointments: number;
  patientsInQueue: number;
  completedAppointments: number;
  archivedRecords: number;
  systemStatus: string;
  liveChannels: number;
  clinicName: string;
}

export interface SystemStatus {
  status: string;
  liveChannels: number;
  coreInfrastructure: string;
  message: string;
  channelsMessage: string;
  serverTime: string;
}

export interface Patient {
  id: string;
  patientCode: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  age?: number | null;
  sex?: string | null;
  lastTreatment?: string | null;
  recordStatus: string;
  dateOfBirth?: string | null;
  treatments?: unknown[];
  appointments?: unknown[];
}

export interface ArchivedRecord {
  id: string;
  recordId: string;
  name: string;
  recordType: string;
  archivedAt: string;
  status: string;
  archivedBy?: { firstName: string; lastName: string; email: string } | null;
  originalData?: unknown;
}

export interface AISetting {
  id: string;
  key: string;
  label: string;
  description?: string | null;
  enabled: boolean;
  config?: unknown;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  target?: string | null;
  targetType?: string | null;
  result: 'SUCCESS' | 'WARNING' | 'FAILED' | 'BLOCKED';
  ipAddress?: string | null;
  sessionInfo?: string | null;
  createdAt: string;
  actorRole?: Role | null;
  actor?: {
    firstName: string;
    lastName: string;
    email: string;
    role: Role;
    systemId: string;
  } | null;
}

export interface SyncStatus {
  connectionStatus: string;
  lastSyncTime: string | null;
  currentStatus: string;
  recordsSynced: number;
  failedCount: number;
  branchStatus: Array<{ branch: string; status: string; lastSync?: string | null }>;
  pendingDocuments: number;
  lastJob?: unknown;
}
