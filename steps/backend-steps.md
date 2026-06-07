# DocSlate Backend — Step-by-Step Build Plan

**Stack:** NestJS, GraphQL (code-first), TypeScript, PostgreSQL, TypeORM, JWT, bcrypt, Redis  
**Source:** REQUIREMENTS.md  
**Rule:** Complete one step at a time. Tell me when you're ready for the next.

---

## PHASE 1 — Foundation & Infrastructure

### Step 1: Project Setup & Configuration
- Initialize NestJS project with TypeScript strict mode
- Install and configure `@nestjs/config` — load `.env` via `ConfigModule.forRoot({ isGlobal: true })`
- Install `@nestjs/graphql`, `@nestjs/apollo`, `apollo-server-express`, `graphql` — set up `GraphQLModule` with code-first approach, auto-schema generation to `src/schema.gql`
- Enable GraphQL Playground in development only; disable introspection in production (NFR-07.2)
- Set up `@nestjs/throttler` for global rate limiting (NFR-02.4)
- Configure CORS to allow only the frontend origin (NFR-02.8)
- Add `/health` endpoint via `@nestjs/terminus` for load-balancer health checks (NFR-04.5)
- Configure ESLint + Prettier with consistent style rules (NFR-07.1)

---

### Step 2: Database Setup & Base Entities
- Install `@nestjs/typeorm`, `typeorm`, `pg` — configure `TypeOrmModule` with connection pooling
- Define base entity with `id` (UUID), `createdAt`, `updatedAt` using `@CreateDateColumn` / `@UpdateDateColumn`
- Create entities: `User`, `DoctorProfile`, `Appointment`, `IntakeForm`, `Message`, `Notification`, `Prescription`, `Payment`
- Add database indexes on `doctor_id`, `patient_id`, `appointment_date` (NFR-01.5)
- Set up migrations workflow — `npm run migration:generate` / `migration:run`
- Set up Redis connection via `ioredis` for caching (NFR-03.3)

---

### Step 3: Authentication Module — Foundation
- Create `AuthModule`, `AuthService`, `AuthResolver`
- Install `bcrypt` — hash passwords with cost factor 12 (NFR-02.2)
- Install `@nestjs/jwt`, `@nestjs/passport`, `passport-jwt` — configure `JwtModule` with 7-day access token expiry (NFR-02.5)
- Create `JwtAuthGuard` and `CurrentUser` decorator for resolvers
- Create `RolesGuard` + `@Roles()` decorator for RBAC enforcement (FR-01.7)
- Define `UserRole` enum: `PATIENT | DOCTOR | ADMIN`
- Implement `GqlAuthGuard` extending `AuthGuard('jwt')` for GraphQL context

---

## PHASE 2 — User Management (FR-01)

### Step 4: Registration & Email Verification (FR-01.1, FR-01.4)
- Mutation: `register(input: RegisterInput): AuthPayload`
  - Fields: `email`, `password`, `fullName`, `role` (PATIENT or DOCTOR)
  - Validate inputs server-side — sanitize against XSS/injection (NFR-02.6)
  - Hash password with bcrypt, save `User` with `isVerified: false`
  - Generate a time-limited email verification token (UUID, stored in Redis with 24h TTL)
  - Send verification email via `@nestjs-modules/mailer` (Nodemailer + SMTP)
- Query: `verifyEmail(token: String!): Boolean`
  - Look up token in Redis, mark user `isVerified: true`, delete token
- Guard all non-auth resolvers behind email-verification check

---

### Step 5: Login, JWT & Password Reset (FR-01.3, FR-01.5, FR-01.8)
- Mutation: `login(email: String!, password: String!): AuthPayload`
  - Compare password with bcrypt, enforce max 5 failed attempts then 15-minute lockout (NFR-02.4)
  - Return signed JWT (7-day) + refresh token (30-day, stored in `refresh_tokens` table)
  - Track `lastActiveAt` on each request; auto-logout after 30 minutes of inactivity (FR-01.8)
- Mutation: `refreshToken(token: String!): AuthPayload` — issue new JWT from valid refresh token
- Mutation: `logout` — invalidate refresh token
- Mutation: `forgotPassword(email: String!): Boolean` — generate reset token, email link (FR-01.5)
- Mutation: `resetPassword(token: String!, newPassword: String!): Boolean` — validate token, update hash

