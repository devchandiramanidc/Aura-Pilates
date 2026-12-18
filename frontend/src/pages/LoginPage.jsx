import React, { useState } from 'react';
import AuthLayout from '../layouts/AuthLayout';
import PhoneOtpForm from '../components/auth/PhoneOtpForm';
import EmailLoginForm from '../components/auth/EmailLoginForm';
import Toast from '../components/common/Toast';
import { Phone, Mail, Sparkles } from 'lucide-react';

const LoginPage = () => {
  const [activeTab, setActiveTab] = useState('phone'); // 'phone' | 'email'
  const [toast, setToast] = useState({ message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast({ message: '', type: 'success' });
    }, 5000);
  };

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xl font-light tracking-wider text-aura-900 font-serif">AURA</span>
            <span className="text-xl font-normal tracking-wide text-sage-700">PILATES</span>
          </div>
          <h2 className="text-lg font-bold text-aura-900">Sign in to your account</h2>
          <p className="text-xs text-aura-500 mt-0.5">
            Access your bookings, studio packages, or instructor timetable.
          </p>
        </div>

        {/* Dual Login Tabs */}
        <div className="flex p-1 bg-aura-100 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('phone')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
              activeTab === 'phone'
                ? 'bg-white text-aura-900 shadow-xs'
                : 'text-aura-600 hover:text-aura-900'
            }`}
          >
            <Phone className="w-3.5 h-3.5 text-sage-600" />
            <span>Phone OTP Login</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('email')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
              activeTab === 'email'
                ? 'bg-white text-aura-900 shadow-xs'
                : 'text-aura-600 hover:text-aura-900'
            }`}
          >
            <Mail className="w-3.5 h-3.5 text-sage-600" />
            <span>Email + Password</span>
          </button>
        </div>

        {/* Form Container */}
        {activeTab === 'phone' ? (
          <PhoneOtpForm
            onError={(msg) => showToast(msg, 'error')}
            onSuccess={(msg) => showToast(msg, 'success')}
          />
        ) : (
          <EmailLoginForm
            onError={(msg) => showToast(msg, 'error')}
            onSuccess={(msg) => showToast(msg, 'success')}
          />
        )}
      </div>

      {toast.message && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ message: '', type: 'success' })}
        />
      )}
    </AuthLayout>
  );
};

export default LoginPage;
