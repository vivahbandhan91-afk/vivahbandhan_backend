# Vivah Bandhan / Kalyanutsav — Common / Public API Endpoints (No Authorization Required)

> **Global Prefix:** `/api` (e.g. `https://<your-deployed-domain>/api/...`)
> **Authorization:** **Not Required** on all endpoints listed below (`@Public()`).

---

## 1. Public User Auth

### 1.1 User Register
- **METHOD:** `POST`
- **LINK:** `/api/user/register`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:**
```json
{
  "first_name": "Rahul",
  "last_name": "Sharma",
  "dateOfBirth": "1998-05-15",
  "phone": "9876543210",
  "email": "rahul@gmail.com",
  "gender": "male",
  "handledBy": "Self",
  "password": "Password@123"
}
```
- **SUCCESS RESPONSE (`201 Created`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "user": {
      "userId": "KU123456",
      "first_name": "Rahul",
      "last_name": "Sharma",
      "phone": "9876543210",
      "email": "rahul@gmail.com"
    }
  }
}
```

### 1.2 User Login, OTP & Forgot Password
- **Login (Phone or Email + Password):** `POST` `/api/user/login` | **REQUEST BODY:** `{ "email": "rahul@gmail.com", "password": "Password@123" }` *(or `"phone"`)* | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Operation successful", "data": { "token": "<user_jwt_token>", "user": {} } }`
- **Send Login OTP:** `POST` `/api/user/loginOtp` | **REQUEST BODY:** `{ "phone": "9876543210" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "OTP sent successfully to registered mobile number", "data": null }`
- **Verify Login OTP:** `POST` `/api/user/verifyLoginOtp` | **REQUEST BODY:** `{ "phone": "9876543210", "otp": "1234" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Operation successful", "data": { "token": "<user_jwt_token>", "user": {} } }`
- **Forgot Password (Send OTP):** `POST` `/api/user/forgot-password` | **REQUEST BODY:** `{ "phone": "9876543210" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Reset password OTP sent successfully to registered mobile number", "data": null }`
- **Verify Forgot Password OTP:** `POST` `/api/user/verify-forgot-password-otp` | **REQUEST BODY:** `{ "phone": "9876543210", "otp": "1234" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "OTP verified successfully", "data": { "verified": true } }`
- **Reset Password:** `POST` `/api/user/reset-password` | **REQUEST BODY:** `{ "phone": "9876543210", "otp": "1234", "newPassword": "NewPassword@123", "confirmPassword": "NewPassword@123" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Password reset successfully", "data": null }`

---

## 2. Public Vendor Auth, Directory & Ratings

### 2.1 Vendor Register, Login & Forgot Password
- **Register:** `POST` `/api/vendor/register` | **REQUEST BODY:** `{ "name": "Royal Hall & Decor", "phone": "9876543210", "email": "vendor@gmail.com", "business_type": "hall", "password": "Vendor@12345" }` | **SUCCESS (`201 Created`):** `{ "success": true, "message": "Vendor registered successfully. Account is pending admin approval.", "data": { "vendor": {} } }`
- **Login (Phone or Email + Password):** `POST` `/api/vendor/login` | **REQUEST BODY:** `{ "email": "vendor@gmail.com", "password": "Vendor@12345", "business_type": "hall" }` *(or `"phone"`)* | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Login successful", "token": "<vendor_jwt_token>", "data": { "vendor": {} } }`
- **Send Login OTP:** `POST` `/api/vendor/login/mobile` | **REQUEST BODY:** `{ "phone": "9876543210", "business_type": "hall" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "OTP sent successfully to registered mobile number", "data": null }`
- **Verify Login OTP:** `POST` `/api/vendor/verify-otp` | **REQUEST BODY:** `{ "phone": "9876543210", "otp": "1234", "business_type": "hall" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "OTP verified successfully", "token": "<vendor_jwt_token>", "data": { "vendor": {} } }`
- **Forgot Password (Send OTP):** `POST` `/api/vendor/forgot-password` | **REQUEST BODY:** `{ "phone": "9876543210", "business_type": "hall" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Reset password OTP sent successfully to registered mobile number", "data": null }`
- **Verify Forgot Password OTP:** `POST` `/api/vendor/verify-forgot-password-otp` | **REQUEST BODY:** `{ "phone": "9876543210", "otp": "1234", "business_type": "hall" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "OTP verified successfully", "data": { "verified": true } }`
- **Reset Password:** `POST` `/api/vendor/reset-password` | **REQUEST BODY:** `{ "phone": "9876543210", "otp": "1234", "newPassword": "NewPassword@123", "confirmPassword": "NewPassword@123", "business_type": "hall" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Password reset successfully. You can now login with your new password.", "data": null }`

