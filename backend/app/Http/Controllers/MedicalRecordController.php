<?php

namespace App\Http\Controllers;

use App\Services\FirestoreService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller as BaseController;
use Illuminate\Support\Facades\Validator;

/**
 * AuraPilates Medical Record Controller
 *
 * Essential injury prevention and spine health management for Pilates apparatus.
 * Clients update their health history; trainers receive instant read-only access.
 */
class MedicalRecordController extends BaseController
{
    protected FirestoreService $firestore;

    public function __construct(FirestoreService $firestore)
    {
        $this->firestore = $firestore;
    }

    /**
     * Retrieve medical profile for the current user or specified user.
     */
    public function show(?string $userId = null): JsonResponse
    {
        $currentUser = auth()->user();
        if (!$currentUser) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $targetUserId = $userId ?: $currentUser->id;

        // RBAC check: clients can only view their own profile
        if ($currentUser->role === 'client' && $targetUserId !== $currentUser->id) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized. Clients can only inspect their own medical records.',
            ], 403);
        }

        $record = $this->firestore->getDocument('medical_records', $targetUserId);

        if (!$record) {
            // Return empty baseline structure so frontend does not crash
            return response()->json([
                'success' => true,
                'record' => [
                    'user_id'            => $targetUserId,
                    'injuries'           => '',
                    'spinal_conditions'  => '',
                    'surgeries'          => '',
                    'pregnancy_status'   => 'Not applicable',
                    'flexibility_notes'  => '',
                    'emergency_contact'  => [
                        'name'     => '',
                        'phone'    => '',
                        'relation' => '',
                    ],
                    'has_alerts'         => false,
                    'updated_at'         => null,
                ],
            ]);
        }

        $hasAlerts = !empty($record['injuries']) || !empty($record['spinal_conditions']) || !empty($record['surgeries']);
        $record['has_alerts'] = $hasAlerts;

        return response()->json([
            'success' => true,
            'record'  => $record,
        ]);
    }

    /**
     * Create or update medical intake profile.
     */
    public function storeOrUpdate(Request $request): JsonResponse
    {
        $user = auth()->user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $validator = Validator::make($request->all(), [
            'injuries'           => ['nullable', 'string'],
            'spinal_conditions'  => ['nullable', 'string'],
            'surgeries'          => ['nullable', 'string'],
            'pregnancy_status'   => ['nullable', 'string'],
            'flexibility_notes'  => ['nullable', 'string'],
            'emergency_contact'  => ['nullable', 'array'],
            'emergency_contact.name'     => ['nullable', 'string', 'max:100'],
            'emergency_contact.phone'    => ['nullable', 'string', 'max:20'],
            'emergency_contact.relation' => ['nullable', 'string', 'max:50'],
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        $emergencyContact = $request->input('emergency_contact', [
            'name'     => '',
            'phone'    => '',
            'relation' => '',
        ]);

        $data = [
            'user_id'           => $user->id,
            'user_name'         => $user->name,
            'injuries'          => $request->input('injuries', ''),
            'spinal_conditions' => $request->input('spinal_conditions', ''),
            'surgeries'         => $request->input('surgeries', ''),
            'pregnancy_status'  => $request->input('pregnancy_status', 'Not applicable'),
            'flexibility_notes' => $request->input('flexibility_notes', ''),
            'emergency_contact' => $emergencyContact,
            'updated_at'        => now()->toIso8601String(),
        ];

        // Store with document ID matching user_id for deterministic 1:1 lookup
        $this->firestore->updateDocument('medical_records', $user->id, $data);

        // Also flag user in 'users' collection if they have severe alerts
        $hasAlert = !empty($data['injuries']) || !empty($data['spinal_conditions']) || !empty($data['surgeries']);
        $this->firestore->updateDocument('users', $user->id, [
            'has_medical_alert' => $hasAlert,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Medical intake & spine profile saved securely.',
            'record'  => $data,
        ]);
    }
}
