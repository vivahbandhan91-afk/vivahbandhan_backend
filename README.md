# Vivah Bandhan Backend API

NestJS + MySQL (TypeORM) backend application featuring isolated Admin Authentication, JWT security, Role-Based Access Control (RBAC), and Swagger API documentation.

---

## 🚀 Features

- **Framework**: [NestJS](https://nestjs.com/) (Node.js)
- **Database**: [MySQL](https://www.mysql.com/) with [TypeORM](https://typeorm.io/)
- **Authentication**: JWT authentication with Passport
- **Authorization**: Role-Based Access Control (`SUPER_ADMIN`, `ADMIN`, `MODERATOR`)
- **API Documentation**: Interactive Swagger UI at `/api/docs`
- **Validation**: Class-validator & Class-transformer with automatic payload validation
- **Seeding**: Automatic Super Admin bootstrapping on initial startup

---

## 📁 Project Structure

```
src/
├── common/
│   ├── decorators/
│   │   ├── admin-roles.decorator.ts      # @AdminRoles(...) role guard metadata
│   │   ├── current-admin.decorator.ts    # @CurrentAdmin() parameter decorator
│   │   └── public.decorator.ts           # @Public() auth bypass
│   ├── enums/
│   │   ├── admin-role.enum.ts            # SUPER_ADMIN, ADMIN, MODERATOR
│   │   └── token-type.enum.ts            # ADMIN
│   ├── filters/
│   │   └── all-exceptions.filter.ts      # Unified JSON error filter
│   ├── guards/
│   │   ├── admin-jwt-auth.guard.ts       # Validates Bearer JWT for admins
│   │   └── admin-roles.guard.ts          # Validates Admin role authorization
│   └── interceptors/
│       └── transform-response.interceptor.ts # Standard API envelope
├── config/
│   └── configuration.ts                 # Environment configuration loader
├── database/
│   └── database.module.ts               # TypeORM MySQL connection setup
├── modules/
│   └── admin/
│       ├── dto/                         # Request DTOs
│       ├── entities/                    # TypeORM Admin entity
│       ├── strategies/                  # Passport JWT strategy
│       ├── admin.controller.ts          # Auth & Management endpoints
│       ├── admin.module.ts              # Admin module definition
│       └── admin.service.ts             # Auth & Admin CRUD logic
├── app.module.ts                        # Root module
└── main.ts                              # Application bootstrap & Swagger setup
```

---

## ⚙️ Environment Variables (`.env`)

Create or update `.env` in the project root:

```env
PORT=3000
NODE_ENV=development
API_PREFIX=api/v1

DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=
DB_DATABASE=vivah_bandhan_db
DB_SYNCHRONIZE=true
DB_LOGGING=true

JWT_ADMIN_SECRET=vivah_bandhan_super_secret_admin_jwt_key_2026_!@#$%^
JWT_ADMIN_EXPIRES_IN=1d

DEFAULT_ADMIN_NAME=Super Admin
DEFAULT_ADMIN_EMAIL=admin@vivahbandhan.com
DEFAULT_ADMIN_PASSWORD=Admin@123456
```

---

## 🔑 Default Super Admin Credentials

When the app starts for the first time, it automatically creates this Super Admin:

- **Email**: `admin@vivahbandhan.com`
- **Password**: `Admin@123456`
- **Role**: `SUPER_ADMIN`

---

## 🛠️ Installation & Running

```bash
# 1. Install dependencies
npm install

# 2. Start in development mode (with hot reload)
npm run start:dev

# 3. Build for production
npm run build

# 4. Run in production
npm run start:prod
```

---

## 📖 Swagger API Documentation

Once the server is running, navigate to:

```
http://localhost:3000/api/docs
```

Authorize requests in Swagger by clicking the **Authorize** button at the top right and entering:
`Bearer <your_access_token>`

---

## 📌 Admin API Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/admin/auth/login` | Public | Authenticate admin & receive JWT |
| `GET` | `/api/v1/admin/auth/profile` | Authenticated | Get current admin profile |
| `PATCH` | `/api/v1/admin/auth/change-password` | Authenticated | Change current admin password |
| `GET` | `/api/v1/admin/management` | Super Admin, Admin | List all administrators |
| `POST` | `/api/v1/admin/management` | Super Admin | Create new administrator |
| `GET` | `/api/v1/admin/management/:id` | Super Admin, Admin | Get admin details by ID |
| `PATCH` | `/api/v1/admin/management/:id` | Super Admin | Update admin details / status |
| `DELETE` | `/api/v1/admin/management/:id` | Super Admin | Delete administrator account |
