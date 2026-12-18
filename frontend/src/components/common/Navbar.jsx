import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getInitials } from '../../utils/helpers';
import { Sparkles, LogOut, Menu, Shield, Dumbbell, User as UserIcon } from 'lucide-react';

const Navbar = ({ onMenuClick }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const roleBadgeColors = {
    admin: 'bg-stone-800 text-stone-100',
    trainer: 'bg-sage-600 text-white',
    client: 'bg-aura-200 text-aura-800',
  };

  const isAdmin = user?.role?.toLowerCase() === 'admin';
  const currentPortal = location.pathname.startsWith('/admin')
    ? 'admin'
    : location.pathname.startsWith('/trainer')
    ? 'trainer'
    : 'client';

  return (
    <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-aura-200/90 px-4 sm:px-8 py-3 flex items-center justify-between">
      <div className="flex items-center gap-3">
        {onMenuClick && (
          <button
            onClick={onMenuClick}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 rounded-xl text-aura-600 hover:bg-aura-100 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate(`/${user?.role?.toLowerCase() || 'client'}`)}
          className="flex items-center gap-2.5 text-left group"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-sage-700 via-sage-500 to-aura-400 flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xl font-medium tracking-wider text-aura-900 font-serif">AURA</span>
            <span className="text-sm font-semibold tracking-[0.2em] text-sage-700 ml-1.5 uppercase">Pilates</span>
          </div>
        </button>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-4">
        {/* Admin Quick Portal Switcher */}
        {isAdmin && (
          <div className="hidden lg:flex items-center gap-1 bg-aura-100/90 p-1 rounded-xl border border-aura-200/80">
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                currentPortal === 'admin'
                  ? 'bg-stone-800 text-white shadow-xs'
                  : 'text-aura-600 hover:text-aura-900'
              }`}
            >
              <Shield className="w-3 h-3" />
              <span>Admin</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/trainer')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                currentPortal === 'trainer'
                  ? 'bg-sage-600 text-white shadow-xs'
                  : 'text-aura-600 hover:text-aura-900'
              }`}
            >
              <Dumbbell className="w-3 h-3" />
              <span>Trainer</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/client')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                currentPortal === 'client'
                  ? 'bg-white text-aura-900 shadow-xs'
                  : 'text-aura-600 hover:text-aura-900'
              }`}
            >
              <UserIcon className="w-3 h-3" />
              <span>Client</span>
            </button>
          </div>
        )}

        {/* Active Credits for Clients */}
        {user?.role === 'client' && (
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-sage-50 border border-sage-200 text-xs font-semibold text-sage-800">
            <span className="w-2 h-2 rounded-full bg-sage-500 animate-pulse" />
            <span>{user?.credits ?? 0} Credits Available</span>
          </div>
        )}

        {/* User Info & Avatar */}
        <div className="flex items-center gap-3 pl-2 sm:pl-4 border-l border-aura-200">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-aura-200 to-aura-100 border border-aura-300 flex items-center justify-center text-xs font-bold text-aura-800 shadow-xs">
            {getInitials(user?.name)}
          </div>
          <div className="hidden md:block text-left">
            <div className="text-sm font-semibold text-aura-900 leading-tight">{user?.name}</div>
            <div className="flex items-center gap-2 mt-0.5">
              <span
                className={`text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full ${
                  roleBadgeColors[user?.role] || 'bg-aura-100 text-aura-700'
                }`}
              >
                {user?.role}
              </span>
            </div>
          </div>
        </div>

        {/* Logout */}
        <button
          onClick={logout}
          title="Sign out of AuraPilates"
          className="p-2 rounded-xl text-aura-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
};

export default Navbar;
