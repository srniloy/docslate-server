# DocSlate Server 🏥
### Backend — NestJS + GraphQL + Prisma

![Version](https://img.shields.io/badge/version-0.0.1-blue)
![NestJS](https://img.shields.io/badge/NestJS-11-red)
![GraphQL](https://img.shields.io/badge/GraphQL-Apollo%20Server-pink)
![Prisma](https://img.shields.io/badge/Prisma-7-blue)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14-blue)

---

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Running the Server](#running-the-server)
  - [Database Setup](#database-setup)
- [Project Structure](#project-structure)
- [Modules](#modules)
- [Database Schema](#database-schema)
- [Authentication & Authorization](#authentication--authorization)
- [GraphQL API](#graphql-api)
- [Cron Jobs](#cron-jobs)
- [File Uploads](#file-uploads)
- [Testing](#testing)
- [Docker](#docker)

---

## Overview

DocSlate Server is the backend for the DocSlate healthcare platform. It provides a GraphQL API built with NestJS and Apollo Server, uses Prisma as the ORM for PostgreSQL, and includes real-time features via GraphQL subscriptions.

**Key capabilities:**
- JWT authentication with access/refresh token rotation
- Role-based access control (Patient, Doctor, Admin)
- AI-powered symptom intake via Google Gemini API
- Stripe payment processing with webhook handling
- Real-time messaging with AES-256-GCM encryption
- Telemedicine video session management (Jitsi)
- Email notifications via nodemailer (SMTP)
- Scheduled cron jobs for reminders and prescription expiry alerts

---

## Tech Stack

| Technology | Purpose |
|---|---|
| NestJS 11 | Modular, TypeScript-first server framework |
| Apollo Server 5 | GraphQL API with subscriptions |
| Prisma 7 | ORM, migrations, and database access |
| PostgreSQL 14+ | Primary relational database |
| Redis 7+ | Caching, token storage, rate limiting |
| Passport.js + JWT | Authentication middleware |
| Gemini API (@google/genai) | AI symptom analysis |
| Stripe | Payment processing |
| nodemailer | Email via SMTP |
| Socket.io | WebSocket transport |
| @nestjs/schedule | Cron jobs |
| @nestjs/throttler | Rate limiting |
| bcrypt | Password hashing |
| class-validator + class-transformer | DTO validation |

---

## Architecture

```
┌────────────────────────────────────────────────────────────┐
│  Clients:  Browser / Mobile (HTTPS)                        │
│             AWS CloudFront + ACM (SSL)                     │
└───────────────────────┬────────────────────────────────────┘
                        │
┌───────────────────────▼────────────────────────────────────┐
│              AWS EC2 (Nginx reverse proxy + PM2)           │
│               NestJS + Apollo Server (Code-First)          │
│                                                            │
│  ┌──────────┐ ┌──────────────┐ ┌────────────────────┐      │
│  │   Auth   │ │ Appointments │ │     Messages       │      │
│  │  (JWT)   │ │   Module     │ │  (Subscriptions)   │      │
│  │ Guards   │ │  Book/Cancel │ │  AES-256-GCM Enc.  │      │
│  └──────────┘ └──────────────┘ └────────────────────┘      │
│  ┌──────────┐ ┌──────────────┐ ┌────────────────────┐      │
│  │  Intake  │ │  Payments    │ │  Prescriptions     │      │
│  │(Gemini)  │ │  (Stripe)    │ │  Auto-expire Cron  │      │
│  └──────────┘ └──────────────┘ └────────────────────┘      │
│  ┌──────────┐ ┌──────────────┐ ┌────────────────────┐      │
│  │  Admin   │ │   Doctors    │ │   Notifications    │      │
│  │Analytics │ │  Profiles    │ │  Email+In-App      │      │
│  └──────────┘ └──────────────┘ └────────────────────┘      │
│  ┌──────────┐ ┌──────────────┐ ┌────────────────────┐      │
│  │Telemed.  │ │  Patient     │ │   Health Check     │      │
│  │ (Jitsi)  │ │  Documents   │ │                    │      │
│  └──────────┘ └──────────────┘ └────────────────────┘      │
└─────────────┬─────────────────────┬────────────────────────┘
              │                     │
┌─────────────▼─────────┐ ┌─────────▼──────────────────────┐
│   AWS RDS PostgreSQL  │ │   AWS ElastiCache Redis        │
│   (Prisma ORM)        │ │   (Caching / Tokens)           │
└───────────────────────┘ └────────────────────────────────┘
              │
              ▼
    ┌─────────────────┐   ┌──────────────┐   ┌─────────────┐
    │  Gemini AI API  │   │  Stripe API  │   │  SMTP Email │
    │ (Symptom Intake)│   │  (Payments)  │   │ (Nodemailer)│
    └─────────────────┘   └──────────────┘   └─────────────┘

           AWS CodePipeline + CodeBuild (CI/CD)
```

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v20+
- [npm](https://www.npmjs.com/)
- [PostgreSQL](https://www.postgresql.org/) v14+
- [Redis](https://redis.io/) v7+

### Installation

```bash
git clone https://github.com/srniloy/docslate-server.git
cd docslate-server
npm install
```

### Environment Variables

Create a `.env` file in the project root:

```env
# Server
PORT=3000
NODE_ENV=development
APP_URL=http://localhost:3000
ALLOWED_ORIGINS=http://localhost:5173

# Database
DATABASE_URL="postgresql://user:password@localhost:5432/docslate"
REDIS_URL="redis://localhost:6379"

# Authentication
JWT_SECRET=your_strong_secret_here
JWT_ACCESS_EXPIRY=7d
JWT_REFRESH_EXPIRY=30d

# Google (Gemini AI)
GOOGLE_API_KEY=your_gemini_api_key_here

# Email (SMTP via nodemailer)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
SMTP_FROM=noreply@docslate.com
FRONTEND_URL=http://localhost:5173

# Stripe (Payments)
STRIPE_SECRET_KEY=sk_test_xxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxx

# Message Encryption
MESSAGE_ENCRYPTION_SECRET=your_encryption_secret_here
```

### Running the Server

```bash
# Development (hot reload)
npm run start:dev

# Production build
npm run build
npm run start:prod
```

### Database Setup

```bash
# Create the PostgreSQL database
createdb docslate

# Run migrations
npx prisma migrate dev

# Seed the database (optional)
npx ts-node prisma/seed.ts

# Open Prisma Studio (GUI)
npx prisma studio
```

---

## Project Structure

```
docslate-server/
├── src/
│   ├── admin/                # Admin management
│   │   ├── admin.module.ts
│   │   ├── admin.service.ts
│   │   ├── admin.resolver.ts
│   │   └── dto/
│   │       └── admin-response.type.ts
│   │
│   ├── appointments/         # Appointment CRUD & scheduling
│   │   ├── appointments.module.ts
│   │   ├── appointments.service.ts
│   │   ├── appointments.resolver.ts
│   │   ├── dto/
│   │   │   └── book-appointment.input.ts
│   │   └── entities/
│   │       ├── appointment.entity.ts
│   │       └── doctor-stats.entity.ts
│   │
│   ├── auth/                 # Authentication & authorization
│   │   ├── auth.module.ts
│   │   ├── auth.service.ts
│   │   ├── auth.service.spec.ts
│   │   ├── auth.resolver.ts
│   │   ├── decorators/
│   │   │   ├── current-user.decorator.ts
│   │   │   └── roles.decorator.ts
│   │   ├── dto/
│   │   │   ├── auth-response.type.ts
│   │   │   ├── change-password.input.ts
│   │   │   ├── login.input.ts
│   │   │   ├── register.input.ts
│   │   │   ├── submit-application.input.ts
│   │   │   └── update-profile.input.ts
│   │   ├── guards/
│   │   │   ├── gql-auth.guard.ts
│   │   │   ├── gql-throttler.guard.ts
│   │   │   └── roles.guard.ts
│   │   └── strategies/
│   │       └── jwt.strategy.ts
│   │
│   ├── config/
│   │   └── redis.config.ts
│   │
│   ├── doctors/              # Doctor profiles & availability
│   │   ├── doctors.module.ts
│   │   ├── doctors.service.ts
│   │   ├── doctors.resolver.ts
│   │   ├── dto/
│   │   │   ├── availability.input.ts
│   │   │   └── create-doctor-profile.input.ts
│   │   └── entities/
│   │       ├── availability.entity.ts
│   │       ├── doctor.entity.ts
│   │       └── review.entity.ts
│   │
│   ├── health/               # Health check
│   │   ├── health.module.ts
│   │   ├── health.controller.ts
│   │   └── health.resolver.ts
│   │
│   ├── intake/               # AI symptom analysis
│   │   ├── intake.module.ts
│   │   ├── intake.service.ts
│   │   ├── intake.resolver.ts
│   │   ├── ai.service.ts
│   │   ├── dto/
│   │   │   └── submit-intake.input.ts
│   │   └── entities/
│   │       └── intake-form.entity.ts
│   │
│   ├── messages/             # Real-time messaging
│   │   ├── messages.module.ts
│   │   ├── messages.service.ts
│   │   ├── messages.resolver.ts
│   │   ├── messages.gateway.ts
│   │   ├── dto/
│   │   │   └── send-message.input.ts
│   │   └── entities/
│   │       └── message.entity.ts
│   │
│   ├── notifications/        # Email & in-app notifications
│   │   ├── notifications.module.ts
│   │   ├── notifications.service.ts
│   │   ├── notifications.resolver.ts
│   │   ├── email.service.ts
│   │   ├── reminders.service.ts
│   │   └── entities/
│   │       └── notification.entity.ts
│   │
│   ├── patient-documents/    # Medical document management
│   │   ├── patient-documents.module.ts
│   │   ├── patient-documents.service.ts
│   │   ├── patient-documents.resolver.ts
│   │   ├── patient-documents.controller.ts
│   │   └── entities/
│   │       └── patient-document.entity.ts
│   │
│   ├── payments/             # Stripe payment processing
│   │   ├── payment.module.ts
│   │   ├── payment.service.ts
│   │   ├── payment.resolver.ts
│   │   ├── payment.controller.ts
│   │   └── entities/
│   │       └── payment.entity.ts
│   │
│   ├── prescriptions/        # Digital prescriptions
│   │   ├── prescriptions.module.ts
│   │   ├── prescriptions.service.ts
│   │   ├── prescriptions.resolver.ts
│   │   ├── prescriptions.cron.ts
│   │   ├── dto/
│   │   │   └── prescription.input.ts
│   │   └── entities/
│   │       └── prescription.entity.ts
│   │
│   ├── prisma/               # Prisma service
│   │   ├── prisma.module.ts
│   │   └── prisma.service.ts
│   │
│   ├── redis/                # Redis service
│   │   └── redis.module.ts
│   │
│   ├── telemedicine/         # Video session management
│   │   ├── telemedicine.module.ts
│   │   ├── telemedicine.service.ts
│   │   ├── telemedicine.resolver.ts
│   │   ├── telemedicine-cron.service.ts
│   │   └── entities/
│   │       ├── participant-event.entity.ts
│   │       └── video-session.entity.ts
│   │
│   ├── users/                # User CRUD
│   │   ├── users.module.ts
│   │   ├── users.service.ts
│   │   └── entities/
│   │       └── user.entity.ts
│   │
│   ├── app.module.ts         # Root module
│   ├── app.controller.ts
│   ├── app.controller.spec.ts
│   ├── app.service.ts
│   └── main.ts               # Entry point
│
├── prisma/
│   ├── schema.prisma         # Database schema (13 models)
│   ├── migrations/           # Migration files
│   ├── seed.ts               # Database seeding
│   └── migration_lock.toml
│
├── test/
│   ├── jest-e2e.json
│   └── app.e2e-spec.ts
│
├── uploads/                  # Uploaded files
│   ├── users/                # User avatars
│   ├── doctors/              # Doctor photos
│   ├── messages/             # Message attachments
│   └── documents/            # Patient documents
│
├── Dockerfile
├── package.json
├── tsconfig.json
├── tsconfig.build.json
├── nest-cli.json
├── eslint.config.mjs
├── .prettierrc
├── .env.example
└── .gitignore
```

---

## Modules

| Module | Description | Key Guards |
|---|---|---|
| **AuthModule** | Registration, login, JWT, email verification, password reset | `GqlThrottlerGuard` (register/login/forgotPassword) |
| **UsersModule** | User CRUD operations | `GqlAuthGuard` |
| **DoctorsModule** | Doctor profiles, availability slots, reviews, applications | `GqlAuthGuard` + `RolesGuard` |
| **AppointmentsModule** | Booking, cancellation, rescheduling, status management | `GqlAuthGuard` + `RolesGuard` |
| **IntakeModule** | AI symptom analysis via Gemini, intake form persistence | `GqlAuthGuard` + `RolesGuard` (PATIENT) |
| **MessagesModule** | Encrypted real-time messaging with attachments | `GqlAuthGuard` |
| **PaymentsModule** | Stripe PaymentIntents, webhooks, refunds | `GqlAuthGuard` + `RolesGuard` (PATIENT) |
| **PrescriptionsModule** | Issue, update, download prescriptions with auto-expire | `GqlAuthGuard` + `RolesGuard` (DOCTOR) |
| **NotificationsModule** | In-app notifications, email service, appointment reminders | `GqlAuthGuard` |
| **PatientDocumentsModule** | Medical document upload and management | `GqlAuthGuard` |
| **TelemedicineModule** | Jitsi video room creation, participant tracking | `GqlAuthGuard` |
| **AdminModule** | User management, doctor applications, analytics, broadcasts | `GqlAuthGuard` + `RolesGuard` (ADMIN) |
| **HealthModule** | Health check endpoint | None |
| **PrismaModule** (Global) | Database access | — |
| **RedisModule** (Global) | Redis client | — |

---

## Database Schema

### Enums

| Enum | Values |
|---|---|
| `Role` | `PATIENT`, `DOCTOR`, `ADMIN` |
| `DayOfWeek` | `MONDAY` – `SUNDAY` |
| `RatingValue` | `ONE`, `TWO`, `THREE`, `FOUR`, `FIVE` |
| `AppointmentType` | `IN_PERSON`, `TELEMEDICINE` |
| `AppointmentStatus` | `PENDING`, `CONFIRMED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED` |
| `UrgencyLevel` | `LOW`, `MODERATE`, `HIGH`, `EMERGENCY` |
| `PaymentStatus` | `PENDING`, `SUCCEEDED`, `FAILED`, `REFUNDED` |
| `ApplicationStatus` | `NOT_SUBMITTED`, `PENDING`, `APPROVED`, `REJECTED` |

### Models

#### User
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| name | String | |
| email | String | Unique |
| passwordHash | String | bcrypt hashed |
| role | Role | Default: `PATIENT` |
| isVerified | Boolean | Default: `false` |
| isActive | Boolean | Default: `true` |
| photo | String? | Avatar URL |
| lastActiveAt | DateTime? | Updated by JWT strategy |
| createdAt | DateTime | Auto |
| updatedAt | DateTime | Auto |

**Relations:** `DoctorProfile?`, `Availability[]`, `Review[]` (as doctor & patient), `RefreshToken[]`, `Message[]` (sent & received), `Notification[]`, `NotificationPreference?`, `Appointment[]` (as patient & doctor), `Prescription[]` (as patient & doctor), `Payment[]`, `PatientDocument[]`

#### DoctorProfile
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| userId | String | Unique, FK → User |
| specialty | String? | |
| qualifications | String? | |
| consultationFee | Float? | |
| bio | String? | |
| location | String? | |
| averageRating | Float | Default: 0, computed from Reviews |
| totalReviews | Int | Default: 0 |
| licenseNumber | String? | |
| yearsExperience | Int? | |
| photo | String? | |
| isVerified | Boolean | Default: false |
| verifiedAt | DateTime? | Set by admin |
| applicationStatus | ApplicationStatus | Default: `NOT_SUBMITTED` |

#### Availability
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| doctorId | String | FK → User |
| dayOfWeek | DayOfWeek | |
| startTime | String | e.g. "09:00" |
| endTime | String | e.g. "17:00" |
| slotDuration | Int | Default: 30 (minutes) |
| isActive | Boolean | Default: true |

#### Appointment
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| patientId | String | FK → User |
| doctorId | String | FK → User |
| appointmentType | AppointmentType | Default: `IN_PERSON` |
| status | AppointmentStatus | Default: `PENDING` |
| scheduledDate | String | e.g. "2024-05-23" |
| startTime | String | e.g. "14:00" |
| endTime | String | Computed: start + slotDuration |
| consultationNotes | String? | Doctor notes |
| meetingRoomUrl | String? | Jitsi room URL |
| meetingRoomToken | String? | Jitsi token |

**Relations:** `IntakeForm?`, `Payment?`, `Message[]`, `Prescription[]`, `PatientDocument[]`

#### IntakeForm
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| appointmentId | String | Unique, FK → Appointment |
| patientId | String | |
| doctorId | String | |
| symptoms | String | Comma-separated |
| duration | String? | |
| severity | String? | 1-10 scale |
| relevantHistory | String? | |
| urgencyLevel | UrgencyLevel? | AI-determined |
| aiSummary | String? | Gemini response |
| disclaimer | String? | |

#### Message
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| appointmentId | String | FK → Appointment |
| senderId | String | FK → User |
| receiverId | String | FK → User |
| content | String | **AES-256-GCM encrypted** |
| attachmentUrl | String? | File path |
| readAt | DateTime? | Null = unread |

#### Prescription
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| appointmentId | String | FK → Appointment |
| doctorId | String | FK → User |
| patientId | String | FK → User |
| medications | Json | `[{name, dosage, frequency, durationDays}]` |
| notes | String? | |
| testResults | String? | |
| identifiedProblem | String? | |
| diagnosis | String? | |
| followUpDate | DateTime? | |
| referral | String? | |
| followUpInstructions | String? | |
| expiresAt | DateTime? | Auto-expired by cron |

#### Payment
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| appointmentId | String | Unique, FK → Appointment |
| patientId | String | FK → User |
| doctorId | String | FK → User |
| amount | Float | In cents |
| status | PaymentStatus | Default: `PENDING` |
| stripePaymentIntentId | String? | |
| stripeChargeId | String? | |

#### Other Models

- **RefreshToken** — `id`, `userId`, `tokenHash` (unique), `expiresAt`, `createdAt`
- **Review** — `id`, `doctorId`, `patientId`, `rating` (RatingValue), `comment?`, unique constraint on `[doctorId, patientId]`
- **Notification** — `id`, `userId`, `type`, `title`, `body`, `isRead`, `relatedEntityId?`, `createdAt`
- **NotificationPreference** — `id`, `userId` (unique), `email` (default true), `sms` (default false), `push` (default true)
- **PatientDocument** — `id`, `patientId`, `appointmentId?`, `fileName`, `originalName`, `mimeType`, `fileSize`, `documentDate`, `description?`, `createdAt`

---

## Authentication & Authorization

### JWT Flow

1. **Register** → Create user → Send verification email → Return user
2. **Login** → Validate credentials → Generate `accessToken` (short-lived) + `refreshToken` (long-lived) → Store refresh token hash in DB
3. **Refresh** → Validate refresh token hash → Rotate (delete old, create new) → Return new pair
4. **Logout** → Delete all refresh tokens for user

### Password Policy
- Minimum 8 characters
- Stored as bcrypt hashes
- Failed login tracking: **5 failures in 15 minutes** → temporary lockout

### Guards

| Guard | Usage |
|---|---|
| `GqlAuthGuard` | Extracts JWT from `req` (HTTP) or `connectionParams` (subscriptions), loads user into `req.user` |
| `RolesGuard` | Checks `@Roles()` metadata against `req.user.role` |
| `GqlThrottlerGuard` | Rate limiting: 5 requests/60s for register/login, 3 requests/60s for forgotPassword |

### Decorators

| Decorator | Purpose |
|---|---|
| `@CurrentUser()` | Extracts `req.user` from GraphQL context |
| `@Roles(Role.DOCTOR)` | Restricts resolver to specific roles |

### JwtStrategy Details
- Extracts Bearer token from Authorization header
- Verifies JWT signature and expiration
- Loads user from database (rejects if user not found or inactive)
- Enforces **30-minute inactivity timeout** (checks `lastActiveAt`)
- Fire-and-forget `updateLastActive()` on each request

---

## GraphQL API

### Auth

| Operation | Type | Guards | Description |
|---|---|---|---|
| `register(input: RegisterInput!)` | Mutation | `GqlThrottlerGuard` (5/60s) | Register new user |
| `login(input: LoginInput!)` | Mutation | `GqlThrottlerGuard` (5/60s) | Login, returns tokens + user |
| `verifyEmail(token: String!)` | Mutation | — | Verify email with token |
| `forgotPassword(email: String!)` | Mutation | `GqlThrottlerGuard` (3/60s) | Send password reset email |
| `resetPassword(token: String!, newPassword: String!)` | Mutation | — | Reset password with token |
| `refreshToken(refreshToken: String!)` | Mutation | — | Rotate refresh token |
| `logout` | Mutation | `GqlAuthGuard` | Delete all refresh tokens |
| `me` | Query | `GqlAuthGuard` | Get current user |
| `updateProfile(input: UpdateProfileInput!)` | Mutation | `GqlAuthGuard` | Update name/photo |
| `changePassword(input: ChangePasswordInput!)` | Mutation | `GqlAuthGuard` | Change password |
| `deleteAccount` | Mutation | `GqlAuthGuard` | Delete user account |

### Doctors

| Operation | Type | Guards | Description |
|---|---|---|---|
| `searchDoctors(filters: DoctorSearchFiltersInput)` | Query | — | Search by specialty/name/location/maxFee/minRating/availableOnDay |
| `getDoctor(userId: ID!)` | Query | — | Get doctor with user info |
| `getDoctorProfile(userId: ID!)` | Query | `GqlAuthGuard` | Get profile by userId |
| `getDoctorAvailabilities(doctorId: ID!)` | Query | — | Get active availability slots |
| `getDoctorReviews(doctorId: ID!)` | Query | — | Get reviews for doctor |
| `hasCompletedAppointmentWithDoctor(doctorId: ID!)` | Query | `GqlAuthGuard` + `RolesGuard(PATIENT)` | Check review eligibility |
| `createDoctorProfile(input!)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Create profile |
| `updateDoctorProfile(input!)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Update profile |
| `addAvailability(input!)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Add slot |
| `updateAvailability(id!, input!)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Update slot |
| `deleteAvailability(id!)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Delete slot |
| `addReview(doctorId!, rating!, comment?)` | Mutation | `GqlAuthGuard` + `RolesGuard(PATIENT)` | Add/update review |
| `submitDoctorApplication(input!)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Submit for admin review |
| `verifyDoctor(doctorId!)` | Mutation | `GqlAuthGuard` + `RolesGuard(ADMIN)` | Admin verifies doctor |
| `rejectDoctorApplication(doctorId!, reason?)` | Mutation | `GqlAuthGuard` + `RolesGuard(ADMIN)` | Admin rejects application |

### Appointments

| Operation | Type | Guards | Description |
|---|---|---|---|
| `bookAppointment(input!)` | Mutation | `GqlAuthGuard` + `RolesGuard(PATIENT)` | Book new appointment |
| `appointment(id: ID!)` | Query | `GqlAuthGuard` | Get single by id |
| `myAppointments` | Query | `GqlAuthGuard` | Current user's appointments |
| `getBookedSlots(doctorId!, startDate!, endDate!)` | Query | — | Get booked time slots |
| `cancelAppointment(id!)` | Mutation | `GqlAuthGuard` | Cancel (2hr patient window, auto-refund) |
| `rescheduleAppointment(id!, availabilityId!, scheduledDate!, startTime!)` | Mutation | `GqlAuthGuard` | Reschedule to new slot |
| `acceptAppointment(id!)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | PENDING → CONFIRMED |
| `declineAppointment(id!, reason?)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | PENDING → CANCELLED + refund |
| `startAppointment(id!)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | CONFIRMED → IN_PROGRESS |
| `completeAppointment(id!)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | IN_PROGRESS → COMPLETED |
| `updateConsultationNotes(id!, notes!)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Update notes |
| `doctorStats` | Query | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Dashboard stats |
| `doctorEarnings` | Query | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Earnings summary |
| `patientAppointmentHistory(doctorId!, patientId!)` | Query | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Full history for patient |
| `hasCompletedAppointmentWithDoctor(doctorId!)` | Query | `GqlAuthGuard` + `RolesGuard(PATIENT)` | Eligibility check |

### Intake

| Operation | Type | Guards | Description |
|---|---|---|---|
| `submitIntakeForm(input!)` | Mutation | `GqlAuthGuard` + `RolesGuard(PATIENT)` | Submit symptoms for AI analysis |
| `getIntakeForm(appointmentId!)` | Query | `GqlAuthGuard` | Get form (access-controlled) |
| `myIntakeForms` | Query | `GqlAuthGuard` + `RolesGuard(PATIENT)` | Patient's intake history |

**AI Fallback Chain:** gemini-2.5-flash → gemini-3-flash → gemini-3.1-flash-lite → gemini-2.5-flash-lite → gemma-3-12b → gemma-3-27b → heuristic fallback

### Messages

| Operation | Type | Guards | Description |
|---|---|---|---|
| `sendMessage(input!)` | Mutation | `GqlAuthGuard` | Send encrypted message |
| `markMessageRead(id!)` | Mutation | `GqlAuthGuard` | Mark as read |
| `uploadMessageAttachment(filename!, data!)` | Mutation | `GqlAuthGuard` | Upload file (base64) |
| `messageThread(appointmentId!)` | Query | `GqlAuthGuard` | Get messages for appointment |
| `myMessageThreads` | Query | `GqlAuthGuard` | List all conversations |
| `resolveConversation(appointmentId!)` | Query | `GqlAuthGuard` | Find thread by appointment |
| `threadReceiver(appointmentId!)` | Query | `GqlAuthGuard` | Get other participant info |

**Encryption:** AES-256-GCM with scrypt-derived key from `MESSAGE_ENCRYPTION_SECRET`

### Payments

| Operation | Type | Guards | Description |
|---|---|---|---|
| `createPaymentIntent(appointmentId!)` | Mutation | `GqlAuthGuard` + `RolesGuard(PATIENT)` | Create Stripe PaymentIntent |
| `refundPayment(appointmentId!)` | Mutation | `GqlAuthGuard` | Process refund |
| `paymentHistory` | Query | `GqlAuthGuard` | User's payment history |

**Webhook Events Handled:** `payment_intent.succeeded`, `payment_intent.payment_failed`

### Prescriptions

| Operation | Type | Guards | Description |
|---|---|---|---|
| `issuePrescription(input!)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Issue new (auto-expires existing active Rx for same doctor+patient) |
| `updatePrescription(input!)` | Mutation | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Update (cannot edit expired) |
| `downloadPrescription(id!)` | Mutation | `GqlAuthGuard` | Generate HTML → base64 |
| `myPrescriptions` | Query | `GqlAuthGuard` + `RolesGuard(PATIENT)` | Patient's prescriptions |
| `patientPrescriptions(patientId!)` | Query | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Doctor views patient's all Rx |
| `doctorIssuedPrescriptions` | Query | `GqlAuthGuard` + `RolesGuard(DOCTOR)` | Doctor's issued Rx |
| `appointmentPrescriptions(appointmentId!)` | Query | `GqlAuthGuard` | Rx for appointment |
| `doctorPatientPrescriptions(doctorId!, patientId!)` | Query | `GqlAuthGuard` | All Rx for doctor+patient pair |

### Notifications

| Operation | Type | Guards | Description |
|---|---|---|---|
| `myNotifications(limit?)` | Query | `GqlAuthGuard` | Get notifications (default 20) |
| `unreadNotificationsCount` | Query | `GqlAuthGuard` | Count unread |
| `markNotificationAsRead(id!)` | Mutation | `GqlAuthGuard` | Mark single as read |
| `markAllNotificationsAsRead` | Mutation | `GqlAuthGuard` | Mark all as read |
| `myNotificationPreferences` | Query | `GqlAuthGuard` | Get preferences |
| `updateNotificationPreferences(input!)` | Mutation | `GqlAuthGuard` | Update email/sms/push prefs |
| `onNotification` | Subscription | `GqlAuthGuard` | Real-time notifications (filtered by userId) |

### Documents

| Operation | Type | Guards | Description |
|---|---|---|---|
| `myDocuments` | Query | `GqlAuthGuard` | Patient's own docs |
| `appointmentDocuments(appointmentId!)` | Query | `GqlAuthGuard` | Docs for appointment |
| `patientDocumentsByAppointment(appointmentId!)` | Query | `GqlAuthGuard` | All patient docs via appointment |

### Telemedicine

| Operation | Type | Guards | Description |
|---|---|---|---|
| `joinVideoSession(appointmentId!)` | Mutation | `GqlAuthGuard` | Join Jitsi room (`meet.jit.si/DocSlate-{appointmentId}`) |
| `onParticipantJoined(appointmentId!)` | Subscription | `GqlAuthGuard` | Real-time join/leave events |

### Admin

| Operation | Type | Guards | Description |
|---|---|---|---|
| `adminUsers(search?, role?, page?, limit?)` | Query | `GqlAuthGuard` + `RolesGuard(ADMIN)` | Paginated user list |
| `updateUserRole(userId!, role!)` | Mutation | `GqlAuthGuard` + `RolesGuard(ADMIN)` | Change user role |
| `toggleUserStatus(userId!)` | Mutation | `GqlAuthGuard` + `RolesGuard(ADMIN)` | Activate/deactivate |
| `doctorApplications(status?, page?, limit?)` | Query | `GqlAuthGuard` + `RolesGuard(ADMIN)` | Paginated doctor applications |
| `reviewDoctorApplication(id!, action!, rejectionReason?)` | Mutation | `GqlAuthGuard` + `RolesGuard(ADMIN)` | Approve/reject |
| `adminAnalytics` | Query | `GqlAuthGuard` + `RolesGuard(ADMIN)` | Full analytics dashboard |
| `broadcastNotification(title!, message!, priority?)` | Mutation | `GqlAuthGuard` + `RolesGuard(ADMIN)` | Send to all users |

### Health

| Operation | Type | Description |
|---|---|---|
| `health` | Query | Returns `"ok"` |
| `GET /health` | HTTP | Returns `"ok"` |

---

## Cron Jobs

| Service | Schedule | Description |
|---|---|---|
| `RemindersService` | Every hour | Send 24h reminders for confirmed appointments (±2h window) |
| `RemindersService` | Every 30 minutes | Send 1h reminders for confirmed appointments (±15min window) |
| `PrescriptionsCron` | Daily at midnight | Send `PRESCRIPTION_EXPIRING` notification for prescriptions expiring within 3 days |
| `TelemedicineCronService` | Configurable | Auto-start telemedicine sessions and clean up stale rooms |

---

## File Uploads

Uploaded files are stored in the `uploads/` directory:

| Directory | Content | Generated Name |
|---|---|---|
| `uploads/users/` | User avatars | `user-photo-{uuid}.{ext}` |
| `uploads/doctors/` | Doctor photos | `doctor-photo-{uuid}.{ext}` |
| `uploads/messages/` | Message attachments | `{uuid}.{ext}` |
| `uploads/documents/` | Patient documents | `{uuid}.{ext}` |

Files are served statically by NestJS. Photo uploads (profile/doctor) accept base64 data URIs and are converted to files.

---

## Testing

```bash
# Unit tests
npm run test

# Unit tests in watch mode
npm run test:watch

# Unit tests with coverage
npm run test:cov

# E2E tests
npm run test:e2e

# Debug tests
npm run test:debug
```

Test framework: **Jest** with `ts-jest` transform. E2E config at `test/jest-e2e.json`.

---

## Docker

```bash
# Build the image
docker build -t docslate-server .

# Run the container
docker run -p 3000:3000 --env-file .env docslate-server
```

Dockerfile uses `node:20-alpine` base image with multi-stage build.

---

## Deployment (AWS)

| Service | Purpose |
|---|---|
| **AWS S3** | Frontend static build hosting |
| **AWS CloudFront** | CDN with custom domain and caching |
| **AWS Certificate Manager** | SSL/TLS certificate for HTTPS |
| **AWS EC2** | Backend server running Node.js (NestJS) |
| **Nginx** | Reverse proxy on EC2, routes API/GraphQL traffic |
| **PM2** | Process manager for Node.js with auto-restart |
| **AWS CodeBuild** | Build and test automation |
| **AWS CodePipeline** | CI/CD pipeline from git push to deployment |
| **AWS RDS** | Managed PostgreSQL database |
| **AWS ElastiCache** | Managed Redis caching layer |
