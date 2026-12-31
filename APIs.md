# Vivah Bandhan / Kalyanutsav — User-Related API Endpoints

> **Global Prefix:** `/api` (e.g. `https://<your-deployed-domain>/api/...`)
> **Response Envelope:** All responses are wrapped by `TransformResponseInterceptor` (`{ "success": true, "message": "...", "data": ... }`).

---

## 1. User Authentication & Registration

### 1.1 Register User
- **METHOD:** `POST`
- **LINK:** `/api/user/register`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** *(All base fields including `@gmail.com` email required; `relativeName` required if `handledBy` is not `"Self"`)*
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
      "age": 28,
      "dateOfBirth": "1998-05-15T00:00:00.000Z",
      "phone": "9876543210",
      "email": "rahul@gmail.com",
      "gender": "male",
      "handledBy": "Self",
      "relativeName": null,
      "relation": null,
      "livingWith": null,
      "incomeCurrency": "INR",
      "maritalStatus": "single",
      "country": "India",
      "isActive": true,
      "profile_status": "unverified",
      "referralCode": "XXXXXXXX"
    }
  }
}
```

---

### 1.2 User Login (Phone or Email & Password)
- **METHOD:** `POST`
- **LINK:** `/api/user/login`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** *(Provide `phone`, `email`, or `identifier` + `password`)*
```json
{
  "email": "rahul@gmail.com",
  "password": "Password@123"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "token": "<user_jwt_token>",
    "user": {
      "userId": "KU123456",
      "first_name": "Rahul",
      "last_name": "Sharma",
      "phone": "9876543210",
      "email": "rahul@gmail.com",
      "isActive": true,
      "profile_status": "unverified",
      "subscriptionPlan": "Base Plan",
      "isSubscribed": false
    }
  }
}
```
*(Blocked user returns `403 Forbidden`: `"Your account has been blocked by the administrator. Please contact support@kalyanutsav.com."`)*

---

### 1.3 Send Login OTP
- **METHOD:** `POST`
- **LINK:** `/api/user/loginOtp`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:**
```json
{
  "phone": "9876543210"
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

### 1.4 Verify Login OTP
- **METHOD:** `POST`
- **LINK:** `/api/user/verifyLoginOtp`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:**
```json
{
  "phone": "9876543210",
  "otp": "1234"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "token": "<user_jwt_token>",
    "user": {
      "userId": "KU123456",
      "isActive": true,
      "first_name": "Rahul",
      "last_name": "Sharma",
      "phone": "9876543210",
      "profilePhoto": null
    }
  }
}
```

---

### 1.5 Forgot Password (3-Step Mobile OTP Flow)
- **Step 1 — Send OTP:**
  - **METHOD:** `POST` | **LINK:** `/api/user/forgot-password` | **AUTHORIZATION:** Not Required
  - **REQUEST BODY:** `{ "phone": "9876543210" }`
  - **SUCCESS RESPONSE (`200 OK`):** `{ "success": true, "message": "Reset password OTP sent successfully to registered mobile number", "data": null }`
- **Step 2 — Verify OTP:**
  - **METHOD:** `POST` | **LINK:** `/api/user/verify-forgot-password-otp` | **AUTHORIZATION:** Not Required
  - **REQUEST BODY:** `{ "phone": "9876543210", "otp": "1234" }`
  - **SUCCESS RESPONSE (`200 OK`):** `{ "success": true, "message": "OTP verified successfully", "data": { "verified": true } }`
- **Step 3 — Reset Password:**
  - **METHOD:** `POST` | **LINK:** `/api/user/reset-password` | **AUTHORIZATION:** Not Required
  - **REQUEST BODY:** `{ "phone": "9876543210", "otp": "1234", "newPassword": "NewPassword@123", "confirmPassword": "NewPassword@123" }`
  - **SUCCESS RESPONSE (`200 OK`):** `{ "success": true, "message": "Password reset successfully", "data": null }`

---

### 1.6 Change Password
- **METHOD:** `POST`
- **LINK:** `/api/user/changePassword`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "currentPassword": "Password@123",
  "newPassword": "NewPassword@2026"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": true
}
```

---

## 2. User Profile & Directory

### 2.1 Get User Profile by ID
- **METHOD:** `GET`
- **LINK:** `/api/user/get/:id` *(e.g. `/api/user/get/KU123456`)*
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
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
    "age": 28,
    "gender": "male",
    "height": 175,
    "religion": "Hindu",
    "caste": "Brahmin",
    "city": "Delhi",
    "state": "Delhi",
    "country": "India",
    "annualIncome": 1500000,
    "incomeCurrency": "INR",
    "subscriptionPlan": "Base Plan",
    "isSubscribed": false
  }
}
```

