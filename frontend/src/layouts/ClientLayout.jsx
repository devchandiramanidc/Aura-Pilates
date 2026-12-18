import React, { useState } from 'react';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import { Calendar, CreditCard, Sparkles, HeartPulse } from 'lucide-react';

const CLIENT_NAV_ITEMS = [
  { id: 'schedule', label: 'My Schedule', icon: Calendar },
  { id: 'packages', label: 'Packages & Billing', icon: CreditCard },
  { id: 'events', label: 'Special Events', icon: Sparkles },
  { id: 'medical', label: 'My Medical Profile', icon: HeartPulse },
];

const ClientLayout = ({ activeTab, onSelectTab, children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-aura-50 flex flex-col">
      <Navbar onMenuClick={() => setSidebarOpen(true)} />

      <div className="flex-1 flex">
        <Sidebar
          items={CLIENT_NAV_ITEMS}
          activeTab={activeTab}
          onSelectTab={onSelectTab}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          roleTitle="Client Portal"
        />

        <main className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

export default ClientLayout;