### 2.2 Public Vendor Directory & Category Endpoints
- **Get All / Nearest Vendors:** `GET` `/api/vendor/getAll?lat=19.076&lng=72.8777&radiusKm=25` *(also supports `business_type`, `cateringFoodType`, `city`, `state`, `status`, `search`, `page`, `limit`)* | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Operation successful", "data": { "total": 1, "vendors": [] } }`
- **Get Single Vendor:** `GET` `/api/vendor/get/:vendorId` | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Operation successful", "data": { "vendorId": "VBVEN123456" } }`
- **Category Shortcuts:**
  - `GET` `/api/vendor/halls`
  - `GET` `/api/vendor/decorators`
  - `GET` `/api/vendor/tailors`
  - `GET` `/api/vendor/catering`
  - `GET` `/api/vendor/jewellery`
  - `GET` `/api/vendor/photographers`
- **All Vendor Ratings:** `GET` `/api/vendor/ratings/getAll` | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Operation successful", "data": { "ratings": [], "total": 0 } }`
- **Vendor Schedules (Public):** `GET` `/api/vendor/venue-schedule/vendor/:vendorId` | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Operation successful", "data": [] }`

---

## 3. Public Subscription Plans & Webhooks

- **User Subscription Plans:** `GET` `/api/user/subscription/plans` | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Subscription plans retrieved successfully", "data": [] }`
- **User Plan by ID:** `GET` `/api/user/subscription/plan/get/:id` | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Operation successful", "data": { "id": 1 } }`
- **Vendor Subscription Plans:** `GET` `/api/vendor/subscription/plans` | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Vendor subscription plans retrieved successfully", "data": [] }`
- **Vendor Plan by ID:** `GET` `/api/vendor/subscription/plan/get/:id` | **REQUEST BODY:** None | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Operation successful", "data": { "id": 1 } }`
- **Cashfree Webhooks:**
  - `POST` `/api/user/subscription/cashfree-webhook`
  - `POST` `/api/vendor/subscription/cashfree-webhook`

---

## 4. Public Admin Auth

- **Admin Register:** `POST` `/api/admin/auth/register` | **REQUEST BODY:** `{ "name": "Super Admin", "email": "admin@vivahbandhan.com", "password": "Admin@123456", "role": "SUPER_ADMIN" }` | **SUCCESS (`201 Created`):** `{ "success": true, "message": "Admin registered successfully", "data": {} }`
- **Admin Login:** `POST` `/api/admin/auth/login` | **REQUEST BODY:** `{ "email": "admin@vivahbandhan.com", "password": "Admin@123456" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Admin logged in successfully", "data": { "token": "<admin_jwt_token>" } }`
- **Admin Forgot Password:** `POST` `/api/admin/auth/forgot-password` | **REQUEST BODY:** `{ "email": "admin@vivahbandhan.com" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "OTP sent to email", "data": null }`
- **Admin Restore Password:** `POST` `/api/admin/auth/restore-password` | **REQUEST BODY:** `{ "email": "admin@vivahbandhan.com", "otp": "123456", "newPassword": "NewAdmin@123456" }` | **SUCCESS (`200 OK`):** `{ "success": true, "message": "Password restored successfully", "data": null }`

---

## 5. Public Enquiries (Contact Us & Marriage Loan)

### 5.1 Submit General Enquiry
- **METHOD:** `POST`
- **LINK:** `/api/general-enquiry/submit`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:**
```json
{
  "name": "Amit Sharma",
  "role": "User",
  "phone": "9876543210",
  "email": "amit@example.com",
  "message": "I want to know more about matchmaking plans."
}
```
- **SUCCESS RESPONSE (`201 Created`):**
```json
{
  "success": true,
  "message": "General enquiry submitted successfully.",
  "data": {
    "id": 1
  }
}
```

### 5.2 Submit Marriage Loan Enquiry
- **METHOD:** `POST`
- **LINK:** `/api/loan/enquiries/add`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:**
```json
{
  "fullName": "Rajesh Kumar Sharma",
  "gender": "Male",
  "phone": "9876543210",
  "email": "rajesh@example.com",
  "residentialAddress": "Flat 402, Sunshine Heights, MG Road",
  "city": "Mumbai",
  "state": "Maharashtra",
  "pincode": "400001",
  "employmentType": "Salaried",
  "selectedBank": "State Bank of India",
  "reasonForLoan": "Marriage ceremony expenses",
  "aadhaarNumber": "123456789012"
}
```
- **SUCCESS RESPONSE (`201 Created`):**
```json
{
  "success": true,
  "message": "Loan enquiry submitted successfully.",
  "data": {
    "loanId": "LOAN123456"
  }
}
```