---

### 2.2 Get All Active Users
- **METHOD:** `GET`
- **LINK:** `/api/user/getAll?page=1&limit=10`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None *(optional query params: `page`, `limit`, `search`, `gender`, `religion`, `caste`, `city`, `state`, `minAge`, `maxAge`)*
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "users": [
      {
        "userId": "KU123456",
        "first_name": "Rahul",
        "last_name": "Sharma",
        "age": 28,
        "gender": "male",
        "incomeCurrency": "INR",
        "subscriptionPlan": "Base Plan",
        "isSubscribed": false
      }
    ],
    "total": 1,
    "page": 1,
    "limit": 10
  }
}
```

---

### 2.3 Get Male / Groom Profiles
- **METHOD:** `GET`
- **LINK:** `/api/user/males?page=1&limit=10`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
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

### 2.4 Get Female / Bride Profiles
- **METHOD:** `GET`
- **LINK:** `/api/user/females?page=1&limit=10`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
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

### 2.5 Update Logged-in User Profile (+ Photo)
- **METHOD:** `PATCH`
- **LINK:** `/api/user/update` *(or `/api/user/update/:id`)*
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY (`application/json` or `multipart/form-data` with optional `file`):**
```json
{
  "height": 178,
  "motherTongue": "Hindi",
  "religion": "Hindu",
  "caste": "Brahmin",
  "subCaste": "Gour",
  "horoscope": "Mesh",
  "maritalStatus": "single",
  "education": "M.Tech",
  "educationInstitute": "IIT Bombay",
  "profession": "Senior Software Engineer",
  "annualIncome": 2500000,
  "incomeCurrency": "INR",
  "city": "Mumbai",
  "state": "Maharashtra",
  "country": "India",
  "aboutMe": "Simple and family-oriented.",
  "livingWith": "With Parents",
  "hobbies": ["Reading", "Cricket"],
  "interests": ["Music", "Travel"]
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "userId": "KU123456",
    "first_name": "Rahul",
    "last_name": "Sharma",
    "height": 178,
    "annualIncome": 2500000,
    "incomeCurrency": "INR",
    "city": "Mumbai",
    "state": "Maharashtra"
  }
}
```

---

### 2.6 Block / Unblock / Report User (Premium & Luxor Plans Only)
- **Block User:**
  - **METHOD:** `POST` | **LINK:** `/api/user/block/:targetUserId` | **AUTHORIZATION:** **Required** (`Bearer <user_jwt_token>`) | **REQUEST BODY:** None
  - **SUCCESS (`200 OK`):** `{ "success": true, "message": "User blocked successfully", "data": { "blockedUserId": "KU654321" } }`
  - *(Returns `403 Forbidden` on Base Plan)*
- **Unblock User:**
  - **METHOD:** `DELETE` *(or `POST`)* | **LINK:** `/api/user/unblock/:targetUserId` | **AUTHORIZATION:** **Required** (`Bearer <user_jwt_token>`) | **REQUEST BODY:** None
  - **SUCCESS (`200 OK`):** `{ "success": true, "message": "User unblocked successfully", "data": { "unblockedUserId": "KU654321" } }`
- **Get Blocked Users:**
  - **METHOD:** `GET` | **LINK:** `/api/user/blocked` | **AUTHORIZATION:** **Required** (`Bearer <user_jwt_token>`) | **REQUEST BODY:** None
  - **SUCCESS (`200 OK`):** `{ "success": true, "message": "Operation successful", "data": { "total": 1, "blockedUsers": [] } }`
- **Report User:**
  - **METHOD:** `POST` | **LINK:** `/api/user/report/:targetUserId` | **AUTHORIZATION:** **Required** (`Bearer <user_jwt_token>`)
  - **REQUEST BODY:** `{ "reason": "Fake profile or inappropriate behavior", "details": "Optional additional details" }`
  - **SUCCESS (`200 OK`):** `{ "success": true, "message": "User reported successfully", "data": { "reportedUserId": "KU654321" } }`
  - *(Returns `403 Forbidden` on Base Plan)*

---

## 3. Matrimonial Interests

### 3.1 Send Interest
- **METHOD:** `POST`
- **LINK:** `/api/user/interests/send`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "receiverUserId": "KU654321",
  "message": "Hi! I found your profile very interesting and would love to connect."
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Interest sent successfully",
  "data": {
    "id": 1,
    "senderUserId": "KU123456",
    "receiverUserId": "KU654321",
    "status": "pending"
  }
}
```

