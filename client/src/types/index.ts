export type RoleName =
  | 'SUPER_ADMIN'
  | 'ORG_ADMIN'
  | 'COMMITTEE_MEMBER'
  | 'INSPECTOR'
  | 'REPAIR_WORKER';

export type WaterSourceType =
  | 'HAND_PUMP'
  | 'WELL'
  | 'COMMUNITY_TAP'
  | 'WATER_TANK'
  | 'BOREHOLE'
  | 'PIPELINE'
  | 'WATER_TREATMENT_POINT'
  | 'OTHER';

export type WaterSourceStatus =
  | 'OPERATIONAL'
  | 'LIMITED_SERVICE'
  | 'NEEDS_INSPECTION'
  | 'UNDER_REPAIR'
  | 'OUT_OF_SERVICE';

export type IssueCategory =
  | 'NO_WATER'
  | 'LOW_FLOW'
  | 'LEAK'
  | 'BROKEN_PUMP'
  | 'UNSAFE_APPEARANCE'
  | 'PHYSICAL_DAMAGE'
  | 'OTHER';

export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type IssueStatus =
  | 'REPORTED'
  | 'CONFIRMED'
  | 'ASSIGNED'
  | 'REPAIR_IN_PROGRESS'
  | 'RESOLVED'
  | 'UNABLE_TO_RESOLVE'
  | 'REJECTED';

export type RepairStatus =
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'UNABLE_TO_COMPLETE';

export type InspectionStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';

export type InspectionResult =
  | 'SATISFACTORY'
  | 'MINOR_ISSUES'
  | 'MAJOR_ISSUES'
  | 'UNSAFE_NON_FUNCTIONAL';

export interface Organization {
  id: string;
  name: string;
  code: string;
  type: string;
  district?: string | null;
  state?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  isActive: boolean;
  _count?: {
    users: number;
    waterSources: number;
    issues: number;
    communities: number;
  };
}

export interface Community {
  id: string;
  name: string;
  nameHi?: string | null;
  nameMr?: string | null;
  block?: string | null;
  district?: string | null;
  state?: string | null;
  population?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  organizationId: string;
  organization?: { id: string; name: string; code: string };
  _count?: { waterSources: number };
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  preferredLanguage: 'en' | 'hi' | 'mr';
  role: RoleName;
  roleDisplayName?: string;
  permissions?: string[];
  organizationId: string | null;
  organization?: Organization | null;
  isActive?: boolean;
  lastLoginAt?: string | null;
  activeSessions?: number;
}

export interface SignedPhoto {
  id: string;
  url: string;
  originalName: string;
  caption?: string | null;
  phase?: 'BEFORE' | 'AFTER';
  createdAt: string;
}

export interface WaterSource {
  id: string;
  sourceCode: string;
  name: string;
  type: WaterSourceType;
  description: string;
  address: string;
  latitude: number;
  longitude: number;
  installationDate?: string | null;
  status: WaterSourceStatus;
  communityId?: string | null;
  communityName: string;
  community?: Community | null;
  organizationId: string;
  organization?: { id: string; name: string; code: string; contactPhone?: string | null };
  notes?: string | null;
  qrToken: string;
  qrUrl: string;
  lastInspectionDate?: string | null;
  nextInspectionDate?: string | null;
  isArchived: boolean;
  archivedAt?: string | null;
  openIssueCount?: number;
  totalInspections?: number;
  photos?: SignedPhoto[];
  qrPngDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IssueHistoryItem {
  id: string;
  fromStatus?: IssueStatus | null;
  toStatus: IssueStatus;
  changedByName: string;
  note?: string | null;
  createdAt: string;
}

export interface Issue {
  id: string;
  issueCode: string;
  waterSourceId: string;
  organizationId: string;
  category: IssueCategory;
  priority: IssuePriority;
  status: IssueStatus;
  description?: string | null;
  reporterName?: string | null;
  reporterContact?: string | null;
  isPublicReport: boolean;
  assignedToId?: string | null;
  assignedTo?: { id: string; fullName: string; phone?: string | null } | null;
  internalNotes?: string | null;
  resolutionNotes?: string | null;
  reportedAt: string;
  resolvedAt?: string | null;
  updatedAt: string;
  waterSource: Pick<
    WaterSource,
    'id' | 'sourceCode' | 'name' | 'type' | 'status' | 'communityName' | 'latitude' | 'longitude'
  >;
  photos?: SignedPhoto[];
  history?: IssueHistoryItem[];
  repairAssignments?: RepairAssignment[];
}

export interface RepairRecord {
  id: string;
  workDescription: string;
  materialsUsed?: string | null;
  resolutionNotes?: string | null;
  durationMinutes?: number | null;
  createdAt: string;
  worker?: { id: string; fullName: string };
  photos?: SignedPhoto[];
}

export interface RepairAssignment {
  id: string;
  repairCode: string;
  issueId: string;
  waterSourceId: string;
  organizationId: string;
  assignedWorkerId: string;
  status: RepairStatus;
  assignedAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  updatedAt: string;
  notes?: string | null;
  assignedWorker?: { id: string; fullName: string; phone?: string | null };
  assignedBy?: { id: string; fullName: string };
  waterSource: Pick<
    WaterSource,
    'id' | 'sourceCode' | 'name' | 'type' | 'address' | 'communityName' | 'latitude' | 'longitude' | 'status'
  >;
  issue: Pick<
    Issue,
    'id' | 'issueCode' | 'category' | 'priority' | 'status' | 'description' | 'reportedAt'
  > & { photos?: SignedPhoto[]; history?: IssueHistoryItem[] };
  records?: RepairRecord[];
}

export interface Inspection {
  id: string;
  inspectionCode: string;
  waterSourceId: string;
  organizationId: string;
  inspectorId?: string | null;
  scheduledDate: string;
  completedDate?: string | null;
  status: InspectionStatus;
  result?: InspectionResult | null;
  sourceCondition?: WaterSourceStatus | null;
  checklist?: Record<string, boolean> | null;
  observations?: string | null;
  nextInspectionDate?: string | null;
  isOverdue?: boolean;
  updatedAt: string;
  waterSource: Pick<
    WaterSource,
    'id' | 'sourceCode' | 'name' | 'type' | 'communityName' | 'address' | 'status' | 'latitude' | 'longitude'
  >;
  inspector?: { id: string; fullName: string; phone?: string | null } | null;
  photos?: SignedPhoto[];
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  titleKey?: string | null;
  messageKey?: string | null;
  metadata?: Record<string, string> | null;
  entityType?: string | null;
  entityId?: string | null;
  isRead: boolean;
  createdAt: string;
}
