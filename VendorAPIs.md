# Vivah Bandhan / Kalyanutsav — Vendor-Related API Endpoints

> **Global Prefix:** `/api` (e.g. `https://<your-deployed-domain>/api/...`)
> **Response Envelope:** All responses are wrapped by `TransformResponseInterceptor` (`{ "success": true, "message": "...", "data": ... }`).

---

## 1. Vendor Authentication & Registration

### 1.1 Register Vendor
- **METHOD:** `POST`
- **LINK:** `/api/vendor/register`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** *(Required: `name`, `phone`, `email` (`@gmail.com` only), `business_type`, `password` | Optional: `city`, `state`, `address`, `description`)*
```json
{
  "name": "Royal Hall & Decor",
  "phone": "9876543210",
  "email": "vendor@gmail.com",
  "business_type": "hall",
  "password": "Vendor@12345",
  "city": "Mumbai",
  "state": "Maharashtra",
  "address": "123 Marine Drive, Nariman Point",
  "description": "Premium wedding banquet hall with 500+ seating capacity."
}
```
- **SUCCESS RESPONSE (`201 Created`):**
```json
{
  "success": true,
  "message": "Vendor registered successfully. Account is pending admin approval.",
  "data": {
    "vendor": {
      "vendorId": "VBVEN123456",
      "name": "Royal Hall & Decor",
      "phone": "9876543210",
      "email": "vendor@gmail.com",
      "business_type": "hall",
      "city": "Mumbai",
      "state": "Maharashtra",
      "address": "123 Marine Drive, Nariman Point",
      "status": "pending",
      "isActive": true
    }
  }
}
```

---

### 1.2 Vendor Login (Phone or Email & Password)
- **METHOD:** `POST`
- **LINK:** `/api/vendor/login`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** *(Provide `phone`, `email`, or `identifier` + `password`; `business_type` required if multiple businesses share the same phone/email)*
```json
{
  "email": "vendor@gmail.com",
  "password": "Vendor@12345",
  "business_type": "hall"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Login successful",
  "token": "<vendor_jwt_token>",
  "data": {
    "vendor": {
      "vendorId": "VBVEN123456",
      "name": "Royal Hall & Decor",
      "businessName": null,
      "phone": "9876543210",
      "business_type": "hall",
      "status": "approved",
      "profileImage": null
    }
  }
}
```

---

### 1.3 Send Vendor Login OTP
- **METHOD:** `POST`
- **LINK:** `/api/vendor/login/mobile` *(or `/api/vendor/loginOtp`)*
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** *(Returns `409 Conflict` with `businesses` array if `business_type` is omitted and multiple businesses share `phone`)*
```json
{
  "phone": "9876543210",
  "business_type": "hall"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "OTP sent successfully to registered mobile number",
  "data": null
}
```

---

### 1.4 Verify Vendor Login OTP
- **METHOD:** `POST`
- **LINK:** `/api/vendor/verify-otp` *(or `/api/vendor/verifyLoginOtp`)*
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:**
```json
{
  "phone": "9876543210",
  "otp": "1234",
  "business_type": "hall"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "OTP verified successfully",
  "token": "<vendor_jwt_token>",
  "data": {
    "vendor": {
      "vendorId": "VBVEN123456",
      "name": "Royal Hall & Decor",
      "phone": "9876543210",
      "business_type": "hall",
      "status": "approved"
    }
  }
}
```

---

### 1.5 Forgot Password (3-Step Mobile OTP Flow)
- **Step 1 — Send OTP:**
  - **METHOD:** `POST` | **LINK:** `/api/vendor/forgot-password` | **AUTHORIZATION:** Not Required
  - **REQUEST BODY:** `{ "phone": "9876543210", "business_type": "hall" }`
  - **SUCCESS RESPONSE (`200 OK`):** `{ "success": true, "message": "Reset password OTP sent successfully to registered mobile number", "data": null }`
- **Step 2 — Verify OTP:**
  - **METHOD:** `POST` | **LINK:** `/api/vendor/verify-forgot-password-otp` | **AUTHORIZATION:** Not Required
  - **REQUEST BODY:** `{ "phone": "9876543210", "otp": "1234", "business_type": "hall" }`
  - **SUCCESS RESPONSE (`200 OK`):** `{ "success": true, "message": "OTP verified successfully", "data": { "verified": true } }`
- **Step 3 — Reset Password:**
  - **METHOD:** `POST` | **LINK:** `/api/vendor/reset-password` | **AUTHORIZATION:** Not Required
  - **REQUEST BODY:** `{ "phone": "9876543210", "otp": "1234", "newPassword": "NewPassword@123", "confirmPassword": "NewPassword@123", "business_type": "hall" }`
  - **SUCCESS RESPONSE (`200 OK`):** `{ "success": true, "message": "Password reset successfully. You can now login with your new password.", "data": null }`

---

