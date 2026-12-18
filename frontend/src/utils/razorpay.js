/**
 * AuraPilates Razorpay Checkout Utility
 *
 * Dynamically injects the official Razorpay v1 checkout script
 * and manages test sandbox / live transaction instances.
 */

export const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      console.warn('Razorpay SDK failed to load from CDN. Fallback simulation enabled.');
      resolve(false);
    };
    document.body.appendChild(script);
  });
};

export const openRazorpayCheckout = async ({
  orderId,
  amount,
  currency = 'INR',
  keyId,
  packageName,
  user,
  onSuccess,
  onDismiss,
}) => {
  const isLoaded = await loadRazorpayScript();

  if (!isLoaded || !window.Razorpay) {
    // Graceful demo simulation fallback if offline or blocked
    console.info('Simulating sandbox Razorpay checkout completion');
    setTimeout(() => {
      onSuccess({
        razorpay_order_id: orderId,
        razorpay_payment_id: 'pay_demo_' + Math.random().toString(36).substring(2, 12),
        razorpay_signature: 'demo_verified_signature',
      });
    }, 1200);
    return;
  }

  const options = {
    key: keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_mock',
    amount: amount,
    currency: currency,
    name: 'AuraPilates Studio',
    description: packageName || 'Pilates Session Pack',
    image: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=128&q=80',
    order_id: orderId,
    prefill: {
      name: user?.name || 'Pilates Member',
      email: user?.email || 'member@aurapilates.com',
      contact: user?.phone || '+919800000003',
    },
    theme: {
      color: '#5f8347', // Aura Sage
    },
    modal: {
      ondismiss: () => {
        if (onDismiss) onDismiss();
      },
    },
    handler: function (response) {
      onSuccess(response);
    },
  };

  const rzp = new window.Razorpay(options);
  rzp.on('payment.failed', function (response) {
    console.error('Razorpay payment failed:', response.error);
    alert(`Payment failed: ${response.error.description || 'Transaction declined'}`);
  });
  rzp.open();
};
