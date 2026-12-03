# 📘 Knowledge Transfer (KT) Document — Vivah Bandhan Backend API

**Project Name**: Vivah Bandhan Matrimonial & Wedding Services API  
**Technology Stack**: NestJS 10, TypeScript, MySQL (TypeORM), Socket.IO, Cashfree Payment Gateway, Cloudinary, Nodemailer  
**Documentation Version**: 1.0.0  
**Generated Date**: November 2026  

---

## 📑 Table of Contents

1. [Executive Overview & Business Domain](#1-executive-overview--business-domain)
2. [System Architecture & Design Patterns](#2-system-architecture--design-patterns)
3. [Authentication, Authorization & Multi-Persona Architecture](#3-authentication-authorization--multi-persona-architecture)
4. [Database Architecture & Entity Relationships](#4-database-architecture--entity-relationships)
5. [Deep Dive into Functional Modules](#5-deep-dive-into-functional-modules)
   - [5.1 Admin Module & RBAC](#51-admin-module--rbac)
   - [5.2 User (Matrimonial Candidate) Module](#52-user-matrimonial-candidate-module)
   - [5.3 User Interest & Matchmaking Module](#53-user-interest--matchmaking-module)
   - [5.4 Real-time Chat Module (WebSocket & REST)](#54-real-time-chat-module-websocket--rest)
   - [5.5 Vendor Management & Venue Services Module](#55-vendor-management--venue-services-module)
   - [5.6 Vendor Booking Schedule & Calendar Module](#56-vendor-booking-schedule--calendar-module)
   - [5.7 Vendor Enquiry Module (Leads System)](#57-vendor-enquiry-module-leads-system)
   - [5.8 Subscription & Cashfree Payment Gateways (User & Vendor)](#58-subscription--cashfree-payment-gateways-user--vendor)
   - [5.9 Wedding Loan & General Enquiry Modules](#59-wedding-loan--general-enquiry-modules)
   - [5.10 Cloudinary & Mail Support Services](#510-cloudinary--mail-support-services)
6. [API Envelope, Error Handling & Global Middleware](#6-api-envelope-error-handling--global-middleware)
7. [Environment Configurations & Secrets](#7-environment-configurations--secrets)
8. [Setup, Execution & Deployment Guide](#8-setup-execution--deployment-guide)
9. [Operational Workflows & Sequences](#9-operational-workflows--sequences)
10. [Troubleshooting & Maintenance FAQ](#10-troubleshooting--maintenance-faq)

---

## 1. Executive Overview & Business Domain

**Vivah Bandhan** is a dual-purpose enterprise matrimonial and wedding event marketplace platform designed to bridge two distinct ecosystems:
1. **Matrimonial Matchmaking**: Prospective brides and grooms search for life partners using detailed filters (caste, religion, income, location, education, horoscope, habits), send and receive marriage interests, unlock contact details according to subscription quotas, and interact in real time via secure 1-on-1 WebSockets chat.
2. **Wedding Vendor & Venue Marketplace**: Service providers (banquet halls, caterers, decorators, tailors, jewellers, photographers) showcase listings, manage booking calendars, receive verified customer leads, collect reviews, and purchase vendor promotional tiers.
3. **Ancillary Services**: Customers can apply for wedding financial loans and submit general customer support enquiries.

---

## 2. System Architecture & Design Patterns

The platform is engineered using **NestJS** with a modular, layered hexagonal architecture:

```
                          ┌──────────────────────────┐
                          │   Client Applications    │
                          │ (Web / Mobile / Postman) │
                          └────────────┬─────────────┘
                                       │ HTTP / WebSockets
                                       ▼
    ┌──────────────────────────────────────────────────────────────────────┐
    │                        NestJS Pipeline Filters                       │
    │  [DNS IPv4 Precedence] ➔ [CORS] ➔ [ValidationPipe] ➔ [Swagger Docs]  │
    └──────────────────────────────────┬───────────────────────────────────┘
                                       │
                                       ▼
    ┌──────────────────────────────────────────────────────────────────────┐
    │                         Guards & Interceptors                        │
    │  - AllExceptionsFilter (Standardized JSON error envelope)            │
    │  - TransformResponseInterceptor (Uniform API envelope response)      │
    │  - Persona Guards: AdminJwtGuard / UserJwtGuard / VendorJwtGuard     │
    │  - Hybrid Guards: UserOrAdminJwtGuard / VendorOrAdminJwtGuard        │
    └──────────────────────────────────┬───────────────────────────────────┘
                                       │
                                       ▼
    ┌──────────────────────────────────────────────────────────────────────┐
    │                           Feature Modules                            │
    │  ┌───────────────┐ ┌───────────────┐ ┌───────────────┐ ┌──────────┐  │
    │  │  AdminModule  │ │  UserModule   │ │ VendorModule  │ │ChatModule│  │
    │  └───────────────┘ └───────────────┘ └───────────────┘ └──────────┘  │
    │  ┌───────────────┐ ┌───────────────┐ ┌───────────────┐ ┌──────────┐  │
    │  │ UserInterest  │ │ UserSubPlan   │ │ VendorSubPlan │ │  Venue   │  │
    │  └───────────────┘ └───────────────┘ └───────────────┘ └──────────┘  │
    │  ┌───────────────┐ ┌───────────────┐ ┌───────────────┐ ┌──────────┐  │
    │  │ VendorEnquiry │ │  LoanEnquiry  │ │GeneralEnquiry │ │Cloudinary│  │
    │  └───────────────┘ └───────────────┘ └───────────────┘ └──────────┘  │
    └──────────────────────────────────┬───────────────────────────────────┘
                                       │
                                       ▼
    ┌──────────────────────────────────────────────────────────────────────┐
    │                        Persistence & Cloud                           │
    │  - TypeORM 0.3.20 (Entities, Repositories, Transactions)             │
    │  - MySQL Database                                                    │
    │  - Cloudinary (Media Assets)                                         │
    │  - Cashfree Payment Gateway (Orders & Webhooks)                      │
    │  - SMTP Transporter (OTP & Notifications)                            │
    └──────────────────────────────────────────────────────────────────────┘
```

### Key Architectural Characteristics
- **Modular Encapsulation**: Each business vertical owns its controllers, services, DTOs, entities, and strategies.
- **Strict DTO Validation**: Managed globally by `class-validator` and `class-transformer` with `whitelist: true`, `transform: true`, and `forbidNonWhitelisted: true`.
- **Dual Communication Protocols**:
  - RESTful APIs documented automatically via OpenAPI / Swagger at `/api/docs`.
  - Full-duplex WebSocket Gateway (`socket.io`) for authenticated instant messaging.

---

## 3. Authentication, Authorization & Multi-Persona Architecture

The application adopts an **isolated multi-persona authentication model**. Instead of mixing users, vendors, and admins in one table with a single JWT secret, each persona has its own secret key, expiration period, payload shape, and passport strategy.

| Persona | JWT Secret Config | Expiration | Passport Strategy | Guards | Primary ID Prefix |
|---|---|---|---|---|---|
| **Admin** | `JWT_ADMIN_SECRET` | 1 day | `AdminJwtStrategy` | `AdminJwtAuthGuard`, `AdminRolesGuard` | Numeric ID (`1, 2, ...`) |
| **User** | `JWT_USER_SECRET` | 30 days | `UserJwtStrategy` | `UserJwtAuthGuard` | `VB...` (e.g., `VB839201`) |
| **Vendor** | `JWT_VENDOR_SECRET` | 30 days | `VendorJwtStrategy` | `VendorJwtAuthGuard` | `VBVEN...` (e.g., `VBVEN120938`) |

### Cross-Role Hybrid Guards
Many endpoints (such as viewing a user profile, listing venues, checking enquiries, or reviewing loans) must be accessible to either the resource owner OR an administrative auditor:
- `UserOrAdminJwtAuthGuard`: Allows access if valid User JWT *OR* Admin JWT is supplied.
- `VendorOrAdminJwtAuthGuard`: Allows access if valid Vendor JWT *OR* Admin JWT is supplied.

### Role-Based Access Control (RBAC) for Admins
Admins belong to one of three hierarchical roles:
1. `SUPER_ADMIN`: Full access to create/edit/delete admins, modify subscription plans, approve vendors, and purge records.
2. `ADMIN`: Daily operations, enquiry processing, user verification, and vendor audit.
3. `MODERATOR`: Read-only/review permissions for moderation tasks.

Guarded using decorators: `@AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.ADMIN)` coupled with `AdminRolesGuard`.

---

## 4. Database Architecture & Entity Relationships

The relational schema is mapped via TypeORM. Key entities and their relationships include:

```
           ┌──────────────┐
           │    users     │◀──────────────────────────────────────┐
           └──────┬───────┘                                       │
                  │ 1                                             │
                  ├─────────────────┐                             │
                  │                 │                             │
                  ▼ *               ▼ *                           │
        ┌───────────────────┐ ┌───────────────────┐               │
        │   user_interests  │ │   chat_messages   │               │
        │ (sender/receiver) │ │ (sender/receiver) │               │
        └───────────────────┘ └───────────────────┘               │
                  │                                               │
                  ├─────────────────┐                             │
                  │                 │                             │
                  ▼ *               ▼ *                           │
        ┌───────────────────┐ ┌───────────────────┐               │
        │user_subscriptions │ │user_contact_views │               │
        └─────────┬─────────┘ └───────────────────┘               │
                  │ *                                             │
                  ▼ 1                                             │
        ┌───────────────────────┐                                 │
        │user_subscription_plans│                                 │
        └───────────────────────┘                                 │
                                                                  │
                                                                  │
           ┌──────────────┐                                       │
           │   vendors    │                                       │
           └──────┬───────┘                                       │
                  │ 1                                             │
                  ├─────────────────┬─────────────────┐           │
                  │                 │                 │           │
                  ▼ *               ▼ *               ▼ *         │
        ┌───────────────────┐ ┌───────────────┐ ┌───────────────┐ │
        │  vendor_ratings   │ │vendor_enquiries│ │venue_booking  │ │
        │   (User Reviews)  │ │ (User Leads)  │ │  _schedules   │ │
        └───────────────────┘ └───────▲───────┘ └───────────────┘ │
                                      │                           │
                                      └───────────────────────────┘
```

### Table Dictionary

1. `users`:
   - Primary: `userId` (varchar 20, e.g. `VB123456`)
   - Unique constraints: `phone`, `email`
   - Key attributes: `first_name`, `last_name`, `gender`, `maritalStatus`, `dateOfBirth`, `annualIncome`, `religion`, `caste`, `education`, `profession`, `city`, `profilePhoto`, `profileStatus`, `isActive`.
   - Security: `password` (bcrypt hash, excluded from serialization), `loginNonce`, `loginNonceExpiry`.
2. `admins`:
   - Primary: `id` (int auto-increment)
   - Unique constraints: `email`
   - Attributes: `name`, `password`, `role` (`SUPER_ADMIN`, `ADMIN`, `MODERATOR`), `isActive`.
3. `vendors`:
   - Primary: `vendorId` (varchar 30, e.g. `VBVEN123456`)
   - Composite unique index: `(phone, business_type)`
   - Business categories: `hall`, `decorator`, `tailor`, `catering`, `jewellery`, `photoandvideographer`
   - Venue specific fields: `venueCapacity`, `acConfiguration`, `price`, `discountPercentage`, `amenities` (JSON), `galleryImages` (JSON), `averageRating`, `status` (`pending`, `approved`, `blocked`, `rejected`).
4. `vendor_ratings`:
   - Stores 1-to-5 star ratings and reviews submitted by matrimonial users for vendors.
5. `user_interests`:
   - Tracking matrimonial interest proposals.
   - States: `pending`, `accepted`, `declined`, `cancelled`.
6. `chat_messages`:
   - Real-time chat messages between two matrimonial `userId`s.
   - Attributes: `senderId`, `receiverId`, `message`, `isRead`, `readAt`, `createdAt`.
7. `user_subscription_plans` & `user_subscriptions`:
   - Manages monetization tiers for candidates (duration in days, max contact views allowed, max interests allowed, chat enablement).
8. `user_contact_views`:
   - Audit trail of which user viewed which profile's contact number/email, decrementing subscription quotas.
9. `vendor_subscription_plans` & `vendor_subscriptions`:
   - Manages vendor advertising tiers, validity periods, direct enquiry visibility permissions (`receiveDirectEnquiries`).
10. `vendor_enquiries`:
    - Customer lead submissions from candidates to specific vendors with event dates, guests, and notes.
11. `venue_booking_schedules`:
    - Calendar entries showing venue availability, booked dates, and internal vendor notes.
12. `loan_enquiries`:
    - Wedding financial loan applications with employment, monthly income, requested amount, and review state (`PENDING`, `APPROVED`, `REJECTED`, `DISBURSED`).
13. `general_enquiries`:
    - Public platform contact inquiries with resolution status (`PENDING`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`).

---

## 5. Deep Dive into Functional Modules

### 5.1 Admin Module & RBAC
- **Directory**: `src/modules/admin/`
- **Initial Bootstrapping**: Automatically runs `onApplicationBootstrap()` in `AdminService`. If zero admins exist, reads `DEFAULT_ADMIN_EMAIL`, `DEFAULT_ADMIN_PASSWORD`, and `DEFAULT_ADMIN_NAME` from `.env` and seeds the Super Admin.
- **Key Endpoints**:
  - `POST /api/v1/admin/auth/login` (Public)
  - `GET /api/v1/admin/auth/profile` (Admin Token)
  - `PATCH /api/v1/admin/auth/change-password` (Admin Token)
  - `GET /api/v1/admin/management` (Super Admin & Admin)
  - `POST /api/v1/admin/management` (Super Admin Only)
  - `PATCH /api/v1/admin/management/:id` (Super Admin Only)
  - `DELETE /api/v1/admin/management/:id` (Super Admin Only)

### 5.2 User (Matrimonial Candidate) Module
- **Directory**: `src/modules/user/`
- **User ID Generation**: Uses `VB` prefix followed by random digits or timestamp hashes.
- **Dual Authentication**:
  - Password-based login: `POST /api/v1/user/login` (checks bcrypt hash).
  - OTP-based login: `POST /api/v1/user/loginOtp` (generates 6-digit nonce in `loginNonce` with 10-minute expiry and dispatches SMS/Email) ➔ `POST /api/v1/user/verifyLoginOtp` (validates nonce and returns JWT).
- **Public Groom & Bride Discovery**:
  - `GET /api/v1/user/grooms` (or `/males`): Filtered list of male profiles.
  - `GET /api/v1/user/brides` (or `/females`): Filtered list of female profiles.
  - Supports filters: `religion`, `caste`, `city`, `minAge`, `maxAge`, `maritalStatus`, `search`.
- **Media Upload**:
  - `POST /api/v1/user/profile-photo`: Multipart image upload piped straight into Cloudinary.

### 5.3 User Interest & Matchmaking Module
- **Directory**: `src/modules/user-interest/`
- **Business Rules**:
  - A user cannot send an interest to themselves.
  - Cannot spam multiple pending interests to the same user.
  - Requires an active subscription plan that still has interest quota remaining (unless unlimited).
- **Lifecycle & Endpoints**:
  - `POST /api/v1/user/interests/send`: Initiates interest proposal.
  - `PATCH /api/v1/user/interests/accept/:id`: Receiver accepts interest.
  - `PATCH /api/v1/user/interests/deny/:id`: Receiver declines interest.
  - `DELETE /api/v1/user/interests/cancel/:id`: Sender revokes interest before acceptance.
  - `GET /api/v1/user/interests/received`: List interests received.
  - `GET /api/v1/user/interests/sent`: List interests sent.

### 5.4 Real-time Chat Module (WebSocket & REST)
- **Directory**: `src/modules/chat/`
- **Gateway**: `ChatGateway` on root namespace with CORS enabled.
- **WebSocket Handshake Auth**:
  - Client connects with `auth: { token: 'Bearer <USER_JWT>' }` or query parameter `token`.
  - Gateway validates user token and stores mapping of `userId <-> Socket IDs`.
- **Real-time Events**:
  - `sendMessage` (Client ➔ Server): Payload `{ receiverId, message }`. Validates that candidate is permitted to chat. Saves to database and emits `messageReceived` to receiver socket(s).
  - `typing` & `stopTyping`: Dispatches live indicators to active conversation partners.
  - `markAsRead`: Updates database `isRead=true`, `readAt=NOW()`, and emits `messageRead` event to sender.
- **REST Fallbacks**:
  - `GET /api/v1/chat/history/:partnerId`: Paginated historical messages.
  - `GET /api/v1/chat/conversations`: Inbox summary showing recent message and unread count per partner.

### 5.5 Vendor Management & Venue Services Module
- **Directory**: `src/modules/vendor/`
- **Composite Uniqueness**: A vendor phone can register once per business type (`phone + business_type` index). This allows the same merchant to operate both as a decorator and a caterer under separate dashboards.
- **Venue Attributes**: Capacity, AC/Non-AC status, amenities, base pricing, seasonal discount percentage, address, and Cloudinary gallery arrays.
- **Ratings & Reviews**:
  - `POST /api/v1/vendor/rate`: Matrimonial users rate a vendor from 1 to 5 with a comment.
  - System automatically recalculates `averageRating` and `totalRatings` on the `vendors` row upon submission.

### 5.6 Vendor Booking Schedule & Calendar Module
- **Directory**: `src/modules/venue-booking-schedule/`
- **Purpose**: Enables banquet halls and decorators to block dates on their public profile or record internal customer booking notes.
- **Endpoints**:
  - `POST /api/v1/venue-booking-schedule/add`
  - `GET /api/v1/venue-booking-schedule/vendor/:vendorId`: Publicly view unavailable/booked dates.
  - `PATCH /api/v1/venue-booking-schedule/update/:id`
  - `DELETE /api/v1/venue-booking-schedule/delete/:id`

### 5.7 Vendor Enquiry Module (Leads System)
- **Directory**: `src/modules/vendor-enquiry/`
- **Flow**:
  1. Matrimonial user views a vendor profile and fills an enquiry form (`eventDate`, `message`, `guests`).
  2. The system checks whether the target vendor holds an active subscription tier with `receiveDirectEnquiries == true`.
  3. If eligible, the enquiry appears in the vendor's dashboard (`GET /api/v1/vendor-enquiry/my-enquiries`) with full contact details; otherwise, it is held in escrow for lead tier upgrade.
  4. Vendor or Admin can update status (`PENDING`, `CONTACTED`, `CONVERTED`, `REJECTED`).

### 5.8 Subscription & Cashfree Payment Gateways (User & Vendor)
- **Directories**: `src/modules/user-subscription-plan/` and `src/modules/vendor-subscription-plan/`
- **Cashfree Gateway Service**: Located at `services/cashfree.service.ts`.
- **Payment Lifecycle Sequence**:
  1. Client sends `POST /api/v1/user-subscription-plan/purchase` with `{ planId: 2 }`.
  2. Backend looks up plan details and calls Cashfree API `POST /pg/orders` with:
     - `order_id`: Auto-generated unique order code (e.g. `ORDER_USR_1732...`).
     - `order_amount`: Plan price.
     - `order_currency`: `INR`.
     - `customer_details`: Candidate ID, phone, email.
  3. Cashfree returns `payment_session_id`.
  4. Backend creates a pending `user_subscriptions` record and responds to the frontend with `payment_session_id` and `order_id`.
  5. Frontend loads Cashfree JS SDK and opens the checkout modal.
  6. On payment completion, client calls `POST /api/v1/user-subscription-plan/verify-payment` with `orderId`.
  7. Backend queries Cashfree Order Status:
     - If `PAID`: Activates subscription, computes `expiresAt = NOW() + plan.validityDays`, sets remaining contact views / interest quotas.
     - If `FAILED`: Marks subscription failed.

### 5.9 Wedding Loan & General Enquiry Modules
- **Loan Enquiries**:
  - Endpoints at `/api/v1/loan/enquiries`.
  - Captures applicant name, PAN, monthly income, required loan amount, tenure, and wedding date.
  - Administrative review workflow with status changes and internal notes.
- **General Enquiries**:
  - Endpoints at `/api/v1/general-enquiry`.
  - Public "Contact Us" form submission for users visiting the site.
  - Tracked and resolved by Admins.

### 5.10 Cloudinary & Mail Support Services
- **Cloudinary Service (`src/modules/cloudinary/`)**:
  - Configured with `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.
  - Provides stream-based uploads converting Multer memory buffers to secure HTTPS URLs with transformations.
- **Mail Service (`src/modules/mail/`)**:
  - Built on top of `nodemailer`.
  - Sends transactional emails (OTP codes, password reset links, lead alerts, welcome emails).

---

## 6. API Envelope, Error Handling & Global Middleware

### 1. Standard Success Envelope
All successful HTTP responses are intercepted by `TransformResponseInterceptor` (`src/common/interceptors/transform-response.interceptor.ts`) into a predictable envelope:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation completed successfully",
  "data": { ... }
}
```

### 2. Standard Exception Envelope
Any uncaught error or `HttpException` is captured by `AllExceptionsFilter` (`src/common/filters/all-exceptions.filter.ts`):

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed / Bad Request",
  "error": "Bad Request",
  "timestamp": "2026-11-24T11:09:42.000Z",
  "path": "/api/v1/user/register"
}
```

### 3. IPv4 DNS Precedence
In `src/main.ts`:
```typescript
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
```
This prevents random IPv6 `ENETUNREACH` connection timeouts when hosted in containerized platforms (like Render, AWS ECS, or Docker) communicating with remote MySQL or third-party gateways.

---

## 7. Environment Configurations & Secrets

The configuration is centralized in `src/config/configuration.ts`. Copy `.env.example` to `.env`:

```env
# Server
PORT=3000
NODE_ENV=development
API_PREFIX=api/v1

# MySQL Database
DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=your_password
DB_DATABASE=vivah_bandhan_db
DB_SYNCHRONIZE=false       # IMPORTANT: Set to false in Production
DB_LOGGING=false
DB_SSL=false

# Authentication Secrets
JWT_ADMIN_SECRET=vivah_bandhan_super_secret_admin_jwt_key_2026
JWT_ADMIN_EXPIRES_IN=1d
JWT_USER_SECRET=vivah_bandhan_user_secret_jwt_key_2026
JWT_USER_EXPIRES_IN=30d
JWT_VENDOR_SECRET=vivah_bandhan_vendor_secret_jwt_key_2026
JWT_VENDOR_EXPIRES_IN=30d

# Initial Super Admin Seed (Created on fresh DB startup)
DEFAULT_ADMIN_NAME=Super Admin
DEFAULT_ADMIN_EMAIL=admin@vivahbandhan.com
DEFAULT_ADMIN_PASSWORD=Admin@123456

# Cloudinary Storage
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# SMTP Mail Server
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password

# Cashfree Payment Gateway
CASHFREE_APP_ID=your_cashfree_app_id
CASHFREE_SECRET_KEY=your_cashfree_secret_key
CASHFREE_API_VERSION=2023-08-01
CASHFREE_ENV=TEST          # Set to PROD for live transactions
```

---

## 8. Setup, Execution & Deployment Guide

### Prerequisites
- Node.js version `>= 18.x` (Recommended: Node 20 LTS)
- MySQL Server `>= 8.0`
- npm `>= 9.x`

### Local Development Setup

```bash
# 1. Clone repository & change directory
cd "Vivah Bandhan sql"

# 2. Install dependencies
npm install

# 3. Create .env file from template
cp .env.example .env

# 4. Start the application in development mode (hot-reload enabled)
npm run start:dev
```

### Production Build & Deployment

```bash
# 1. Compile TypeScript to JavaScript
npm run build

# 2. Run the compiled application
npm run start:prod
```

### Interactive API Documentation
Once the server is booted, open your browser at:
`http://localhost:3000/api/docs`

You can test endpoints directly in Swagger. Use the **Authorize** button at the top-right to supply Bearer tokens:
- **Admin Endpoints**: Select `admin-jwt` and paste the token from `POST /api/v1/admin/auth/login`.
- **User Endpoints**: Select `user-jwt` and paste the token from `POST /api/v1/user/login`.
- **Vendor Endpoints**: Select `vendor-jwt` and paste the token from `POST /api/v1/vendor/login`.

---

## 9. Operational Workflows & Sequences

### 1. User Registration & Verification
```
[User] ──(POST /user/userRegistration)──▶ [Backend API]
                                                │
                                                ▼
                                         Generates userId ('VB...')
                                         Hashes Password (bcrypt)
                                         Stores user in DB (status: UNVERIFIED)
                                                │
                                                ▼
[Admin] ──(PATCH /user/admin/status/:id)──▶ Sets status = VERIFIED
```

### 2. Matchmaking Interest Exchange
```
[User A (Sender)] ──(POST /user/interests/send)──▶ [Check Active Subscription & Quota]
                                                          │
                                                    Quota Valid?
                                                   ├── No  ──▶ 403 Forbidden ("Plan limit reached")
                                                   └── Yes ──▶ Create Interest (status: PENDING)
                                                                       │
                                                                       ▼
[User B (Receiver)] ──(PATCH /user/interests/accept/:id)──▶ Sets status = ACCEPTED
                                                          Both users can now initiate Chat
```

### 3. Cashfree Subscription Purchase
```
[User / Vendor] ──(POST /subscription/purchase)──▶ [CashfreeService]
                                                          │
                                                          ▼
                                            Calls Cashfree /pg/orders
                                            Stores pending subscription row
                                                          │
                                                          ▼
[Frontend SDK] ◀── Returns { payment_session_id, order_id }
       │
[Cashfree Checkout]
       │ (User completes payment)
       ▼
[Frontend] ──(POST /subscription/verify-payment)──▶ [Backend API]
                                                          │
                                            Verifies Order Status with Cashfree
                                                   ├── PAID ──▶ Activates Subscription
                                                   └── FAIL ──▶ Marks Subscription FAILED
```

---

## 10. Troubleshooting & Maintenance FAQ

### Q1: App starts but fails with database connection timeout or ENETUNREACH.
- **Cause**: Node.js in certain environments defaults to IPv6, which may not be routable to remote MySQL hosts.
- **Solution**: The application already includes `dns.setDefaultResultOrder('ipv4first')` in `main.ts`. Verify that your `DB_HOST` in `.env` is reachable and that your public IP is whitelisted on the MySQL server firewall.

### Q2: How is the Super Admin password reset if lost?
- You can either:
  1. Update the password hash directly in the `admins` table using a bcrypt generator (rounds = 10).
  2. If running locally with empty database, delete the admin row and restart the application; `AdminService` will re-seed the default credentials defined in `.env`.

### Q3: When should `DB_SYNCHRONIZE` be set to `true`?
- Only during early development on a local blank database.
- **CRITICAL**: Keep `DB_SYNCHRONIZE=false` in staging and production to prevent unintended table schema drops or data loss.

### Q4: How do WebSocket connections handle reconnection and multi-tab logins?
- `ChatGateway` maintains a mapping of `userId -> Set<string>` of active socket IDs. If a user has three browser tabs open, the backend emits messages to all three sockets simultaneously so conversations stay synchronized in real time.

---

*End of Knowledge Transfer Document. For further questions, refer to the Swagger documentation at `/api/docs` or inspect the corresponding module controllers.*
