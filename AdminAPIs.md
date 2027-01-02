# Vivah Bandhan / Kalyanutsav — Admin-Related API Endpoints

> **Global Prefix:** `/api` (e.g. `https://<your-deployed-domain>/api/...`)
> **Response Envelope:** All responses are wrapped by `TransformResponseInterceptor` (`{ "success": true, "message": "...", "data": ... }`).

---

## 1. Admin Authentication & Management

### 1.1 Admin Register (Public)
- **METHOD:** `POST`
- **LINK:** `/api/admin/auth/register`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:**
```json
{
  "name": "Super Admin",
  "email": "admin@vivahbandhan.com",
  "password": "Admin@123456",
  "role": "SUPER_ADMIN"
}
```
- **SUCCESS RESPONSE (`201 Created`):**
```json
{
  "success": true,
  "message": "Admin registered successfully",
  "data": {
    "id": "uuid",
    "name": "Super Admin",
    "email": "admin@vivahbandhan.com",
    "role": "SUPER_ADMIN"
  }
}
```

---

### 1.2 Admin Login
- **METHOD:** `POST`
- **LINK:** `/api/admin/auth/login`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:**
```json
{
  "email": "admin@vivahbandhan.com",
  "password": "Admin@123456"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Admin logged in successfully",
  "data": {
    "token": "<admin_jwt_token>",
    "admin": {
      "id": "uuid",
      "name": "Super Admin",
      "email": "admin@vivahbandhan.com",
      "role": "SUPER_ADMIN"
    }
  }
}
```

---

### 1.3 Get Current Admin Profile
- **METHOD:** `GET`
- **LINK:** `/api/admin/auth/profile`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <admin_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "id": "uuid",
    "name": "Super Admin",
    "email": "admin@vivahbandhan.com",
    "role": "SUPER_ADMIN"
  }
}
```

---

### 1.4 Update Current Admin Profile
- **METHOD:** `PATCH` *(also `PUT`, or `/api/admin/update`)*
- **LINK:** `/api/admin/auth/profile`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <admin_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "name": "Super Admin",
  "email": "admin@vivahbandhan.com"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "id": "ADM-100001",
    "name": "Super Admin",
    "email": "admin@vivahbandhan.com",
    "role": "SUPER_ADMIN",
    "isActive": true
  }
}
```

---

### 1.5 Change Admin Password
- **METHOD:** `PATCH` *(also `POST` / `PUT`)*
- **LINK:** `/api/admin/auth/change-password`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <admin_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "currentPassword": "Admin@123456",
  "newPassword": "NewAdmin@123456"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Password changed successfully",
  "data": null
}
```

---

### 1.5 Admin Forgot Password & Restore / Reset Password
*(Rate-limited via `@Throttle` 5 req/min + persistent MySQL OTP cooldown: max 5 attempts / 15 min -> `429 Too Many Requests`)*
- **METHOD:** `POST` *(also `PATCH` / `PUT`)*
- **LINK:** `/api/admin/auth/forgot-password`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** `{ "email": "admin@vivahbandhan.com" }`
- **SUCCESS RESPONSE (`200 OK`):** `{ "success": true, "message": "Password reset OTP has been sent to your email address", "data": null }`

- **METHOD:** `POST` *(also `PATCH` / `PUT`)*
- **LINK:** `/api/admin/auth/restore-password` *(or `/api/admin/auth/reset-password`)*
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** `{ "email": "admin@vivahbandhan.com", "otp": "1234", "newPassword": "NewAdmin@123456" }`
- **SUCCESS RESPONSE (`200 OK`):** `{ "success": true, "message": "Password has been restored successfully. You can now log in with your new password.", "data": null }`

---

## 2. Admin — User Management

### 2.1 Get All Users
- **METHOD:** `GET`
- **LINK:** `/api/user/getAll?page=1&limit=10`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <admin_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "users": [],
    "total": 0,
    "page": 1,
    "limit": 10
  }
}
```

---

### 2.2 Get Single User Details
- **METHOD:** `GET`
- **LINK:** `/api/user/get/:id`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <admin_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "userId": "KU123456",
    "first_name": "Rahul",
    "last_name": "Sharma",
    "profile_status": "unverified",
    "subscriptionPlan": "Base Plan",
    "isSubscribed": false
  }
}
```

---

### 2.3 Verify / Update User Profile Status
- **METHOD:** `PATCH`
- **LINK:** `/api/user/verifyProfile/:id`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <admin_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "profile_status": "verified"
}
```
*(Values: `"unverified"`, `"verified"`, `"blocked"`)*
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "userId": "KU123456",
    "profile_status": "verified"
  }
}
```

---

## 3. Admin — Vendor Management

### 3.1 Approve / Reject / Block Vendor
- **METHOD:** `PATCH`
- **LINK:** `/api/vendor/status/:vendorId` *(aliases: `verify/:vendorId`, `updateStatus/:vendorId`, `approve/:vendorId`, `block/:vendorId`)*
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <admin_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "status": "approved"
}
```
*(Values: `"approved"`, `"rejected"`, `"blocked"`, `"pending"`)*
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Vendor approved successfully",
  "data": {
    "vendor": {
      "vendorId": "VBVEN123456",
      "status": "approved",
      "isActive": true
    }
  }
}
```

---

### 3.2 Delete Vendor
- **METHOD:** `DELETE`
- **LINK:** `/api/vendor/delete/:vendorId`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <admin_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Vendor deleted successfully",
  "data": null
}
```

