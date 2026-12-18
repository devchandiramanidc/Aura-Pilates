<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;
use Ramsey\Uuid\Uuid;

/**
 * AuraPilates Authentication Service
 *
 * Handles OTP generation/verification, user registration,
 * login, and JWT token management using Firestore as the data store.
 */
class AuthService
{
    /**
     * The Firestore service instance.
     *
     * @var FirestoreService
     */
    protected FirestoreService $firestoreService;

    /**
     * The WhatsApp service for sending OTPs.
     *
     * @var WhatsAppService
     */
    protected WhatsAppService $whatsAppService;

    /**
     * Sandbox OTP that always passes verification.
     *
     * @var string
     */
    protected const SANDBOX_OTP = '778899';

    /**
     * OTP validity duration in minutes.
     *
     * @var int
     */
    protected const OTP_EXPIRY_MINUTES = 5;

    /**
     * Create a new AuthService instance.
     *
     * @param FirestoreService $firestoreService
     * @param WhatsAppService  $whatsAppService
     */
    public function __construct(FirestoreService $firestoreService, WhatsAppService $whatsAppService)
    {
        $this->firestoreService = $firestoreService;
        $this->whatsAppService = $whatsAppService;
    }

    /**
     * Generate and send an OTP to the given phone number.
     *
     * Stores the OTP in Firestore's otp_codes collection with a 5-minute expiry.
     * Optionally sends the OTP via WhatsApp.
     *
     * @param string $phone The phone number (e.g., +919876543210)
     * @return array Contains 'success', 'message', and 'otp' (in debug mode only)
     */
    public function sendOtp(string $phone): array
    {
        // Generate a random 6-digit OTP
        $otp = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);

        // Calculate expiry time
        $expiresAt = now()->addMinutes(self::OTP_EXPIRY_MINUTES)->toISOString();

        // Delete any existing OTPs for this phone
        $existingOtps = $this->firestoreService->query('otp_codes', [
            ['phone', '=', $phone],
        ]);

        foreach ($existingOtps as $existingOtp) {
            $this->firestoreService->deleteDocument('otp_codes', $existingOtp['id']);
        }

        // Store the new OTP
        $this->firestoreService->createDocument('otp_codes', [
            'phone' => $phone,
            'otp' => $otp,
            'expires_at' => $expiresAt,
            'verified' => false,
        ]);

        // Attempt to send OTP via WhatsApp
        $this->whatsAppService->sendMessage(
            $phone,
            "Your AuraPilates verification code is: {$otp}. Valid for 5 minutes."
        );

        $response = [
            'success' => true,
            'message' => 'OTP sent successfully',
        ];

        // In debug mode, include the OTP in the response
        if (config('app.debug')) {
            $response['otp'] = $otp;
        }

