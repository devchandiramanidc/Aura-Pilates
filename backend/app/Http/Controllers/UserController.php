<?php

namespace App\Http\Controllers;

use App\Services\FirestoreService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller as BaseController;

/**
 * AuraPilates Master User Directory Controller
 *
 * Provides Studio Managers with master member oversight, fee status checks,
 * batch management, and medical indicators.
 */
class UserController extends BaseController
{
    protected FirestoreService $firestore;

    public function __construct(FirestoreService $firestore)
    {
        $this->firestore = $firestore;
    }

    /**
     * Master User Directory with filtering and search.
     * Admin only.
     */
    public function index(Request $request): JsonResponse
    {
        $users = $this->firestore->getCollection('users');

        // Enhance with medical alert indicator if not already cached
        foreach ($users as &$u) {
            unset($u['password']); // Never expose password hashes
            $u['fee_status'] = $u['fee_status'] ?? (($u['credits'] ?? 0) > 0 ? 'paid' : 'due');
            $u['batch'] = $u['batch'] ?? 'Morning Reformer';
            $u['credits'] = (int) ($u['credits'] ?? 0);
            $u['has_medical_alert'] = (bool) ($u['has_medical_alert'] ?? false);
        }

        // Apply filters
        $roleFilter = $request->query('role');
        if ($roleFilter && $roleFilter !== 'all') {
            $users = array_values(array_filter($users, fn($u) => ($u['role'] ?? '') === $roleFilter));
        }

        $feeFilter = $request->query('fee_status');
        if ($feeFilter && $feeFilter !== 'all') {
            $users = array_values(array_filter($users, fn($u) => ($u['fee_status'] ?? '') === $feeFilter));
        }

        $batchFilter = $request->query('batch');
        if ($batchFilter && $batchFilter !== 'all') {
            $users = array_values(array_filter($users, fn($u) => ($u['batch'] ?? '') === $batchFilter));
        }

        $search = strtolower(trim($request->query('search', '')));
        if (!empty($search)) {
            $users = array_values(array_filter($users, function ($u) use ($search) {
                return str_contains(strtolower($u['name'] ?? ''), $search)
                    || str_contains(strtolower($u['phone'] ?? ''), $search)
                    || str_contains(strtolower($u['email'] ?? ''), $search);
            }));
        }

        return response()->json([
            'success'     => true,
            'total_count' => count($users),
            'users'       => $users,
        ]);
    }

    /**
     * Get list of studio trainers for scheduling assignments.
     */
    public function trainers(): JsonResponse
    {
        $trainers = $this->firestore->query('users', [
            ['role', '=', 'trainer'],
        ]);

        $formatted = array_map(function ($t) {
            return [
                'id'         => $t['id'],
                'name'       => $t['name'] ?? 'Trainer',
                'phone'      => $t['phone'] ?? '',
                'specialty'  => $t['specialty'] ?? 'Reformer & Core Mechanics',
                'bio'        => $t['bio'] ?? 'Certified Pilates Specialist',
            ];
        }, $trainers);

        return response()->json([
            'success'  => true,
            'trainers' => $formatted,
        ]);
    }

    /**
     * Show single user profile.
     */
    public function show(string $id): JsonResponse
    {
        $currentUser = auth()->user();
        if ($currentUser->role !== 'admin' && $currentUser->id !== $id) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $user = $this->firestore->getDocument('users', $id);
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'User not found'], 404);
        }

        unset($user['password']);

        // Attach medical profile summary
        $medical = $this->firestore->getDocument('medical_records', $id);
        $user['medical_record'] = $medical;

        return response()->json([
            'success' => true,
            'user'    => $user,
        ]);
    }

    /**
     * Update user details (batch, fee status, credits, assigned trainer). Admin only.
     */
    public function update(Request $request, string $id): JsonResponse
    {
        $user = $this->firestore->getDocument('users', $id);
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'User not found'], 404);
        }

        $fields = $request->only([
            'name', 'phone', 'batch', 'fee_status', 'credits', 'role', 'assigned_trainer_id', 'has_medical_alert'
        ]);

        if (isset($fields['credits'])) {
            $fields['credits'] = (int) $fields['credits'];
        }

        $updated = $this->firestore->updateDocument('users', $id, $fields);
        unset($updated['password']);

        return response()->json([
            'success' => true,
            'message' => 'Member details updated successfully',
            'user'    => $updated,
        ]);
    }

    /**
     * Studio Manager KPI Overview & Analytics.
     * Admin only.
     */
    public function overview(): JsonResponse
    {
        $users = $this->firestore->getCollection('users');
        $sessions = $this->firestore->getCollection('sessions');
        $bookings = $this->firestore->getCollection('bookings');
        $payments = $this->firestore->getCollection('payments');
        $events = $this->firestore->getCollection('events');
        $medicalRecords = $this->firestore->getCollection('medical_records');

        $clients = array_filter($users, fn($u) => ($u['role'] ?? '') === 'client');
        $trainers = array_filter($users, fn($u) => ($u['role'] ?? '') === 'trainer');
        $paidClients = array_filter($clients, fn($u) => ($u['fee_status'] ?? (($u['credits'] ?? 0) > 0 ? 'paid' : 'due')) === 'paid');
        $dueClients = count($clients) - count($paidClients);

        $totalRevenue = 0;
        foreach ($payments as $p) {
            if (($p['status'] ?? '') === 'paid') {
                $totalRevenue += (int) ($p['amount'] ?? 0);
            }
        }

        $totalCapacity = 0;
        $totalBooked = 0;
        $apparatusCounts = ['reformer' => 0, 'cadillac' => 0, 'mat' => 0];
        foreach ($sessions as $s) {
            $totalCapacity += (int) ($s['capacity'] ?? 6);
            $totalBooked += (int) ($s['booked_count'] ?? 0);
            $app = strtolower($s['apparatus'] ?? 'reformer');
            if (isset($apparatusCounts[$app])) {
                $apparatusCounts[$app]++;
            }
        }

        $utilization = $totalCapacity > 0 ? round(($totalBooked / $totalCapacity) * 100) : 0;

        $activeBookings = array_filter($bookings, fn($b) => ($b['status'] ?? '') !== 'cancelled');
        $todayStr = now()->format('Y-m-d');
        $todayBookings = array_filter($activeBookings, fn($b) => ($b['date'] ?? '') === $todayStr);

        $medicalAlertCount = 0;
        foreach ($users as $u) {
            if (!empty($u['has_medical_alert'])) {
                $medicalAlertCount++;
            }
        }

        return response()->json([
            'success' => true,
            'metrics' => [
                'total_users'          => count($users),
                'total_clients'        => count($clients),
                'total_trainers'       => count($trainers),
                'paid_clients'         => count($paidClients),
                'due_clients'          => $dueClients,
                'total_revenue'        => $totalRevenue,
                'total_sessions'       => count($sessions),
                'capacity_utilization' => $utilization,
                'total_booked_spots'   => $totalBooked,
                'total_capacity_spots' => $totalCapacity,
                'active_bookings'      => count($activeBookings),
                'today_bookings'       => count($todayBookings),
                'medical_alerts'       => max($medicalAlertCount, count($medicalRecords) > 0 ? $medicalAlertCount : 0),
                'upcoming_events'      => count($events),
                'apparatus_breakdown'  => $apparatusCounts,
            ],
        ]);
    }
}
