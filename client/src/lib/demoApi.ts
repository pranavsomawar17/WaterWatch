import QRCode from 'qrcode';
import { ApiError } from './api';
import type {
  AuthUser,
  Community,
  Inspection,
  Issue,
  IssueCategory,
  IssuePriority,
  IssueStatus,
  NotificationItem,
  Organization,
  RepairAssignment,
  WaterSource,
  WaterSourceStatus,
  WaterSourceType,
} from '../types';

const now = Date.now();
const daysAgoIso = (d: number) => new Date(now - d * 86400000).toISOString();
const daysAheadIso = (d: number) => new Date(now + d * 86400000).toISOString();

const DEMO_ORGS: Organization[] = [
  {
    id: 'org-1',
    name: 'Sahyadri Gram Panchayat Water Board',
    code: 'SGP-MH',
    type: 'GRAM_PANCHAYAT',
    district: 'Nashik',
    state: 'Maharashtra',
    contactEmail: 'waterboard@sahyadri-gp.org',
    contactPhone: '+91-2551-240100',
    isActive: true,
  },
  {
    id: 'org-2',
    name: 'Bhima Valley Rural Water Trust',
    code: 'BVR-TRUST',
    type: 'NGO',
    district: 'Pune',
    state: 'Maharashtra',
    contactEmail: 'ops@bhimawater.org',
    contactPhone: '+91-2112-220450',
    isActive: true,
  },
];

const DEMO_USERS: Array<AuthUser & { isActive: boolean }> = [
  {
    id: 'u-1',
    email: 'superadmin@waterwatch.org',
    fullName: 'Dr. Meera Deshmukh',
    phone: '+91-98220-11001',
    preferredLanguage: 'en',
    role: 'SUPER_ADMIN',
    roleDisplayName: 'Super Administrator',
    organizationId: 'org-1',
    organization: DEMO_ORGS[0],
    isActive: true,
  },
  {
    id: 'u-2',
    email: 'admin@waterwatch.org',
    fullName: 'Rajesh Kulkarni',
    phone: '+91-98220-11002',
    preferredLanguage: 'mr',
    role: 'ORG_ADMIN',
    roleDisplayName: 'Organization Administrator',
    organizationId: 'org-1',
    organization: DEMO_ORGS[0],
    isActive: true,
  },
  {
    id: 'u-3',
    email: 'committee@waterwatch.org',
    fullName: 'Sunita Pawar',
    phone: '+91-98220-11003',
    preferredLanguage: 'mr',
    role: 'COMMITTEE_MEMBER',
    roleDisplayName: 'Water Committee Member',
    organizationId: 'org-1',
    organization: DEMO_ORGS[0],
    isActive: true,
  },
  {
    id: 'u-4',
    email: 'inspector@waterwatch.org',
    fullName: 'Vikram Shinde',
    phone: '+91-98220-11004',
    preferredLanguage: 'hi',
    role: 'INSPECTOR',
    roleDisplayName: 'Field Inspector',
    organizationId: 'org-1',
    organization: DEMO_ORGS[0],
    isActive: true,
  },
  {
    id: 'u-5',
    email: 'worker@waterwatch.org',
    fullName: 'Ramesh Jadhav',
    phone: '+91-98220-11005',
    preferredLanguage: 'mr',
    role: 'REPAIR_WORKER',
    roleDisplayName: 'Repair Technician',
    organizationId: 'org-1',
    organization: DEMO_ORGS[0],
    isActive: true,
  },
  {
    id: 'u-6',
    email: 'bhima.admin@waterwatch.org',
    fullName: 'Anita Patil',
    phone: '+91-98220-22001',
    preferredLanguage: 'en',
    role: 'ORG_ADMIN',
    roleDisplayName: 'Organization Administrator',
    organizationId: 'org-2',
    organization: DEMO_ORGS[1],
    isActive: true,
  },
];

const DEMO_COMMUNITIES: Community[] = [
  {
    id: 'c-1',
    name: 'Deogaon',
    nameHi: 'देवगाँव',
    nameMr: 'देवगाव',
    block: 'Sinnar',
    district: 'Nashik',
    state: 'Maharashtra',
    population: 2450,
    latitude: 19.845,
    longitude: 73.998,
    organizationId: 'org-1',
  },
  {
    id: 'c-2',
    name: 'Khedle Wadi',
    nameHi: 'खेडले वाडी',
    nameMr: 'खेडले वाडी',
    block: 'Sinnar',
    district: 'Nashik',
    state: 'Maharashtra',
    population: 1320,
    latitude: 19.862,
    longitude: 74.021,
    organizationId: 'org-1',
  },
  {
    id: 'c-3',
    name: 'Pimpalgaon',
    nameHi: 'पिंपलगाँव',
    nameMr: 'पिंपळगाव',
    block: 'Sinnar',
    district: 'Nashik',
    state: 'Maharashtra',
    population: 3180,
    latitude: 19.829,
    longitude: 73.972,
    organizationId: 'org-1',
  },
  {
    id: 'c-4',
    name: 'Nimgaon',
    nameHi: 'निमगाँव',
    nameMr: 'निमगाव',
    block: 'Sinnar',
    district: 'Nashik',
    state: 'Maharashtra',
    population: 1890,
    latitude: 19.874,
    longitude: 73.984,
    organizationId: 'org-1',
  },
  {
    id: 'c-5',
    name: 'Malegaon Budruk',
    nameHi: 'मालेगाँव बुद्रुक',
    nameMr: 'माळेगाव बुद्रुक',
    block: 'Baramati',
    district: 'Pune',
    state: 'Maharashtra',
    population: 4100,
    latitude: 18.148,
    longitude: 74.512,
    organizationId: 'org-2',
  },
];

