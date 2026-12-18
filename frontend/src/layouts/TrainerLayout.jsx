import React, { useState } from 'react';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import { Calendar, HeartPulse } from 'lucide-react';

const TRAINER_NAV_ITEMS = [
  { id: 'timetable', label: 'Class Timetable', icon: Calendar },
  { id: 'medical', label: 'Client Medical Sheets', icon: HeartPulse },
];

const TrainerLayout = ({ activeTab, onSelectTab, children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-aura-50 flex flex-col">
      <Navbar onMenuClick={() => setSidebarOpen(true)} />

      <div className="flex-1 flex">
        <Sidebar
          items={TRAINER_NAV_ITEMS}
          activeTab={activeTab}
          onSelectTab={onSelectTab}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          roleTitle="Trainer Portal"
        />

        <main className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

export default TrainerLayout;
