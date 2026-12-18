<?php

namespace App\Http\Controllers;

use App\Services\EmailService;
use App\Services\FirestoreService;
use App\Services\WhatsAppService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller as BaseController;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Validator;

/**
 * AuraPilates WhatsApp & Email Notification Center Controller
 *
 * Direct WhatsApp Meta Cloud API & Email dispatches to single users,
 * filtered cohorts, or all 45+ members.
 */
class WhatsAppController extends BaseController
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
     * Send WhatsApp & Email notifications to selected users.
     */
    public function send(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'user_ids'  => ['required', 'array', 'min:1'],
            'template'  => ['required', 'string', 'in:schedule_reminder,payment_due,announcement'],
            'channel'   => ['nullable', 'string', 'in:both,whatsapp,email'],
            'params'    => ['nullable', 'array'],
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        $userIds = $request->input('user_ids');
        $template = $request->input('template');
        $channel = $request->input('channel', 'both');
        $templateMetaName = 'pilates_' . $template;
        $customParams = $request->input('params', []);

        $usersMap = $this->firestore->getCollectionMap('users');
        $results = [];
        $successCount = 0;
        $emailCount = 0;

        foreach ($userIds as $uid) {
            $user = $usersMap[$uid] ?? null;
            if (!$user) {
                continue;
            }

            $params = $this->buildTemplateParams($template, $user, $customParams);
            $waDispatch = null;
            $emailDispatch = null;

            if (in_array($channel, ['both', 'whatsapp'], true) && !empty($user['phone'])) {
                $waDispatch = $this->whatsapp->sendTemplate($user['phone'], $templateMetaName, $params);
                if ($waDispatch['success'] ?? false) {
                    $successCount++;
                }
            }

            if (in_array($channel, ['both', 'email'], true) && !empty($user['email'])) {
                $emailDispatch = $this->email->sendTemplate($user['email'], $templateMetaName, $params);
                if ($emailDispatch['success'] ?? false) {
                    $emailCount++;
                }
            }

            $results[] = [
                'user_id'      => $uid,
                'name'         => $user['name'] ?? 'Member',
                'phone'        => $user['phone'] ?? null,
                'email'        => $user['email'] ?? null,
                'result'       => $waDispatch,
                'email_result' => $emailDispatch,
            ];
        }

        return response()->json([
            'success'          => true,
            'message'          => "Dispatched notifications — WhatsApp: {$successCount}, Email: {$emailCount}.",
            'dispatched'       => max($successCount, $emailCount),
            'whatsapp_sent'    => $successCount,
            'email_sent'       => $emailCount,
            'details'          => $results,
        ]);
    }

    /**
     * Broadcast WhatsApp & Email notifications to all studio members (or segment).
     */
    public function sendAll(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'template'     => ['required', 'string', 'in:schedule_reminder,payment_due,announcement'],
            'channel'      => ['nullable', 'string', 'in:both,whatsapp,email'],
            'target_role'  => ['nullable', 'string', 'in:all,client,trainer'],
            'target_batch' => ['nullable', 'string'],
            'params'       => ['nullable', 'array'],
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        $template = $request->input('template');
        $channel = $request->input('channel', 'both');
        $templateMetaName = 'pilates_' . $template;
        $targetRole = $request->input('target_role', 'all');
        $targetBatch = $request->input('target_batch');
        $customParams = $request->input('params', []);

        $allUsers = $this->firestore->getCollection('users');

        if ($targetRole !== 'all') {
            $allUsers = array_filter($allUsers, fn($u) => ($u['role'] ?? '') === $targetRole);
        }

        if (!empty($targetBatch) && $targetBatch !== 'all') {
            $allUsers = array_filter($allUsers, fn($u) => ($u['batch'] ?? '') === $targetBatch);
        }

        $sentCount = 0;
        $emailCount = 0;
        foreach ($allUsers as $user) {
            $params = $this->buildTemplateParams($template, $user, $customParams);
            if (in_array($channel, ['both', 'whatsapp'], true) && !empty($user['phone'])) {
                $res = $this->whatsapp->sendTemplate($user['phone'], $templateMetaName, $params);
                if ($res['success'] ?? false) {
                    $sentCount++;
                }
            }
            if (in_array($channel, ['both', 'email'], true) && !empty($user['email'])) {
                $emailRes = $this->email->sendTemplate($user['email'], $templateMetaName, $params);
                if ($emailRes['success'] ?? false) {
                    $emailCount++;
                }
            }
        }

        return response()->json([
            'success'       => true,
            'message'       => "Broadcast triggered — WhatsApp: {$sentCount}, Email: {$emailCount}.",
            'total_sent'    => max($sentCount, $emailCount),
            'whatsapp_sent' => $sentCount,
            'email_sent'    => $emailCount,
        ]);
    }

    /**
     * Retrieve WhatsApp & Email dispatch history logs.
     */
    public function logs(): JsonResponse
    {
        $logs = $this->firestore->getCollection('whatsapp_logs');
        usort($logs, fn($a, $b) => strcmp($b['timestamp'] ?? '', $a['timestamp'] ?? ''));

        $emailLogs = $this->firestore->getCollection('email_logs');
        usort($emailLogs, fn($a, $b) => strcmp($b['timestamp'] ?? '', $a['timestamp'] ?? ''));

        return response()->json([
            'success'     => true,
            'total'       => count($logs),
            'logs'        => array_slice($logs, 0, 50),
            'email_total' => count($emailLogs),
            'email_logs'  => array_slice($emailLogs, 0, 50),
        ]);
    }

    /**
     * Trigger automated daily reminders artisan command from Admin UI.
     */
    public function sendDailyReminders(Request $request): JsonResponse
    {
        $date = $request->input('date');
        $params = $date ? ['--date' => $date] : [];

        Artisan::call('pilates:send-reminders', $params);
        $output = trim(Artisan::output());

        return response()->json([
            'success' => true,
            'message' => 'Daily reminder sweep executed.',
            'output'  => $output,
        ]);
    }

    /**
     * Build parameterized values for WhatsApp template components.
     */
    protected function buildTemplateParams(string $template, array $user, array $custom): array
    {
        $name = $user['name'] ?? 'Pilates Member';

        switch ($template) {
            case 'schedule_reminder':
                return [
                    $name,
                    $custom['session_title'] ?? 'Morning Reformer Session',
                    $custom['time'] ?? 'Tomorrow at 07:30 AM',
                    $custom['studio'] ?? 'Aura Studio 1 (Reformer Bay)',
                ];

            case 'payment_due':
                return [
                    $name,
                    $custom['amount'] ?? '₹7,500',
                    $custom['package'] ?? '10-Class Reformer Renewal Pack',
                    $custom['link'] ?? 'https://aurapilates.com/client/payments',
                ];

            case 'announcement':
            default:
                return [
                    $name,
                    $custom['title'] ?? 'Studio Masterclass Announcement',
                    $custom['details'] ?? 'Join us this Saturday for our specialty Sound Bath & Reformer Alignment workshop.',
                ];
        }
    }
}