const DEMO_SOURCES: WaterSource[] = [
  {
    id: 's-1',
    sourceCode: 'WW-00001',
    name: 'Zilla Parishad School Hand Pump',
    type: 'HAND_PUMP',
    description: 'India Mark II deep-well hand pump serving school and east hamlet.',
    address: 'Near ZP Primary School, Deogaon',
    latitude: 19.8468,
    longitude: 73.9971,
    installationDate: '2019-06-15T00:00:00.000Z',
    status: 'OPERATIONAL',
    communityId: 'c-1',
    communityName: 'Deogaon',
    community: DEMO_COMMUNITIES[0],
    organizationId: 'org-1',
    organization: { id: 'org-1', name: DEMO_ORGS[0].name, code: 'SGP-MH' },
    notes: 'Cylinder replaced in 2024; clean concrete platform.',
    qrToken: 'WW-00001',
    qrUrl: '/source/WW-00001',
    lastInspectionDate: daysAgoIso(18),
    nextInspectionDate: daysAheadIso(72),
    isArchived: false,
    photos: [],
    createdAt: daysAgoIso(200),
    updatedAt: daysAgoIso(18),
  },
  {
    id: 's-2',
    sourceCode: 'WW-00002',
    name: 'Gram Panchayat Overhead Water Tank',
    type: 'WATER_TANK',
    description: '50,000L elevated RCC storage tank supplying household tap network.',
    address: 'Main Chowk, Deogaon',
    latitude: 19.8442,
    longitude: 74.0002,
    installationDate: '2021-03-10T00:00:00.000Z',
    status: 'LIMITED_SERVICE',
    communityId: 'c-1',
    communityName: 'Deogaon',
    community: DEMO_COMMUNITIES[0],
    organizationId: 'org-1',
    organization: { id: 'org-1', name: DEMO_ORGS[0].name, code: 'SGP-MH' },
    notes: 'Outlet gate valve shows minor seepage during morning release.',
    qrToken: 'WW-00002',
    qrUrl: '/source/WW-00002',
    lastInspectionDate: daysAgoIso(40),
    nextInspectionDate: daysAheadIso(5),
    isArchived: false,
    photos: [],
    createdAt: daysAgoIso(180),
    updatedAt: daysAgoIso(2),
  },
  {
    id: 's-3',
    sourceCode: 'WW-00003',
    name: 'Hanuman Mandir Community Tap Stand',
    type: 'COMMUNITY_TAP',
    description: 'Four-tap public standpost used by 65 households in west ward.',
    address: 'Hanuman Mandir Road, Khedle Wadi',
    latitude: 19.8615,
    longitude: 74.0205,
    installationDate: '2022-01-22T00:00:00.000Z',
    status: 'UNDER_REPAIR',
    communityId: 'c-2',
    communityName: 'Khedle Wadi',
    community: DEMO_COMMUNITIES[1],
    organizationId: 'org-1',
    organization: { id: 'org-1', name: DEMO_ORGS[0].name, code: 'SGP-MH' },
    notes: 'Two brass bib cocks broken; repair crew dispatched.',
    qrToken: 'WW-00003',
    qrUrl: '/source/WW-00003',
    lastInspectionDate: daysAgoIso(25),
    nextInspectionDate: daysAheadIso(65),
    isArchived: false,
    photos: [],
    createdAt: daysAgoIso(160),
    updatedAt: daysAgoIso(1),
  },
  {
    id: 's-4',
    sourceCode: 'WW-00004',
    name: 'Ramnath Public Open Well',
    type: 'WELL',
    description: 'Protected masonry community dug well with pulley and safety parapet.',
    address: 'South Pasture Lane, Khedle Wadi',
    latitude: 19.8648,
    longitude: 74.0244,
    installationDate: '2015-11-01T00:00:00.000Z',
    status: 'NEEDS_INSPECTION',
    communityId: 'c-2',
    communityName: 'Khedle Wadi',
    community: DEMO_COMMUNITIES[1],
    organizationId: 'org-1',
    organization: { id: 'org-1', name: DEMO_ORGS[0].name, code: 'SGP-MH' },
    notes: 'Chlorination check due before winter.',
    qrToken: 'WW-00004',
    qrUrl: '/source/WW-00004',
    lastInspectionDate: daysAgoIso(98),
    nextInspectionDate: daysAgoIso(8),
    isArchived: false,
    photos: [],
    createdAt: daysAgoIso(300),
    updatedAt: daysAgoIso(8),
  },
  {
    id: 's-5',
    sourceCode: 'WW-00005',
    name: 'Pimpalgaon Solar Borehole Pump',
    type: 'BOREHOLE',
    description: 'Solar-powered submersible borehole feeding mini-tank.',
    address: 'Bazar Peth, Pimpalgaon',
    latitude: 19.8304,
    longitude: 73.9735,
    installationDate: '2023-05-19T00:00:00.000Z',
    status: 'OUT_OF_SERVICE',
    communityId: 'c-3',
    communityName: 'Pimpalgaon',
    community: DEMO_COMMUNITIES[2],
    organizationId: 'org-1',
    organization: { id: 'org-1', name: DEMO_ORGS[0].name, code: 'SGP-MH' },
    notes: 'Pump rod/controller fault reported by residents.',
    qrToken: 'WW-00005',
    qrUrl: '/source/WW-00005',
    lastInspectionDate: daysAgoIso(32),
    nextInspectionDate: daysAheadIso(28),
    isArchived: false,
    photos: [],
    createdAt: daysAgoIso(140),
    updatedAt: daysAgoIso(1),
  },
  {
    id: 's-6',
    sourceCode: 'WW-00006',
    name: 'East Hamlet Distribution Pipeline',
    type: 'PIPELINE',
    description: 'HDPE main distribution line connecting tank to Pimpalgaon east.',
    address: 'Shivar Road Junction, Pimpalgaon',
    latitude: 19.8271,
    longitude: 73.9698,
    installationDate: '2020-08-12T00:00:00.000Z',
    status: 'OPERATIONAL',
    communityId: 'c-3',
    communityName: 'Pimpalgaon',
    community: DEMO_COMMUNITIES[2],
    organizationId: 'org-1',
    organization: { id: 'org-1', name: DEMO_ORGS[0].name, code: 'SGP-MH' },
    notes: 'Joint clamped and pressure tested.',
    qrToken: 'WW-00006',
    qrUrl: '/source/WW-00006',
    lastInspectionDate: daysAgoIso(12),
    nextInspectionDate: daysAheadIso(78),
    isArchived: false,
    photos: [],
    createdAt: daysAgoIso(220),
    updatedAt: daysAgoIso(12),
  },
  {
    id: 's-7',
    sourceCode: 'WW-00007',
    name: 'Nimgaon Bio-Sand Filtration Point',
    type: 'WATER_TREATMENT_POINT',
    description: 'Community slow-sand & chlorination treatment kiosk.',
    address: 'Near Anganwadi Center, Nimgaon',
    latitude: 19.8736,
    longitude: 73.9849,
    installationDate: '2023-09-05T00:00:00.000Z',
    status: 'OPERATIONAL',
    communityId: 'c-4',
    communityName: 'Nimgaon',
    community: DEMO_COMMUNITIES[3],
    organizationId: 'org-1',
    organization: { id: 'org-1', name: DEMO_ORGS[0].name, code: 'SGP-MH' },
    notes: 'Turbidity < 2 NTU in latest test.',
    qrToken: 'WW-00007',
    qrUrl: '/source/WW-00007',
    lastInspectionDate: daysAgoIso(10),
    nextInspectionDate: daysAheadIso(50),
    isArchived: false,
    photos: [],
    createdAt: daysAgoIso(120),
    updatedAt: daysAgoIso(10),
  },
  {
    id: 's-8',
    sourceCode: 'WW-00008',
    name: 'Nimgaon Bus Stand Hand Pump',
    type: 'HAND_PUMP',
    description: 'Roadside public hand pump for commuters and bazaar area.',
    address: 'Bus Stand Corner, Nimgaon',
    latitude: 19.8758,
    longitude: 73.9815,
    installationDate: '2018-02-14T00:00:00.000Z',
    status: 'LIMITED_SERVICE',
    communityId: 'c-4',
    communityName: 'Nimgaon',
    community: DEMO_COMMUNITIES[3],
    organizationId: 'org-1',
    organization: { id: 'org-1', name: DEMO_ORGS[0].name, code: 'SGP-MH' },
    notes: 'Requires frequent priming during afternoon hours.',
    qrToken: 'WW-00008',
    qrUrl: '/source/WW-00008',
    lastInspectionDate: daysAgoIso(55),
    nextInspectionDate: daysAheadIso(2),
    isArchived: false,
    photos: [],
    createdAt: daysAgoIso(250),
    updatedAt: daysAgoIso(5),
  },
  {
    id: 's-9',
    sourceCode: 'WW-00009',
    name: 'Malegaon Canal Side Treatment Kiosk',
    type: 'WATER_TREATMENT_POINT',
    description: 'RO & UV community drinking water ATM.',
    address: 'Gram Sachivalaya Yard, Malegaon Budruk',
    latitude: 18.1489,
    longitude: 74.5112,
    installationDate: '2024-01-10T00:00:00.000Z',
    status: 'OPERATIONAL',
    communityId: 'c-5',
    communityName: 'Malegaon Budruk',
    community: DEMO_COMMUNITIES[4],
    organizationId: 'org-2',
    organization: { id: 'org-2', name: DEMO_ORGS[1].name, code: 'BVR-TRUST' },
    notes: 'Operated by Bhima Valley Trust.',
    qrToken: 'WW-00009',
    qrUrl: '/source/WW-00009',
    lastInspectionDate: daysAgoIso(14),
    nextInspectionDate: daysAheadIso(76),
    isArchived: false,
    photos: [],
    createdAt: daysAgoIso(90),
    updatedAt: daysAgoIso(14),
  },
  {
    id: 's-10',
    sourceCode: 'WW-00010',
    name: 'Old Primary Well (Decommissioned)',
    type: 'WELL',
    description: 'Historic stone well closed after borehole installation.',
    address: 'Old Chawdi, Deogaon',
    latitude: 19.8431,
    longitude: 73.9949,
    installationDate: '1998-05-01T00:00:00.000Z',
    status: 'OUT_OF_SERVICE',
    communityId: 'c-1',
    communityName: 'Deogaon',
    community: DEMO_COMMUNITIES[0],
    organizationId: 'org-1',
    organization: { id: 'org-1', name: DEMO_ORGS[0].name, code: 'SGP-MH' },
    notes: 'Archived safely; covered with grill.',
    qrToken: 'WW-00010',
    qrUrl: '/source/WW-00010',
    isArchived: true,
    archivedAt: daysAgoIso(90),
    photos: [],
    createdAt: daysAgoIso(400),
    updatedAt: daysAgoIso(90),
  },
];

