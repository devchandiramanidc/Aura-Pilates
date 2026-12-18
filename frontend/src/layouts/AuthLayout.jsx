import React from 'react';

const AuthLayout = ({ children }) => {
  return (
    <div className="min-h-screen bg-aura-50 flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-xl border border-aura-200/80 overflow-hidden grid grid-cols-1 md:grid-cols-2">
        {/* Left Visual Panel */}
        <div className="relative hidden md:flex flex-col justify-between p-10 bg-gradient-to-br from-sage-800 via-sage-900 to-aura-900 text-white overflow-hidden">
          <div className="relative z-10">
            <span className="text-xs uppercase tracking-widest text-sage-300 font-semibold">
              Aura Studio Management
            </span>
            <h1 className="text-3xl font-serif font-light tracking-wide mt-2">
              Precision Reformer, Spine Alignment & Core Vitality.
            </h1>
          </div>

          <div className="relative z-10 space-y-4">
            <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 text-xs text-sage-100 leading-relaxed">
              "Pilates develops the body uniformly, corrects wrong postures, restores physical vitality, and elevates the spirit."
              <div className="mt-2 text-[11px] text-sage-300 font-semibold">— Joseph Pilates</div>
            </div>

            <div className="flex items-center gap-6 text-[11px] text-sage-300">
              <div>• 6-Student Reformer Limit</div>
              <div>• WhatsApp Meta Cloud API</div>
              <div>• Razorpay Instant Checkout</div>
            </div>
          </div>

          {/* Background Decorative Circles */}
          <div className="absolute -bottom-20 -right-20 w-80 h-80 rounded-full bg-sage-700/20 blur-3xl pointer-events-none" />
          <div className="absolute top-10 -left-20 w-60 h-60 rounded-full bg-aura-600/20 blur-2xl pointer-events-none" />
        </div>

        {/* Right Form Panel */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          {children}
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