---

### Step 6: Doctor Onboarding & Profile Setup (FR-01.6, FR-01.7)
- On registration with `role: DOCTOR`, create a `DoctorProfile` with `verificationStatus: PENDING`
- Mutation: `submitDoctorApplication(input: DoctorApplicationInput): DoctorProfile`
  - Fields: `specialty`, `qualifications`, `licenseNumber`, `consultationFee`, `bio`
- Admin-only mutation: `approveDoctorApplication(doctorId: ID!): DoctorProfile` (FR-12.2)
  - Sets `verificationStatus: APPROVED`; doctor becomes publicly visible only after approval
- Admin-only mutation: `rejectDoctorApplication(doctorId: ID!, reason: String!): Boolean`
- Enforce RBAC: patients cannot access doctor-only resolvers and vice versa

---

## PHASE 3 — Doctor Discovery & Profiles (FR-02)

### Step 7: Doctor Profile Management (FR-02.2, FR-02.5)
- Query: `doctorProfile(id: ID!): DoctorProfile` — returns name, specialty, qualifications, fee, rating
- Mutation: `updateDoctorProfile(input: UpdateDoctorProfileInput): DoctorProfile` — doctor only
- Mutation: `setAvailability(slots: [AvailabilitySlotInput!]!): [AvailabilitySlot]` — doctor sets weekly schedule (FR-02.5)
- Mutation: `blockAvailabilitySlot(slotId: ID!): AvailabilitySlot` — doctor blocks a specific time
- Calculate and store `averageRating` from completed appointment reviews
- Mutation: `rateDoctor(appointmentId: ID!, rating: Int!, review: String): Review` — patient only, after completed appointment (FR-02.4)

---

### Step 8: Doctor Search (FR-02.1, FR-02.3)
- Query: `searchDoctors(filters: DoctorSearchInput, pagination: PaginationInput): DoctorSearchResult`
  - Filter by: `specialty`, `name` (partial, case-insensitive), `location`, `availableDate`
  - Return paginated results with `totalCount`, `doctors[]`
- Query: `doctorAvailability(doctorId: ID!, date: Date!): [AvailabilitySlot]` — real-time available slots
  - Exclude slots already booked (`Appointment.status != CANCELLED`)
- Cache availability results in Redis for 60 seconds (NFR-03.3)

---

## PHASE 4 — AI Symptom Intake (FR-03)

### Step 9: Intake Form & Gemini AI Integration (FR-03.1 – FR-03.7)
- Create `IntakeForm` entity: `symptoms`, `duration`, `severity`, `relevantHistory`, `urgencyLevel`, `aiSummary`, `disclaimer`
- Mutation: `submitIntakeForm(input: IntakeFormInput): IntakeFormResult`
  - Save intake form linked to patient and target doctor
  - Call Google Gemini API (`gemini-2.0-flash` with model fallback chain) with a structured prompt:
    - Classify urgency: `LOW | MODERATE | HIGH | EMERGENCY`
    - Return recommended next steps
    - Always append disclaimer: AI output is not a clinical diagnosis (FR-03.7)
  - If urgency is `EMERGENCY`, include emergency contact instructions in response (FR-03.5)
  - If Gemini API is unavailable (all models exhausted), fall back to local heuristic — no DB failure (NFR-04.3)
- Query: `intakeForm(appointmentId: ID!): IntakeForm` — accessible by assigned doctor before appointment (FR-03.6)

---

## PHASE 5 — Appointment Booking & Management (FR-04)

### Step 10: Appointment Booking (FR-04.1, FR-04.2, FR-04.6)
- Mutation: `bookAppointment(input: BookAppointmentInput): Appointment`
  - Input: `doctorId`, `slotId`, `appointmentType` (IN_PERSON | TELEMEDICINE), `intakeFormId` (optional)
  - Check slot is still available — lock row to prevent double-booking (FR-04.2)
  - Create appointment with status `PENDING`
  - Trigger booking confirmation email (FR-07.1)
  - Process payment via Stripe before confirming (FR-10.2) — see Step 17
