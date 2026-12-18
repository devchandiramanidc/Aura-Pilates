<?php

namespace App\Http\Controllers;

use App\Services\EmailService;
use App\Services\FirestoreService;
use App\Services\WhatsAppService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller as BaseController;
use Illuminate\Support\Facades\Validator;

/**
 * AuraPilates Booking Controller
 *
 * Handles client reservations, capacity enforcement (max 6 on Reformer),
 * one-click rescheduling, and session attendee manifests for trainers.
 */
class BookingController extends BaseController
{
    protected FirestoreService $firestore;
    protected WhatsAppService $whatsapp;
    protected EmailService $email;

    public function __construct(FirestoreService $firestore, WhatsAppService $whatsapp, EmailService $email)
    {
        $this->firestore = $firestore;
        $this->whatsapp = $whatsapp;
        $this->email = $email;
    }

    /**
     * Get bookings list based on role.
     */
    public function index(Request $request): JsonResponse
    {
        $user = auth()->user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $allBookings = $this->firestore->getCollection('bookings');

        if ($user->role === 'client') {
            $filtered = array_values(array_filter($allBookings, fn($b) => ($b['user_id'] ?? '') === $user->id));
        } elseif ($user->role === 'trainer') {
            if ($request->query('scope') === 'studio') {
                $filtered = $allBookings;
            } else {
                // Find trainer's session IDs
                $trainerSessions = $this->firestore->query('sessions', [
                    ['trainer_id', '=', $user->id],
                ]);
                $sessionIds = array_column($trainerSessions, 'id');
                $filtered = array_values(array_filter($allBookings, fn($b) => in_array($b['session_id'] ?? '', $sessionIds, true)));
            }
        } else {
            // Admin sees all
            $filtered = $allBookings;
        }

        // Decorate bookings with session & medical metadata
        $decorated = $this->decorateBookings($filtered, $user->role !== 'client');

        return response()->json([
            'success' => true,
            'bookings' => $decorated,
        ]);
    }