---

### 3.2 Accept Interest
- **METHOD:** `PATCH` *(also `POST`)*
- **LINK:** `/api/user/interests/accept/:id`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Interest accepted successfully",
  "data": {
    "id": 1,
    "status": "accepted"
  }
}
```

---

### 3.3 Decline / Deny Interest
- **METHOD:** `PATCH` *(also `POST`)*
- **LINK:** `/api/user/interests/deny/:id`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Interest declined successfully",
  "data": {
    "id": 1,
    "status": "declined"
  }
}
```

---

### 3.4 Cancel Sent Interest
- **METHOD:** `PATCH` *(also `DELETE /api/user/interests/cancel/:id`)*
- **LINK:** `/api/user/interests/cancel/:id`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Interest cancelled successfully",
  "data": null
}
```

---

### 3.5 Get Received Interests
- **METHOD:** `GET`
- **LINK:** `/api/user/interests/received`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "interests": [],
    "total": 0
  }
}
```

---

### 3.6 Get Sent Interests
- **METHOD:** `GET`
- **LINK:** `/api/user/interests/sent`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "interests": [],
    "total": 0
  }
}
```

---

### 3.7 Check Interest Status with Target User
- **METHOD:** `GET`
- **LINK:** `/api/user/interests/status/:targetUserId`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "status": "none"
  }
}
```

---