- Implement appointment status lifecycle: `PENDING → CONFIRMED → IN_PROGRESS → COMPLETED / CANCELLED` (FR-04.6)
- Mutation: `updateAppointmentStatus(id: ID!, status: AppointmentStatus!): Appointment` — guarded by role

---

### Step 11: Appointment Management (FR-04.3 – FR-04.5, FR-04.7)
- Mutation: `rescheduleAppointment(id: ID!, newSlotId: ID!): Appointment` — patient and doctor (FR-04.3, FR-04.5)
- Mutation: `cancelAppointment(id: ID!): Appointment`
  - Enforce cancellation window (minimum 2 hours before appointment) (FR-04.4)
  - Trigger refund if within eligibility window (FR-10.4)
- Doctor mutations: `acceptAppointment(id: ID!)`, `declineAppointment(id: ID!, reason: String!)` (FR-04.5)
- Auto-archive completed appointments to both patient and doctor history (FR-04.7)
- Query: `appointments(filters: AppointmentFiltersInput): [Appointment]` — scoped by caller's role

---

## PHASE 6 — Dashboards (FR-05, FR-06)

### Step 12: Patient Dashboard APIs (FR-05.1 – FR-05.4)
- Query: `patientDashboard: PatientDashboard`
  - `upcomingAppointments`: next 5 sorted by date
  - `pastAppointments`: paginated history
  - `activePrescriptions`: prescriptions with remaining days > 0
  - `savedDocuments`: uploaded medical documents
  - `nextAppointmentCard`: summary of the immediate next appointment (FR-05.4)
- Mutation: `uploadMedicalDocument(file: Upload!): MedicalDocument` — store in S3/local (FR-05.2)
- Mutation: `updatePatientProfile(input: PatientProfileInput): User` — allergies, conditions, blood type (FR-05.3)

---

### Step 13: Provider Dashboard APIs (FR-06.1 – FR-06.5)
- Query: `providerDashboard: ProviderDashboard`
  - `todaySchedule`: appointments for today sorted by time
  - `upcomingAppointments`: next 10
  - `recentMessages`: last 5 unread messages per patient
- Query: `patientConsultationHistory(patientId: ID!): [Appointment]` — doctor-only (FR-06.2)
- Mutation: `saveConsultationNotes(appointmentId: ID!, notes: String!): Appointment` — doctor only (FR-06.3)
- Query: `earningsReport(filters: DateRangeInput): EarningsReport` — doctor only (FR-06.5)
- The calendar availability management is handled via Step 7 mutations

---

## PHASE 7 — Notifications & Reminders (FR-07)

### Step 14: Notification System (FR-07.1 – FR-07.5)
- Create `Notification` entity: `userId`, `type`, `title`, `body`, `isRead`, `relatedEntityId`
- Implement `NotificationsService` — create, mark-read, mark-all-read
- Query: `notifications(unreadOnly: Boolean): [Notification]`
- Mutation: `markNotificationRead(id: ID!): Notification`
- Mutation: `markAllNotificationsRead: Boolean`
- Set up `@nestjs/schedule` (cron jobs):
  - Every minute: find appointments within 24 hours → send email/SMS reminder (FR-07.2)
  - Every minute: find appointments within 1 hour → send 1-hour reminder (FR-07.3)
- SMS integration via Twilio (FR-07.2)
- Mutation: `updateNotificationPreferences(input: NotifPreferencesInput): NotifPreferences` (FR-07.5)
- Subscription: `onNotification: Notification` — GraphQL subscription for in-app real-time delivery (FR-07.4)

---

## PHASE 8 — Secure Messaging (FR-08)

### Step 15: Real-Time Messaging (FR-08.1 – FR-08.5)
- Create `Message` entity: `senderId`, `receiverId`, `appointmentId`, `content` (encrypted), `attachmentUrl`, `readAt`
- Enforce messaging only between patient–doctor pairs with a confirmed appointment relationship (FR-08.3)
- Encrypt message content at rest using AES-256 before saving to DB (NFR-02.3, FR-08.2)
- Mutation: `sendMessage(input: SendMessageInput): Message`
- Mutation: `uploadMessageAttachment(file: Upload!): String` — returns URL (FR-08.4)
- Query: `messageThread(appointmentId: ID!): [Message]`
- Subscription: `onMessage(appointmentId: ID!): Message` — real-time delivery via GraphQL subscriptions / WebSocket (FR-08.1)
- Mutation: `markMessageRead(messageId: ID!): Message` — update `readAt` (FR-08.5)
- Maintain complete audit log of all PHI access (NFR-02.7)