    /**
     * Book a Pilates session.
     */
    public function store(Request $request): JsonResponse
    {
        $user = auth()->user();

        $validator = Validator::make($request->all(), [
            'session_id' => ['required', 'string'],
            'date'       => ['nullable', 'string'],
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        $sessionId = $request->input('session_id');
        $session = $this->firestore->getDocument('sessions', $sessionId);

        if (!$session) {
            return response()->json(['success' => false, 'message' => 'Pilates session not found'], 404);
        }

        $capacity = (int) ($session['capacity'] ?? 6);
        $bookedCount = (int) ($session['booked_count'] ?? 0);

        if ($bookedCount >= $capacity) {
            return response()->json([
                'success' => false,
                'message' => 'Class is currently full (maximum ' . $capacity . ' reformers/apparatus available). Please choose another slot.',
            ], 400);
        }

        // Check if user already booked this session
        $existing = $this->firestore->query('bookings', [
            ['session_id', '=', $sessionId],
            ['user_id', '=', $user->id],
            ['status', '=', 'confirmed'],
        ]);

        if (!empty($existing)) {
            return response()->json([
                'success' => false,
                'message' => 'You are already registered for this class.',
            ], 400);
        }

        $date = $request->input('date') ?: now()->addDay()->format('Y-m-d');

        // Create booking document
        $booking = $this->firestore->createDocument('bookings', [
            'session_id'   => $sessionId,
            'user_id'      => $user->id,
            'user_name'    => $user->name,
            'user_phone'   => $user->phone,
            'session_title'=> $session['title'] ?? 'Pilates Class',
            'apparatus'    => $session['apparatus'] ?? 'reformer',
            'start_time'   => $session['start_time'] ?? '',
            'trainer_name' => $session['trainer_name'] ?? 'Instructor',
            'date'         => $date,
            'status'       => 'confirmed',
            'created_at'   => now()->toIso8601String(),
        ]);

        // Increment session booked count
        $this->firestore->updateDocument('sessions', $sessionId, [
            'booked_count' => $bookedCount + 1,
        ]);

        // Decrement user credit if > 0
        $currentCredits = (int) ($user->credits ?? 0);
        if ($currentCredits > 0) {
            $this->firestore->updateDocument('users', $user->id, [
                'credits' => max(0, $currentCredits - 1),
            ]);
        }

        // Send WhatsApp + Email confirmation
        $reminderParams = [
            $user->name,
            $session['title'],
            $date . ' at ' . ($session['start_time'] ?? ''),
            $session['trainer_name'] ?? 'Instructor',
        ];
        if (!empty($user->phone)) {
            $this->whatsapp->sendTemplate($user->phone, 'pilates_schedule_reminder', $reminderParams);
        }
        if (!empty($user->email)) {
            $this->email->sendTemplate($user->email, 'pilates_schedule_reminder', $reminderParams);
        }

        return response()->json([
            'success' => true,
            'message' => 'Class booked successfully! See you on the Reformer.',
            'booking' => $booking,
        ], 201);
    }

    /**
     * One-click Reschedule booking to another available slot.
     */
    public function reschedule(Request $request, string $id): JsonResponse
    {
        $user = auth()->user();

        $validator = Validator::make($request->all(), [
            'new_session_id' => ['required', 'string'],
            'new_date'       => ['nullable', 'string'],
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        $booking = $this->firestore->getDocument('bookings', $id);
        if (!$booking) {
            return response()->json(['success' => false, 'message' => 'Booking not found'], 404);
        }

        // Only owner or admin can reschedule
        if ($user->role === 'client' && ($booking['user_id'] ?? '') !== $user->id) {
            return response()->json(['success' => false, 'message' => 'Unauthorized to reschedule this booking'], 403);
        }

        $newSessionId = $request->input('new_session_id');
        $newSession = $this->firestore->getDocument('sessions', $newSessionId);

        if (!$newSession) {
            return response()->json(['success' => false, 'message' => 'Target session slot not found'], 404);
        }

        $capacity = (int) ($newSession['capacity'] ?? 6);
        $bookedCount = (int) ($newSession['booked_count'] ?? 0);

        if ($bookedCount >= $capacity) {
            return response()->json([
                'success' => false,
                'message' => 'Target session slot is fully booked. Please select another slot.',
            ], 400);
        }

        $oldSessionId = $booking['session_id'];

        // Decrement old session capacity
        if ($oldSessionId && $oldSession = $this->firestore->getDocument('sessions', $oldSessionId)) {
            $this->firestore->updateDocument('sessions', $oldSessionId, [
                'booked_count' => max(0, (int)($oldSession['booked_count'] ?? 1) - 1),
            ]);
        }

        // Increment new session capacity
        $this->firestore->updateDocument('sessions', $newSessionId, [
            'booked_count' => $bookedCount + 1,
        ]);

        $newDate = $request->input('new_date') ?: ($booking['date'] ?? now()->addDays(2)->format('Y-m-d'));

        // Update booking document
        $updated = $this->firestore->updateDocument('bookings', $id, [
            'session_id'    => $newSessionId,
            'session_title' => $newSession['title'],
            'apparatus'     => $newSession['apparatus'] ?? 'reformer',
            'start_time'    => $newSession['start_time'] ?? '',
            'trainer_name'  => $newSession['trainer_name'] ?? 'Instructor',
            'date'          => $newDate,
            'status'        => 'rescheduled',
            'rescheduled_at'=> now()->toIso8601String(),
        ]);

        // WhatsApp + Email update notification
        $rescheduleParams = [
            $booking['user_name'] ?? $user->name,
            $newSession['title'],
            $newDate . ' at ' . ($newSession['start_time'] ?? ''),
            $newSession['trainer_name'] ?? 'Instructor',
        ];
        $targetPhone = $booking['user_phone'] ?? $user->phone;
        if ($targetPhone) {
            $this->whatsapp->sendTemplate($targetPhone, 'pilates_schedule_reminder', $rescheduleParams);
        }
        $bookingOwner = !empty($booking['user_id']) ? $this->firestore->getDocument('users', $booking['user_id']) : null;
        $targetEmail = $bookingOwner['email'] ?? $user->email;
        if (!empty($targetEmail)) {
            $this->email->sendTemplate($targetEmail, 'pilates_schedule_reminder', $rescheduleParams);
        }

        return response()->json([
            'success' => true,
            'message' => 'Class successfully rescheduled! WhatsApp confirmation dispatched.',
            'booking' => $updated,
        ]);
    }

    /**
     * Cancel booking.
     */
    public function cancel(string $id): JsonResponse
    {
        $user = auth()->user();
        $booking = $this->firestore->getDocument('bookings', $id);

        if (!$booking) {
            return response()->json(['success' => false, 'message' => 'Booking not found'], 404);
        }

        if ($user->role === 'client' && ($booking['user_id'] ?? '') !== $user->id) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        // Free up capacity
        $sessionId = $booking['session_id'] ?? null;
        if ($sessionId && $session = $this->firestore->getDocument('sessions', $sessionId)) {
            $this->firestore->updateDocument('sessions', $sessionId, [
                'booked_count' => max(0, (int)($session['booked_count'] ?? 1) - 1),
            ]);
        }

        // Refund credit to user
        $clientId = $booking['user_id'] ?? null;
        if ($clientId && $client = $this->firestore->getDocument('users', $clientId)) {
            $this->firestore->updateDocument('users', $clientId, [
                'credits' => ((int)($client['credits'] ?? 0)) + 1,
            ]);
        }

        $this->firestore->updateDocument('bookings', $id, [
            'status' => 'cancelled',
            'cancelled_at' => now()->toIso8601String(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Booking cancelled and 1 session credit refunded.',
        ]);
    }

    /**
     * Get attendee manifest for a specific class (Trainers & Admins).
     */
    public function sessionAttendees(string $sessionId): JsonResponse
    {
        $bookings = $this->firestore->query('bookings', [
            ['session_id', '=', $sessionId],
            ['status', '!=', 'cancelled'],
        ]);

        $usersMap = $this->firestore->getCollectionMap('users');
        $medicalMap = $this->firestore->getCollectionMap('medical_records');

        $attendees = [];
        foreach ($bookings as $b) {
            $userId = $b['user_id'] ?? null;
            $userProfile = $userId ? ($usersMap[$userId] ?? null) : null;
            $medical = $userId ? ($medicalMap[$userId] ?? null) : null;

            $hasAlert = $this->hasMedicalAlert($medical);

            $attendees[] = [
                'booking_id'        => $b['id'],
                'user_id'           => $userId,
                'name'              => $userProfile['name'] ?? $b['user_name'] ?? 'Guest Member',
                'phone'             => $userProfile['phone'] ?? $b['user_phone'] ?? 'N/A',
                'status'            => $b['status'] ?? 'confirmed',
                'attendance_status' => $b['attendance_status'] ?? 'pending',
                'trainer_notes'     => $b['trainer_notes'] ?? '',
                'has_medical_alert' => $hasAlert,
                'medical_summary'   => $medical ? [
                    'injuries'          => $medical['injuries'] ?? 'None',
                    'spinal_conditions' => $medical['spinal_conditions'] ?? 'None',
                    'surgeries'         => $medical['surgeries'] ?? 'None',
                    'pregnancy_status'  => $medical['pregnancy_status'] ?? 'Not applicable',
                    'flexibility_notes' => $medical['flexibility_notes'] ?? '',
                    'emergency_contact' => $medical['emergency_contact'] ?? null,
                ] : null,
            ];
        }

        return response()->json([
            'success' => true,
            'session_id' => $sessionId,
            'total_attendees' => count($attendees),
            'attendees' => $attendees,
        ]);
    }

    /**
     * Mark attendee check-in status and apparatus spring cue notes (Trainers & Admins).
     */
    public function updateAttendance(Request $request, string $id): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'attendance_status' => ['nullable', 'in:pending,attended,no_show'],
            'trainer_notes'     => ['nullable', 'string', 'max:500'],
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        $booking = $this->firestore->getDocument('bookings', $id);
        if (!$booking) {
            return response()->json(['success' => false, 'message' => 'Booking not found'], 404);
        }

        $updateData = [];
        if ($request->has('attendance_status')) {
            $updateData['attendance_status'] = $request->input('attendance_status');
        }
        if ($request->has('trainer_notes')) {
            $updateData['trainer_notes'] = $request->input('trainer_notes') ?? '';
        }
        $updateData['attendance_updated_at'] = now()->toIso8601String();

        $updated = $this->firestore->updateDocument('bookings', $id, $updateData);

        return response()->json([
            'success' => true,
            'message' => 'Attendance and session cues updated.',
            'booking' => $updated,
        ]);
    }

    /**
     * Decorate bookings with session and optional medical alert information.
     */
    protected function decorateBookings(array $bookings, bool $includeMedicalAlerts = false): array
    {
        $sessions = $this->firestore->getCollection('sessions');
        $sessionMap = [];
        foreach ($sessions as $s) {
            $sessionMap[$s['id']] = $s;
        }

        $medicalMap = [];
        if ($includeMedicalAlerts) {
            $records = $this->firestore->getCollection('medical_records');
            foreach ($records as $rec) {
                $uid = $rec['user_id'] ?? $rec['id'] ?? '';
                if ($uid) {
                    $medicalMap[$uid] = $rec;
                }
            }
        }

        foreach ($bookings as &$b) {
            $sid = $b['session_id'] ?? '';
            if (isset($sessionMap[$sid])) {
                $b['session_title'] = $b['session_title'] ?? $sessionMap[$sid]['title'];
                $b['trainer_name']  = $b['trainer_name'] ?? $sessionMap[$sid]['trainer_name'];
                $b['apparatus']     = $b['apparatus'] ?? $sessionMap[$sid]['apparatus'];
                $b['start_time']    = $b['start_time'] ?? $sessionMap[$sid]['start_time'];
                $b['end_time']      = $sessionMap[$sid]['end_time'] ?? '';
            }
            $b['attendance_status'] = $b['attendance_status'] ?? 'pending';
            $b['trainer_notes'] = $b['trainer_notes'] ?? '';

            if ($includeMedicalAlerts) {
                $uid = $b['user_id'] ?? '';
                $med = $medicalMap[$uid] ?? null;
                $b['has_medical_alert'] = $this->hasMedicalAlert($med);
            }
        }

        return $bookings;
    }

    /**
     * Determine whether a medical record contains active safety flags.
     */
    protected function hasMedicalAlert(?array $medical): bool
    {
        if (!$medical) return false;
        $ignore = ['', 'none', 'none reported.', 'no spinal concerns', 'not applicable', 'n/a'];

        $fields = [
            strtolower(trim($medical['injuries'] ?? '')),
            strtolower(trim($medical['spinal_conditions'] ?? '')),
            strtolower(trim($medical['surgeries'] ?? '')),
        ];

        foreach ($fields as $val) {
            if (!in_array($val, $ignore, true)) {
                return true;
            }
        }

        $preg = strtolower(trim($medical['pregnancy_status'] ?? ''));
        return $preg !== '' && $preg !== 'not applicable';
    }
}
