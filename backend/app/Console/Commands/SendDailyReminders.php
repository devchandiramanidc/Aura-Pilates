<?php

namespace App\Console\Commands;

use App\Services\EmailService;
use App\Services\FirestoreService;
use App\Services\WhatsAppService;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

/**
 * AuraPilates Automated Daily Reminder Command
 *
 * Dispatches verified WhatsApp & Email schedule alerts for today's active bookings
 * to both registered clients and assigned studio trainers.
 */
class SendDailyReminders extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'pilates:send-reminders {--date= : Custom target date (YYYY-MM-DD)}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Dispatches automated WhatsApp & Email reminders for today\'s Pilates bookings to clients and trainers';

    protected FirestoreService $firestore;
    protected WhatsAppService $whatsapp;
    protected EmailService $email;

    public function __construct(FirestoreService $firestore, WhatsAppService $whatsapp, EmailService $email)
    {
        parent::__construct();
        $this->firestore = $firestore;
        $this->whatsapp = $whatsapp;
        $this->email = $email;
    }

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $targetDate = $this->option('date') ?: Carbon::today()->format('Y-m-d');
        $this->info("Scanning AuraPilates schedule for bookings on: {$targetDate}...");

        $bookings = $this->firestore->getCollection('bookings');
        $todayBookings = array_filter($bookings, function ($b) use ($targetDate) {
            return ($b['date'] ?? '') === $targetDate && ($b['status'] ?? '') === 'confirmed';
        });

        $count = count($todayBookings);
        $this->info("Found {$count} active confirmed reservation(s) for {$targetDate}.");

        if ($count === 0) {
            $this->comment('No bookings scheduled for today. Exiting.');
            return Command::SUCCESS;
        }

        $sentClients = 0;
        $sentTrainers = 0;
        $sentEmails = 0;

        foreach ($todayBookings as $booking) {
            $sessionId = $booking['session_id'] ?? null;
            $userId = $booking['user_id'] ?? null;

            $session = $sessionId ? $this->firestore->getDocument('sessions', $sessionId) : null;
            $client = $userId ? $this->firestore->getDocument('users', $userId) : null;

            $sessionTitle = $session['title'] ?? $booking['session_title'] ?? 'Pilates Reformer Class';
            $sessionTime = ($session['start_time'] ?? '') . ' - ' . ($session['end_time'] ?? '');
            $trainerName = $session['trainer_name'] ?? 'Instructor';

            // 1. Send to Client (WhatsApp + Email)
            if ($client) {
                $clientParams = [
                    $client['name'] ?? 'Pilates Member',
                    $sessionTitle,
                    "Today at {$sessionTime}",
                    "Aura Studio ({$trainerName})",
                ];

                if (!empty($client['phone'])) {
                    $clientRes = $this->whatsapp->sendTemplate($client['phone'], 'pilates_schedule_reminder', $clientParams);
                    if ($clientRes['success'] ?? false) {
                        $sentClients++;
                        $this->line("  ✓ WhatsApp Client: {$client['name']} ({$client['phone']})");
                    }
                }

                if (!empty($client['email'])) {
                    $emailRes = $this->email->sendTemplate($client['email'], 'pilates_schedule_reminder', $clientParams);
                    if ($emailRes['success'] ?? false) {
                        $sentEmails++;
                        $this->line("  ✓ Email Client: {$client['name']} ({$client['email']})");
                    }
                }
            }

            // 2. Send to Trainer (WhatsApp + Email)
            $trainerId = $session['trainer_id'] ?? null;
            if ($trainerId) {
                $trainer = $this->firestore->getDocument('users', $trainerId);
                if ($trainer) {
                    $trainerParams = [
                        $trainer['name'] ?? 'Trainer',
                        "Session Manifest: {$sessionTitle}",
                        "Today at {$sessionTime}",
                        "Member: " . ($client['name'] ?? 'Attendee'),
                    ];

                    if (!empty($trainer['phone'])) {
                        $trainerRes = $this->whatsapp->sendTemplate($trainer['phone'], 'pilates_schedule_reminder', $trainerParams);
                        if ($trainerRes['success'] ?? false) {
                            $sentTrainers++;
                            $this->line("  ✓ WhatsApp Trainer: {$trainer['name']}");
                        }
                    }

                    if (!empty($trainer['email'])) {
                        $trainerEmailRes = $this->email->sendTemplate($trainer['email'], 'pilates_schedule_reminder', $trainerParams);
                        if ($trainerEmailRes['success'] ?? false) {
                            $sentEmails++;
                            $this->line("  ✓ Email Trainer: {$trainer['name']} ({$trainer['email']})");
                        }
                    }
                }
            }
        }

        $summary = "Daily Reminders dispatched. WhatsApp Clients: {$sentClients}, WhatsApp Trainers: {$sentTrainers}, Emails Sent: {$sentEmails}.";
        $this->info($summary);
        Log::channel('single')->info("Artisan [pilates:send-reminders]: " . $summary);

        return Command::SUCCESS;
    }
}
