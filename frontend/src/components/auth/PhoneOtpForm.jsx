import React, { useState, useRef, useEffect } from 'react';
import api from '../../api/axios';
import { useAuth } from '../../hooks/useAuth';
import { Phone, ArrowRight, ShieldCheck, RefreshCw } from 'lucide-react';

const PhoneOtpForm = ({ onError, onSuccess }) => {
  const [phone, setPhone] = useState('+919800000003');
  const [step, setStep] = useState('phone'); // 'phone' | 'otp'
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const otpInputsRef = useRef([]);
  const { loginWithAuthData } = useAuth();

  useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSendOtp = async (e) => {
    e?.preventDefault();
    if (!phone || phone.length < 10) {
      onError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);
    try {
      const formatted = phone.startsWith('+') ? phone : '+91' + phone.replace(/^0+/, '');
      const response = await api.post('/auth/send-otp', { phone: formatted });
      if (response.data.success) {
        setStep('otp');
        setCountdown(60);
        onSuccess(response.data.message || 'OTP dispatched to your mobile number.');
      } else {
        onError(response.data.message || 'Could not send OTP');
      }
    } catch (err) {
      onError(err.response?.data?.message || 'Error communicating with SMS gateway');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, val) => {
    const digit = val.replace(/[^0-9]/g, '').slice(-1);
    const updated = [...otp];
    updated[index] = digit;
    setOtp(updated);

    // Auto-focus next box
    if (digit && index < 5) {
      otpInputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpInputsRef.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e) => {
    e?.preventDefault();
    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      onError('Please enter all 6 digits of the verification code.');
      return;
    }

    setLoading(true);
    try {
      const formatted = phone.startsWith('+') ? phone : '+91' + phone.replace(/^0+/, '');
      const response = await api.post('/auth/verify-otp', {
        phone: formatted,
        otp: otpCode,
      });

      if (response.data.success && response.data.token) {
        onSuccess('Verified successfully! Welcome to AuraPilates.');
        loginWithAuthData(response.data.token, response.data.user);
      } else {
        onError(response.data.message || 'Verification failed. Try sandbox code 778899.');
      }
    } catch (err) {
      onError(err.response?.data?.message || 'Invalid or expired OTP code');
    } finally {
      setLoading(false);
    }
  };

  const fillSandboxOtp = () => {
    setOtp(['7', '7', '8', '8', '9', '9']);
  };

  return (
    <div className="space-y-5">
      {step === 'phone' ? (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-aura-600 mb-1.5">
              Mobile Number
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-aura-400">
                <Phone className="w-4 h-4" />
              </div>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98200 12345"
                required
                className="w-full pl-10 pr-4 py-3 bg-white border border-aura-200 rounded-xl text-aura-900 placeholder-aura-300 text-sm focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600 transition-all"
              />
            </div>
            <p className="text-[11px] text-aura-500 mt-1.5">
              We'll send a 6-digit confirmation code via SMS/WhatsApp.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-sage-600 hover:bg-sage-700 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50"
          >
            {loading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <span>Get Verification Code</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-aura-600">
                6-Digit Security Code
              </label>
              <button
                type="button"
                onClick={() => setStep('phone')}
                className="text-xs text-sage-700 hover:underline font-medium"
              >
                Change Number
              </button>
            </div>

            <div className="flex justify-between gap-2">
              {otp.map((digit, i) => (
                <input
                  key={i}
                  ref={(el) => (otpInputsRef.current[i] = el)}
                  type="text"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(i, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(i, e)}
                  className="w-12 h-14 text-center text-xl font-bold bg-white border border-aura-200 rounded-xl text-aura-900 focus:outline-none focus:ring-2 focus:ring-sage-500 focus:border-sage-600 transition-all"
                />
              ))}
            </div>
          </div>

          {/* Sandbox Bypass Banner */}
          <div className="p-3 rounded-xl bg-sage-50 border border-sage-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-sage-700 flex-shrink-0" />
              <span className="text-xs text-sage-800">
                Sandbox Bypass Code: <strong className="font-mono text-sage-900">778899</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={fillSandboxOtp}
              className="text-xs font-semibold text-sage-700 hover:text-sage-900 underline"
            >
              Autofill
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-sage-600 hover:bg-sage-700 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50"
          >
            {loading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <span>Verify & Enter Studio</span>
            )}
          </button>

          <div className="text-center">
            {countdown > 0 ? (
              <p className="text-xs text-aura-500">Resend code in {countdown}s</p>
            ) : (
              <button
                type="button"
                onClick={handleSendOtp}
                className="text-xs text-sage-700 font-semibold hover:underline"
              >
                Resend Code
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};

export default PhoneOtpForm;
