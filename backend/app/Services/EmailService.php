<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/**
 * AuraPilates Email Notification Service
 *
 * Sends branded HTML email reminders alongside WhatsApp notifications for
 * schedule reminders, booking confirmations, payment alerts, and announcements.
 * Automatically falls back to local logging + Firestore persistence when SMTP
 * credentials are unset or in 'log' mode.
 */
class EmailService
{
    protected ?FirestoreService $firestoreService;

    public function __construct(?FirestoreService $firestoreService = null)
    {
        $this->firestoreService = $firestoreService;
    }

    /**
     * Send a template-based email matching the studio's WhatsApp templates.
     *
     * @param string $toEmail
     * @param string $templateName e.g. 'pilates_schedule_reminder', 'pilates_payment_due', 'pilates_announcement'
     * @param array  $params
     * @return array
     */
    public function sendTemplate(string $toEmail, string $templateName, array $params = []): array
    {
        if (empty($toEmail) || !filter_var($toEmail, FILTER_VALIDATE_EMAIL)) {
            return [
                'success' => false,
                'status'  => 'skipped_invalid_email',
                'email'   => $toEmail,
            ];
        }

        [$subject, $headline, $bodyText] = $this->formatTemplateContent($templateName, $params);
        $html = $this->renderBrandedHtml($subject, $headline, $bodyText);

        return $this->sendHtml($toEmail, $subject, $html, $templateName, $params);
    }

    /**
     * Send a custom HTML email.
     */
    public function sendHtml(
        string $toEmail,
        string $subject,
        string $html,
        string $template = 'custom',
        array $params = []
    ): array {
        $mailer = config('mail.default', 'log');
        $username = config('mail.mailers.smtp.username');
        $password = config('mail.mailers.smtp.password');

        $isSimulated = ($mailer === 'log')
            || empty($username)
            || empty($password)
            || str_contains((string) $username, 'your-')
            || str_contains((string) $password, 'your-');

        if ($isSimulated) {
            return $this->logLocally($toEmail, $subject, $template, $params, 'sent_simulated');
        }

        try {
            Mail::html($html, function ($message) use ($toEmail, $subject) {
                $message->to($toEmail)->subject($subject);
            });

            $messageId = 'mail_' . uniqid();
            $record = [
                'email'           => $toEmail,
                'subject'         => $subject,
                'template'        => $template,
                'params'          => $params,
                'status'          => 'delivered',
                'email_message_id'=> $messageId,
                'timestamp'       => now()->toIso8601String(),
                'mode'            => 'live_smtp',
            ];
            $this->persistLog($record);

            return [
                'success'    => true,
                'message_id' => $messageId,
                'status'     => 'delivered',
                'mode'       => 'live_smtp',
                'email'      => $toEmail,
            ];
        } catch (\Throwable $e) {
            Log::error("Email SMTP Dispatch Error [{$toEmail}]: " . $e->getMessage());
            return $this->logLocally($toEmail, $subject, $template, [
                'params' => $params,
                'error'  => $e->getMessage(),
            ], 'fallback_error');
        }
    }

    /**
     * Format subject, headline, and body copy for each studio template.
     */
    protected function formatTemplateContent(string $templateName, array $params): array
    {
        $name = $params[0] ?? 'Pilates Member';

        switch ($templateName) {
            case 'pilates_schedule_reminder':
                $classTitle = $params[1] ?? 'Pilates Reformer Class';
                $timeSlot = $params[2] ?? 'Upcoming Slot';
                $studioInfo = $params[3] ?? 'AuraPilates Studio';
                return [
                    "AuraPilates Reminder: {$classTitle}",
                    "Your Pilates Session Reminder",
                    "Hi {$name},\n\nThis is a friendly reminder for your upcoming {$classTitle} scheduled on {$timeSlot} at {$studioInfo}.\n\nPlease arrive 10 minutes early with grip socks. See you on the carriage!",
                ];

            case 'pilates_payment_due':
                $amount = $params[1] ?? '₹7,500';
                $package = $params[2] ?? 'Pilates Class Pack';
                $info = $params[3] ?? 'Log in to your Client Portal to manage your credits.';
                return [
                    "AuraPilates Billing & Credits: {$package}",
                    "Studio Membership & Credits Update",
                    "Hi {$name},\n\nUpdate regarding your {$package} ({$amount}): {$info}\n\nThank you for practicing with AuraPilates.",
                ];

            case 'pilates_announcement':
            default:
                $title = $params[1] ?? 'Studio Announcement';
                $details = $params[2] ?? 'We have an exciting studio update for you.';
                return [
                    "AuraPilates: {$title}",
                    $title,
                    "Namaste {$name},\n\n{$details}\n\nReserve your spot early in the Client Portal as Reformer classes are capped at 6 carriages.",
                ];
        }
    }

    /**
     * Render a clean, responsive AuraPilates branded HTML email.
     */
    protected function renderBrandedHtml(string $subject, string $headline, string $bodyText): string
    {
        $safeHeadline = htmlspecialchars($headline, ENT_QUOTES, 'UTF-8');
        $safeBody = nl2br(htmlspecialchars($bodyText, ENT_QUOTES, 'UTF-8'));

        return <<<HTML
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><title>{$subject}</title></head>
<body style="margin:0;padding:0;background-color:#f8f7f4;font-family:'Helvetica Neue',Arial,sans-serif;color:#2a241d;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e2ddd3;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:#3b522d;padding:24px 32px;color:#ffffff;">
              <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#c5d4b8;">AuraPilates Studio</div>
              <h1 style="margin:6px 0 0;font-size:22px;font-weight:500;">{$safeHeadline}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;font-size:14px;line-height:1.65;color:#3d352b;">
              {$safeBody}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background:#f0ede6;font-size:11px;color:#6d5f4d;border-top:1px solid #e2ddd3;">
              AuraPilates Studio • Balanced Body Reformer • Cadillac • Mat Core
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
HTML;
    }

    protected function logLocally(string $email, string $subject, string $template, array $params, string $status): array
    {
        $messageId = 'mail_sim_' . uniqid();
        $record = [
            'email'            => $email,
            'subject'          => $subject,
            'template'         => $template,
            'params'           => $params,
            'status'           => $status,
            'email_message_id' => $messageId,
            'timestamp'        => now()->toIso8601String(),
            'mode'             => 'local_fallback',
        ];

        Log::channel('single')->info("Email [{$template}] -> {$email} ({$subject})");
        $this->persistLog($record);

        return [
            'success'    => true,
            'message_id' => $messageId,
            'status'     => 'sent (simulated)',
            'mode'       => 'local_fallback',
            'email'      => $email,
        ];
    }

    protected function persistLog(array $record): void
    {
        try {
            if ($this->firestoreService) {
                $this->firestoreService->createDocument('email_logs', $record);
            }
        } catch (\Throwable $e) {
            Log::warning("Could not persist email log: " . $e->getMessage());
        }
    }
}
