# AuraPilates — Production-Ready Pilates Studio Management Platform

AuraPilates is an enterprise Pilates studio management platform tailored for boutique apparatus studios (Balanced Body Reformers, Cadillac Trapeze, and Mat Core). Built with **Laravel 11 API**, **Firebase Firestore NoSQL**, **React 18 SPA (Vite + Tailwind CSS)**, **Meta WhatsApp Cloud API (v21.0)**, and **Razorpay Sandbox Integration**.

---

## 🏗 Architecture Overview

```
Aura Pilates/
├── backend/                  # Laravel 11 API-only mode
│   ├── app/
│   │   ├── Console/Commands/ # SendDailyReminders artisan command
│   │   ├── Http/Controllers/ # Auth, Session, Booking, Medical, Payment, Event, User, WhatsApp
│   │   ├── Http/Middleware/  # RoleMiddleware (Strict RBAC)
│   │   ├── Models/           # User (Firestore + JWTSubject)
│   │   ├── Providers/        # AppServiceProvider (Firestore User Provider)
│   │   └── Services/         # FirestoreService, AuthService, WhatsAppService, RazorpayService
│   ├── bootstrap/app.php     # Laravel 11 bootstrap & route configuration
│   ├── config/               # firebase, jwt, razorpay, services, cors
│   ├── database/seeders/     # DatabaseSeeder (Pre-seeds 45 realistic members)
│   ├── routes/api.php        # Grouped API routes with JWT & Role verification
│   └── composer.json
│
└── frontend/                 # React 18 SPA (Vite + Tailwind CSS)
    ├── src/
    │   ├── api/axios.js      # Global Axios interceptor with JWT injection & 401 redirect
    │   ├── components/
    │   │   ├── auth/         # PhoneOtpForm (Sandbox 778899), EmailLoginForm
    │   │   ├── client/       # MySchedule, PackagesPayment, SpecialEvents, MedicalProfile
    │   │   ├── trainer/      # Timetable (Daily/Weekly), ClientMedicalSheet
    │   │   └── admin/        # UserDirectory (45 members), ClassScheduler, WhatsAppCenter
    │   ├── layouts/          # Role-based responsive navigation layouts
    │   ├── pages/            # LoginPage, ClientDashboard, TrainerDashboard, AdminDashboard
    │   └── utils/            # Razorpay checkout loader & formatting helpers
    ├── vercel.json           # Zero-config SPA rewrite for Vercel
    └── package.json
```

---

## 👥 Core User Roles & Access Control

| Role | Access & Features | Restrictions |
|---|---|---|
| **Client** | • Book Reformer classes (max 6 capacity)<br>• One-click mobile reschedule to open week slots<br>• Razorpay demo checkout (Single ₹850, 10-Pack ₹7,500, Unlimited ₹12,000)<br>• Medical intake profile (L4-L5 herniation, scoliosis, surgeries, emergency contact) | Cannot view other members' bookings or studio management tools |
| **Trainer** | • Daily & Weekly timetable with apparatus badge (Reformer/Cadillac/Mat)<br>• Attendee manifests with instant spine & injury alerts<br>• Read-only access to client medical sheets for injury prevention | **ZERO access** to studio revenue, billing ledger, or member pricing |
| **Admin** | • Master User Directory with 45 pre-seeded profiles (fee status, batch, spine alerts)<br>• Visual Class Scheduler grid with capacity balancing<br>• Direct WhatsApp Notification Center (Meta Graph API v21.0)<br>• Daily automated reminders command | Full studio oversight |

---

## ⚡ Quick Start Guide

### 1. Backend Setup (Laravel 11)
```bash
cd backend

# 1. Install PHP dependencies
composer install

# 2. Copy environment template
cp .env.example .env

# 3. Generate application key & JWT secret
php artisan key:generate
php artisan jwt:secret

# 4. Seed database with 45 realistic members, schedules, and medical sheets
php artisan db:seed

# 5. Start API server
php artisan serve --port=8000
```

### 2. Frontend Setup (React 18 + Vite)
```bash
cd frontend

# 1. Install Node dependencies
npm install

# 2. Copy environment template
cp .env.example .env

# 3. Start development server
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🔑 Demo Login Credentials

### 1. Phone OTP Login (with Sandbox Bypass)
- **Mobile Number:** `+91 98000 00003` (or any valid mobile)
- **Sandbox Bypass OTP:** `778899` (Always succeeds without external SMS gateway)

### 2. Email + Password Quick Logins
- **Admin Studio Manager:** `admin@aurapilates.com` / `admin123`
- **Certified Trainer:** `trainer@aurapilates.com` / `trainer123`
- **Pilates Client:** `client@aurapilates.com` / `client123`

---

## 📱 Meta WhatsApp Cloud API Specification

- **Endpoint:** `https://graph.facebook.com/v21.0/{PHONE_NUMBER_ID}/messages`
- **Authorization:** `Bearer {WHATSAPP_TOKEN}`
- **Approved Meta Templates:**
  1. `pilates_schedule_reminder`: Dispatched for upcoming booked apparatus slots.
  2. `pilates_payment_due`: Triggered for renewal alerts and payment receipts.
  3. `pilates_announcement`: Broadcast to all 45 studio members for specialty workshops.
- **Local Fallback:** If `WHATSAPP_TOKEN` is unset or contains placeholders, the service falls back automatically to local simulation logging (`storage/logs/whatsapp.log` & Firestore `whatsapp_logs`), outputting simulated WAMID identifiers.

### Automated Daily Reminders Artisan Command
Run this command or schedule it in cron:
```bash
php artisan pilates:send-reminders
```
Queries today's confirmed bookings and dispatches WhatsApp alerts to both the client and assigned instructor.

---

## 💳 Razorpay Demo Payments Integration

- **Single Session:** ₹850 (1 credit)
- **10-Class Reformer Pack:** ₹7,500 (10 credits) — *Most Popular*
- **Unlimited Monthly:** ₹12,000 (999 credits)
- Supports Razorpay test keys (`rzp_test_...`) and automatically provisions session credits and updates fee status to `paid` upon HMAC signature verification.

---

## 🚀 Production Deployment (Vercel)

The frontend is pre-configured with `frontend/vercel.json`:
```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

1. Push this repository to GitHub.
2. In Vercel, set root directory to `frontend`.
3. Add environment variable:
   - `VITE_API_URL`: Your deployed Laravel API URL (e.g. `https://api.aurapilates.com/api`)
   - `VITE_RAZORPAY_KEY_ID`: Your Razorpay Key ID
4. Click **Deploy**. Vercel will handle SPA routing rewrites automatically.
