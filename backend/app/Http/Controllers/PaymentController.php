<?php

namespace App\Http\Controllers;

use App\Services\EmailService;
use App\Services\FirestoreService;
use App\Services\RazorpayService;
use App\Services\WhatsAppService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller as BaseController;
use Illuminate\Support\Facades\Validator;

/**
 * AuraPilates Payment Controller
 *
 * Integrates Razorpay demo/live checkouts for Pilates class packs,
 * session credit allocations, and billing history.
 * Trainers have ZERO access to this controller.
 */
class PaymentController extends BaseController
{
    protected FirestoreService $firestore;
    protected RazorpayService $razorpay;
    protected WhatsAppService $whatsapp;
    protected EmailService $email;

    public function __construct(
        FirestoreService $firestore,
        RazorpayService $razorpay,
        WhatsAppService $whatsapp,
        EmailService $email
    ) {
        $this->firestore = $firestore;
        $this->razorpay = $razorpay;
        $this->whatsapp = $whatsapp;
        $this->email = $email;
    }

    /**
     * List packages available for purchase.
     */
    public function packages(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'packages' => $this->razorpay->getPackages(),
        ]);
    }

    /**
     * Get payment history.
     * Client sees own; admin sees studio-wide ledger.
     */
    public function index(Request $request): JsonResponse
    {
        $user = auth()->user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $payments = $this->firestore->getCollection('payments');

        if ($user->role === 'client') {
            $filtered = array_values(array_filter($payments, fn($p) => ($p['user_id'] ?? '') === $user->id));
        } else {
            // Admin
            $filtered = $payments;
        }

        // Sort descending by created_at
        usort($filtered, fn($a, $b) => strcmp($b['created_at'] ?? '', $a['created_at'] ?? ''));

        return response()->json([
            'success' => true,
            'payments' => $filtered,
        ]);
    }

    /**
     * Create a Razorpay Order for a Pilates Package.
     */
    public function createOrder(Request $request): JsonResponse
    {
        $user = auth()->user();

        $validator = Validator::make($request->all(), [
            'package_id' => ['required', 'string', 'in:single_session,10_class_reformer,unlimited_monthly'],
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        $packageId = $request->input('package_id');

        try {
            $order = $this->razorpay->createOrder($packageId, $user->id, [
                'user_name'  => $user->name,
                'user_email' => $user->email ?? '',
                'user_phone' => $user->phone ?? '',
            ]);

            // Save order into Firestore payments collection as pending
            $paymentRecord = $this->firestore->createDocument('payments', [
                'user_id'           => $user->id,
                'user_name'         => $user->name,
                'user_email'        => $user->email,
                'package_id'        => $packageId,
                'package_name'      => $order['package']['name'],
                'amount'            => $order['package']['price'],
                'amount_paise'      => $order['amount'],
                'currency'          => 'INR',
                'credits'           => $order['package']['credits'],
                'razorpay_order_id' => $order['order_id'],
                'status'            => 'pending',
                'created_at'        => now()->toIso8601String(),
            ]);

            return response()->json([
                'success'           => true,
                'order_id'          => $order['order_id'],
                'amount'            => $order['amount'],
                'currency'          => $order['currency'],
                'key_id'            => $order['key'],
                'package'           => $order['package'],
                'payment_record_id' => $paymentRecord['id'],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Unable to initialize Razorpay checkout: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Verify payment signature and credit Pilates sessions to user account.
     */
    public function verifyPayment(Request $request): JsonResponse
    {
        $user = auth()->user();

        $validator = Validator::make($request->all(), [
            'razorpay_order_id'   => ['required', 'string'],
            'razorpay_payment_id' => ['required', 'string'],
            'razorpay_signature'  => ['nullable', 'string'],
            'package_id'          => ['nullable', 'string'],
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        $orderId = $request->input('razorpay_order_id');
        $paymentId = $request->input('razorpay_payment_id');
        $signature = $request->input('razorpay_signature') ?: 'demo_verified_signature';

        $isValid = $this->razorpay->verifySignature($orderId, $paymentId, $signature);

        if (!$isValid) {
            return response()->json([
                'success' => false,
                'message' => 'Payment signature verification failed.',
            ], 400);
        }

        // Find corresponding pending payment record or create one
        $existing = $this->firestore->query('payments', [
            ['razorpay_order_id', '=', $orderId],
        ]);

        $packageId = $request->input('package_id') ?? ($existing[0]['package_id'] ?? '10_class_reformer');
        $pkg = $this->razorpay->getPackage($packageId);
        $creditsToAdd = $pkg['credits'] ?? 10;
        $packageName = $pkg['name'] ?? 'Pilates Class Pack';
        $amount = $pkg['price'] ?? 7500;

        $recordData = [
            'user_id'             => $user->id,
            'user_name'           => $user->name,
            'user_email'          => $user->email,
            'package_id'          => $packageId,
            'package_name'        => $packageName,
            'amount'              => $amount,
            'razorpay_order_id'   => $orderId,
            'razorpay_payment_id' => $paymentId,
            'status'              => 'paid',
            'verified_at'         => now()->toIso8601String(),
        ];

        if (!empty($existing)) {
            $paymentIdDoc = $existing[0]['id'];
            $this->firestore->updateDocument('payments', $paymentIdDoc, $recordData);
        } else {
            $recordData['created_at'] = now()->toIso8601String();
            $this->firestore->createDocument('payments', $recordData);
        }

        // Credit user account
        $freshUser = $this->firestore->getDocument('users', $user->id);
        $oldCredits = (int) ($freshUser['credits'] ?? 0);
        $newCredits = $oldCredits + $creditsToAdd;

        $this->firestore->updateDocument('users', $user->id, [
            'credits'    => $newCredits,
            'fee_status' => 'paid',
            'last_payment_date' => now()->toDateString(),
        ]);

        // Send WhatsApp + Email Payment Confirmation
        $paymentParams = [
            $user->name,
            "₹" . number_format($amount),
            $packageName,
            $newCredits . " active credits available",
        ];
        if (!empty($user->phone)) {
            $this->whatsapp->sendTemplate($user->phone, 'pilates_payment_due', $paymentParams);
        }
        if (!empty($user->email)) {
            $this->email->sendTemplate($user->email, 'pilates_payment_due', $paymentParams);
        }

        return response()->json([
            'success'       => true,
            'message'       => "Payment successful! {$creditsToAdd} session credits added to your account.",
            'credits'       => $newCredits,
            'payment_id'    => $paymentId,
            'package_name'  => $packageName,
        ]);
    }
}
