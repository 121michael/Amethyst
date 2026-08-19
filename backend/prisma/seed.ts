import { PrismaClient, Role, AccountStatus, AppointmentStatus, QueueStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding DentaSync Amethyst database...');

  await prisma.satisfactionRating.deleteMany();
  await prisma.syncDocument.deleteMany();
  await prisma.syncJob.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.archivedRecord.deleteMany();
  await prisma.aISetting.deleteMany();
  await prisma.queueEntry.deleteMany();
  await prisma.billing.deleteMany();
  await prisma.treatment.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.dentist.deleteMany();
  await prisma.staff.deleteMany();
  await prisma.clinicSettings.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('Admin@123', 10);
  const staffPass = await bcrypt.hash('Staff@123', 10);
  const dentistPass = await bcrypt.hash('Dentist@123', 10);
  const patientPass = await bcrypt.hash('Patient@123', 10);

  const admin = await prisma.user.create({
    data: {
      email: 'admin@dentasync.local',
      passwordHash,
      firstName: 'System',
      lastName: 'Administrator',
      phone: '+63-900-000-0001',
      role: Role.ADMINISTRATOR,
      operationalRole: 'Global Admin',
      status: AccountStatus.ACTIVE,
      systemId: 'ADM-00001',
      avatarInitials: 'HQ',
    },
  });

  await prisma.clinicSettings.create({
    data: {
      clinicName: 'DentaSync Amethyst Clinic',
      openTime: '08:00',
      closeTime: '18:00',
      daysOpen: '1,2,3,4,5,6',
      liveChannels: 7,
      systemStatus: 'ONLINE',
    },
  });

  const aiDefaults = [
    {
      key: 'amethyst_ai_core',
      label: 'Amethyst AI Configuration',
      description: 'Master switch for all AI-powered clinic services.',
      enabled: true,
    },
    {
      key: 'predictive_diagnostics',
      label: 'Predictive Diagnostics',
      description: 'AI-assisted diagnostic support for clinical decisioning.',
      enabled: true,
    },
    {
      key: 'automated_reminders',
      label: 'Automated Reminders',
      description: 'Automated appointment and follow-up reminder messaging.',
      enabled: true,
    },
    {
      key: 'waiting_time_prediction',
      label: 'Waiting Time Prediction',
      description: 'Predict patient waiting times using queue analytics.',
      enabled: false,
    },
    {
      key: 'ai_chatbot',
      label: 'AI Chatbot',
      description: 'Patient-facing chatbot availability and knowledge base.',
      enabled: true,
    },
    {
      key: 'scheduled_system_updates',
      label: 'Scheduled System Updates',
      description: 'Manage automated system update windows and maintenance.',
      enabled: false,
    },
  ];

  for (const setting of aiDefaults) {
    await prisma.aISetting.create({ data: setting });
  }

  const staffUsers = [
    {
      email: 'coordinator@dentasync.local',
      firstName: 'Maria',
      lastName: 'Santos',
      operationalRole: 'Chief Clinic Coordinator',
      phone: '+63-917-111-1001',
      systemId: 'STF-00001',
      position: 'Chief Clinic Coordinator',
      department: 'Operations',
    },
    {
      email: 'desk@dentasync.local',
      firstName: 'James',
      lastName: 'Reyes',
      operationalRole: 'Senior Desk Administrator',
      phone: '+63-917-111-1002',
      systemId: 'STF-00002',
      position: 'Senior Desk Administrator',
      department: 'Front Desk',
    },
  ];

  for (const s of staffUsers) {
    const user = await prisma.user.create({
      data: {
        email: s.email,
        passwordHash: staffPass,
        firstName: s.firstName,
        lastName: s.lastName,
        phone: s.phone,
        role: Role.DENTAL_STAFF,
        operationalRole: s.operationalRole,
        status: AccountStatus.ACTIVE,
        systemId: s.systemId,
        avatarInitials: `${s.firstName[0]}${s.lastName[0]}`,
      },
    });
    await prisma.staff.create({
      data: {
        userId: user.id,
        staffCode: s.systemId.replace('STF', 'SF'),
        department: s.department,
        position: s.position,
        status: AccountStatus.ACTIVE,
      },
    });
  }

  const dentistData = [
    {
      email: 'dr.cruz@dentasync.local',
      firstName: 'Ana',
      lastName: 'Cruz',
      specialization: 'Orthodontics',
      systemId: 'DNT-00001',
    },
    {
      email: 'dr.lim@dentasync.local',
      firstName: 'Paolo',
      lastName: 'Lim',
      specialization: 'General Dentistry',
      systemId: 'DNT-00002',
    },
  ];

  const dentists = [];
  for (const d of dentistData) {
    const user = await prisma.user.create({
      data: {
        email: d.email,
        passwordHash: dentistPass,
        firstName: d.firstName,
        lastName: d.lastName,
        phone: '+63-918-200-2001',
        role: Role.DENTIST,
        operationalRole: 'Clinic Dentist',
        status: AccountStatus.ACTIVE,
        systemId: d.systemId,
        avatarInitials: `${d.firstName[0]}${d.lastName[0]}`,
      },
    });
    const dentist = await prisma.dentist.create({
      data: {
        userId: user.id,
        dentistCode: d.systemId.replace('DNT', 'DR'),
        specialization: d.specialization,
        licenseNumber: `PRC-${d.systemId.slice(-4)}`,
        status: AccountStatus.ACTIVE,
      },
    });
    dentists.push(dentist);
  }

  const patientDefs = [
    { firstName: 'Elena', lastName: 'Garcia', phone: '+63-919-300-3001', sex: 'F', age: 28 },
    { firstName: 'Miguel', lastName: 'Torres', phone: '+63-919-300-3002', sex: 'M', age: 35 },
    { firstName: 'Sofia', lastName: 'Navarro', phone: '+63-919-300-3003', sex: 'F', age: 22 },
    { firstName: 'Carlos', lastName: 'Mendoza', phone: '+63-919-300-3004', sex: 'M', age: 41 },
    { firstName: 'Isabella', lastName: 'Ramos', phone: '+63-919-300-3005', sex: 'F', age: 19 },
  ];

  const patients = [];
  for (let i = 0; i < patientDefs.length; i++) {
    const p = patientDefs[i];
    const dob = new Date();
    dob.setFullYear(dob.getFullYear() - p.age);
    const user = await prisma.user.create({
      data: {
        email: `${p.firstName.toLowerCase()}.${p.lastName.toLowerCase()}@email.com`,
        passwordHash: patientPass,
        firstName: p.firstName,
        lastName: p.lastName,
        phone: p.phone,
        role: Role.PATIENT,
        operationalRole: 'Patient',
        status: AccountStatus.ACTIVE,
        systemId: `PAT-${String(i + 1).padStart(5, '0')}`,
        avatarInitials: `${p.firstName[0]}${p.lastName[0]}`,
      },
    });
    const patient = await prisma.patient.create({
      data: {
        userId: user.id,
        patientCode: `P-${String(i + 1).padStart(5, '0')}`,
        firstName: p.firstName,
        lastName: p.lastName,
        email: user.email,
        phone: p.phone,
        dateOfBirth: dob,
        sex: p.sex,
        lastTreatment: i % 2 === 0 ? 'Dental Cleaning' : 'Composite Filling',
        recordStatus: AccountStatus.ACTIVE,
      },
    });
    patients.push(patient);
  }

  // Pending registration requests
  await prisma.user.create({
    data: {
      email: 'pending.staff@email.com',
      passwordHash: staffPass,
      firstName: 'Nina',
      lastName: 'Valdez',
      phone: '+63-920-400-4001',
      role: Role.DENTAL_STAFF,
      operationalRole: 'Clinic Staff',
      status: AccountStatus.PENDING,
      systemId: 'STF-00099',
      avatarInitials: 'NV',
    },
  });

  await prisma.user.create({
    data: {
      email: 'pending.dentist@email.com',
      passwordHash: dentistPass,
      firstName: 'Rico',
      lastName: 'Alvarez',
      phone: '+63-920-400-4002',
      role: Role.DENTIST,
      operationalRole: 'Clinic Dentist',
      status: AccountStatus.PENDING,
      systemId: 'DNT-00099',
      avatarInitials: 'RA',
    },
  });

  // Schedules
  for (const dentist of dentists) {
    for (let day = 1; day <= 5; day++) {
      await prisma.schedule.create({
        data: {
          title: `Dr. Schedule Day ${day}`,
          scheduleType: 'DENTIST',
          dentistId: dentist.id,
          dayOfWeek: day,
          startTime: '09:00',
          endTime: '17:00',
          isAvailable: true,
        },
      });
    }
  }

  await prisma.schedule.create({
    data: {
      title: 'Clinic Operating Hours',
      scheduleType: 'CLINIC_HOURS',
      dayOfWeek: null,
      startTime: '08:00',
      endTime: '18:00',
      isAvailable: true,
    },
  });

  // Today's appointments
  const today = new Date();
  today.setHours(10, 0, 0, 0);

  for (let i = 0; i < 4; i++) {
    const scheduledAt = new Date(today);
    scheduledAt.setHours(9 + i, 0, 0, 0);
    const appt = await prisma.appointment.create({
      data: {
        patientId: patients[i].id,
        dentistId: dentists[i % dentists.length].id,
        scheduledAt,
        durationMinutes: 30,
        status:
          i === 0
            ? AppointmentStatus.COMPLETED
            : i === 1
              ? AppointmentStatus.IN_PROGRESS
              : AppointmentStatus.CONFIRMED,
        reason: i % 2 === 0 ? 'Check-up' : 'Cleaning',
        fee: 1500 + i * 250,
      },
    });

    if (i < 2) {
      await prisma.queueEntry.create({
        data: {
          patientId: patients[i].id,
          dentistId: dentists[i % dentists.length].id,
          appointmentId: appt.id,
          queueNumber: i + 1,
          status: i === 0 ? QueueStatus.COMPLETED : QueueStatus.IN_TREATMENT,
          estimatedWait: 15 - i * 5,
        },
      });
    }

    if (i === 0) {
      await prisma.treatment.create({
        data: {
          patientId: patients[i].id,
          dentistId: dentists[0].id,
          appointmentId: appt.id,
          procedureName: 'Dental Cleaning',
          description: 'Routine prophylaxis',
          cost: 1500,
        },
      });
      await prisma.billing.create({
        data: {
          patientId: patients[i].id,
          appointmentId: appt.id,
          amount: 1500,
          paidAmount: 1500,
          status: 'PAID',
          description: 'Dental Cleaning',
          paidAt: new Date(),
        },
      });
    }
  }

  // Historical appointments for analytics
  for (let d = 1; d <= 20; d++) {
    const date = new Date();
    date.setDate(date.getDate() - d);
    date.setHours(10 + (d % 6), 0, 0, 0);
    const statusPool = [
      AppointmentStatus.COMPLETED,
      AppointmentStatus.COMPLETED,
      AppointmentStatus.COMPLETED,
      AppointmentStatus.CANCELLED,
      AppointmentStatus.NO_SHOW,
    ];
    const status = statusPool[d % statusPool.length];
    const appt = await prisma.appointment.create({
      data: {
        patientId: patients[d % patients.length].id,
        dentistId: dentists[d % dentists.length].id,
        scheduledAt: date,
        status,
        reason: 'Follow-up',
        fee: 1200 + (d % 5) * 300,
      },
    });
    if (status === AppointmentStatus.COMPLETED) {
      await prisma.billing.create({
        data: {
          patientId: patients[d % patients.length].id,
          appointmentId: appt.id,
          amount: 1200 + (d % 5) * 300,
          paidAmount: 1200 + (d % 5) * 300,
          status: 'PAID',
          billedAt: date,
          paidAt: date,
        },
      });
    }
  }

  for (let i = 0; i < 15; i++) {
    await prisma.satisfactionRating.create({
      data: { score: 3 + (i % 3), comment: 'Clinic experience feedback' },
    });
  }

  await prisma.syncJob.create({
    data: {
      status: 'COMPLETED',
      startedAt: new Date(Date.now() - 3600000),
      completedAt: new Date(Date.now() - 3500000),
      recordsSynced: 42,
      failedCount: 0,
      branchName: 'Main Clinic',
      connectionStatus: 'CONNECTED',
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      actorRole: Role.ADMINISTRATOR,
      action: 'SYSTEM_SEEDED',
      target: 'Database',
      targetType: 'SYSTEM',
      result: 'SUCCESS',
      details: { note: 'Initial seed completed' },
    },
  });

  console.log('Seed complete.');
  console.log('Admin login: admin@dentasync.local / Admin@123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
