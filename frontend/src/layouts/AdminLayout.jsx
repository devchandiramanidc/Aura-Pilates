import React, { useState } from 'react';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import { LayoutDashboard, Users, Calendar, MessageSquare } from 'lucide-react';

const ADMIN_NAV_ITEMS = [
  { id: 'overview', label: 'Studio Overview', icon: LayoutDashboard },
  { id: 'directory', label: 'User Directory', icon: Users, badge: '45' },
  { id: 'scheduler', label: 'Class Scheduler', icon: Calendar },
  { id: 'whatsapp', label: 'WhatsApp Center', icon: MessageSquare, badge: 'Meta' },
];

const AdminLayout = ({ activeTab, onSelectTab, children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-aura-50 flex flex-col">
      <Navbar onMenuClick={() => setSidebarOpen(true)} />

      <div className="flex-1 flex">
        <Sidebar
          items={ADMIN_NAV_ITEMS}
          activeTab={activeTab}
          onSelectTab={onSelectTab}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          roleTitle="Admin Studio Manager"
        />

        <main className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
