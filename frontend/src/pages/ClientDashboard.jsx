import React, { useState } from 'react';
import ClientLayout from '../layouts/ClientLayout';
import MySchedule from '../components/client/MySchedule';
import PackagesPayment from '../components/client/PackagesPayment';
import SpecialEvents from '../components/client/SpecialEvents';
import MedicalProfile from '../components/client/MedicalProfile';
import Toast from '../components/common/Toast';

const ClientDashboard = () => {
  const [activeTab, setActiveTab] = useState('schedule');
  const [toast, setToast] = useState({ message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast({ message: '', type: 'success' });
    }, 5000);
  };

  return (
    <ClientLayout activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === 'schedule' && <MySchedule onToast={showToast} />}
      {activeTab === 'packages' && <PackagesPayment onToast={showToast} />}
      {activeTab === 'events' && <SpecialEvents onToast={showToast} />}
      {activeTab === 'medical' && <MedicalProfile onToast={showToast} />}

      {toast.message && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ message: '', type: 'success' })}
        />
      )}
    </ClientLayout>
  );
};

export default ClientDashboard;
