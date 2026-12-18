<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\SessionController;
use App\Http\Controllers\BookingController;
use App\Http\Controllers\MedicalRecordController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\WhatsAppController;

/*
|--------------------------------------------------------------------------
| AuraPilates API Routes
|--------------------------------------------------------------------------
|
| Role-based API endpoints for Client, Trainer, and Admin Studio Manager.
|
*/

// Public Health Check
Route::get('/health', function () {
    return response()->json([
        'status' => 'healthy',
        'service' => 'AuraPilates API',
        'version' => '1.0.0',
        'timestamp' => now()->toIso8601String(),
    ]);
});

// Authentication (Public)
Route::prefix('auth')->group(function () {
    Route::post('/send-otp', [AuthController::class, 'sendOtp']);
    Route::post('/verify-otp', [AuthController::class, 'verifyOtp']);
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});

// Authenticated Routes (Protected by JWT)
Route::middleware('auth:api')->group(function () {

    // Current User Profile & Invalidation
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    // Sessions (Pilates Classes & Schedule)
    Route::get('/sessions', [SessionController::class, 'index']);
    Route::get('/sessions/{id}', [SessionController::class, 'show']);
    Route::middleware('role:admin')->group(function () {
        Route::post('/sessions', [SessionController::class, 'store']);
        Route::put('/sessions/{id}', [SessionController::class, 'update']);
        Route::delete('/sessions/{id}', [SessionController::class, 'destroy']);
    });

    // Bookings & One-Click Rescheduling
    Route::get('/bookings', [BookingController::class, 'index']);
    Route::post('/bookings', [BookingController::class, 'store']);
    Route::put('/bookings/{id}/reschedule', [BookingController::class, 'reschedule']);
    Route::delete('/bookings/{id}', [BookingController::class, 'cancel']);
    Route::get('/bookings/session/{sessionId}', [BookingController::class, 'sessionAttendees']);
    Route::middleware('role:trainer,admin')->group(function () {
        Route::put('/bookings/{id}/attendance', [BookingController::class, 'updateAttendance']);
    });

    // Medical Records & Spine Profiles
    Route::get('/medical-records/{userId?}', [MedicalRecordController::class, 'show']);
    Route::post('/medical-records', [MedicalRecordController::class, 'storeOrUpdate']);

    // Studio Packages & Payments (Zero access for trainers)
    Route::get('/packages', [PaymentController::class, 'packages']);
    Route::middleware('role:client,admin')->group(function () {
        Route::get('/payments', [PaymentController::class, 'index']);
        Route::post('/payments/create-order', [PaymentController::class, 'createOrder']);
        Route::post('/payments/verify', [PaymentController::class, 'verifyPayment']);
    });

    // Special Events & Sound Bath Workshops
    Route::get('/events', [EventController::class, 'index']);
    Route::post('/events/{id}/rsvp', [EventController::class, 'rsvp']);
    Route::middleware('role:admin')->group(function () {
        Route::post('/events', [EventController::class, 'store']);
        Route::put('/events/{id}', [EventController::class, 'update']);
        Route::delete('/events/{id}', [EventController::class, 'destroy']);
    });

    // Master User Directory & Trainers List
    Route::get('/users/trainers', [UserController::class, 'trainers']);
    Route::middleware('role:admin')->group(function () {
        Route::get('/admin/overview', [UserController::class, 'overview']);
        Route::get('/users', [UserController::class, 'index']);
        Route::get('/users/{id}', [UserController::class, 'show']);
        Route::put('/users/{id}', [UserController::class, 'update']);
    });

    // WhatsApp Cloud API Center (Admin only)
    Route::middleware('role:admin')->group(function () {
        Route::post('/whatsapp/send', [WhatsAppController::class, 'send']);
        Route::post('/whatsapp/send-all', [WhatsAppController::class, 'sendAll']);
        Route::post('/whatsapp/send-daily-reminders', [WhatsAppController::class, 'sendDailyReminders']);
        Route::get('/whatsapp/logs', [WhatsAppController::class, 'logs']);
    });
});
