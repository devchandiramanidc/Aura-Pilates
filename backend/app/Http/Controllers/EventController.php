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
 * AuraPilates Event Controller
 *
 * Manages studio specialty workshops, sound baths, and guest reformer masterclasses.
 */
class EventController extends BaseController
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
     * List all upcoming special events & workshops.
     */
    public function index(): JsonResponse
    {
        $events = $this->firestore->getCollection('events');
        $user = auth()->user();

        foreach ($events as &$ev) {
            $rsvps = $ev['registered_user_ids'] ?? [];
            $ev['rsvp_count'] = count($rsvps);
            $ev['is_registered'] = $user ? in_array($user->id, $rsvps, true) : false;
        }

        // Sort by date ascending
        usort($events, fn($a, $b) => strcmp($a['date'] ?? '', $b['date'] ?? ''));

        return response()->json([
            'success' => true,
            'events' => $events,
        ]);
    }

    /**
     * Register or toggle interest/RSVP for a special event.
     */
    public function rsvp(string $id): JsonResponse
    {
        $user = auth()->user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $event = $this->firestore->getDocument('events', $id);
        if (!$event) {
            return response()->json(['success' => false, 'message' => 'Event not found'], 404);
        }

        $registeredIds = $event['registered_user_ids'] ?? [];
        if (!in_array($user->id, $registeredIds, true)) {
            $registeredIds[] = $user->id;
            $this->firestore->updateDocument('events', $id, [
                'registered_user_ids' => $registeredIds,
            ]);

            $eventParams = [
                $user->name,
                $event['title'],
                "Interest confirmed for {$event['date']} ({$event['time']}). Studio fee: {$event['fee']}.",
            ];
            if (!empty($user->phone)) {
                $this->whatsapp->sendTemplate($user->phone, 'pilates_announcement', $eventParams);
            }
            if (!empty($user->email)) {
                $this->email->sendTemplate($user->email, 'pilates_announcement', $eventParams);
            }
        }

        return response()->json([
            'success'       => true,
            'message'       => 'Interest registered! Confirmation logged.',
            'rsvp_count'    => count($registeredIds),
            'is_registered' => true,
        ]);
    }

    /**
     * Create a new studio workshop/event. (Admin only)
     */
    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'title'       => ['required', 'string', 'max:200'],
            'date'        => ['required', 'string'],
            'fee'         => ['required', 'string'],
            'description' => ['required', 'string'],
            'time'        => ['nullable', 'string'],
            'instructor'  => ['nullable', 'string'],
            'image_url'   => ['nullable', 'string'],
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        $eventData = [
            'title'       => $request->input('title'),
            'date'        => $request->input('date'),
            'fee'         => $request->input('fee'),
            'description' => $request->input('description'),
            'time'        => $request->input('time', 'Saturday 10:00 AM - 12:00 PM'),
            'instructor'  => $request->input('instructor', 'Master Trainer & Sound Healer'),
            'image_url'   => $request->input('image_url', ''),
            'created_at'  => now()->toIso8601String(),
        ];

        $created = $this->firestore->createDocument('events', $eventData);

        return response()->json([
            'success' => true,
            'message' => 'Workshop created successfully',
            'event'   => $created,
        ], 201);
    }

    /**
     * Update studio event. (Admin only)
     */
    public function update(Request $request, string $id): JsonResponse
    {
        $event = $this->firestore->getDocument('events', $id);
        if (!$event) {
            return response()->json(['success' => false, 'message' => 'Event not found'], 404);
        }

        $fields = $request->only(['title', 'date', 'fee', 'description', 'time', 'instructor', 'image_url']);
        $updated = $this->firestore->updateDocument('events', $id, $fields);

        return response()->json([
            'success' => true,
            'message' => 'Event updated successfully',
            'event'   => $updated,
        ]);
    }

    /**
     * Delete studio event. (Admin only)
     */
    public function destroy(string $id): JsonResponse
    {
        $event = $this->firestore->getDocument('events', $id);
        if (!$event) {
            return response()->json(['success' => false, 'message' => 'Event not found'], 404);
        }

        $this->firestore->deleteDocument('events', $id);

        return response()->json([
            'success' => true,
            'message' => 'Event deleted successfully',
        ]);
    }
}