### 1.6 Change Password (Logged-in Vendor)
- **METHOD:** `POST`
- **LINK:** `/api/vendor/change-password`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:** *(min 8 chars, at least 1 uppercase, 1 number, 1 special character; `confirmPassword` optional)*
```json
{
  "currentPassword": "Vendor@12345",
  "newPassword": "NewVendor@12345",
  "confirmPassword": "NewVendor@12345"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Password updated successfully",
  "data": null
}
```

---

## 2. Vendor Profile & Media Management

### 2.1 Get Logged-in Vendor Profile
- **METHOD:** `GET`
- **LINK:** `/api/vendor/profile`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "vendorId": "VBVEN123456",
    "name": "Rajesh Sharma",
    "businessName": "Royal Palace Banquet & Events",
    "phone": "9876543210",
    "business_type": "hall",
    "address": "123 Marine Drive, Nariman Point",
    "city": "Mumbai",
    "state": "Maharashtra",
    "latitude": 19.076,
    "longitude": 72.8777,
    "price": 50000,
    "originalPrice": 50000,
    "offerPrice": 40000,
    "discountPercentage": 20,
    "venueCapacity": 500,
    "acConfiguration": "Centralized AC",
    "amenities": ["Valet Parking", "Power Backup"],
    "specialFeatures": ["Custom Lighting"],
    "profileImage": null,
    "idVerificationDocument": null,
    "galleryImages": null,
    "status": "approved",
    "isActive": true,
    "subscriptionPlan": "Basic Plan",
    "isSubscribed": false
  }
}
```

---

### 2.2 Update Logged-in Vendor Profile Details (+ Optional Images)
- **METHOD:** `PATCH`
- **LINK:** `/api/vendor/update` *(or `/api/vendor/update/:vendorId`)*
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY (`application/json` or `multipart/form-data` — all fields optional):**
```json
{
  "name": "Rajesh Sharma",
  "businessName": "Royal Palace Banquet & Events",
  "phone": "9876543210",
  "business_type": "hall",
  "address": "123 Marine Drive, Nariman Point",
  "city": "Mumbai",
  "state": "Maharashtra",
  "latitude": 19.076,
  "longitude": 72.8777,
  "originalPrice": 50000,
  "discountPercentage": 20,
  "venueCapacity": 500,
  "acConfiguration": "Centralized AC",
  "description": "Luxury banquet hall with modern interior and grand stage.",
  "amenities": ["Valet Parking", "Bridal Dressing Room", "Power Backup"],
  "specialFeatures": ["Custom Lighting", "Live Food Counters"]
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "vendorId": "VBVEN123456",
    "name": "Rajesh Sharma",
    "businessName": "Royal Palace Banquet & Events",
    "price": 50000,
    "originalPrice": 50000,
    "offerPrice": 40000,
    "discountPercentage": 20,
    "latitude": 19.076,
    "longitude": 72.8777
  }
}
```

---

### 2.3 Upload Vendor Profile Image
- **METHOD:** `POST`
- **LINK:** `/api/vendor/profile-image`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY (`multipart/form-data`):**
  - `file`: *(image file — JPG, PNG, WebP)*
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Profile image uploaded successfully",
  "data": {
    "profileImage": "https://res.cloudinary.com/..."
  }
}
```

---

### 2.4 Upload Vendor ID Verification Document
- **METHOD:** `POST`
- **LINK:** `/api/vendor/id-document`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY (`multipart/form-data`):**
  - `file`: *(document file — JPG, PNG, PDF)*
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "ID verification document uploaded successfully",
  "data": {
    "idVerificationDocument": "https://res.cloudinary.com/..."
  }
}
```

---

### 2.5 Upload Vendor Gallery Images (up to 8)
- **METHOD:** `POST`
- **LINK:** `/api/vendor/gallery-images?replace=false`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY (`multipart/form-data`):**
  - `files`: *(up to 8 image files)*
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Gallery images uploaded successfully",
  "data": {
    "galleryImages": [
      "https://res.cloudinary.com/..."
    ]
  }
}
```

---

### 2.6 Delete Vendor Gallery Image(s)
- **METHOD:** `DELETE`
- **LINK:** `/api/vendor/gallery-images?imageUrl=<url>` *(omit `imageUrl` to clear all)*
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Gallery image deleted successfully",
  "data": {
    "galleryImages": []
  }
}
```

---

## 3. Vendor Directory & Ratings

### 3.1 Get All Vendors (with Optional Geo-Sorting)
- **METHOD:** `GET`
- **LINK:** `/api/vendor/getAll?lat=19.076&lng=72.8777&radiusKm=25`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** None *(optional query params: `lat`, `lng`, `radiusKm`, `business_type`, `city`, `state`, `status`, `search`, `page`, `limit`)*
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "total": 1,
    "count": 1,
    "vendors": [
      {
        "vendorId": "VBVEN123456",
        "name": "Rajesh Sharma",
        "businessName": "Royal Palace Banquet",
        "business_type": "hall",
        "price": 50000,
        "originalPrice": 50000,
        "offerPrice": 40000,
        "discountPercentage": 20,
        "latitude": 19.076,
        "longitude": 72.8777,
        "distanceKm": 1.25
      }
    ]
  }
}
```

