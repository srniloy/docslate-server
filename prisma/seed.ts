import { PrismaClient, Role, DayOfWeek, RatingValue } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

dotenv.config();

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter } as any);

const PASSWORD = 'Ab@112233';

const DOCTORS = [
  {
    name: 'Dr. Sarah Johnson',
    email: 'sarah.johnson@docslate.dev',
    specialty: 'Cardiology',
    qualifications: 'MD, FACC — Harvard Medical School',
    consultationFee: 120,
    bio: 'Board-certified cardiologist with 15 years of experience in interventional cardiology and heart failure management.',
    location: 'New York, NY',
    licenseNumber: 'NY-MED-10023',
    yearsExperience: 15,
    averageRating: 4.8,
    totalReviews: 142,
    availability: [
      { dayOfWeek: DayOfWeek.MONDAY, startTime: '09:00', endTime: '17:00', slotDuration: 30 },
      { dayOfWeek: DayOfWeek.WEDNESDAY, startTime: '09:00', endTime: '17:00', slotDuration: 30 },
      { dayOfWeek: DayOfWeek.FRIDAY, startTime: '09:00', endTime: '13:00', slotDuration: 30 },
    ],
  },
  {
    name: 'Dr. Michael Chen',
    email: 'michael.chen@docslate.dev',
    specialty: 'Neurology',
    qualifications: 'MD, PhD — Johns Hopkins University',
    consultationFee: 150,
    bio: 'Specializing in movement disorders, epilepsy, and neuro-degenerative disease. Published researcher with over 80 peer-reviewed papers.',
    location: 'Los Angeles, CA',
    licenseNumber: 'CA-MED-20104',
    yearsExperience: 18,
    averageRating: 4.9,
    totalReviews: 198,
    availability: [
      { dayOfWeek: DayOfWeek.TUESDAY, startTime: '08:00', endTime: '16:00', slotDuration: 45 },
      { dayOfWeek: DayOfWeek.THURSDAY, startTime: '08:00', endTime: '16:00', slotDuration: 45 },
      { dayOfWeek: DayOfWeek.SATURDAY, startTime: '10:00', endTime: '14:00', slotDuration: 45 },
    ],
  },
  {
    name: 'Dr. Emily Rodriguez',
    email: 'emily.rodriguez@docslate.dev',
    specialty: 'Pediatrics',
    qualifications: 'MD, FAAP — Stanford University',
    consultationFee: 90,
    bio: 'Dedicated pediatrician passionate about preventive care and childhood development. Specialises in newborn care and childhood immunisations.',
    location: 'Chicago, IL',
    licenseNumber: 'IL-MED-30087',
    yearsExperience: 10,
    averageRating: 4.7,
    totalReviews: 210,
    availability: [
      { dayOfWeek: DayOfWeek.MONDAY, startTime: '08:00', endTime: '17:00', slotDuration: 20 },
      { dayOfWeek: DayOfWeek.TUESDAY, startTime: '08:00', endTime: '17:00', slotDuration: 20 },
      { dayOfWeek: DayOfWeek.WEDNESDAY, startTime: '08:00', endTime: '17:00', slotDuration: 20 },
      { dayOfWeek: DayOfWeek.THURSDAY, startTime: '08:00', endTime: '17:00', slotDuration: 20 },
    ],
  },
  {
    name: 'Dr. James Wilson',
    email: 'james.wilson@docslate.dev',
    specialty: 'Orthopedic Surgery',
    qualifications: 'MD, FAAOS — Mayo Clinic College of Medicine',
    consultationFee: 175,
    bio: 'Orthopedic surgeon specialising in minimally-invasive joint replacement and sports medicine. Trusted by professional athletes.',
    location: 'Houston, TX',
    licenseNumber: 'TX-MED-40312',
    yearsExperience: 20,
    averageRating: 4.6,
    totalReviews: 87,
    availability: [
      { dayOfWeek: DayOfWeek.MONDAY, startTime: '10:00', endTime: '18:00', slotDuration: 60 },
      { dayOfWeek: DayOfWeek.WEDNESDAY, startTime: '10:00', endTime: '18:00', slotDuration: 60 },
      { dayOfWeek: DayOfWeek.FRIDAY, startTime: '10:00', endTime: '15:00', slotDuration: 60 },
    ],
  },
  {
    name: 'Dr. Priya Patel',
    email: 'priya.patel@docslate.dev',
    specialty: 'Dermatology',
    qualifications: 'MD, FAAD — University of California San Francisco',
    consultationFee: 110,
    bio: 'Cosmetic and medical dermatologist with expertise in skin cancer screening, acne, eczema, and advanced laser treatments.',
    location: 'San Francisco, CA',
    licenseNumber: 'CA-MED-50219',
    yearsExperience: 12,
    averageRating: 4.8,
    totalReviews: 173,
    availability: [
      { dayOfWeek: DayOfWeek.TUESDAY, startTime: '09:00', endTime: '17:00', slotDuration: 30 },
      { dayOfWeek: DayOfWeek.THURSDAY, startTime: '09:00', endTime: '17:00', slotDuration: 30 },
      { dayOfWeek: DayOfWeek.FRIDAY, startTime: '09:00', endTime: '13:00', slotDuration: 30 },
    ],
  },
  {
    name: 'Dr. Robert Kim',
    email: 'robert.kim@docslate.dev',
    specialty: 'Psychiatry',
    qualifications: 'MD, PhD — Yale School of Medicine',
    consultationFee: 130,
    bio: 'Psychiatrist focusing on anxiety, depression, PTSD, and bipolar disorder. Integrative approach combining medication management with evidence-based therapy.',
    location: 'Boston, MA',
    licenseNumber: 'MA-MED-60445',
    yearsExperience: 14,
    averageRating: 4.9,
    totalReviews: 121,
    availability: [
      { dayOfWeek: DayOfWeek.MONDAY, startTime: '09:00', endTime: '18:00', slotDuration: 60 },
      { dayOfWeek: DayOfWeek.WEDNESDAY, startTime: '09:00', endTime: '18:00', slotDuration: 60 },
      { dayOfWeek: DayOfWeek.FRIDAY, startTime: '09:00', endTime: '18:00', slotDuration: 60 },
    ],
  },
  {
    name: 'Dr. Lisa Thompson',
    email: 'lisa.thompson@docslate.dev',
    specialty: 'Oncology',
    qualifications: 'MD, FASCO — Memorial Sloan Kettering',
    consultationFee: 200,
    bio: 'Medical oncologist with a focus on breast cancer, lung cancer, and precision medicine. Dedicated to compassionate, personalised cancer care.',
    location: 'Seattle, WA',
    licenseNumber: 'WA-MED-70182',
    yearsExperience: 16,
    averageRating: 4.7,
    totalReviews: 64,
    availability: [
      { dayOfWeek: DayOfWeek.TUESDAY, startTime: '08:30', endTime: '16:30', slotDuration: 45 },
      { dayOfWeek: DayOfWeek.THURSDAY, startTime: '08:30', endTime: '16:30', slotDuration: 45 },
    ],
  },
  {
    name: 'Dr. Ahmed Hassan',
    email: 'ahmed.hassan@docslate.dev',
    specialty: 'General Practice',
    qualifications: 'MBBS, MRCGP — University of Edinburgh',
    consultationFee: 70,
    bio: 'Family physician offering comprehensive primary care for all ages. Strong advocate for preventive medicine and chronic disease management.',
    location: 'Miami, FL',
    licenseNumber: 'FL-MED-80533',
    yearsExperience: 8,
    averageRating: 4.5,
    totalReviews: 289,
    availability: [
      { dayOfWeek: DayOfWeek.MONDAY, startTime: '08:00', endTime: '18:00', slotDuration: 20 },
      { dayOfWeek: DayOfWeek.TUESDAY, startTime: '08:00', endTime: '18:00', slotDuration: 20 },
      { dayOfWeek: DayOfWeek.WEDNESDAY, startTime: '08:00', endTime: '18:00', slotDuration: 20 },
      { dayOfWeek: DayOfWeek.THURSDAY, startTime: '08:00', endTime: '18:00', slotDuration: 20 },
      { dayOfWeek: DayOfWeek.FRIDAY, startTime: '08:00', endTime: '16:00', slotDuration: 20 },
    ],
  },
  {
    name: 'Dr. Natasha Osei',
    email: 'natasha.osei@docslate.dev',
    specialty: 'Obstetrics & Gynecology',
    qualifications: 'MD, FACOG — Columbia University',
    consultationFee: 140,
    bio: 'OB-GYN specialising in high-risk pregnancy, minimally-invasive gynecologic surgery, and reproductive endocrinology.',
    location: 'Atlanta, GA',
    licenseNumber: 'GA-MED-90677',
    yearsExperience: 11,
    averageRating: 4.8,
    totalReviews: 156,
    availability: [
      { dayOfWeek: DayOfWeek.MONDAY, startTime: '09:00', endTime: '17:00', slotDuration: 30 },
      { dayOfWeek: DayOfWeek.WEDNESDAY, startTime: '09:00', endTime: '17:00', slotDuration: 30 },
      { dayOfWeek: DayOfWeek.THURSDAY, startTime: '09:00', endTime: '17:00', slotDuration: 30 },
    ],
  },
  {
    name: 'Dr. Carlos Rivera',
    email: 'carlos.rivera@docslate.dev',
    specialty: 'Endocrinology',
    qualifications: 'MD, FACE — University of Texas',
    consultationFee: 115,
    bio: 'Endocrinologist with deep expertise in diabetes management, thyroid disorders, and hormonal imbalances. Telemedicine champion.',
    location: 'Dallas, TX',
    licenseNumber: 'TX-MED-91024',
    yearsExperience: 9,
    averageRating: 4.6,
    totalReviews: 102,
    availability: [
      { dayOfWeek: DayOfWeek.TUESDAY, startTime: '09:00', endTime: '17:00', slotDuration: 30 },
      { dayOfWeek: DayOfWeek.THURSDAY, startTime: '09:00', endTime: '17:00', slotDuration: 30 },
      { dayOfWeek: DayOfWeek.SATURDAY, startTime: '09:00', endTime: '12:00', slotDuration: 30 },
    ],
  },
];

