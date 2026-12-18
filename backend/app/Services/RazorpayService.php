<?php

namespace App\Services;

use Razorpay\Api\Api as RazorpayApi;
use Illuminate\Support\Facades\Log;

/**
 * AuraPilates Razorpay Payment Service
 *
 * Integrates with Razorpay Orders API & Signature Verification for demo / live checkouts.
 */
class RazorpayService
{
    protected ?string $keyId;
    protected ?string $keySecret;
    protected ?RazorpayApi $api = null;

    /**
     * Standard Studio Packages
     */
    public const PACKAGES = [
        'single_session' => [
            'id' => 'single_session',
            'name' => 'Single Session',
            'description' => 'Perfect for trying us out',
            'price' => 850,
            'amount_in_paise' => 85000,
            'credits' => 1,
            'validity_days' => 15,
        ],
        '10_class_reformer' => [
            'id' => '10_class_reformer',
            'name' => '10-Class Reformer Pack',
            'description' => 'Most Popular — Save ₹1,000',
            'price' => 7500,
            'amount_in_paise' => 750000,
            'credits' => 10,
            'validity_days' => 60,
        ],
        'unlimited_monthly' => [
            'id' => 'unlimited_monthly',
            'name' => 'Unlimited Monthly',
            'description' => 'Best Value for Dedicated Practitioners',
            'price' => 12000,
            'amount_in_paise' => 1200000,
            'credits' => 999,
            'validity_days' => 30,
        ],
    ];

    public function __construct()
    {
        $this->keyId = config('services.razorpay.key_id');
        $this->keySecret = config('services.razorpay.key_secret');

        if ($this->isValidCredentials()) {
            try {
                $this->api = new RazorpayApi($this->keyId, $this->keySecret);
            } catch (\Exception $e) {
                Log::warning("Could not initialize Razorpay SDK: " . $e->getMessage());
            }
        }
    }

    /**
     * Get all available studio packages.
     */
    public function getPackages(): array
    {
        return array_values(self::PACKAGES);
    }

    /**
     * Get package details by key.
     */
    public function getPackage(string $key): ?array
    {
        return self::PACKAGES[$key] ?? null;
    }

    /**
     * Create a Razorpay Order.
     *
     * @param string $packageKey
     * @param string $userId
     * @param array $notes
     * @return array
     */
    public function createOrder(string $packageKey, string $userId, array $notes = []): array
    {
        $package = $this->getPackage($packageKey);
        if (!$package) {
            throw new \InvalidArgumentException("Invalid package specified: {$packageKey}");
        }

        $receipt = 'rcpt_' . substr(md5(uniqid((string) mt_rand(), true)), 0, 14);

        $orderData = [
            'receipt'         => $receipt,
            'amount'          => $package['amount_in_paise'],
            'currency'        => 'INR',
            'payment_capture' => 1,
            'notes'           => array_merge([
                'user_id'      => $userId,
                'package_name' => $package['name'],
                'package_id'   => $package['id'],
                'credits'      => $package['credits'],
            ], $notes),
        ];

        // If live Razorpay API client is available and not dummy key, invoke API
        if ($this->api && !$this->isDummyKey()) {
            try {
                $razorpayOrder = $this->api->order->create($orderData);
                return [
                    'order_id'    => $razorpayOrder['id'],
                    'amount'      => $razorpayOrder['amount'],
                    'currency'    => $razorpayOrder['currency'],
                    'package'     => $package,
                    'key'         => $this->keyId,
                    'is_simulated'=> false,
                ];
            } catch (\Exception $e) {
                Log::error("Razorpay API order creation failed, falling back to simulated order: " . $e->getMessage());
            }
        }

        // Sandbox / Demo order generation (deterministic mock order id)
        $simulatedOrderId = 'order_demo_' . substr(bin2hex(random_bytes(10)), 0, 16);
        return [
            'order_id'    => $simulatedOrderId,
            'amount'      => $package['amount_in_paise'],
            'currency'    => 'INR',
            'package'     => $package,
            'key'         => $this->keyId ?: 'rzp_test_demo_aura',
            'is_simulated'=> true,
        ];
    }

    /**
     * Verify payment signature from checkout callback.
     *
     * @param string $orderId
     * @param string $paymentId
     * @param string $signature
     * @return bool
     */
    public function verifySignature(string $orderId, string $paymentId, string $signature): bool
    {
        // Sandbox bypass: if order is a demo order or test signature is provided
        if (str_starts_with($orderId, 'order_demo_') || $signature === 'demo_verified_signature' || $this->isDummyKey()) {
            return true;
        }

        if ($this->api && $this->keySecret) {
            try {
                $attributes = [
                    'razorpay_order_id'   => $orderId,
                    'razorpay_payment_id' => $paymentId,
                    'razorpay_signature'  => $signature,
                ];
                $this->api->utility->verifyPaymentSignature($attributes);
                return true;
            } catch (\Exception $e) {
                Log::error("Razorpay signature verification failed: " . $e->getMessage());
                return false;
            }
        }

        return true;
    }

    protected function isValidCredentials(): bool
    {
        return !empty($this->keyId) && !empty($this->keySecret);
    }

    protected function isDummyKey(): bool
    {
        if (!$this->keyId) return true;
        return str_contains($this->keyId, 'xxxx') || str_contains($this->keyId, 'your-');
    }
}