### 3.8 Get My Interest Quota
- **METHOD:** `GET`
- **LINK:** `/api/user/interests/quota` *(or `/api/user/interests/my-quota`)*
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "isPaid": false,
    "planName": "Basic Free Tier (0 Plan)",
    "totalAllowed": 150,
    "used": 2,
    "remaining": 148,
    "dailyLimit": 5,
    "dailyUsed": 1,
    "dailyRemaining": 4
  }
}
```

---

## 4. User Subscription & Contact Unlock (Cashfree)

### 4.1 Get All Subscription Plans
- **METHOD:** `GET`
- **LINK:** `/api/user/subscription/plans`
- **AUTHORIZATION:** Not Required
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Subscription plans retrieved successfully",
  "data": [
    {
      "id": 15,
      "name": "Base Plan",
      "price": 0,
      "originalPrice": 299,
      "duration": 30,
      "features": [
        "Short Name Display (DOB Hidden)",
        "Send up to 150 Interests / Month (5 daily)",
        "1 Profile Photo Allowed",
        "Matchmaking Compatibility Score",
        "No Direct Contact Number Views",
        "Chats Access: Disabled"
      ],
      "featureConfig": {
        "contactViewLimit": 0,
        "interestsTotal": 150,
        "dailyInterestLimit": 5,
        "profilePicsAllowed": 1,
        "whoViewedProfileCount": 0,
        "chatsAccess": false
      }
    },
    {
      "id": 16,
      "name": "Premium Plan",
      "price": 499,
      "originalPrice": 1599,
      "duration": 90,
      "features": [
        "Full Name & Full DOB Display",
        "Send up to 500 Interests / 3 months (25 daily)",
        "1 Profile Photo Allowed",
        "Compatibility Score with 1:1 preference mapping",
        "View up to 75 Verified Contact Numbers",
        "Open Direct Real-time Chat Access",
        "Search Bar & Filters Visibility",
        "Astrology Matchmaking & Horoscope Details",
        "Horoscope, Family details, Hobbies & Income visible",
        "Block & Report Profile Actions Allowed"
      ],
      "featureConfig": {
        "profilePicVerification": "Admin verified",
        "contactViewLimit": 75,
        "interestsTotal": 500,
        "dailyInterestLimit": 25,
        "spotlight": "x",
        "profilePicsAllowed": 1,
        "whoViewedProfileCount": 0,
        "printBioProfile": false,
        "assistedMarriage": "x",
        "latestBioTemplates": 0,
        "chatsAccess": true
      }
    },
    {
      "id": 17,
      "name": "Luxor Plan",
      "price": 999,
      "originalPrice": 2999,
      "duration": 180,
      "features": [
        "Full Name & Full DOB Display",
        "Send up to 1200 Interests / 6 Months (50 daily)",
        "1 Profile Photo Allowed",
        "Compatibility Score with 1:1 preference mapping",
        "View up to 350 Verified Contact Numbers",
        "Open Direct Real-time Chat Access",
        "Search Bar & Filters Visibility",
        "Advanced Filters (Nearby, Prime Only, NRI/Elite Profiles)",
        "Astrology Matchmaking & Horoscope Details",
        "Horoscope, Family details, Hobbies & Income visible",
        "Block & Report Profile Actions Allowed"
      ],
      "featureConfig": {
        "profilePicVerification": "Admin verified",
        "contactViewLimit": 350,
        "interestsTotal": 1200,
        "dailyInterestLimit": 50,
        "spotlight": "x",
        "profilePicsAllowed": 1,
        "whoViewedProfileCount": 0,
        "interestReceivedRule": "count + view that contact {both profile should be premium then only they can contact view possible upto 350 contacts only}",
        "printBioProfile": false,
        "assistedMarriage": "x",
        "latestBioTemplates": 0,
        "chatsAccess": true
      }
    }
  ]
}
```

---

### 4.2 Purchase Subscription Plan
- **METHOD:** `POST`
- **LINK:** `/api/user/subscription/purchase`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "planId": 1,
  "returnUrl": "https://kalyanutsav.com/payment-status?order_id={order_id}"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "orderId": "VB_SUB_1726567890123_KU123456",
    "paymentSessionId": "session_xxxx"
  }
}
```

---

### 4.3 Verify Subscription Payment
- **METHOD:** `POST`
- **LINK:** `/api/user/subscription/verify-payment`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "orderId": "VB_SUB_1726567890123_KU123456"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Payment verified and subscription activated",
  "data": {
    "status": "active"
  }
}
```

---

### 4.4 Get My Active Subscription & Quotas
- **METHOD:** `GET`
- **LINK:** `/api/user/subscription/my-subscription`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "planName": "Gold Plan",
    "status": "active",
    "expiryDate": "2027-01-17T00:00:00.000Z"
  }
}
```

---

### 4.5 Unlock User Contact (Phone / Email)
- **METHOD:** `POST`
- **LINK:** `/api/user/subscription/unlock-contact/:targetUserId`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "phone": "9876543210",
    "email": null
  }
}
```

---

### 4.6 Check Chat Permission
- **METHOD:** `GET`
- **LINK:** `/api/user/subscription/can-chat`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "canChat": true
  }
}
```

---

### 4.7 Get Subscription Purchase History
- **METHOD:** `GET`
- **LINK:** `/api/user/subscription/history`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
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

## 5. User Chat

### 5.1 Get All Conversations
- **METHOD:** `GET`
- **LINK:** `/api/chat/conversations`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Conversations retrieved successfully",
  "data": {
    "conversations": []
  }
}
```

---

