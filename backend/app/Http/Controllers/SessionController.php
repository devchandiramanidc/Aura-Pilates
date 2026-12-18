<?php

namespace App\Http\Controllers;

use App\Services\FirestoreService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller as BaseController;
use Illuminate\Support\Facades\Validator;

/**
 * AuraPilates Session Controller
 *
 * Manages morning/evening Pilates batches, equipment capacities (Reformer max 6),
 * and trainer assignments.
 */
class SessionController extends BaseController
{
    protected FirestoreService $firestore;

    public function __construct(FirestoreService $firestore)
    {
        $this->firestore = $firestore;
    }

    /**
     * Get list of sessions.
     * Trainers can view their own or all; clients view active slots; admin views all.
     */
    public function index(Request $request): JsonResponse
    {
        $user = auth()->user();
        $sessions = $this->firestore->getCollection('sessions');

        // Fetch all trainers to enrich session with trainer name
        $trainers = $this->firestore->query('users', [
            ['role', '=', 'trainer'],
        ]);
        $trainerMap = [];
        foreach ($trainers as $trainer) {
            $trainerMap[$trainer['id']] = $trainer['name'] ?? 'Instructor';
        }

        // Decorate sessions
        foreach ($sessions as &$session) {
            $session['trainer_name'] = $trainerMap[$session['trainer_id'] ?? ''] ?? 'Senior Instructor';
            $session['booked_count'] = (int) ($session['booked_count'] ?? 0);
            $session['capacity'] = (int) ($session['capacity'] ?? 6);
            $session['spots_left'] = max(0, $session['capacity'] - $session['booked_count']);
        }

        // If trainer filter requested or trainer querying own schedule
        if ($request->query('trainer_id')) {
            $trainerId = $request->query('trainer_id');
            $sessions = array_values(array_filter($sessions, fn($s) => ($s['trainer_id'] ?? '') === $trainerId));
        } elseif ($user && $user->role === 'trainer' && $request->query('my_sessions')) {
            $sessions = array_values(array_filter($sessions, fn($s) => ($s['trainer_id'] ?? '') === $user->id));
        }

        return response()->json([
            'success' => true,
            'sessions' => $sessions,
        ]);
    }

    /**
     * Create a new Pilates session slot. (Admin only)
     */
    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'title'       => ['required', 'string', 'max:150'],
            'trainer_id'  => ['required', 'string'],
            'start_time'  => ['required', 'string'],
            'end_time'    => ['required', 'string'],
            'apparatus'   => ['required', 'in:reformer,cadillac,mat'],
            'capacity'    => ['nullable', 'integer', 'min:1', 'max:20'],
            'day_of_week' => ['nullable', 'string'],
            'level'       => ['nullable', 'string', 'in:all_levels,beginner,intermediate,advanced'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors' => $validator->errors(),
            ], 422);
        }

        $apparatus = $request->input('apparatus');
        // Default reformer capacity to 6 per Pilates studio safety protocol
        $defaultCapacity = ($apparatus === 'reformer') ? 6 : 10;
        $capacity = (int) $request->input('capacity', $defaultCapacity);

        // Fetch trainer details
        $trainer = $this->firestore->getDocument('users', $request->input('trainer_id'));
        $trainerName = $trainer['name'] ?? 'Instructor';

        $sessionData = [
            'title'        => $request->input('title'),
            'trainer_id'   => $request->input('trainer_id'),
            'trainer_name' => $trainerName,
            'start_time'   => $request->input('start_time'),
            'end_time'     => $request->input('end_time'),
            'apparatus'    => $apparatus,
            'capacity'     => $capacity,
            'booked_count' => 0,
            'day_of_week'  => $request->input('day_of_week', 'Monday'),
            'level'        => $request->input('level', 'all_levels'),
            'created_at'   => now()->toIso8601String(),
        ];

        $created = $this->firestore->createDocument('sessions', $sessionData);

        return response()->json([
            'success' => true,
            'message' => 'Pilates class created successfully',
            'session' => $created,
        ], 201);
    }

    /**
     * Get single session details.
     */
    public function show(string $id): JsonResponse
    {
        $session = $this->firestore->getDocument('sessions', $id);
        if (!$session) {
            return response()->json(['success' => false, 'message' => 'Session not found'], 404);
        }

        return response()->json(['success' => true, 'session' => $session]);
    }

    /**
     * Update an existing session. (Admin only)
     */
    public function update(Request $request, string $id): JsonResponse
    {
        $session = $this->firestore->getDocument('sessions', $id);
        if (!$session) {
            return response()->json(['success' => false, 'message' => 'Session not found'], 404);
        }

        $fields = $request->only([
            'title', 'trainer_id', 'start_time', 'end_time', 'apparatus', 'capacity', 'day_of_week', 'level'
        ]);

        if (isset($fields['trainer_id'])) {
            $trainer = $this->firestore->getDocument('users', $fields['trainer_id']);
            if ($trainer) {
                $fields['trainer_name'] = $trainer['name'] ?? 'Instructor';
            }
        }

        $updated = $this->firestore->updateDocument('sessions', $id, $fields);

        return response()->json([
            'success' => true,
            'message' => 'Session updated successfully',
            'session' => $updated,
        ]);
    }

    /**
     * Delete a session. (Admin only)
     */
    public function destroy(string $id): JsonResponse
    {
        $session = $this->firestore->getDocument('sessions', $id);
        if (!$session) {
            return response()->json(['success' => false, 'message' => 'Session not found'], 404);
        }

        $this->firestore->deleteDocument('sessions', $id);

        return response()->json([
            'success' => true,
            'message' => 'Session removed successfully',
        ]);
    }
}