---

## 4. Admin — User Subscription Plans (Update Only)

### 4.1 Update User Subscription Plan
- **METHOD:** `PATCH` *(or `PUT`)*
- **LINK:** `/api/user/subscription/plan/update/:id`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <admin_jwt_token>`)
- **REQUEST BODY:** `{ "price": 1199, "duration": 120 }` *(Note: `profilePicsAllowed` is locked to `1` and non-editable)*
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Subscription plan updated successfully",
  "data": {
    "id": 1,
    "price": 1199
  }
}
```

---

## 5. Admin — Vendor Subscription Plans & Subscriptions

### 5.1 View All Vendor Subscriptions
- **METHOD:** `GET`
- **LINK:** `/api/vendor/subscription/admin/all-subscriptions?page=1&limit=10`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <admin_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "subscriptions": [],
    "total": 0
  }
}
```

---

### 5.2 Update Vendor Subscription Plan
- **METHOD:** `PATCH` *(or `PUT`)*
- **LINK:** `/api/vendor/subscription/plan/update/:id`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <admin_jwt_token>`)
- **REQUEST BODY:** `{ "price": 599, "duration": 30 }`
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Subscription plan updated successfully",
  "data": {
    "id": 2,
    "price": 599,
    "duration": 30
  }
}
```

---

## 6. Admin — General Enquiries & Loan Enquiries

### 6.1 General Enquiries (Admin)
*(Only 2 statuses allowed: `"new"` and `"contacted"`)*
- **Get All:** `GET` `/api/general-enquiry/admin/all` | **AUTHORIZATION:** **Required** (`Bearer <admin_jwt_token>`) | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "General enquiries retrieved successfully.", "data": { "items": [], "total": 0, "summary": { "total": 0, "new": 0, "contacted": 0 } } }`
- **Get One:** `GET` `/api/general-enquiry/admin/get/:id` | **AUTHORIZATION:** **Required** (`Bearer <admin_jwt_token>`) | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "General enquiry details retrieved successfully.", "data": { "id": 1, "status": "new" } }`
- **Update Status:** `PATCH` `/api/general-enquiry/admin/status/:id` | **AUTHORIZATION:** **Required** (`Bearer <admin_jwt_token>`) | **REQUEST BODY:** `{ "status": "contacted", "adminNotes": "Called customer" }` *(Allowed: `"new"`, `"contacted"`)* | **SUCCESS (`200 OK`):** `{ "success": true, "message": "General enquiry status updated successfully.", "data": { "id": 1, "status": "contacted" } }`
- **Delete:** `DELETE` `/api/general-enquiry/admin/delete/:id` | **AUTHORIZATION:** **Required** (`Bearer <admin_jwt_token>`) | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "General enquiry deleted successfully", "data": null }`

---

### 6.2 Loan Enquiries (Admin)
*(Note: `aadhaarNumber` is AES-256-GCM encrypted at rest in MySQL and always returned masked as `"XXXX XXXX 1234"`)*
- **Get All:** `GET` `/api/loan/enquiries/getAll` | **AUTHORIZATION:** **Required** (`Bearer <admin_jwt_token>`) | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Loan enquiries retrieved successfully.", "data": { "enquiries": [{ "loanId": "LON123456", "aadhaarNumber": "XXXX XXXX 1234" }], "total": 0 } }`
- **Get One:** `GET` `/api/loan/enquiries/get/:loanId` | **AUTHORIZATION:** **Required** (`Bearer <admin_jwt_token>`) | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Loan enquiry details retrieved successfully.", "data": { "loanId": "LON123456", "aadhaarNumber": "XXXX XXXX 1234" } }`
- **Update Status:** `PATCH` `/api/loan/enquiries/updateStatus/:loanId` | **AUTHORIZATION:** **Required** (`Bearer <admin_jwt_token>`) | **REQUEST BODY:** `{ "status": "Completed" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Loan enquiry status updated successfully.", "data": { "loanId": "LOAN123456", "status": "Completed" } }`
- **Delete (Admin Only):** `DELETE` `/api/loan/enquiries/delete/:loanId` | **AUTHORIZATION:** **Required** (`Bearer <admin_jwt_token>`) | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Loan enquiry deleted successfully.", "data": null }`