const DEMO_ISSUES: Issue[] = [
  {
    id: 'iss-1',
    issueCode: 'ISS-2026-0001',
    waterSourceId: 's-1',
    organizationId: 'org-1',
    category: 'LOW_FLOW',
    priority: 'MEDIUM',
    status: 'RESOLVED',
    description: 'Handle felt loose and water output dropped by half.',
    reporterName: 'Ganesh Bhosale',
    isPublicReport: true,
    assignedToId: 'u-5',
    assignedTo: { id: 'u-5', fullName: 'Ramesh Jadhav', phone: '+91-98220-11005' },
    resolutionNotes: 'Replaced worn leather bucket washer and tightened connecting rod.',
    reportedAt: daysAgoIso(75),
    resolvedAt: daysAgoIso(73),
    updatedAt: daysAgoIso(73),
    waterSource: DEMO_SOURCES[0],
    photos: [],
    history: [
      { id: 'ih-1', fromStatus: null, toStatus: 'REPORTED', changedByName: 'Ganesh Bhosale', note: 'Submitted via public QR reporting portal', createdAt: daysAgoIso(75) },
      { id: 'ih-2', fromStatus: 'REPORTED', toStatus: 'ASSIGNED', changedByName: 'Rajesh Kulkarni', note: 'Assigned to Ramesh Jadhav', createdAt: daysAgoIso(74) },
      { id: 'ih-3', fromStatus: 'ASSIGNED', toStatus: 'RESOLVED', changedByName: 'Ramesh Jadhav', note: 'Washer replaced and tested', createdAt: daysAgoIso(73) },
    ],
  },
  {
    id: 'iss-2',
    issueCode: 'ISS-2026-0002',
    waterSourceId: 's-6',
    organizationId: 'org-1',
    category: 'LEAK',
    priority: 'HIGH',
    status: 'RESOLVED',
    description: 'Pipe coupling leaking heavily near road culvert.',
    reporterName: 'Kavita More',
    isPublicReport: true,
    assignedToId: 'u-5',
    assignedTo: { id: 'u-5', fullName: 'Ramesh Jadhav', phone: '+91-98220-11005' },
    resolutionNotes: 'Installed new 63mm HDPE compression coupler and pressure-tested.',
    reportedAt: daysAgoIso(45),
    resolvedAt: daysAgoIso(43),
    updatedAt: daysAgoIso(43),
    waterSource: DEMO_SOURCES[5],
    photos: [],
    history: [
      { id: 'ih-4', fromStatus: null, toStatus: 'REPORTED', changedByName: 'Kavita More', note: 'Public QR report', createdAt: daysAgoIso(45) },
      { id: 'ih-5', fromStatus: 'REPORTED', toStatus: 'RESOLVED', changedByName: 'Ramesh Jadhav', note: 'Leak stopped completely', createdAt: daysAgoIso(43) },
    ],
  },
  {
    id: 'iss-3',
    issueCode: 'ISS-2026-0003',
    waterSourceId: 's-3',
    organizationId: 'org-1',
    category: 'PHYSICAL_DAMAGE',
    priority: 'HIGH',
    status: 'REPAIR_IN_PROGRESS',
    description: 'Two taps broken at standpost; water wasting continuously.',
    reporterName: 'Suresh Kale',
    reporterContact: '+91-97650-33221',
    isPublicReport: true,
    assignedToId: 'u-5',
    assignedTo: { id: 'u-5', fullName: 'Ramesh Jadhav', phone: '+91-98220-11005' },
    reportedAt: daysAgoIso(3),
    updatedAt: daysAgoIso(1),
    waterSource: DEMO_SOURCES[2],
    photos: [],
    history: [
      { id: 'ih-6', fromStatus: null, toStatus: 'REPORTED', changedByName: 'Suresh Kale', note: 'Submitted via QR scan', createdAt: daysAgoIso(3) },
      { id: 'ih-7', fromStatus: 'REPORTED', toStatus: 'ASSIGNED', changedByName: 'Rajesh Kulkarni', note: 'Assigned to Ramesh Jadhav', createdAt: daysAgoIso(2) },
      { id: 'ih-8', fromStatus: 'ASSIGNED', toStatus: 'REPAIR_IN_PROGRESS', changedByName: 'Ramesh Jadhav', note: 'Shut off branch valve, fitting brass taps', createdAt: daysAgoIso(1) },
    ],
  },
  {
    id: 'iss-4',
    issueCode: 'ISS-2026-0005',
    waterSourceId: 's-5',
    organizationId: 'org-1',
    category: 'BROKEN_PUMP',
    priority: 'CRITICAL',
    status: 'CONFIRMED',
    description: 'Solar pump motor stopped running completely; 300+ households affected.',
    reporterName: 'Savita Thorat',
    isPublicReport: true,
    reportedAt: daysAgoIso(1),
    updatedAt: daysAgoIso(0),
    waterSource: DEMO_SOURCES[4],
    photos: [],
    history: [
      { id: 'ih-9', fromStatus: null, toStatus: 'REPORTED', changedByName: 'Savita Thorat', note: 'Submitted via public QR portal', createdAt: daysAgoIso(1) },
      { id: 'ih-10', fromStatus: 'REPORTED', toStatus: 'CONFIRMED', changedByName: 'Rajesh Kulkarni', note: 'Verified by committee; awaiting technician', createdAt: daysAgoIso(0) },
    ],
  },
  {
    id: 'iss-5',
    issueCode: 'ISS-2026-0006',
    waterSourceId: 's-2',
    organizationId: 'org-1',
    category: 'LEAK',
    priority: 'MEDIUM',
    status: 'REPORTED',
    description: 'Slow drip from main tank valve chamber.',
    reporterName: 'Prakash Wagh',
    isPublicReport: true,
    reportedAt: daysAgoIso(0),
    updatedAt: daysAgoIso(0),
    waterSource: DEMO_SOURCES[1],
    photos: [],
    history: [
      { id: 'ih-11', fromStatus: null, toStatus: 'REPORTED', changedByName: 'Prakash Wagh', note: 'Submitted via public QR portal', createdAt: daysAgoIso(0) },
    ],
  },
];

