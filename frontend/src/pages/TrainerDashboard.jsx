import React, { useState } from 'react';
import TrainerLayout from '../layouts/TrainerLayout';
import Timetable from '../components/trainer/Timetable';
import ClientMedicalSheet from '../components/trainer/ClientMedicalSheet';
import Toast from '../components/common/Toast';

const TrainerDashboard = () => {
  const [activeTab, setActiveTab] = useState('timetable');
  const [toast, setToast] = useState({ message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast({ message: '', type: 'success' });
    }, 5000);
  };

  return (
    <TrainerLayout activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === 'timetable' && <Timetable onToast={showToast} />}
      {activeTab === 'medical' && <ClientMedicalSheet onToast={showToast} />}

      {toast.message && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ message: '', type: 'success' })}
        />
      )}
    </TrainerLayout>
  );
};

export default TrainerDashboard;
