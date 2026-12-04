import bcrypt from 'bcryptjs';
import {
  InspectionResult,
  InspectionStatus,
  IssueCategory,
  IssuePriority,
  IssueStatus,
  NotificationType,
  OrganizationType,
  RepairStatus,
  RoleName,
  WaterSourceStatus,
  WaterSourceType,
} from '@prisma/client';
import { env } from '../src/config/env.js';
import {
  startEmbeddedPostgresIfNeeded,
  stopEmbeddedPostgres,
} from '../src/db/localPostgres.js';
import { prisma } from '../src/db/prisma.js';

async function seed() {
  await startEmbeddedPostgresIfNeeded();

  console.log('[seed] Seeding roles...');
  const roleDefinitions = [
    {
      name: RoleName.SUPER_ADMIN,
      displayName: 'Super Administrator',
      description: 'Full cross-organization platform administration',
      permissions: ['*'],
    },
    {
      name: RoleName.ORG_ADMIN,
      displayName: 'Organization Administrator',
      description: 'Manages organization sources, staff, issues, repairs, and inspections',
      permissions: ['org:manage', 'users:manage', 'sources:manage', 'issues:manage', 'repairs:manage', 'inspections:manage', 'analytics:view'],
    },
    {
      name: RoleName.COMMITTEE_MEMBER,
      displayName: 'Water Committee Member',
      description: 'Village water committee triage, inspection scheduling, and oversight',
      permissions: ['sources:manage', 'issues:triage', 'repairs:assign', 'inspections:schedule', 'analytics:view'],
    },
    {
      name: RoleName.INSPECTOR,
      displayName: 'Field Inspector',
      description: 'Conducts field inspections, updates condition, logs issues',
      permissions: ['sources:view', 'sources:create', 'inspections:conduct', 'issues:create'],
    },
    {
      name: RoleName.REPAIR_WORKER,
      displayName: 'Repair Technician',
      description: 'Executes assigned field repairs and uploads completion proof',
      permissions: ['sources:view', 'repairs:execute'],
    },
  ];

  const roleMap = new Map<RoleName, string>();
  for (const r of roleDefinitions) {
    const upserted = await prisma.role.upsert({
      where: { name: r.name },
      update: { displayName: r.displayName, description: r.description, permissions: r.permissions },
      create: r,
    });
    roleMap.set(r.name, upserted.id);
  }

  console.log('[seed] Seeding organizations...');
  const org1 = await prisma.organization.upsert({
    where: { code: 'SGP-MH' },
    update: {},
    create: {
      name: 'Sahyadri Gram Panchayat Water Board',
      code: 'SGP-MH',
      type: OrganizationType.GRAM_PANCHAYAT,
      district: 'Nashik',
      state: 'Maharashtra',
      contactEmail: 'waterboard@sahyadri-gp.org',
      contactPhone: '+91-2551-240100',
    },
  });

  const org2 = await prisma.organization.upsert({
    where: { code: 'BVR-TRUST' },
    update: {},
    create: {
      name: 'Bhima Valley Rural Water Trust',
      code: 'BVR-TRUST',
      type: OrganizationType.NGO,
      district: 'Pune',
      state: 'Maharashtra',
      contactEmail: 'ops@bhimawater.org',
      contactPhone: '+91-2112-220450',
    },
  });

  console.log('[seed] Seeding users...');
  const passwordHash = await bcrypt.hash('WaterWatch@2026', 10);
  const seedUsers = [
    {
      email: 'superadmin@waterwatch.org',
      fullName: 'Dr. Meera Deshmukh',
      phone: '+91-98220-11001',
      preferredLanguage: 'en',
      role: RoleName.SUPER_ADMIN,
      organizationId: org1.id,
    },
    {
      email: 'admin@waterwatch.org',
      fullName: 'Rajesh Kulkarni',
      phone: '+91-98220-11002',
      preferredLanguage: 'mr',
      role: RoleName.ORG_ADMIN,
      organizationId: org1.id,
    },
    {
      email: 'committee@waterwatch.org',
      fullName: 'Sunita Pawar',
      phone: '+91-98220-11003',
      preferredLanguage: 'mr',
      role: RoleName.COMMITTEE_MEMBER,
      organizationId: org1.id,
    },
    {
      email: 'inspector@waterwatch.org',
      fullName: 'Vikram Shinde',
      phone: '+91-98220-11004',
      preferredLanguage: 'hi',
      role: RoleName.INSPECTOR,
      organizationId: org1.id,
    },
    {
      email: 'worker@waterwatch.org',
      fullName: 'Ramesh Jadhav',
      phone: '+91-98220-11005',
      preferredLanguage: 'mr',
      role: RoleName.REPAIR_WORKER,
      organizationId: org1.id,
    },
    {
      email: 'bhima.admin@waterwatch.org',
      fullName: 'Anita Patil',
      phone: '+91-98220-22001',
      preferredLanguage: 'en',
      role: RoleName.ORG_ADMIN,
      organizationId: org2.id,
    },
  ];

  const userMap = new Map<string, string>();
  for (const u of seedUsers) {
    const upserted = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        passwordHash,
        fullName: u.fullName,
        phone: u.phone,
        preferredLanguage: u.preferredLanguage,
        roleId: roleMap.get(u.role)!,
        role: u.role,
        organizationId: u.organizationId,
      },
    });
    userMap.set(u.email, upserted.id);
  }

  console.log('[seed] Seeding communities...');
  const communitiesData = [
    {
      name: 'Deogaon',
      nameHi: 'देवगाँव',
      nameMr: 'देवगाव',
      block: 'Sinnar',
      district: 'Nashik',
      state: 'Maharashtra',
      population: 2450,
      latitude: 19.845,
      longitude: 73.998,
      organizationId: org1.id,
    },
    {
      name: 'Khedle Wadi',
      nameHi: 'खेडले वाडी',
      nameMr: 'खेडले वाडी',
      block: 'Sinnar',
      district: 'Nashik',
      state: 'Maharashtra',
      population: 1320,
      latitude: 19.862,
      longitude: 74.021,
      organizationId: org1.id,
    },
    {
      name: 'Pimpalgaon',
      nameHi: 'पिंपलगाँव',
      nameMr: 'पिंपळगाव',
      block: 'Sinnar',
      district: 'Nashik',
      state: 'Maharashtra',
      population: 3180,
      latitude: 19.829,
      longitude: 73.972,
      organizationId: org1.id,
    },
    {
      name: 'Nimgaon',
      nameHi: 'निमगाँव',
      nameMr: 'निमगाव',
      block: 'Sinnar',
      district: 'Nashik',
      state: 'Maharashtra',
      population: 1890,
      latitude: 19.874,
      longitude: 73.984,
      organizationId: org1.id,
    },
    {
      name: 'Malegaon Budruk',
      nameHi: 'मालेगाँव बुद्रुक',
      nameMr: 'माळेगाव बुद्रुक',
      block: 'Baramati',
      district: 'Pune',
      state: 'Maharashtra',
      population: 4100,
      latitude: 18.148,
      longitude: 74.512,
      organizationId: org2.id,
    },
  ];

  const commMap = new Map<string, string>();
  for (const c of communitiesData) {
    const upserted = await prisma.community.upsert({
      where: {
        organizationId_name: {
          organizationId: c.organizationId,
          name: c.name,
        },
      },
      update: {},
      create: c,
    });
    commMap.set(c.name, upserted.id);
  }

  const existingSourcesCount = await prisma.waterSource.count();
  if (existingSourcesCount > 0) {
    console.log('[seed] Water sources already present; skipping operational record seed.');
    return;
  }

  console.log('[seed] Seeding water sources...');
  const adminId = userMap.get('admin@waterwatch.org')!;
  const inspectorId = userMap.get('inspector@waterwatch.org')!;
  const workerId = userMap.get('worker@waterwatch.org')!;
  const bhimaAdminId = userMap.get('bhima.admin@waterwatch.org')!;

  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);
  const daysAhead = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);
  const baseOrigin = env.appOrigin.replace(/\/$/, '');

  const sourcesSeed = [
    {
      sourceCode: 'WW-00001',
      name: 'Zilla Parishad School Hand Pump',
      type: WaterSourceType.HAND_PUMP,
      description: 'India Mark II deep-well hand pump serving school and east hamlet.',
      address: 'Near ZP Primary School, Deogaon',
      latitude: 19.8468,
      longitude: 73.9971,
      installationDate: new Date('2019-06-15'),
      status: WaterSourceStatus.OPERATIONAL,
      communityName: 'Deogaon',
      communityId: commMap.get('Deogaon')!,
      organizationId: org1.id,
      notes: 'Cylinder replaced in 2024; clean concrete platform.',
      lastInspectionDate: daysAgo(18),
      nextInspectionDate: daysAhead(72),
      createdById: adminId,
    },
    {
      sourceCode: 'WW-00002',
      name: 'Gram Panchayat Overhead Water Tank',
      type: WaterSourceType.WATER_TANK,
      description: '50,000L elevated RCC storage tank supplying household tap network.',
      address: 'Main Chowk, Deogaon',
      latitude: 19.8442,
      longitude: 74.0002,
      installationDate: new Date('2021-03-10'),
      status: WaterSourceStatus.LIMITED_SERVICE,
      communityName: 'Deogaon',
      communityId: commMap.get('Deogaon')!,
      organizationId: org1.id,
      notes: 'Outlet gate valve shows minor seepage during morning release.',
      lastInspectionDate: daysAgo(40),
      nextInspectionDate: daysAhead(5),
      createdById: adminId,
    },
    {
      sourceCode: 'WW-00003',
      name: 'Hanuman Mandir Community Tap Stand',
      type: WaterSourceType.COMMUNITY_TAP,
      description: 'Four-tap public standpost used by 65 households in west ward.',
      address: 'Hanuman Mandir Road, Khedle Wadi',
      latitude: 19.8615,
      longitude: 74.0205,
      installationDate: new Date('2022-01-22'),
      status: WaterSourceStatus.UNDER_REPAIR,
      communityName: 'Khedle Wadi',
      communityId: commMap.get('Khedle Wadi')!,
      organizationId: org1.id,
      notes: 'Two brass bib cocks broken; repair crew dispatched.',
      lastInspectionDate: daysAgo(25),
      nextInspectionDate: daysAhead(65),
      createdById: adminId,
    },
    {
      sourceCode: 'WW-00004',
      name: 'Ramnath Public Open Well',
      type: WaterSourceType.WELL,
      description: 'Protected masonry community dug well with pulley and safety parapet.',
      address: 'South Pasture Lane, Khedle Wadi',
      latitude: 19.8648,
      longitude: 74.0244,
      installationDate: new Date('2015-11-01'),
      status: WaterSourceStatus.NEEDS_INSPECTION,
      communityName: 'Khedle Wadi',
      communityId: commMap.get('Khedle Wadi')!,
      organizationId: org1.id,
      notes: 'Chlorination check due before winter.',
      lastInspectionDate: daysAgo(98),
      nextInspectionDate: daysAgo(8),
      createdById: adminId,
    },
    {
      sourceCode: 'WW-00005',
      name: 'Pimpalgaon Solar Borehole Pump',
      type: WaterSourceType.BOREHOLE,
      description: 'Solar-powered submersible borehole feeding mini-tank.',
      address: 'Bazar Peth, Pimpalgaon',
      latitude: 19.8304,
      longitude: 73.9735,
      installationDate: new Date('2023-05-19'),
      status: WaterSourceStatus.OUT_OF_SERVICE,
      communityName: 'Pimpalgaon',
      communityId: commMap.get('Pimpalgaon')!,
      organizationId: org1.id,
      notes: 'Pump rod/controller fault reported by residents.',
      lastInspectionDate: daysAgo(32),
      nextInspectionDate: daysAhead(28),
      createdById: adminId,
    },
    {
      sourceCode: 'WW-00006',
      name: 'East Hamlet Distribution Pipeline',
      type: WaterSourceType.PIPELINE,
      description: 'HDPE main distribution line connecting tank to Pimpalgaon east.',
      address: 'Shivar Road Junction, Pimpalgaon',
      latitude: 19.8271,
      longitude: 73.9698,
      installationDate: new Date('2020-08-12'),
      status: WaterSourceStatus.OPERATIONAL,
      communityName: 'Pimpalgaon',
      communityId: commMap.get('Pimpalgaon')!,
      organizationId: org1.id,
      notes: 'Joint clamped and pressure tested.',
      lastInspectionDate: daysAgo(12),
      nextInspectionDate: daysAhead(78),
      createdById: adminId,
    },
    {
      sourceCode: 'WW-00007',
      name: 'Nimgaon Bio-Sand Filtration Point',
      type: WaterSourceType.WATER_TREATMENT_POINT,
      description: 'Community slow-sand & chlorination treatment kiosk.',
      address: 'Near Anganwadi Center, Nimgaon',
      latitude: 19.8736,
      longitude: 73.9849,
      installationDate: new Date('2023-09-05'),
      status: WaterSourceStatus.OPERATIONAL,
      communityName: 'Nimgaon',
      communityId: commMap.get('Nimgaon')!,
      organizationId: org1.id,
      notes: 'Turbidity < 2 NTU in latest test.',
      lastInspectionDate: daysAgo(10),
      nextInspectionDate: daysAhead(50),
      createdById: adminId,
    },
    {
      sourceCode: 'WW-00008',
      name: 'Nimgaon Bus Stand Hand Pump',
      type: WaterSourceType.HAND_PUMP,
      description: 'Roadside public hand pump for commuters and bazaar area.',
      address: 'Bus Stand Corner, Nimgaon',
      latitude: 19.8758,
      longitude: 73.9815,
      installationDate: new Date('2018-02-14'),
      status: WaterSourceStatus.LIMITED_SERVICE,
      communityName: 'Nimgaon',
      communityId: commMap.get('Nimgaon')!,
      organizationId: org1.id,
      notes: 'Requires frequent priming during afternoon hours.',
      lastInspectionDate: daysAgo(55),
      nextInspectionDate: daysAhead(2),
      createdById: adminId,
    },
    {
      sourceCode: 'WW-00009',
      name: 'Malegaon Canal Side Treatment Kiosk',
      type: WaterSourceType.WATER_TREATMENT_POINT,
      description: 'RO & UV community drinking water ATM.',
      address: 'Gram Sachivalaya Yard, Malegaon Budruk',
      latitude: 18.1489,
      longitude: 74.5112,
      installationDate: new Date('2024-01-10'),
      status: WaterSourceStatus.OPERATIONAL,
      communityName: 'Malegaon Budruk',
      communityId: commMap.get('Malegaon Budruk')!,
      organizationId: org2.id,
      notes: 'Operated by Bhima Valley Trust.',
      lastInspectionDate: daysAgo(14),
      nextInspectionDate: daysAhead(76),
      createdById: bhimaAdminId,
    },
    {
      sourceCode: 'WW-00010',
      name: 'Old Primary Well (Decommissioned)',
      type: WaterSourceType.WELL,
      description: 'Historic stone well closed after borehole installation.',
      address: 'Old Chawdi, Deogaon',
      latitude: 19.8431,
      longitude: 73.9949,
      installationDate: new Date('1998-05-01'),
      status: WaterSourceStatus.OUT_OF_SERVICE,
      communityName: 'Deogaon',
      communityId: commMap.get('Deogaon')!,
      organizationId: org1.id,
      notes: 'Archived safely; covered with grill.',
      isArchived: true,
      archivedAt: daysAgo(90),
      createdById: adminId,
    },
  ];

  const sourceMap = new Map<string, { id: string; organizationId: string }>();
  for (const s of sourcesSeed) {
    const created = await prisma.waterSource.create({
      data: {
        ...s,
        qrToken: s.sourceCode,
        qrUrl: `${baseOrigin}/source/${s.sourceCode}`,
      },
    });
    sourceMap.set(s.sourceCode, { id: created.id, organizationId: created.organizationId });
  }

  console.log('[seed] Seeding issues, history, repairs, and inspections...');
  // Historical resolved issues for analytics trends + recurring failure tracking
  const issue1 = await prisma.issue.create({
    data: {
      issueCode: 'ISS-2026-0001',
      waterSourceId: sourceMap.get('WW-00001')!.id,
      organizationId: org1.id,
      category: IssueCategory.LOW_FLOW,
      priority: IssuePriority.MEDIUM,
      status: IssueStatus.RESOLVED,
      description: 'Handle felt loose and water output dropped by half.',
      reporterName: 'Ganesh Bhosale',
      isPublicReport: true,
      assignedToId: workerId,
      resolutionNotes: 'Replaced worn leather bucket washer and tightened connecting rod.',
      reportedAt: daysAgo(75),
      resolvedAt: daysAgo(73),
      history: {
        create: [
          { fromStatus: null, toStatus: IssueStatus.REPORTED, changedByName: 'Ganesh Bhosale', note: 'Submitted via public QR reporting portal', createdAt: daysAgo(75) },
          { fromStatus: IssueStatus.REPORTED, toStatus: IssueStatus.ASSIGNED, changedById: adminId, changedByName: 'Rajesh Kulkarni', note: 'Assigned to Ramesh Jadhav', createdAt: daysAgo(74) },
          { fromStatus: IssueStatus.ASSIGNED, toStatus: IssueStatus.RESOLVED, changedById: workerId, changedByName: 'Ramesh Jadhav', note: 'Washer replaced and tested', createdAt: daysAgo(73) },
        ],
      },
    },
  });

  const issue2 = await prisma.issue.create({
    data: {
      issueCode: 'ISS-2026-0002',
      waterSourceId: sourceMap.get('WW-00006')!.id,
      organizationId: org1.id,
      category: IssueCategory.LEAK,
      priority: IssuePriority.HIGH,
      status: IssueStatus.RESOLVED,
      description: 'Pipe coupling leaking heavily near road culvert.',
      reporterName: 'Kavita More',
      isPublicReport: true,
      assignedToId: workerId,
      resolutionNotes: 'Installed new 63mm HDPE compression coupler and pressure-tested.',
      reportedAt: daysAgo(45),
      resolvedAt: daysAgo(43),
      history: {
        create: [
          { fromStatus: null, toStatus: IssueStatus.REPORTED, changedByName: 'Kavita More', note: 'Public QR report', createdAt: daysAgo(45) },
          { fromStatus: IssueStatus.REPORTED, toStatus: IssueStatus.REPAIR_IN_PROGRESS, changedById: workerId, changedByName: 'Ramesh Jadhav', note: 'Excavated joint and fitted coupler', createdAt: daysAgo(44) },
          { fromStatus: IssueStatus.REPAIR_IN_PROGRESS, toStatus: IssueStatus.RESOLVED, changedById: workerId, changedByName: 'Ramesh Jadhav', note: 'Leak stopped completely', createdAt: daysAgo(43) },
        ],
      },
    },
  });

  // Active assigned / in-progress issue
  const issue3 = await prisma.issue.create({
    data: {
      issueCode: 'ISS-2026-0003',
      waterSourceId: sourceMap.get('WW-00003')!.id,
      organizationId: org1.id,
      category: IssueCategory.PHYSICAL_DAMAGE,
      priority: IssuePriority.HIGH,
      status: IssueStatus.REPAIR_IN_PROGRESS,
      description: 'Two taps broken at standpost; water wasting continuously.',
      reporterName: 'Suresh Kale',
      reporterContact: '+91-97650-33221',
      isPublicReport: true,
      assignedToId: workerId,
      reportedAt: daysAgo(3),
      history: {
        create: [
          { fromStatus: null, toStatus: IssueStatus.REPORTED, changedByName: 'Suresh Kale', note: 'Submitted via QR scan', createdAt: daysAgo(3) },
          { fromStatus: IssueStatus.REPORTED, toStatus: IssueStatus.ASSIGNED, changedById: adminId, changedByName: 'Rajesh Kulkarni', note: 'Assigned to Ramesh Jadhav', createdAt: daysAgo(2) },
          { fromStatus: IssueStatus.ASSIGNED, toStatus: IssueStatus.REPAIR_IN_PROGRESS, changedById: workerId, changedByName: 'Ramesh Jadhav', note: 'Shut off branch valve, fitting brass taps', createdAt: daysAgo(1) },
        ],
      },
    },
  });

  // Active reported critical issue (recurring failure on WW-00005 + past issue for recurring chart!)
  await prisma.issue.create({
    data: {
      issueCode: 'ISS-2026-0004',
      waterSourceId: sourceMap.get('WW-00005')!.id,
      organizationId: org1.id,
      category: IssueCategory.NO_WATER,
      priority: IssuePriority.HIGH,
      status: IssueStatus.RESOLVED,
      description: 'Solar inverter tripped after voltage surge.',
      isPublicReport: false,
      reportedById: inspectorId,
      assignedToId: workerId,
      resolutionNotes: 'Reset surge protection breaker.',
      reportedAt: daysAgo(36),
      resolvedAt: daysAgo(35),
      history: {
        create: [
          { fromStatus: null, toStatus: IssueStatus.CONFIRMED, changedById: inspectorId, changedByName: 'Vikram Shinde', note: 'Field log', createdAt: daysAgo(36) },
          { fromStatus: IssueStatus.CONFIRMED, toStatus: IssueStatus.RESOLVED, changedById: workerId, changedByName: 'Ramesh Jadhav', note: 'Breaker restored', createdAt: daysAgo(35) },
        ],
      },
    },
  });

  const issue5 = await prisma.issue.create({
    data: {
      issueCode: 'ISS-2026-0005',
      waterSourceId: sourceMap.get('WW-00005')!.id,
      organizationId: org1.id,
      category: IssueCategory.BROKEN_PUMP,
      priority: IssuePriority.CRITICAL,
      status: IssueStatus.CONFIRMED,
      description: 'Solar pump motor stopped running completely; 300+ households affected.',
      reporterName: 'Savita Thorat',
      isPublicReport: true,
      reportedAt: daysAgo(1),
      history: {
        create: [
          { fromStatus: null, toStatus: IssueStatus.REPORTED, changedByName: 'Savita Thorat', note: 'Submitted via public QR portal', createdAt: daysAgo(1) },
          { fromStatus: IssueStatus.REPORTED, toStatus: IssueStatus.CONFIRMED, changedById: adminId, changedByName: 'Rajesh Kulkarni', note: 'Verified by committee; awaiting technician', createdAt: daysAgo(0) },
        ],
      },
    },
  });

  const issue6 = await prisma.issue.create({
    data: {
      issueCode: 'ISS-2026-0006',
      waterSourceId: sourceMap.get('WW-00002')!.id,
      organizationId: org1.id,
      category: IssueCategory.LEAK,
      priority: IssuePriority.MEDIUM,
      status: IssueStatus.REPORTED,
      description: 'Slow drip from main tank valve chamber.',
      reporterName: 'Prakash Wagh',
      isPublicReport: true,
      reportedAt: daysAgo(0),
      history: {
        create: [
          { fromStatus: null, toStatus: IssueStatus.REPORTED, changedByName: 'Prakash Wagh', note: 'Submitted via public QR portal', createdAt: daysAgo(0) },
        ],
      },
    },
  });

  // Seed Repairs
  const rep1 = await prisma.repairAssignment.create({
    data: {
      repairCode: 'REP-2026-0001',
      issueId: issue2.id,
      waterSourceId: sourceMap.get('WW-00006')!.id,
      organizationId: org1.id,
      assignedWorkerId: workerId,
      assignedById: adminId,
      status: RepairStatus.COMPLETED,
      assignedAt: daysAgo(45),
      startedAt: daysAgo(44),
      completedAt: daysAgo(43),
      notes: 'Priority pipeline leak repair',
      records: {
        create: {
          workerId,
          workDescription: 'Replaced cracked 63mm HDPE elbow and tested supply line pressure.',
          materialsUsed: '1x 63mm HDPE compression elbow, Teflon tape, PVC sealant',
          resolutionNotes: 'Zero seepage observed after 30-minute full pressure release.',
          durationMinutes: 95,
        },
      },
    },
  });

  await prisma.repairAssignment.create({
    data: {
      repairCode: 'REP-2026-0002',
      issueId: issue3.id,
      waterSourceId: sourceMap.get('WW-00003')!.id,
      organizationId: org1.id,
      assignedWorkerId: workerId,
      assignedById: adminId,
      status: RepairStatus.IN_PROGRESS,
      assignedAt: daysAgo(2),
      startedAt: daysAgo(1),
      notes: 'Replace two damaged bib cocks and inspect platform drainage.',
    },
  });

  await prisma.repairAssignment.create({
    data: {
      repairCode: 'REP-2026-0003',
      issueId: issue1.id,
      waterSourceId: sourceMap.get('WW-00001')!.id,
      organizationId: org1.id,
      assignedWorkerId: workerId,
      assignedById: adminId,
      status: RepairStatus.COMPLETED,
      assignedAt: daysAgo(74),
      startedAt: daysAgo(74),
      completedAt: daysAgo(73),
      notes: 'Routine hand pump cylinder cup washer replacement',
      records: {
        create: {
          workerId,
          workDescription: 'Pulled upper pump rods and fitted new nitrile cup washers.',
          materialsUsed: '2x India Mark II nitrile washers, 1x axle pin',
          resolutionNotes: 'Normal discharge restored (18 L/min).',
          durationMinutes: 65,
        },
      },
    },
  });

  // Seed Inspections (completed, upcoming, overdue)
  await prisma.inspection.createMany({
    data: [
      {
        inspectionCode: 'INS-2026-0001',
        waterSourceId: sourceMap.get('WW-00001')!.id,
        organizationId: org1.id,
        inspectorId,
        scheduledDate: daysAgo(18),
        completedDate: daysAgo(18),
        status: InspectionStatus.COMPLETED,
        result: InspectionResult.SATISFACTORY,
        sourceCondition: WaterSourceStatus.OPERATIONAL,
        checklist: {
          structureIntact: true,
          drainageClean: true,
          waterClarityGood: true,
          qrLabelReadable: true,
          noVisibleLeaks: true,
        },
        observations: 'Pump handle smooth, platform clean and well drained.',
        nextInspectionDate: daysAhead(72),
        createdById: adminId,
      },
      {
        inspectionCode: 'INS-2026-0002',
        waterSourceId: sourceMap.get('WW-00007')!.id,
        organizationId: org1.id,
        inspectorId,
        scheduledDate: daysAgo(10),
        completedDate: daysAgo(10),
        status: InspectionStatus.COMPLETED,
        result: InspectionResult.SATISFACTORY,
        sourceCondition: WaterSourceStatus.OPERATIONAL,
        checklist: {
          structureIntact: true,
          drainageClean: true,
          waterClarityGood: true,
          qrLabelReadable: true,
          noVisibleLeaks: true,
        },
        observations: 'Residual chlorine 0.3 mg/L; sand bed clean.',
        nextInspectionDate: daysAhead(50),
        createdById: adminId,
      },
      {
        inspectionCode: 'INS-2026-0003',
        waterSourceId: sourceMap.get('WW-00004')!.id,
        organizationId: org1.id,
        inspectorId,
        scheduledDate: daysAgo(8),
        status: InspectionStatus.SCHEDULED,
        observations: 'Pre-winter chlorination & parapet check.',
        createdById: adminId,
      },
      {
        inspectionCode: 'INS-2026-0004',
        waterSourceId: sourceMap.get('WW-00002')!.id,
        organizationId: org1.id,
        inspectorId,
        scheduledDate: daysAhead(5),
        status: InspectionStatus.SCHEDULED,
        observations: 'Check overhead tank valve chamber seepage.',
        createdById: adminId,
      },
      {
        inspectionCode: 'INS-2026-0005',
        waterSourceId: sourceMap.get('WW-00008')!.id,
        organizationId: org1.id,
        inspectorId,
        scheduledDate: daysAhead(2),
        status: InspectionStatus.SCHEDULED,
        observations: 'Check hand pump priming & foot valve.',
        createdById: adminId,
      },
    ],
  });

  // Seed initial notifications
  await prisma.notification.createMany({
    data: [
      {
        userId: adminId,
        organizationId: org1.id,
        type: NotificationType.CRITICAL_ISSUE,
        title: 'Critical issue reported at WW-00005',
        message: 'ISS-2026-0005 (BROKEN_PUMP) reported for Pimpalgaon Solar Borehole Pump.',
        titleKey: 'notifications.criticalIssueTitle',
        messageKey: 'notifications.newIssueMsg',
        metadata: {
          issueCode: issue5.issueCode,
          sourceCode: 'WW-00005',
          sourceName: 'Pimpalgaon Solar Borehole Pump',
          category: 'BROKEN_PUMP',
        },
        entityType: 'ISSUE',
        entityId: issue5.id,
      },
      {
        userId: adminId,
        organizationId: org1.id,
        type: NotificationType.NEW_ISSUE,
        title: 'New issue reported at WW-00002',
        message: 'ISS-2026-0006 (LEAK) reported for Gram Panchayat Overhead Water Tank.',
        titleKey: 'notifications.newIssueTitle',
        messageKey: 'notifications.newIssueMsg',
        metadata: {
          issueCode: issue6.issueCode,
          sourceCode: 'WW-00002',
          sourceName: 'Gram Panchayat Overhead Water Tank',
          category: 'LEAK',
        },
        entityType: 'ISSUE',
        entityId: issue6.id,
      },
      {
        userId: workerId,
        organizationId: org1.id,
        type: NotificationType.REPAIR_ASSIGNED,
        title: 'Repair in progress: REP-2026-0002',
        message: 'Assigned to repair Hanuman Mandir Community Tap Stand (WW-00003).',
        titleKey: 'notifications.repairAssignedTitle',
        messageKey: 'notifications.repairAssignedMsg',
        metadata: {
          repairCode: 'REP-2026-0002',
          sourceCode: 'WW-00003',
          sourceName: 'Hanuman Mandir Community Tap Stand',
        },
        entityType: 'REPAIR',
        entityId: rep1.id,
      },
    ],
  });

  await prisma.auditLog.create({
    data: {
      userId: adminId,
      organizationId: org1.id,
      action: 'SYSTEM_SEEDED',
      entityType: 'SYSTEM',
      entityId: org1.id,
      details: { sourcesSeeded: sourcesSeed.length },
    },
  });

  console.log('[seed] Seed complete! Default password for seeded accounts: WaterWatch@2026');
}

seed()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await stopEmbeddedPostgres();
  });