const DEMO_REPAIRS: RepairAssignment[] = [
  {
    id: 'rep-1',
    repairCode: 'REP-2026-0001',
    issueId: 'iss-2',
    waterSourceId: 's-6',
    organizationId: 'org-1',
    assignedWorkerId: 'u-5',
    status: 'COMPLETED',
    assignedAt: daysAgoIso(45),
    startedAt: daysAgoIso(44),
    completedAt: daysAgoIso(43),
    updatedAt: daysAgoIso(43),
    notes: 'Priority pipeline leak repair',
    assignedWorker: { id: 'u-5', fullName: 'Ramesh Jadhav', phone: '+91-98220-11005' },
    assignedBy: { id: 'u-2', fullName: 'Rajesh Kulkarni' },
    waterSource: DEMO_SOURCES[5],
    issue: DEMO_ISSUES[1],
    records: [
      {
        id: 'rec-1',
        workDescription: 'Replaced cracked 63mm HDPE elbow and tested supply line pressure.',
        materialsUsed: '1x 63mm HDPE compression elbow, Teflon tape, PVC sealant',
        resolutionNotes: 'Zero seepage observed after 30-minute full pressure release.',
        durationMinutes: 95,
        createdAt: daysAgoIso(43),
        photos: [],
      },
    ],
  },
  {
    id: 'rep-2',
    repairCode: 'REP-2026-0002',
    issueId: 'iss-3',
    waterSourceId: 's-3',
    organizationId: 'org-1',
    assignedWorkerId: 'u-5',
    status: 'IN_PROGRESS',
    assignedAt: daysAgoIso(2),
    startedAt: daysAgoIso(1),
    updatedAt: daysAgoIso(1),
    notes: 'Replace two damaged bib cocks and inspect platform drainage.',
    assignedWorker: { id: 'u-5', fullName: 'Ramesh Jadhav', phone: '+91-98220-11005' },
    assignedBy: { id: 'u-2', fullName: 'Rajesh Kulkarni' },
    waterSource: DEMO_SOURCES[2],
    issue: DEMO_ISSUES[2],
    records: [],
  },
  {
    id: 'rep-3',
    repairCode: 'REP-2026-0003',
    issueId: 'iss-1',
    waterSourceId: 's-1',
    organizationId: 'org-1',
    assignedWorkerId: 'u-5',
    status: 'COMPLETED',
    assignedAt: daysAgoIso(74),
    startedAt: daysAgoIso(74),
    completedAt: daysAgoIso(73),
    updatedAt: daysAgoIso(73),
    notes: 'Routine hand pump cylinder cup washer replacement',
    assignedWorker: { id: 'u-5', fullName: 'Ramesh Jadhav', phone: '+91-98220-11005' },
    assignedBy: { id: 'u-2', fullName: 'Rajesh Kulkarni' },
    waterSource: DEMO_SOURCES[0],
    issue: DEMO_ISSUES[0],
    records: [
      {
        id: 'rec-2',
        workDescription: 'Pulled upper pump rods and fitted new nitrile cup washers.',
        materialsUsed: '2x India Mark II nitrile washers, 1x axle pin',
        resolutionNotes: 'Normal discharge restored (18 L/min).',
        durationMinutes: 65,
        createdAt: daysAgoIso(73),
        photos: [],
      },
    ],
  },
];

const DEMO_INSPECTIONS: Inspection[] = [
  {
    id: 'ins-1',
    inspectionCode: 'INS-2026-0001',
    waterSourceId: 's-1',
    organizationId: 'org-1',
    inspectorId: 'u-4',
    scheduledDate: daysAgoIso(18),
    completedDate: daysAgoIso(18),
    status: 'COMPLETED',
    result: 'SATISFACTORY',
    sourceCondition: 'OPERATIONAL',
    observations: 'Pump handle smooth, platform clean and well drained.',
    nextInspectionDate: daysAheadIso(72),
    isOverdue: false,
    updatedAt: daysAgoIso(18),
    waterSource: DEMO_SOURCES[0],
    inspector: { id: 'u-4', fullName: 'Vikram Shinde', phone: '+91-98220-11004' },
    photos: [],
  },
  {
    id: 'ins-2',
    inspectionCode: 'INS-2026-0002',
    waterSourceId: 's-7',
    organizationId: 'org-1',
    inspectorId: 'u-4',
    scheduledDate: daysAgoIso(10),
    completedDate: daysAgoIso(10),
    status: 'COMPLETED',
    result: 'SATISFACTORY',
    sourceCondition: 'OPERATIONAL',
    observations: 'Residual chlorine 0.3 mg/L; sand bed clean.',
    nextInspectionDate: daysAheadIso(50),
    isOverdue: false,
    updatedAt: daysAgoIso(10),
    waterSource: DEMO_SOURCES[6],
    inspector: { id: 'u-4', fullName: 'Vikram Shinde', phone: '+91-98220-11004' },
    photos: [],
  },
  {
    id: 'ins-3',
    inspectionCode: 'INS-2026-0003',
    waterSourceId: 's-4',
    organizationId: 'org-1',
    inspectorId: 'u-4',
    scheduledDate: daysAgoIso(8),
    status: 'SCHEDULED',
    observations: 'Pre-winter chlorination & parapet check.',
    isOverdue: true,
    updatedAt: daysAgoIso(20),
    waterSource: DEMO_SOURCES[3],
    inspector: { id: 'u-4', fullName: 'Vikram Shinde', phone: '+91-98220-11004' },
    photos: [],
  },
  {
    id: 'ins-4',
    inspectionCode: 'INS-2026-0004',
    waterSourceId: 's-2',
    organizationId: 'org-1',
    inspectorId: 'u-4',
    scheduledDate: daysAheadIso(5),
    status: 'SCHEDULED',
    observations: 'Check overhead tank valve chamber seepage.',
    isOverdue: false,
    updatedAt: daysAgoIso(5),
    waterSource: DEMO_SOURCES[1],
    inspector: { id: 'u-4', fullName: 'Vikram Shinde', phone: '+91-98220-11004' },
    photos: [],
  },
  {
    id: 'ins-5',
    inspectionCode: 'INS-2026-0005',
    waterSourceId: 's-8',
    organizationId: 'org-1',
    inspectorId: 'u-4',
    scheduledDate: daysAheadIso(2),
    status: 'SCHEDULED',
    observations: 'Check hand pump priming & foot valve.',
    isOverdue: false,
    updatedAt: daysAgoIso(3),
    waterSource: DEMO_SOURCES[7],
    inspector: { id: 'u-4', fullName: 'Vikram Shinde', phone: '+91-98220-11004' },
    photos: [],
  },
];

const DEMO_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n-1',
    type: 'CRITICAL_ISSUE',
    title: 'Critical issue reported at WW-00005',
    message: 'ISS-2026-0005 (BROKEN_PUMP) reported for Pimpalgaon Solar Borehole Pump.',
    titleKey: 'notifications.criticalIssueTitle',
    messageKey: 'notifications.newIssueMsg',
    metadata: {
      issueCode: 'ISS-2026-0005',
      sourceCode: 'WW-00005',
      sourceName: 'Pimpalgaon Solar Borehole Pump',
      category: 'BROKEN_PUMP',
    },
    entityType: 'ISSUE',
    entityId: 'iss-4',
    isRead: false,
    createdAt: daysAgoIso(1),
  },
  {
    id: 'n-2',
    type: 'NEW_ISSUE',
    title: 'New issue reported at WW-00002',
    message: 'ISS-2026-0006 (LEAK) reported for Gram Panchayat Overhead Water Tank.',
    titleKey: 'notifications.newIssueTitle',
    messageKey: 'notifications.newIssueMsg',
    metadata: {
      issueCode: 'ISS-2026-0006',
      sourceCode: 'WW-00002',
      sourceName: 'Gram Panchayat Overhead Water Tank',
      category: 'LEAK',
    },
    entityType: 'ISSUE',
    entityId: 'iss-5',
    isRead: false,
    createdAt: daysAgoIso(0),
  },
];

const OPEN_STATUSES: IssueStatus[] = [
  'REPORTED',
  'CONFIRMED',
  'ASSIGNED',
  'REPAIR_IN_PROGRESS',
];

function getOpenCount(sourceId: string) {
  return DEMO_ISSUES.filter(
    (i) => i.waterSourceId === sourceId && OPEN_STATUSES.includes(i.status)
  ).length;
}

function getDemoCurrentUser(): AuthUser {
  try {
    const raw = localStorage.getItem('waterwatch_cached_user');
    if (raw) return JSON.parse(raw) as AuthUser;
  } catch {
    // ignore
  }
  return DEMO_USERS[0];
}

