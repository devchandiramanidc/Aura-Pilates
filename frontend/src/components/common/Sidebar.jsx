import React from 'react';
import { X } from 'lucide-react';

const Sidebar = ({ items, activeTab, onSelectTab, isOpen, onClose, roleTitle }) => {
  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-aura-900/30 backdrop-blur-sm md:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed md:sticky top-0 md:top-[61px] left-0 z-40 h-full md:h-[calc(100vh-61px)] w-64 bg-white border-r border-aura-200 p-5 flex flex-col justify-between transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between md:hidden pb-3 border-b border-aura-100">
            <span className="text-xs uppercase tracking-widest font-semibold text-aura-400">
              {roleTitle || 'Portal Navigation'}
            </span>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-aura-500 hover:bg-aura-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="hidden md:block">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-aura-400 px-3">
              {roleTitle || 'Studio Navigation'}
            </p>
          </div>

          <nav className="space-y-1.5">
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    if (onClose) onClose();
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-sage-50 text-sage-900 font-semibold border-l-4 border-sage-600 shadow-xs'
                      : 'text-aura-600 hover:text-aura-900 hover:bg-aura-50'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 transition-colors ${
                      isActive ? 'text-sage-700' : 'text-aura-400'
                    }`}
                  />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-sage-200 text-sage-900">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3.5 rounded-2xl bg-aura-50 border border-aura-200/80">
          <div className="text-[11px] font-medium text-aura-500 uppercase tracking-wider">Aura Studio Hub</div>
          <div className="text-xs text-aura-700 mt-1">Reformer • Cadillac • Mat Core</div>
          <div className="text-[10px] text-aura-400 mt-2">© 2026 AuraPilates Wellness</div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
