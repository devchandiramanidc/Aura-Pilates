# AuraPilates Backend (Laravel 11 API)

Production-ready API-only Laravel 11 backend for **AuraPilates** studio management.

## Features
- **Firestore NoSQL Integration** via `kreait/laravel-firebase`
- **Dual Authentication via JWT** (`tymon/jwt-auth`):
  - Phone number + 6-digit OTP (with Sandbox bypass OTP `778899`)
  - Email + Password
- **Meta WhatsApp Cloud API (v21.0)**:
  - Template notifications (`pilates_schedule_reminder`, `pilates_payment_due`, `pilates_announcement`)
  - Fallback local simulation logging for development without active credentials
- **Razorpay Orders & Webhook Signature Verification**
- **Automated Daily Reminder Command**: `php artisan pilates:send-reminders`
- **Realistic 45-User Database Seeder** (`php artisan db:seed`)
- **Strict Role-Based Access Control**:
  - `client`: Bookings, one-click reschedule, payment checkout, medical history
  - `trainer`: Assigned classes timetable, apparatus rosters, read-only medical sheets (ZERO billing/payment access)
  - `admin`: Master member directory (45 users), scheduler grid, WhatsApp broadcast center

## Environment Configuration
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Ensure the following variables are set:
```env
APP_NAME=AuraPilates
APP_ENV=local
APP_KEY=base64:...
APP_DEBUG=true
APP_URL=http://localhost:8000

# Firebase
FIREBASE_CREDENTIALS=firebase-credentials.json
FIREBASE_PROJECT_ID=your-project-id

# JWT Auth
JWT_SECRET=your-jwt-secret-key
JWT_TTL=1440

# Razorpay (Test Mode)
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx

# Meta WhatsApp Cloud API
WHATSAPP_TOKEN=your-meta-whatsapp-token
WHATSAPP_PHONE_NUMBER_ID=your-phone-number-id

# CORS
CORS_ALLOWED_ORIGINS=http://localhost:5173,https://aurapilates.vercel.app
```

## Setup & Execution
1. Install dependencies:
   ```bash
   composer install
   ```
2. Generate application key & JWT secret:
   ```bash
   php artisan key:generate
   php artisan jwt:secret
   ```
3. Populate database with 45 realistic members, schedules, and medical profiles:
   ```bash
   php artisan db:seed
   ```
4. Start local development server:
   ```bash
   php artisan serve --port=8000
   ```
5. Trigger automated WhatsApp reminders:
   ```bash
   php artisan pilates:send-reminders
   ```