function parseBody(body?: BodyInit | null): Record<string, string> {
  if (!body) return {};
  if (body instanceof FormData) {
    const obj: Record<string, string> = {};
    body.forEach((v, k) => {
      if (typeof v === 'string') obj[k] = v;
    });
    return obj;
  }
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as Record<string, string>;
    } catch {
      return {};
    }
  }
  return {};
}

export async function handleDemoRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const parsed = new URL(url, window.location.origin);
  const path = parsed.pathname;
  const method = (options.method || 'GET').toUpperCase();
  const body = parseBody(options.body);

  // AUTH
  if (path === '/api/auth/login' && method === 'POST') {
    const email = (body.email || '').trim().toLowerCase();
    const user = DEMO_USERS.find((u) => u.email === email);
    if (!user || body.password !== 'WaterWatch@2026') {
      throw new ApiError(401, 'Invalid email or password (Demo: WaterWatch@2026)');
    }
    return { token: `demo-token-${user.id}`, user } as T;
  }
  if (path === '/api/auth/logout' && method === 'POST') {
    return { success: true } as T;
  }
  if (path === '/api/auth/me') {
    return { user: getDemoCurrentUser() } as T;
  }
  if (path === '/api/auth/profile' && method === 'PATCH') {
    const cur = getDemoCurrentUser();
    const updated = {
      ...cur,
      ...(body.fullName ? { fullName: body.fullName } : {}),
      ...(body.phone !== undefined ? { phone: body.phone } : {}),
      ...(body.preferredLanguage
        ? { preferredLanguage: body.preferredLanguage as 'en' | 'hi' | 'mr' }
        : {}),
    };
    return { user: updated } as T;
  }
  if (path === '/api/auth/sessions') {
    return {
      sessions: [
        {
          id: 'demo-sess-1',
          userAgent: navigator.userAgent,
          createdAt: daysAgoIso(0),
          isCurrent: true,
        },
      ],
    } as T;
  }
  if (path.startsWith('/api/auth/password-reset/')) {
    return {
      message: 'Demo mode: use password WaterWatch@2026 for seeded accounts.',
      devResetToken: 'DEMO-RESET-TOKEN',
    } as T;
  }

  // PUBLIC SOURCES & REPORTING
  if (path.startsWith('/api/public/sources/')) {
    const code = decodeURIComponent(path.split('/').pop() || '').toUpperCase();
    const src = DEMO_SOURCES.find((s) => s.sourceCode === code);
    if (!src) {
      throw new ApiError(404, 'Water source not found', 'SOURCE_NOT_FOUND');
    }
    if (src.isArchived) {
      throw new ApiError(
        410,
        'This water source has been archived',
        'SOURCE_ARCHIVED',
        { source: { sourceCode: src.sourceCode, name: src.name } }
      );
    }
    return { source: { ...src, openIssueCount: getOpenCount(src.id) } } as T;
  }

  if (path === '/api/public/reports' && method === 'POST') {
    const src = DEMO_SOURCES.find(
      (s) => s.sourceCode === (body.sourceCode || '').toUpperCase()
    );
    if (!src) throw new ApiError(404, 'Water source not found');
    const code = `ISS-2026-${String(DEMO_ISSUES.length + 10).padStart(4, '0')}`;
    const cat = (body.category || 'OTHER') as IssueCategory;
    const priority: IssuePriority =
      cat === 'UNSAFE_APPEARANCE'
        ? 'CRITICAL'
        : cat === 'NO_WATER' || cat === 'BROKEN_PUMP'
          ? 'HIGH'
          : 'MEDIUM';
    const newIssue: Issue = {
      id: `iss-${Date.now()}`,
      issueCode: code,
      waterSourceId: src.id,
      organizationId: src.organizationId,
      category: cat,
      priority,
      status: 'REPORTED',
      description: body.description || null,
      reporterName: body.reporterName || null,
      reporterContact: body.reporterContact || null,
      isPublicReport: true,
      reportedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      waterSource: src,
      photos: [],
      history: [
        {
          id: `ih-${Date.now()}`,
          fromStatus: null,
          toStatus: 'REPORTED',
          changedByName: body.reporterName || 'Community Resident',
          note: 'Submitted via public QR reporting portal',
          createdAt: new Date().toISOString(),
        },
      ],
    };
    DEMO_ISSUES.unshift(newIssue);
    DEMO_NOTIFICATIONS.unshift({
      id: `n-${Date.now()}`,
      type: priority === 'CRITICAL' ? 'CRITICAL_ISSUE' : 'NEW_ISSUE',
      title: `New issue reported at ${src.sourceCode}`,
      message: `${code} (${cat}) reported for ${src.name}.`,
      titleKey:
        priority === 'CRITICAL'
          ? 'notifications.criticalIssueTitle'
          : 'notifications.newIssueTitle',
      messageKey: 'notifications.newIssueMsg',
      metadata: {
        issueCode: code,
        sourceCode: src.sourceCode,
        sourceName: src.name,
        category: cat,
        priority,
      },
      entityType: 'ISSUE',
      entityId: newIssue.id,
      isRead: false,
      createdAt: newIssue.reportedAt,
    });
    window.dispatchEvent(
      new CustomEvent('waterwatch:demo-issue-created', {
        detail: {
          issueId: newIssue.id,
          issueCode: newIssue.issueCode,
          sourceCode: src.sourceCode,
          sourceName: src.name,
          communityName: src.communityName,
          category: newIssue.category,
          priority: newIssue.priority,
          description: newIssue.description,
          reportedAt: newIssue.reportedAt,
        },
      })
    );
    return { issue: newIssue } as T;
  }

  if (path.startsWith('/api/public/issues/') && path.endsWith('/status')) {
    const code = decodeURIComponent(path.split('/')[4] || '').toUpperCase();
    const iss = DEMO_ISSUES.find((i) => i.issueCode === code);
    if (!iss) throw new ApiError(404, 'Issue ID not found');
    return { issue: iss } as T;
  }

  // SOURCES
  if (path === '/api/sources' && method === 'GET') {
    const search = (parsed.searchParams.get('search') || '').trim().toLowerCase();
    const type = parsed.searchParams.get('type');
    const status = parsed.searchParams.get('status');
    const communityId = parsed.searchParams.get('communityId');
    const includeArchived = parsed.searchParams.get('includeArchived') === 'true';
    const needsInspection = parsed.searchParams.get('needsInspection') === 'true';
    const hasOpenIssue = parsed.searchParams.get('hasOpenIssue') === 'true';

    const filtered = DEMO_SOURCES.filter((s) => {
      if (!includeArchived && s.isArchived) return false;
      if (type && s.type !== type) return false;
      if (status && s.status !== status) return false;
      if (communityId && s.communityId !== communityId) return false;
      if (needsInspection && s.status !== 'NEEDS_INSPECTION') return false;
      if (hasOpenIssue && getOpenCount(s.id) === 0) return false;
      if (
        search &&
        ![s.name, s.sourceCode, s.address, s.communityName]
          .join(' ')
          .toLowerCase()
          .includes(search)
      ) {
        return false;
      }
      return true;
    }).map((s) => ({ ...s, openIssueCount: getOpenCount(s.id) }));

    return {
      sources: filtered,
      pagination: { total: filtered.length, page: 1, pageSize: filtered.length, totalPages: 1 },
    } as T;
  }

  if (path === '/api/sources' && method === 'POST') {
    const code = `WW-${String(DEMO_SOURCES.length + 1).padStart(5, '0')}`;
    const comm = DEMO_COMMUNITIES.find((c) => c.id === body.communityId);
    const created: WaterSource = {
      id: `s-${Date.now()}`,
      sourceCode: code,
      name: body.name,
      type: (body.type as WaterSourceType) || 'HAND_PUMP',
      description: body.description || '',
      address: body.address || '',
      latitude: Number(body.latitude || 19.845),
      longitude: Number(body.longitude || 73.998),
      status: (body.status as WaterSourceStatus) || 'OPERATIONAL',
      communityId: comm?.id || null,
      communityName: comm?.name || body.communityName || 'Deogaon',
      community: comm || null,
      organizationId: body.organizationId || 'org-1',
      organization: { id: 'org-1', name: DEMO_ORGS[0].name, code: 'SGP-MH' },
      notes: body.notes || null,
      qrToken: code,
      qrUrl: `${window.location.origin}/source/${code}`,
      isArchived: false,
      photos: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    DEMO_SOURCES.unshift(created);
    return { source: created } as T;
  }

  if (path.startsWith('/api/sources/') && method === 'GET') {
    const segs = path.split('/');
    const idOrCode = segs[3];
    const src = DEMO_SOURCES.find(
      (s) => s.id === idOrCode || s.sourceCode === idOrCode.toUpperCase()
    );
    if (!src) throw new ApiError(404, 'Water source not found');
    const qrPngDataUrl = await QRCode.toDataURL(
      `${window.location.origin}/source/${src.sourceCode}`,
      { width: 320, margin: 2 }
    );
    if (segs[4] === 'qr') {
      return {
        sourceCode: src.sourceCode,
        name: src.name,
        qrPngDataUrl,
        pngDataUrl: qrPngDataUrl,
      } as T;
    }
    return {
      source: {
        ...src,
        openIssueCount: getOpenCount(src.id),
        issues: DEMO_ISSUES.filter((i) => i.waterSourceId === src.id),
        inspections: DEMO_INSPECTIONS.filter((ins) => ins.waterSourceId === src.id),
        repairAssignments: DEMO_REPAIRS.filter((r) => r.waterSourceId === src.id),
        qrPngDataUrl,
      },
    } as T;
  }

  if (path.startsWith('/api/sources/') && method === 'PATCH') {
    const id = path.split('/')[3];
    const idx = DEMO_SOURCES.findIndex((s) => s.id === id);
    if (idx === -1) throw new ApiError(404, 'Water source not found');
    DEMO_SOURCES[idx] = {
      ...DEMO_SOURCES[idx],
      ...(body as Partial<WaterSource>),
      latitude: body.latitude !== undefined ? Number(body.latitude) : DEMO_SOURCES[idx].latitude,
      longitude: body.longitude !== undefined ? Number(body.longitude) : DEMO_SOURCES[idx].longitude,
      updatedAt: new Date().toISOString(),
    };
    return { source: DEMO_SOURCES[idx] } as T;
  }

  if (path.endsWith('/archive') && method === 'POST') {
    const id = path.split('/')[3];
    const src = DEMO_SOURCES.find((s) => s.id === id);
    if (src) {
      src.isArchived = true;
      src.archivedAt = new Date().toISOString();
    }
    return { source: src } as T;
  }

  if (path.endsWith('/restore') && method === 'POST') {
    const id = path.split('/')[3];
    const src = DEMO_SOURCES.find((s) => s.id === id);
    if (src) {
      src.isArchived = false;
      src.archivedAt = null;
    }
    return { source: src } as T;
  }

  // ISSUES
  if (path === '/api/issues' && method === 'GET') {
    const search = (parsed.searchParams.get('search') || '').trim().toLowerCase();
    const status = parsed.searchParams.get('status');
    const priority = parsed.searchParams.get('priority');
    const category = parsed.searchParams.get('category');

    const filtered = DEMO_ISSUES.filter((i) => {
      if (status && i.status !== status) return false;
      if (priority && i.priority !== priority) return false;
      if (category && i.category !== category) return false;
      if (
        search &&
        ![i.issueCode, i.waterSource.name, i.waterSource.sourceCode, i.waterSource.communityName]
          .join(' ')
          .toLowerCase()
          .includes(search)
      ) {
        return false;
      }
      return true;
    });

    return {
      issues: filtered,
      pagination: { total: filtered.length, page: 1, pageSize: 50, totalPages: 1 },
    } as T;
  }

  if (path === '/api/issues' && method === 'POST') {
    const src = DEMO_SOURCES.find((s) => s.id === body.waterSourceId) || DEMO_SOURCES[0];
    const code = `ISS-2026-${String(DEMO_ISSUES.length + 10).padStart(4, '0')}`;
    const curUser = getDemoCurrentUser();
    const newIssue: Issue = {
      id: `iss-${Date.now()}`,
      issueCode: code,
      waterSourceId: src.id,
      organizationId: src.organizationId,
      category: (body.category as IssueCategory) || 'OTHER',
      priority: (body.priority as IssuePriority) || 'MEDIUM',
      status: 'CONFIRMED',
      description: body.description || null,
      isPublicReport: false,
      reportedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      waterSource: src,
      photos: [],
      history: [
        {
          id: `ih-${Date.now()}`,
          fromStatus: null,
          toStatus: 'CONFIRMED',
          changedByName: curUser.fullName,
          note: 'Logged internally by authorized staff',
          createdAt: new Date().toISOString(),
        },
      ],
    };
    DEMO_ISSUES.unshift(newIssue);
    window.dispatchEvent(
      new CustomEvent('waterwatch:demo-issue-created', {
        detail: {
          issueId: newIssue.id,
          issueCode: newIssue.issueCode,
          sourceCode: src.sourceCode,
          sourceName: src.name,
          communityName: src.communityName,
          category: newIssue.category,
          priority: newIssue.priority,
          description: newIssue.description,
          reportedAt: newIssue.reportedAt,
        },
      })
    );
    return { issue: newIssue } as T;
  }

  if (path.startsWith('/api/issues/') && path.endsWith('/assign-repair') && method === 'POST') {
    const id = path.split('/')[3];
    const iss = DEMO_ISSUES.find((i) => i.id === id);
    const worker = DEMO_USERS.find((u) => u.id === body.workerId) || DEMO_USERS[4];
    if (!iss) throw new ApiError(404, 'Issue not found');
    const repCode = `REP-2026-${String(DEMO_REPAIRS.length + 10).padStart(4, '0')}`;
    const assignment: RepairAssignment = {
      id: `rep-${Date.now()}`,
      repairCode: repCode,
      issueId: iss.id,
      waterSourceId: iss.waterSourceId,
      organizationId: iss.organizationId,
      assignedWorkerId: worker.id,
      status: 'ASSIGNED',
      assignedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      notes: body.notes || null,
      assignedWorker: { id: worker.id, fullName: worker.fullName, phone: worker.phone },
      waterSource: DEMO_SOURCES.find((s) => s.id === iss.waterSourceId) || DEMO_SOURCES[0],
      issue: iss,
      records: [],
    };
    DEMO_REPAIRS.unshift(assignment);
    iss.status = 'ASSIGNED';
    iss.assignedToId = worker.id;
    iss.assignedTo = { id: worker.id, fullName: worker.fullName, phone: worker.phone };
    iss.history = [
      ...(iss.history || []),
      {
        id: `ih-${Date.now()}`,
        fromStatus: iss.status,
        toStatus: 'ASSIGNED',
        changedByName: getDemoCurrentUser().fullName,
        note: `Assigned ${repCode} to ${worker.fullName}`,
        createdAt: new Date().toISOString(),
      },
    ];
    return { assignment, issue: iss } as T;
  }

  if (path.startsWith('/api/issues/') && method === 'GET') {
    const id = path.split('/')[3];
    const iss = DEMO_ISSUES.find((i) => i.id === id);
    if (!iss) throw new ApiError(404, 'Issue not found');
    return { issue: iss } as T;
  }

  if (path.startsWith('/api/issues/') && method === 'PATCH') {
    const id = path.split('/')[3];
    const iss = DEMO_ISSUES.find((i) => i.id === id);
    if (!iss) throw new ApiError(404, 'Issue not found');
    const prev = iss.status;
    if (body.status) iss.status = body.status as IssueStatus;
    if (body.priority) iss.priority = body.priority as IssuePriority;
    if (body.internalNotes !== undefined) iss.internalNotes = body.internalNotes;
    if (body.resolutionNotes !== undefined) iss.resolutionNotes = body.resolutionNotes;
    if (body.status && body.status !== prev) {
      iss.history = [
        ...(iss.history || []),
        {
          id: `ih-${Date.now()}`,
          fromStatus: prev,
          toStatus: iss.status,
          changedByName: getDemoCurrentUser().fullName,
          note: body.note || body.resolutionNotes || null,
          createdAt: new Date().toISOString(),
        },
      ];
    }
    return { issue: iss } as T;
  }

  // REPAIRS
  if (path === '/api/repairs' && method === 'GET') {
    return { repairs: DEMO_REPAIRS } as T;
  }
  if (path.startsWith('/api/repairs/') && path.endsWith('/start') && method === 'POST') {
    const id = path.split('/')[3];
    const rep = DEMO_REPAIRS.find((r) => r.id === id);
    if (rep) {
      rep.status = 'IN_PROGRESS';
      rep.startedAt = new Date().toISOString();
    }
    return { repair: rep } as T;
  }
  if (path.startsWith('/api/repairs/') && path.endsWith('/complete') && method === 'POST') {
    const id = path.split('/')[3];
    const rep = DEMO_REPAIRS.find((r) => r.id === id);
    if (rep) {
      rep.status = body.outcome === 'UNABLE_TO_COMPLETE' ? 'UNABLE_TO_COMPLETE' : 'COMPLETED';
      rep.completedAt = new Date().toISOString();
      rep.records = [
        ...(rep.records || []),
        {
          id: `rec-${Date.now()}`,
          workDescription: body.workDescription || 'Completed repair',
          materialsUsed: body.materialsUsed || null,
          resolutionNotes: body.resolutionNotes || null,
          durationMinutes: 45,
          createdAt: new Date().toISOString(),
          photos: [],
        },
      ];
      const iss = DEMO_ISSUES.find((i) => i.id === rep.issueId);
      if (iss) iss.status = rep.status === 'COMPLETED' ? 'RESOLVED' : 'UNABLE_TO_RESOLVE';
      const src = DEMO_SOURCES.find((s) => s.id === rep.waterSourceId);
      if (src && body.resultingSourceStatus) {
        src.status = body.resultingSourceStatus as WaterSourceStatus;
      }
    }
    return { repair: rep } as T;
  }

  // INSPECTIONS
  if (path === '/api/inspections' && method === 'GET') {
    return { inspections: DEMO_INSPECTIONS } as T;
  }
  if (path === '/api/inspections' && method === 'POST') {
    const src = DEMO_SOURCES.find((s) => s.id === body.waterSourceId) || DEMO_SOURCES[0];
    const ins: Inspection = {
      id: `ins-${Date.now()}`,
      inspectionCode: `INS-2026-${String(DEMO_INSPECTIONS.length + 10).padStart(4, '0')}`,
      waterSourceId: src.id,
      organizationId: src.organizationId,
      inspectorId: body.inspectorId || 'u-4',
      scheduledDate: body.scheduledDate || daysAheadIso(3),
      status: 'SCHEDULED',
      observations: body.observations || null,
      isOverdue: false,
      updatedAt: new Date().toISOString(),
      waterSource: src,
      inspector: { id: 'u-4', fullName: 'Vikram Shinde' },
      photos: [],
    };
    DEMO_INSPECTIONS.unshift(ins);
    return { inspection: ins } as T;
  }
  if (
    (path.endsWith('/complete') || path === '/api/inspections/record-ad-hoc') &&
    method === 'POST'
  ) {
    const id = path.split('/')[3];
    const existing = DEMO_INSPECTIONS.find((i) => i.id === id);
    if (existing) {
      existing.status = 'COMPLETED';
      existing.completedDate = new Date().toISOString();
      existing.result = (body.result as Inspection['result']) || 'SATISFACTORY';
      existing.sourceCondition = (body.sourceCondition as WaterSourceStatus) || 'OPERATIONAL';
      existing.observations = body.observations || null;
      existing.isOverdue = false;
      const src = DEMO_SOURCES.find((s) => s.id === existing.waterSourceId);
      if (src && existing.sourceCondition) {
        src.status = existing.sourceCondition;
        src.lastInspectionDate = new Date().toISOString();
      }
      return { inspection: existing } as T;
    }
    const src = DEMO_SOURCES.find((s) => s.id === body.waterSourceId) || DEMO_SOURCES[0];
    const created: Inspection = {
      id: `ins-${Date.now()}`,
      inspectionCode: `INS-2026-${String(DEMO_INSPECTIONS.length + 10).padStart(4, '0')}`,
      waterSourceId: src.id,
      organizationId: src.organizationId,
      inspectorId: 'u-4',
      scheduledDate: new Date().toISOString(),
      completedDate: new Date().toISOString(),
      status: 'COMPLETED',
      result: (body.result as Inspection['result']) || 'SATISFACTORY',
      sourceCondition: (body.sourceCondition as WaterSourceStatus) || 'OPERATIONAL',
      observations: body.observations || null,
      isOverdue: false,
      updatedAt: new Date().toISOString(),
      waterSource: src,
      inspector: { id: 'u-4', fullName: 'Vikram Shinde' },
      photos: [],
    };
    DEMO_INSPECTIONS.unshift(created);
    return { inspection: created } as T;
  }

  // ANALYTICS & DASHBOARD
  if (path === '/api/analytics/dashboard') {
    const activeSources = DEMO_SOURCES.filter((s) => !s.isArchived);
    return {
      metrics: {
        totalWaterSources: activeSources.length,
        operationalSources: activeSources.filter((s) => s.status === 'OPERATIONAL').length,
        limitedServiceSources: activeSources.filter((s) => s.status === 'LIMITED_SERVICE').length,
        needsInspectionSources: activeSources.filter((s) => s.status === 'NEEDS_INSPECTION').length,
        underRepairSources: activeSources.filter((s) => s.status === 'UNDER_REPAIR').length,
        outOfServiceSources: activeSources.filter((s) => s.status === 'OUT_OF_SERVICE').length,
        openIssues: DEMO_ISSUES.filter((i) => OPEN_STATUSES.includes(i.status)).length,
        criticalIssues: DEMO_ISSUES.filter(
          (i) => OPEN_STATUSES.includes(i.status) && i.priority === 'CRITICAL'
        ).length,
        pendingRepairs: DEMO_REPAIRS.filter((r) =>
          ['ASSIGNED', 'IN_PROGRESS'].includes(r.status)
        ).length,
        completedRepairs: DEMO_REPAIRS.filter((r) => r.status === 'COMPLETED').length,
        upcomingInspections: DEMO_INSPECTIONS.filter(
          (i) => i.status === 'SCHEDULED' && !i.isOverdue
        ).length,
        overdueInspections: DEMO_INSPECTIONS.filter(
          (i) => i.status === 'SCHEDULED' && i.isOverdue
        ).length,
      },
      geographicSummary: DEMO_COMMUNITIES.map((c) => {
        const commSources = activeSources.filter((s) => s.communityId === c.id);
        return {
          ...c,
          totalSources: commSources.length,
          operationalSources: commSources.filter((s) => s.status === 'OPERATIONAL').length,
          openIssues: commSources.reduce((acc, s) => acc + getOpenCount(s.id), 0),
        };
      }),
      activityFeed: {
        recentIssues: DEMO_ISSUES.slice(0, 6),
        recentRepairs: DEMO_REPAIRS.slice(0, 5),
        recentInspections: DEMO_INSPECTIONS.slice(0, 5),
      },
    } as T;
  }

  if (path === '/api/analytics/reports') {
    const activeSources = DEMO_SOURCES.filter((s) => !s.isArchived);
    const statusMap = new Map<string, number>();
    activeSources.forEach((s) => statusMap.set(s.status, (statusMap.get(s.status) || 0) + 1));
    const catMap = new Map<string, number>();
    DEMO_ISSUES.forEach((i) => catMap.set(i.category, (catMap.get(i.category) || 0) + 1));
    const areaMap = new Map<string, number>();
    DEMO_ISSUES.forEach((i) =>
      areaMap.set(i.waterSource.communityName, (areaMap.get(i.waterSource.communityName) || 0) + 1)
    );

    return {
      summary: {
        totalSources: activeSources.length,
        totalIssues: DEMO_ISSUES.length,
        resolvedIssues: DEMO_ISSUES.filter((i) => i.status === 'RESOLVED').length,
        avgResolutionHours: 36.5,
        totalRepairs: DEMO_REPAIRS.length,
        completedRepairs: DEMO_REPAIRS.filter((r) => r.status === 'COMPLETED').length,
        inspectionComplianceRate: 67,
        overdueInspections: 1,
      },
      statusDistribution: Array.from(statusMap.entries()).map(([status, count]) => ({
        status,
        count,
      })),
      issuesByCategory: Array.from(catMap.entries()).map(([category, count]) => ({
        category,
        count,
      })),
      issuesByArea: Array.from(areaMap.entries()).map(([area, count]) => ({ area, count })),
      monthlyTrends: [
        { month: '2026-09', reported: 2, resolved: 2, repairsCompleted: 2 },
        { month: '2026-10', reported: 3, resolved: 2, repairsCompleted: 2 },
        { month: '2026-11', reported: 4, resolved: 3, repairsCompleted: 3 },
        { month: '2026-12', reported: DEMO_ISSUES.length, resolved: 2, repairsCompleted: 2 },
      ],
      recurringFailures: [
        {
          sourceId: 's-5',
          sourceCode: 'WW-00005',
          name: 'Pimpalgaon Solar Borehole Pump',
          communityName: 'Pimpalgaon',
          issueCount: 2,
        },
      ],
      organizationPerformance: DEMO_ORGS.map((o) => {
        const orgSources = activeSources.filter((s) => s.organizationId === o.id);
        return {
          organizationId: o.id,
          name: o.name,
          code: o.code,
          totalSources: orgSources.length,
          operationalRate: orgSources.length
            ? Math.round(
                (orgSources.filter((s) => s.status === 'OPERATIONAL').length /
                  orgSources.length) *
                  100
              )
            : 100,
          totalIssues: DEMO_ISSUES.filter((i) => i.organizationId === o.id).length,
          resolvedIssues: DEMO_ISSUES.filter(
            (i) => i.organizationId === o.id && i.status === 'RESOLVED'
          ).length,
          inspectionCompliance: 75,
        };
      }),
    } as T;
  }

  // NOTIFICATIONS
  if (path === '/api/notifications') {
    const unreadOnly = parsed.searchParams.get('unreadOnly') === 'true';
    const list = unreadOnly
      ? DEMO_NOTIFICATIONS.filter((n) => !n.isRead)
      : DEMO_NOTIFICATIONS;
    return {
      notifications: list,
      unreadCount: DEMO_NOTIFICATIONS.filter((n) => !n.isRead).length,
    } as T;
  }
  if (path.endsWith('/read') && method === 'PATCH') {
    const id = path.split('/')[3];
    const n = DEMO_NOTIFICATIONS.find((x) => x.id === id);
    if (n) n.isRead = true;
    return { notification: n } as T;
  }
  if (path === '/api/notifications/read-all' && method === 'POST') {
    DEMO_NOTIFICATIONS.forEach((n) => {
      n.isRead = true;
    });
    return { success: true } as T;
  }

  // USERS & ORGANIZATIONS & ADMIN
  if (path === '/api/users' && method === 'GET') {
    const roleFilter = parsed.searchParams.get('role');
    const list = roleFilter
      ? DEMO_USERS.filter((u) => u.role === roleFilter)
      : DEMO_USERS;
    return { users: list } as T;
  }
  if (path === '/api/users' && method === 'POST') {
    const created = {
      id: `u-${Date.now()}`,
      email: body.email,
      fullName: body.fullName,
      phone: body.phone || null,
      preferredLanguage: (body.preferredLanguage as 'en' | 'hi' | 'mr') || 'en',
      role: (body.role as AuthUser['role']) || 'INSPECTOR',
      organizationId: body.organizationId || 'org-1',
      organization: DEMO_ORGS[0],
      isActive: true,
    };
    DEMO_USERS.push(created);
    return { user: created } as T;
  }
  if (path.startsWith('/api/users/') && method === 'PATCH') {
    const id = path.split('/')[3];
    const u = DEMO_USERS.find((x) => x.id === id);
    if (u && body.isActive !== undefined) {
      u.isActive = Boolean(body.isActive);
    }
    return { user: u } as T;
  }

  if (path === '/api/organizations' && method === 'GET') {
    return {
      organizations: DEMO_ORGS.map((o) => ({
        ...o,
        _count: {
          users: DEMO_USERS.filter((u) => u.organizationId === o.id).length,
          waterSources: DEMO_SOURCES.filter((s) => s.organizationId === o.id).length,
          issues: DEMO_ISSUES.filter((i) => i.organizationId === o.id).length,
          communities: DEMO_COMMUNITIES.filter((c) => c.organizationId === o.id).length,
        },
      })),
    } as T;
  }
  if (path === '/api/organizations' && method === 'POST') {
    const org: Organization = {
      id: `org-${Date.now()}`,
      name: body.name,
      code: (body.code || 'ORG').toUpperCase(),
      type: body.type || 'GRAM_PANCHAYAT',
      district: body.district || null,
      state: body.state || 'Maharashtra',
      isActive: true,
    };
    DEMO_ORGS.push(org);
    return { organization: org } as T;
  }
  if (path === '/api/organizations/communities/list') {
    return {
      communities: DEMO_COMMUNITIES.map((c) => ({
        ...c,
        _count: {
          waterSources: DEMO_SOURCES.filter((s) => s.communityId === c.id && !s.isArchived).length,
        },
      })),
    } as T;
  }
  if (path === '/api/organizations/communities' && method === 'POST') {
    const comm: Community = {
      id: `c-${Date.now()}`,
      name: body.name,
      nameHi: body.nameHi || null,
      nameMr: body.nameMr || null,
      block: body.block || null,
      district: body.district || null,
      population: body.population ? Number(body.population) : null,
      organizationId: body.organizationId || 'org-1',
    };
    DEMO_COMMUNITIES.push(comm);
    return { community: comm } as T;
  }
  if (path === '/api/admin/audit-logs') {
    return {
      logs: [
        {
          id: 'al-1',
          action: 'DEMO_SESSION_ACTIVE',
          entityType: 'SYSTEM',
          entityId: 'vercel-demo',
          createdAt: new Date().toISOString(),
          user: { fullName: getDemoCurrentUser().fullName, email: getDemoCurrentUser().email },
        },
      ],
    } as T;
  }

  return {} as T;
}

export function getDemoDownloadBlob(url: string): Blob {
  if (url.includes('backup')) {
    return new Blob(
      [
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            mode: 'DEMO_UI',
            sources: DEMO_SOURCES,
            issues: DEMO_ISSUES,
            repairs: DEMO_REPAIRS,
            inspections: DEMO_INSPECTIONS,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
  }
  const csv = [
    'Code,Name,Community,Status',
    ...DEMO_SOURCES.map(
      (s) => `${s.sourceCode},"${s.name}","${s.communityName}",${s.status}`
    ),
  ].join('\r\n');
  return new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
}