---

### 3.2 Get Single Vendor by ID
- **METHOD:** `GET`
- **LINK:** `/api/vendor/get/:vendorId`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "vendorId": "VBVEN123456",
    "name": "Rajesh Sharma",
    "businessName": "Royal Palace Banquet",
    "price": 50000,
    "originalPrice": 50000,
    "offerPrice": 40000,
    "discountPercentage": 20,
    "latitude": 19.076,
    "longitude": 72.8777
  }
}
```

---

### 3.3 Get All Vendor Ratings
- **METHOD:** `GET`
- **LINK:** `/api/vendor/ratings/getAll`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "ratings": [],
    "total": 0
  }
}
```

---

## 4. Vendor Subscription & Cashfree Payment

### 4.1 Get All Vendor Subscription Plans
- **METHOD:** `GET`
- **LINK:** `/api/vendor/subscription/plans`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Vendor subscription plans retrieved successfully",
  "data": []
}
```

---

### 4.2 Get My Active Subscription Status
- **METHOD:** `GET`
- **LINK:** `/api/vendor/subscription/my-subscription`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "planName": "Basic Plan",
    "status": "active",
    "isSubscribed": false
  }
}
```

---

### 4.3 Purchase / Upgrade Vendor Subscription
- **METHOD:** `POST`
- **LINK:** `/api/vendor/subscription/purchase`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "planId": 2,
  "returnUrl": "https://kalyanutsav.com/vendor/payment-status?order_id={order_id}"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "orderId": "VB_VEN_SUB_1726567890123_VBVEN123456",
    "paymentSessionId": "session_xxxx"
  }
}
```

---

### 4.4 Verify Subscription Payment
- **METHOD:** `POST`
- **LINK:** `/api/vendor/subscription/verify-payment`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "orderId": "VB_VEN_SUB_1726567890123_VBVEN123456"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "status": "active"
  }
}
```

---

### 4.5 Get Vendor Subscription Purchase History
- **METHOD:** `GET`
- **LINK:** `/api/vendor/subscription/history`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Vendor subscription history retrieved successfully",
  "data": []
}
```

---

## 5. Vendor Customer Enquiries (Leads)

### 5.1 Get My Customer Enquiries
- **METHOD:** `GET`
- **LINK:** `/api/vendor-enquiry/my-enquiries`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "enquiries": [],
    "total": 0
  }
}
```

---

### 5.2 Get My Enquiry Stats
- **METHOD:** `GET`
- **LINK:** `/api/vendor-enquiry/my-stats`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "totalEnquiries": 0
  }
}
```

---

### 5.3 Get Single Enquiry Detail (Prime Plan)
- **METHOD:** `GET`
- **LINK:** `/api/vendor-enquiry/my-enquiries/:id`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "id": 1,
    "vendorId": "VBVEN123456",
    "userId": "KU123456",
    "eventDate": "25-11-2026"
  }
}
```

---

### 5.4 Update Enquiry Status & Vendor Notes (Prime Plan)
- **METHOD:** `PATCH`
- **LINK:** `/api/vendor-enquiry/my-enquiries/status/:id`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "status": "contacted",
  "vendorNotes": "Spoke with customer, meeting scheduled on Saturday."
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "id": 1,
    "status": "contacted",
    "vendorNotes": "Spoke with customer, meeting scheduled on Saturday."
  }
}
```

---

## 6. Venue Booking Schedule & Notes

### 6.1 Add Schedule Date & Note
- **METHOD:** `POST`
- **LINK:** `/api/vendor/venue-schedule/add`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "date": "2026-10-15",
  "note": "Booked for Wedding Reception (Evening Slot)"
}
```
- **SUCCESS RESPONSE (`201 Created`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "id": 1,
    "vendorId": "VBVEN123456",
    "date": "2026-10-15",
    "note": "Booked for Wedding Reception (Evening Slot)"
  }
}
```

---

### 6.2 Get My Schedules
- **METHOD:** `GET`
- **LINK:** `/api/vendor/venue-schedule/my-schedules`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:** None *(optional query params: `month`, `year`)*
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": []
}
```

---

### 6.3 Get Vendor Schedules (Public)
- **METHOD:** `GET`
- **LINK:** `/api/vendor/venue-schedule/vendor/:vendorId`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": []
}
```

---

### 6.4 Update Schedule Note
- **METHOD:** `PATCH`
- **LINK:** `/api/vendor/venue-schedule/update/:id`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "date": "2026-10-16",
  "note": "Rescheduled to next day"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "id": 1,
    "date": "2026-10-16",
    "note": "Rescheduled to next day"
  }
}
```

---

### 6.5 Delete Schedule Note
- **METHOD:** `DELETE`
- **LINK:** `/api/vendor/venue-schedule/delete/:id`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <vendor_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": null
}
```