---

## PHASE 9 — Telemedicine (FR-09)

### Step 16: Video Consultation Sessions (FR-09.1 – FR-09.5) ✅ COMPLETE
- Added `meetingRoomUrl` and `meetingRoomToken` fields to `Appointment` model
- Integrated **Jitsi Meet** (`meet.jit.si`) — rooms auto-created on first join via `DocSlate-{appointmentId}` naming convention
- Telemedicine module (`docslate-server/src/telemedicine/`) with:
  - `TelemedicineService` — room URL generation, join validation, participant event publishing
  - `TelemedicineResolver` — `joinVideoSession` mutation, `onParticipantJoined` subscription
  - `TelemedicineCronService` — cron job every minute generates room URLs for TELEMEDICINE appointments starting in ≤ 5 minutes (FR-09.2)
- Mutation: `joinVideoSession(appointmentId: ID!): VideoSessionType` — validates user is participant, generates room URL on first join, marks appointment IN_PROGRESS, publishes participant-joined event (FR-09.5)
- Subscription: `onParticipantJoined(appointmentId: ID!): ParticipantEvent` — real-time participant join/leave events (FR-09.3)
- Recording disabled by default in frontend Jitsi config — never enabled without explicit mutual consent (FR-09.5)
- No server-side recording implementation

---

## PHASE 10 — Payment Processing (FR-10)

### Step 17: Stripe Payment Integration (FR-10.1 – FR-10.5)
- Install `stripe` SDK — configure with secret key from env
- Mutation: `createPaymentIntent(appointmentId: ID!): PaymentIntent`
  - Create Stripe PaymentIntent for `doctor.consultationFee`
  - Return `clientSecret` to frontend for Stripe.js confirmation
- Webhook handler: `POST /webhooks/stripe`
  - On `payment_intent.succeeded`: mark appointment `CONFIRMED`, create `Payment` record, send receipt email (FR-10.3)
  - On `payment_intent.payment_failed`: retry up to 3 times (NFR-04.4), then notify patient
- Mutation: `refundPayment(appointmentId: ID!): Payment` — admin or system-triggered on cancellation (FR-10.4)
- Query: `paymentHistory: [Payment]` — scoped to doctor's completed consultations (FR-10.5)

---

## PHASE 11 — Prescription Management (FR-11)

### Step 18: Digital Prescriptions (FR-11.1 – FR-11.5)
- Create `Prescription` entity: `appointmentId`, `doctorId`, `patientId`, `medications[]`, `notes`, `expiresAt`
- `Medication` embedded type: `name`, `dosage`, `frequency`, `durationDays`
- Mutation: `issuePrescription(input: PrescriptionInput): Prescription` — doctor only, linked to appointment (FR-11.1, FR-11.2)
- Query: `myPrescriptions(activeOnly: Boolean): [Prescription]` — patient only (FR-11.3)
- Cron job: daily, find prescriptions expiring within 3 days → send alert notification to patient (FR-11.4)
- Mutation: `downloadPrescription(id: ID!): String` — return signed S3 URL for PDF (FR-11.3)

---

## PHASE 12 — Admin Panel (FR-12)

### Step 19: Admin Module (FR-12.1 – FR-12.4)
- All resolvers in this module require `@Roles(UserRole.ADMIN)` guard
- Query: `adminUsers(filters: AdminUserFiltersInput): PaginatedUsers` — list all users with search/filter (FR-12.1)
- Mutation: `setUserStatus(userId: ID!, status: UserStatus!): User` — activate / deactivate (FR-12.1)
- Query: `pendingDoctorApplications: [DoctorProfile]` (FR-12.2)
- Mutations: `approveDoctorApplication`, `rejectDoctorApplication` (moved here from Step 6 for clarity)
- Query: `platformAnalytics(range: DateRangeInput): PlatformAnalytics`
  - Total appointments, active users, total revenue (FR-12.3)
- Mutation: `broadcastNotification(title: String!, body: String!): Boolean` — send to all users (FR-12.4)

