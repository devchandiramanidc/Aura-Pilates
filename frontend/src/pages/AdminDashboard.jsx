import React, { useState } from 'react';
import AdminLayout from '../layouts/AdminLayout';
import StudioOverview from '../components/admin/StudioOverview';
import UserDirectory from '../components/admin/UserDirectory';
import ClassScheduler from '../components/admin/ClassScheduler';
import WhatsAppCenter from '../components/admin/WhatsAppCenter';
import Toast from '../components/common/Toast';

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [toast, setToast] = useState({ message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast({ message: '', type: 'success' });
    }, 5000);
  };

  return (
    <AdminLayout activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === 'overview' && (
        <StudioOverview onToast={showToast} onNavigateTab={setActiveTab} />
      )}
      {activeTab === 'directory' && <UserDirectory onToast={showToast} />}
      {activeTab === 'scheduler' && <ClassScheduler onToast={showToast} />}
      {activeTab === 'whatsapp' && <WhatsAppCenter onToast={showToast} />}

      {toast.message && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ message: '', type: 'success' })}
        />
      )}
    </AdminLayout>
  );
};

export default AdminDashboard;
