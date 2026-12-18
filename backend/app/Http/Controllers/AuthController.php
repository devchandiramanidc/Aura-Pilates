<?php

namespace App\Http\Controllers;

use App\Services\AuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller as BaseController;
use Illuminate\Support\Facades\Validator;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;

/**
 * AuraPilates Authentication Controller
 *
 * Handles Phone + 6-digit OTP (with 778899 sandbox bypass) and Email + Password logins.
 */
class AuthController extends BaseController
{
    protected AuthService $authService;

    public function __construct(AuthService $authService)
    {
        $this->authService = $authService;
    }

    /**
     * Dispatch OTP to user's phone.
     */
    public function sendOtp(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'phone' => ['required', 'string', 'min:8', 'max:20'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors' => $validator->errors(),
            ], 422);
        }

        $result = $this->authService->sendOtp($request->input('phone'));
        return response()->json($result, $result['success'] ? 200 : 400);
    }

    /**
     * Verify submitted 6-digit OTP (Sandbox bypass: 778899).
     */
    public function verifyOtp(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'phone' => ['required', 'string'],
            'otp'   => ['required', 'string', 'size:6'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors' => $validator->errors(),
            ], 422);
        }

        $result = $this->authService->verifyOtp(
            $request->input('phone'),
            $request->input('otp')
        );

        return response()->json($result, $result['success'] ? 200 : 401);
    }

    /**
     * Register with Email & Password.
     */
    public function register(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name'     => ['required', 'string', 'max:100'],
            'email'    => ['required', 'email', 'max:150'],
            'password' => ['required', 'string', 'min:6'],
            'phone'    => ['nullable', 'string', 'max:20'],
            'role'     => ['nullable', 'in:client,trainer,admin'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors' => $validator->errors(),
            ], 422);
        }

        $result = $this->authService->register($request->only(['name', 'email', 'password', 'phone', 'role']));
        return response()->json($result, $result['success'] ? 201 : 400);
    }

    /**
     * Login with Email & Password.
     */
    public function login(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'email'    => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors' => $validator->errors(),
            ], 422);
        }

        $result = $this->authService->login(
            $request->input('email'),
            $request->input('password')
        );

        return response()->json($result, $result['success'] ? 200 : 401);
    }

    /**
     * Get authenticated user profile.
     */
    public function me(): JsonResponse
    {
        $result = $this->authService->me();
        return response()->json($result, $result['success'] ? 200 : 401);
    }

    /**
     * Invalidate JWT session.
     */
    public function logout(): JsonResponse
    {
        try {
            JWTAuth::invalidate(JWTAuth::getToken());
            return response()->json([
                'success' => true,
                'message' => 'Logged out successfully',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => true,
                'message' => 'Session terminated',
            ]);
        }
    }
}