### 5.2 Get Chat History with Target User
- **METHOD:** `GET`
- **LINK:** `/api/chat/history/:targetUserId`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None *(optional query params: `page`, `limit`)*
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Chat history retrieved successfully",
  "data": {
    "messages": []
  }
}
```

---

### 5.3 Send Chat Message
- **METHOD:** `POST`
- **LINK:** `/api/chat/send`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "toUserId": "KU654321",
  "message": "Hello, I came across your profile and would love to connect!",
  "messageType": "TEXT"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Message sent successfully",
  "data": {
    "id": 1,
    "message": "Hello, I came across your profile and would love to connect!"
  },
  "quota": {
    "remaining": 4
  }
}
```

---

### 5.4 Mark Messages as Read
- **METHOD:** `POST`
- **LINK:** `/api/chat/mark-read/:targetUserId`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** Optional `{ "messageIds": [1, 2] }`
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "updated": 2
  }
}
```

---

### 5.5 Get Chat Quota & Unread Count
- **METHOD:** `GET`
- **LINK:** `/api/chat/quota` &nbsp;|&nbsp; `/api/chat/unread-count`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Chat quota retrieved successfully",
  "data": {
    "remaining": 5
  }
}
```

---

## 6. User Notifications

### 6.1 Get My Notifications
- **METHOD:** `GET`
- **LINK:** `/api/user/notifications`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "notifications": [],
    "unreadCount": 0
  }
}
```

---

### 6.2 Get Unread Notification Count
- **METHOD:** `GET`
- **LINK:** `/api/user/notifications/unread-count`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "unreadCount": 0
  }
}
```

---

### 6.3 Mark Notification(s) as Read
- **METHOD:** `PATCH`
- **LINK:** `/api/user/notifications/read-all` &nbsp;|&nbsp; `/api/user/notifications/read/:id`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": null
}
```

---

## 7. Vendor Discovery, Ratings & Enquiries (User Side)

### 7.1 Get Nearest / All Vendors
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

### 7.2 Get Single Vendor Details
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

### 7.3 Rate / Review a Vendor
- **METHOD:** `POST`
- **LINK:** `/api/vendor/rate/:vendorId`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "rating": 5,
  "review": "Amazing hall and great service!"
}
```
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "averageRating": 5,
    "totalRatings": 1
  }
}
```

---

### 7.4 Submit Vendor Enquiry
- **METHOD:** `POST`
- **LINK:** `/api/vendor-enquiry/submit`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:**
```json
{
  "vendorId": "VBVEN123456",
  "eventDate": "25-11-2026",
  "fullName": "Rahul Sharma",
  "mobileNumber": "9876543210",
  "message": "Looking for wedding banquet hall for 500 guests."
}
```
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

### 7.5 Get My Sent Vendor Enquiries
- **METHOD:** `GET`
- **LINK:** `/api/vendor-enquiry/user/my-sent-enquiries`
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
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

### 7.6 Submit General Enquiry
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
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    "id": 1
  }
}
```

---

### 7.7 Submit Marriage Loan Enquiry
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
  "message": "Operation successful",
  "data": {
    "loanId": "LON123456",
    "status": "New",
    "aadhaarNumber": "XXXX XXXX 9012"
  }
}
```

---

### 7.8 Get My Loan Enquiries (Synced with Admin Status Updates)
- **METHOD:** `GET`
- **LINK:** `/api/loan/enquiries/my-enquiries` *(or `/api/loan/enquiries/getAll`)*
- **AUTHORIZATION:** **Required** (`Authorization: Bearer <user_jwt_token>`)
- **REQUEST BODY:** None
- **SUCCESS RESPONSE (`200 OK`):**
```json
{
  "success": true,
  "message": "My loan enquiries retrieved successfully.",
  "data": {
    "total": 1,
    "data": [
      {
        "loanId": "LON123456",
        "fullName": "Rajesh Kumar Sharma",
        "phone": "9876543210",
        "selectedBank": "State Bank of India",
        "aadhaarNumber": "XXXX XXXX 9012",
        "status": "Assigned"
      }
    ]
  }
}
```
