import React, { useState } from 'react';
import api from '../../api/axios';
import { useAuth } from '../../hooks/useAuth';
import { Mail, Lock, User, Phone, ArrowRight, RefreshCw, KeyRound } from 'lucide-react';

const EmailLoginForm = ({ onError, onSuccess }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: 'client@aurapilates.com',
    password: 'client123',
    phone: '+919800000003',
    role: 'client',
  });
  const [loading, setLoading] = useState(false);
  const { loginWithAuthData } = useAuth();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isRegister) {
        const response = await api.post('/auth/register', formData);
        if (response.data.success && response.data.token) {
          onSuccess('Account created! Welcome to AuraPilates.');
          loginWithAuthData(response.data.token, response.data.user);
        } else {
          onError(response.data.message || 'Registration failed');
        }
      } else {
        const response = await api.post('/auth/login', {
          email: formData.email,
          password: formData.password,
        });
        if (response.data.success && response.data.token) {
          onSuccess('Welcome back!');
          loginWithAuthData(response.data.token, response.data.user);
        } else {
          onError(response.data.message || 'Invalid email or password');
        }
      }
    } catch (err) {
      onError(err.response?.data?.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  const setDemoCredentials = (role) => {
    if (role === 'admin') {
      setFormData({
        name: 'Aditi Sen',
        email: 'admin@aurapilates.com',
        password: 'admin123',
        phone: '+919800000001',
        role: 'admin',
      });
    } else if (role === 'trainer') {
      setFormData({
        name: 'Natasha Mehta',
        email: 'trainer@aurapilates.com',
        password: 'trainer123',
        phone: '+919800000002',
        role: 'trainer',
      });
    } else {
      setFormData({
        name: 'Priya Sharma',
        email: 'client@aurapilates.com',
        password: 'client123',
        phone: '+919800000003',
        role: 'client',
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Demo Credentials Quick Switcher */}
      <div className="p-3 rounded-xl bg-aura-100/60 border border-aura-200">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-aura-700 mb-2">
          <KeyRound className="w-3.5 h-3.5 text-sage-600" />
          <span>Quick Demo Logins:</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setDemoCredentials('client')}
            className={`py-1 px-2 rounded-lg text-xs font-medium border transition-colors ${
              formData.email.includes('client')
                ? 'bg-sage-600 text-white border-sage-600 shadow-xs'
                : 'bg-white text-aura-700 border-aura-200 hover:bg-aura-50'
            }`}
          >
            Client
          </button>
          <button
            type="button"
            onClick={() => setDemoCredentials('trainer')}
            className={`py-1 px-2 rounded-lg text-xs font-medium border transition-colors ${
              formData.email.includes('trainer')
                ? 'bg-sage-600 text-white border-sage-600 shadow-xs'
                : 'bg-white text-aura-700 border-aura-200 hover:bg-aura-50'
            }`}
          >
            Trainer
          </button>
          <button
            type="button"
            onClick={() => setDemoCredentials('admin')}
            className={`py-1 px-2 rounded-lg text-xs font-medium border transition-colors ${
              formData.email.includes('admin')
                ? 'bg-stone-800 text-white border-stone-800 shadow-xs'
                : 'bg-white text-aura-700 border-aura-200 hover:bg-aura-50'
            }`}
          >
            Admin
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {isRegister && (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-aura-600 mb-1">
              Full Name
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-aura-400">
                <User className="w-4 h-4" />
              </div>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Priya Sharma"
                required={isRegister}
                className="w-full pl-9 pr-3 py-2.5 bg-white border border-aura-200 rounded-xl text-aura-900 text-sm focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-aura-600 mb-1">
            Email Address
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-aura-400">
              <Mail className="w-4 h-4" />
            </div>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="member@aurapilates.com"
              required
              className="w-full pl-9 pr-3 py-2.5 bg-white border border-aura-200 rounded-xl text-aura-900 text-sm focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
            />
          </div>
        </div>

        {isRegister && (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-aura-600 mb-1">
              Mobile Number
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-aura-400">
                <Phone className="w-4 h-4" />
              </div>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="+919820012345"
                className="w-full pl-9 pr-3 py-2.5 bg-white border border-aura-200 rounded-xl text-aura-900 text-sm focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-aura-600 mb-1">
            Password
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-aura-400">
              <Lock className="w-4 h-4" />
            </div>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="••••••••"
              required
              className="w-full pl-9 pr-3 py-2.5 bg-white border border-aura-200 rounded-xl text-aura-900 text-sm focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
            />
          </div>
        </div>

        {isRegister && (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-aura-600 mb-1">
              Select Role
            </label>
            <select
              name="role"
              value={formData.role}
              onChange={handleChange}
              className="w-full px-3 py-2.5 bg-white border border-aura-200 rounded-xl text-aura-900 text-sm focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
            >
              <option value="client">Client (Studio Member)</option>
              <option value="trainer">Trainer (Pilates Instructor)</option>
              <option value="admin">Admin (Studio Manager)</option>
            </select>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 px-4 rounded-xl bg-sage-600 hover:bg-sage-700 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50"
        >
          {loading ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <span>{isRegister ? 'Complete Registration' : 'Sign In with Password'}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="text-center pt-2 border-t border-aura-100">
        <button
          type="button"
          onClick={() => setIsRegister(!isRegister)}
          className="text-xs text-aura-600 hover:text-sage-700 font-medium"
        >
          {isRegister ? 'Already have an account? Sign In' : 'New to AuraPilates? Create an Account'}
        </button>
      </div>
    </div>
  );
};

export default EmailLoginForm;