---

## PHASE 13 — Non-Functional & Polish

### Step 20: Redis Caching Layer (NFR-03.3)
- Cache `doctorAvailability` results with 60-second TTL — invalidate on slot booking or update
- Cache `searchDoctors` results with 120-second TTL — invalidate on profile update
- Cache `patientDashboard` summary with 30-second TTL
- Use `cache-manager-ioredis` with NestJS `CacheModule`
- Add cache-control headers to REST endpoints where applicable

---

### Step 21: Audit Logging & Security Hardening (NFR-02.3, NFR-02.7)
- Create `AuditLog` entity: `userId`, `action`, `resourceType`, `resourceId`, `ipAddress`, `timestamp`
- Intercept all mutations touching PHI (appointments, prescriptions, messages, intake forms) — log to `AuditLog`
- Add `helmet` middleware for security headers
- Validate and sanitize all inputs using `class-validator` + `class-transformer` via NestJS pipes (NFR-02.6)
- Ensure all database fields containing PHI are encrypted at rest (NFR-02.3)
- Rotate JWT secret via environment variable without requiring redeploy

---

### Step 22: Testing & CI/CD (NFR-07.3, NFR-07.4)
- Write unit tests for all services using Jest + `@nestjs/testing` — target ≥ 70% coverage (NFR-07.3)
- Write e2e tests for critical flows: register → verify → login → book → pay → complete
- Configure GitHub Actions: lint → test → build → block merge on failures (NFR-07.4)
- Add `docker-compose.yml` for local dev: app + PostgreSQL + Redis
- Write `Dockerfile` with multi-stage build for production (NFR-08.2)

---

## Summary Table

| Step | Feature | FR / NFR | Phase | Priority |
|------|---------|----------|-------|----------|
| 1 | Project Setup & Config | NFR-07.1, NFR-04.5 | Foundation | CRITICAL |
| 2 | Database & Entities | NFR-01.5 | Foundation | CRITICAL |
| 3 | Auth Foundation (JWT, Guards) | NFR-02.2, NFR-02.5 | Foundation | CRITICAL |
| 4 | Registration & Email Verification | FR-01.1, FR-01.4 | User Mgmt | CRITICAL |
| 5 | Login, Tokens & Password Reset | FR-01.3, FR-01.5, FR-01.8 | User Mgmt | CRITICAL |
| 6 | Doctor Onboarding & RBAC | FR-01.6, FR-01.7 | User Mgmt | CRITICAL |
| 7 | Doctor Profile Management | FR-02.2, FR-02.5 | Doctor Discovery | CRITICAL |
| 8 | Doctor Search & Availability | FR-02.1, FR-02.3 | Doctor Discovery | CRITICAL |
| 9 | AI Intake & Gemini API | FR-03.1 – FR-03.7 | AI Intake | CRITICAL |
| 10 | Appointment Booking | FR-04.1, FR-04.2, FR-04.6 | Appointments | CRITICAL |
| 11 | Appointment Management | FR-04.3 – FR-04.5, FR-04.7 | Appointments | CRITICAL |
| 12 | Patient Dashboard APIs | FR-05.1 – FR-05.4 | Dashboards | HIGH |
| 13 | Provider Dashboard APIs | FR-06.1 – FR-06.5 | Dashboards | HIGH |
| 14 | Notifications & Reminders | FR-07.1 – FR-07.5 | Notifications | HIGH |
| 15 | Secure Messaging | FR-08.1 – FR-08.5 | Messaging | HIGH |
| 16 | Video Consultations | FR-09.1 – FR-09.5 | Telemedicine | HIGH | ✅ |
| 17 | Stripe Payments | FR-10.1 – FR-10.5 | Payments | HIGH |
| 18 | Digital Prescriptions | FR-11.1 – FR-11.5 | Prescriptions | HIGH |
| 19 | Admin Module | FR-12.1 – FR-12.4 | Admin | HIGH |
| 20 | Redis Caching | NFR-03.3 | Polish | MEDIUM |
| 21 | Audit Logging & Security | NFR-02.3, NFR-02.7 | Polish | HIGH |
| 22 | Testing & CI/CD | NFR-07.3, NFR-07.4 | Polish | HIGH |

---