async function main() {
  console.log('Seeding doctors…');

  const passwordHash = await bcrypt.hash(PASSWORD, 12);

  for (const doc of DOCTORS) {
    const { availability, averageRating, totalReviews, ...profileData } = doc;

    // Upsert user
    const user = await prisma.user.upsert({
      where: { email: doc.email },
      update: {},
      create: {
        name: doc.name,
        email: doc.email,
        passwordHash,
        role: Role.DOCTOR,
        isVerified: true,
        isActive: true,
      },
    });

    // Upsert doctor profile
    await prisma.doctorProfile.upsert({
      where: { userId: user.id },
      update: {
        averageRating,
        totalReviews,
        isVerified: true,
      },
      create: {
        userId: user.id,
        specialty: profileData.specialty,
        qualifications: profileData.qualifications,
        consultationFee: profileData.consultationFee,
        bio: profileData.bio,
        location: profileData.location,
        licenseNumber: profileData.licenseNumber,
        yearsExperience: profileData.yearsExperience,
        averageRating,
        totalReviews,
        isVerified: true,
        verifiedAt: new Date(),
      },
    });

    // Seed availability (skip duplicates)
    for (const slot of availability) {
      const existing = await prisma.availability.findFirst({
        where: { doctorId: user.id, dayOfWeek: slot.dayOfWeek },
      });
      if (!existing) {
        await prisma.availability.create({
          data: {
            doctorId: user.id,
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.startTime,
            endTime: slot.endTime,
            slotDuration: slot.slotDuration,
            isActive: true,
          },
        });
      }
    }

    console.log(`  ✓ ${doc.name} (${doc.specialty})`);
  }

  // Seed a sample patient for testing
  await prisma.user.upsert({
    where: { email: 'patient.test@docslate.dev' },
    update: {},
    create: {
      name: 'Alex Patient',
      email: 'patient.test@docslate.dev',
      passwordHash,
      role: Role.PATIENT,
      isVerified: true,
      isActive: true,
    },
  });
  console.log('  ✓ Test patient: patient.test@docslate.dev');

  console.log('\nSeed complete.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
