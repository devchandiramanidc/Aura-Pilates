import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { useAuth } from '../../hooks/useAuth';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { openRazorpayCheckout } from '../../utils/razorpay';
import LoadingSpinner from '../common/LoadingSpinner';
import { Check, ShieldCheck, Zap, CreditCard, Sparkles, RefreshCw } from 'lucide-react';

const PackagesPayment = ({ onToast }) => {
  const [packages, setPackages] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingPkg, setProcessingPkg] = useState(null);
  const { user, updateUser } = useAuth();

  const fetchBillingData = async () => {
    try {
      setLoading(true);
      const [pkgRes, payRes] = await Promise.all([
        api.get('/packages'),
        api.get('/payments'),
      ]);

      if (pkgRes.data.success) {
        setPackages(pkgRes.data.packages || []);
      }
      if (payRes.data.success) {
        setPayments(payRes.data.payments || []);
      }
    } catch (err) {
      onToast('Failed to load packages: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBillingData();
  }, []);

  const handleBuyPackage = async (pkg) => {
    setProcessingPkg(pkg.id);
    try {
      // 1. Create order on backend
      const orderRes = await api.post('/payments/create-order', {
        package_id: pkg.id,
      });

      if (!orderRes.data.success) {
        throw new Error(orderRes.data.message || 'Could not initiate checkout');
      }

      const { order_id, amount, currency, key_id, package: pkgData } = orderRes.data;

      // 2. Open Razorpay modal
      await openRazorpayCheckout({
        orderId: order_id,
        amount: amount,
        currency: currency,
        keyId: key_id,
        packageName: pkgData.name,
        user: user,
        onSuccess: async (razorpayResponse) => {
          try {
            // 3. Verify on backend
            const verifyRes = await api.post('/payments/verify', {
              razorpay_order_id: razorpayResponse.razorpay_order_id,
              razorpay_payment_id: razorpayResponse.razorpay_payment_id,
              razorpay_signature: razorpayResponse.razorpay_signature,
              package_id: pkg.id,
            });

            if (verifyRes.data.success) {
              onToast(
                `Payment verified! Added ${pkg.credits} session credits to your account.`,
                'success'
              );
              if (verifyRes.data.credits !== undefined) {
                updateUser({ credits: verifyRes.data.credits, fee_status: 'paid' });
              }
              fetchBillingData();
            } else {
              onToast(verifyRes.data.message || 'Signature verification failed', 'error');
            }
          } catch (err) {
            onToast('Verification error: ' + (err.response?.data?.message || err.message), 'error');
          } finally {
            setProcessingPkg(null);
          }
        },
        onDismiss: () => {
          setProcessingPkg(null);
        },
      });
    } catch (err) {
      onToast(err.response?.data?.message || err.message || 'Checkout failed', 'error');
      setProcessingPkg(null);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading studio pricing & packages..." />;
  }

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Credits Banner */}
      <div className="bg-gradient-to-r from-sage-800 to-sage-900 rounded-2xl p-6 text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-sage-300 font-semibold">
            Member Billing Status
          </span>
          <h2 className="text-2xl font-bold mt-1">
            {user?.credits ?? 0} <span className="font-light text-sage-200 text-lg">Active Session Credits</span>
          </h2>
          <p className="text-xs text-sage-300 mt-1">
            Valid across all Balanced Body Reformers, Cadillac Trapeze, and Mat sessions.
          </p>
        </div>
        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-xs text-white">
          <ShieldCheck className="w-4 h-4 text-sage-300" />
          <span>Demo Razorpay Sandbox Enabled</span>
        </div>
      </div>

      {/* Package Pricing Cards */}
      <div>
        <div className="mb-4">
          <h3 className="text-2xl font-serif font-medium text-aura-900 tracking-wide">
            Choose a Pilates Pack
          </h3>
          <p className="text-xs text-aura-500">
            Transparent pricing. No hidden registration fees or lock-ins.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {packages.map((pkg) => {
            const isPopular = pkg.id === '10_class_reformer';
            const isProcessing = processingPkg === pkg.id;

            return (
              <div
                key={pkg.id}
                className={`relative rounded-2xl p-6 transition-all duration-300 flex flex-col justify-between ${
                  isPopular
                    ? 'bg-white border-2 border-sage-600 shadow-md ring-4 ring-sage-50'
                    : 'bg-white border border-aura-200 shadow-xs hover:border-aura-300 hover:shadow-sm'
                }`}
              >
                {isPopular && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                    <span className="bg-sage-600 text-white text-[10px] uppercase tracking-wider font-bold px-3 py-0.5 rounded-full shadow-xs flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      Most Popular
                    </span>
                  </div>
                )}

                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-aura-400">
                    {pkg.credits === 999 ? 'Unlimited Access' : `${pkg.credits} Pilates Session${pkg.credits > 1 ? 's' : ''}`}
                  </div>
                  <h4 className="text-lg font-bold text-aura-900 mt-1">{pkg.name}</h4>
                  <p className="text-xs text-aura-500 mt-1 min-h-[32px]">{pkg.description}</p>

                  <div className="my-6">
                    <span className="text-3xl font-extrabold text-aura-900">
                      {formatCurrency(pkg.price)}
                    </span>
                    <span className="text-xs text-aura-400 ml-1.5">
                      / {pkg.validity_days} days validity
                    </span>
                  </div>

                  <ul className="space-y-2.5 text-xs text-aura-600 mb-6">
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-sage-600 flex-shrink-0" />
                      <span>{pkg.credits === 999 ? 'Unlimited Reformer & Mat' : `${pkg.credits} Studio Apparatus Classes`}</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-sage-600 flex-shrink-0" />
                      <span>One-click mobile rescheduling</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-sage-600 flex-shrink-0" />
                      <span>Spine health & medical history tracking</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-sage-600 flex-shrink-0" />
                      <span>WhatsApp reminders before each class</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleBuyPackage(pkg)}
                  className={`w-full py-3 px-4 rounded-xl font-semibold text-xs tracking-wider uppercase transition-all flex items-center justify-center gap-2 shadow-sm ${
                    isPopular
                      ? 'bg-sage-600 hover:bg-sage-700 text-white'
                      : 'bg-aura-800 hover:bg-aura-900 text-white'
                  } disabled:opacity-50`}
                >
                  {isProcessing ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4" />
                      <span>Purchase with Razorpay</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Payment History Table */}
      <div className="bg-white rounded-2xl border border-aura-200 overflow-hidden shadow-xs">
        <div className="p-5 border-b border-aura-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-aura-900">Billing History</h3>
            <p className="text-xs text-aura-500">Receipts and Razorpay transactions ledger</p>
          </div>
          <span className="text-xs font-medium text-aura-400">{payments.length} transactions</span>
        </div>

        {payments.length === 0 ? (
          <div className="p-8 text-center text-xs text-aura-400">
            No past transactions found for your account.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-aura-50/70 border-b border-aura-100 text-aura-600 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4">Package</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aura-100 text-aura-800">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-aura-50/40 transition-colors">
                    <td className="py-3 px-4 font-medium text-aura-900">{p.package_name}</td>
                    <td className="py-3 px-4 font-semibold">{formatCurrency(p.amount)}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-aura-500">
                      {p.razorpay_order_id || 'N/A'}
                    </td>
                    <td className="py-3 px-4 text-aura-500">{formatDate(p.created_at)}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <Check className="w-3 h-3" />
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default PackagesPayment;