        return $response;
    }

    /**
     * Verify an OTP for the given phone number.
     *
     * Supports a sandbox bypass OTP (778899) for development/testing.
     * On success, finds or creates the user and returns a JWT.
     *
     * @param string $phone The phone number
     * @param string $otp   The OTP to verify
     * @return array Contains 'success', 'token', 'user', or error info
     */
    public function verifyOtp(string $phone, string $otp): array
    {
        // Sandbox bypass: OTP 778899 always passes
        if ($otp === self::SANDBOX_OTP) {
            return $this->handleVerifiedPhone($phone);
        }

        // Look up the OTP in Firestore
        $otpRecords = $this->firestoreService->query('otp_codes', [
            ['phone', '=', $phone],
            ['otp', '=', $otp],
            ['verified', '=', false],
        ]);

        if (empty($otpRecords)) {
            return [
                'success' => false,
                'message' => 'Invalid OTP',
            ];
        }

        $otpRecord = $otpRecords[0];

        // Check expiry
        $expiresAt = \Carbon\Carbon::parse($otpRecord['expires_at']);
        if (now()->isAfter($expiresAt)) {
            // Clean up expired OTP
            $this->firestoreService->deleteDocument('otp_codes', $otpRecord['id']);
            return [
                'success' => false,
                'message' => 'OTP has expired',
            ];
        }

        // Mark OTP as verified and delete it
        $this->firestoreService->deleteDocument('otp_codes', $otpRecord['id']);

        return $this->handleVerifiedPhone($phone);
    }

    /**
     * Handle a verified phone number by finding or creating the user.
     *
     * @param string $phone The verified phone number
     * @return array Contains 'success', 'token', 'user'
     */
    protected function handleVerifiedPhone(string $phone): array
    {
        // Find existing user by phone
        $users = $this->firestoreService->query('users', [
            ['phone', '=', $phone],
        ]);

        if (!empty($users)) {
            $userData = $users[0];
            $user = new User($userData);
        } else {
            // Create a new user
            $userData = $this->firestoreService->createDocument('users', [
                'name' => 'User ' . substr($phone, -4),
                'email' => null,
                'phone' => $phone,
                'password' => null,
                'role' => 'client',
                'credits' => 0,
                'batch' => null,
            ]);
            $user = new User($userData);
        }

        // Generate JWT
        $token = JWTAuth::fromUser($user);

        return [
            'success' => true,
            'token' => $token,
            'token_type' => 'bearer',
            'expires_in' => config('jwt.ttl') * 60,
            'user' => $user->toArray(),
        ];
    }

    /**
     * Register a new user with email and password.
     *
     * @param array $data Contains 'name', 'email', 'password', 'phone', 'role'
     * @return array Contains 'success', 'token', 'user', or error info
     */
    public function register(array $data): array
    {
        // Check if email already exists
        $existing = $this->firestoreService->query('users', [
            ['email', '=', $data['email']],
        ]);

        if (!empty($existing)) {
            return [
                'success' => false,
                'message' => 'Email already registered',
            ];
        }

        // Check if phone already exists (if provided)
        if (!empty($data['phone'])) {
            $existingPhone = $this->firestoreService->query('users', [
                ['phone', '=', $data['phone']],
            ]);

            if (!empty($existingPhone)) {
                return [
                    'success' => false,
                    'message' => 'Phone number already registered',
                ];
            }
        }

        // Create the user
        $userData = $this->firestoreService->createDocument('users', [
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'password' => Hash::make($data['password']),
            'role' => $data['role'] ?? 'client',
            'credits' => 0,
            'batch' => null,
        ]);

        $user = new User($userData);
        $token = JWTAuth::fromUser($user);

        return [
            'success' => true,
            'token' => $token,
            'token_type' => 'bearer',
            'expires_in' => config('jwt.ttl') * 60,
            'user' => $user->toArray(),
        ];
    }

    /**
     * Authenticate a user with email and password.
     *
     * @param string $email
     * @param string $password
     * @return array Contains 'success', 'token', 'user', or error info
     */
    public function login(string $email, string $password): array
    {
        // Find user by email
        $users = $this->firestoreService->query('users', [
            ['email', '=', $email],
        ]);

        if (empty($users)) {
            return [
                'success' => false,
                'message' => 'Invalid credentials',
            ];
        }

        $userData = $users[0];
        $user = new User($userData);

        // Verify password
        if (!$user->getAuthPassword() || !Hash::check($password, $user->getAuthPassword())) {
            return [
                'success' => false,
                'message' => 'Invalid credentials',
            ];
        }

        $token = JWTAuth::fromUser($user);

        return [
            'success' => true,
            'token' => $token,
            'token_type' => 'bearer',
            'expires_in' => config('jwt.ttl') * 60,
            'user' => $user->toArray(),
        ];
    }

    /**
     * Get the currently authenticated user's profile.
     *
     * @return array The user data
     */
    public function me(): array
    {
        $user = auth()->user();

        if (!$user) {
            return [
                'success' => false,
                'message' => 'Not authenticated',
            ];
        }

        // Fetch fresh data from Firestore
        $userData = $this->firestoreService->getDocument('users', $user->getAuthIdentifier());

        if (!$userData) {
            return [
                'success' => false,
                'message' => 'User not found',
            ];
        }

        return [
            'success' => true,
            'user' => $userData,
        ];
    }
}
