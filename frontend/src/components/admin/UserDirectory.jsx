import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { cachedGet, getCachedSync } from '../../api/cache';
import LoadingSpinner from '../common/LoadingSpinner';
import Modal from '../common/Modal';
import {
  Search,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  Edit,
  RefreshCw,
  Download,
  MessageSquare,
  HeartPulse,
} from 'lucide-react';

const UserDirectory = ({ onToast }) => {
  const cachedUsers = getCachedSync('/users', { search: '', role: 'all', fee_status: 'all' });
  const [users, setUsers] = useState(cachedUsers?.users || []);
  const [totalCount, setTotalCount] = useState(cachedUsers?.total_count || 0);
  const [loading, setLoading] = useState(!cachedUsers);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [feeFilter, setFeeFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [editingUser, setEditingUser] = useState(null);
  const [medicalModal, setMedicalModal] = useState({ open: false, user: null, record: null, loading: false });
  const [nudgingId, setNudgingId] = useState(null);
  const [updating, setUpdating] = useState(false);

  const fetchUsers = async (force = false) => {
    try {
      if (users.length === 0) setLoading(true);
      const data = await cachedGet('/users', {
        params: {
          search,
          role: roleFilter,
          fee_status: feeFilter,
        },
        force,
      });
      if (data?.success) {
        setUsers(data.users || []);
        setTotalCount(data.total_count || 0);
      }
    } catch (err) {
      onToast('Error loading user directory: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter, feeFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchUsers();
  };

  const handleExportCsv = () => {
    if (users.length === 0) {
      onToast('No members to export.', 'warning');
      return;
    }
    const headers = ['Name', 'Email', 'Phone', 'Role', 'Assigned Batch', 'Fee Status', 'Credits', 'Medical Alert'];
    const rows = users.map((u) => [
      `"${(u.name || '').replace(/"/g, '""')}"`,
      `"${(u.email || '').replace(/"/g, '""')}"`,
      `"${(u.phone || '').replace(/"/g, '""')}"`,
      u.role || 'client',
      `"${(u.batch || '').replace(/"/g, '""')}"`,
      u.fee_status || 'due',
      u.credits ?? 0,
      u.has_medical_alert ? 'Yes' : 'Clear',
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `aurapilates-members-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onToast(`Exported ${users.length} member records to CSV.`, 'success');
  };

  const handleQuickWhatsApp = async (u) => {
    setNudgingId(u.id);
    const isDue = (u.fee_status || '').toLowerCase() === 'due';
    const template = isDue ? 'payment_due' : 'schedule_reminder';
    try {
      const res = await api.post('/whatsapp/send', {
        user_ids: [u.id],
        template,
        params: {
          session_title: u.batch || 'Morning Reformer Session',
          time: 'Tomorrow at 07:30 AM',
          amount: '₹7,500',
          package: '10-Class Reformer Renewal Pack',
        },
      });
      if (res.data.success) {
        onToast(
          `WhatsApp ${isDue ? 'payment reminder' : 'schedule alert'} sent to ${u.name}.`,
          'success'
        );
      }
    } catch (err) {
      onToast('Could not send WhatsApp reminder: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setNudgingId(null);
    }
  };

  const handleViewMedical = async (u) => {
    setMedicalModal({ open: true, user: u, record: null, loading: true });
    try {
      const res = await api.get(`/medical-records/${u.id}`);
      if (res.data.success) {
        setMedicalModal({ open: true, user: u, record: res.data.record, loading: false });
      }
    } catch {
      setMedicalModal({ open: true, user: u, record: null, loading: false });
      onToast('Failed to load medical record.', 'error');
    }
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setUpdating(true);
    try {
      const res = await api.put(`/users/${editingUser.id}`, {
        name: editingUser.name,
        phone: editingUser.phone,
        batch: editingUser.batch,
        fee_status: editingUser.fee_status,
        credits: parseInt(editingUser.credits, 10) || 0,
        role: editingUser.role,
      });

      if (res.data.success) {
        onToast('Member details updated successfully', 'success');
        setEditingUser(null);
        fetchUsers();
      }
    } catch (err) {
      onToast('Failed to update member: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setUpdating(false);
    }
  };

  // Pagination (10 per page)
  const pageSize = 10;
  const totalPages = Math.ceil(users.length / pageSize) || 1;
  const paginatedUsers = users.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  if (loading && users.length === 0) {
    return <LoadingSpinner text="Loading studio master user directory..." />;
  }

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-aura-200">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-serif font-medium text-aura-900 tracking-wide">
              Master User Directory
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sage-100 text-sage-900 border border-sage-200">
              {totalCount || users.length} Members
            </span>
          </div>
          <p className="text-sm text-aura-500 mt-0.5">
            Full studio oversight, fee clearance status, apparatus batch assignments, and spine health alerts.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-aura-100 text-aura-800 border border-aura-300 text-xs font-semibold shadow-xs transition-all"
        >
          <Download className="w-4 h-4 text-sage-700" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-aura-200 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <Search className="w-4 h-4 text-aura-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or mobile number..."
            className="w-full pl-10 pr-20 py-2 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1.5 px-3 py-1 bg-sage-600 hover:bg-sage-700 text-white rounded-lg text-xs font-medium transition-colors"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-800 font-medium focus:outline-none focus:ring-2 focus:ring-sage-500/20"
          >
            <option value="all">All Roles</option>
            <option value="client">Clients Only</option>
            <option value="trainer">Trainers Only</option>
            <option value="admin">Admins Only</option>
          </select>

          <select
            value={feeFilter}
            onChange={(e) => {
              setFeeFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-800 font-medium focus:outline-none focus:ring-2 focus:ring-sage-500/20"
          >
            <option value="all">All Fee Status</option>
            <option value="paid">Paid ✅</option>
            <option value="due">Due / Pending ⚠️</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-aura-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-aura-50/80 border-b border-aura-200 text-aura-700 font-semibold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Member Name</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Assigned Batch</th>
                <th className="py-3.5 px-4">Fee Status</th>
                <th className="py-3.5 px-4">Credits</th>
                <th className="py-3.5 px-4">Medical Alert</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-aura-100 text-aura-800">
              {paginatedUsers.map((u) => {
                const isPaid = (u.fee_status || '').toLowerCase() === 'paid';
                const hasAlert = u.has_medical_alert;

                return (
                  <tr key={u.id} className="hover:bg-aura-50/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-aura-900">{u.name}</div>
                      <div className="text-[11px] text-aura-400">{u.email || 'No email registered'}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-aura-600">
                      {u.phone || 'N/A'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="capitalize font-semibold text-[10px] px-2 py-0.5 rounded-full bg-aura-100 text-aura-800 border border-aura-200">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-aura-700 font-medium">
                      {u.batch || 'General Batch'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          isPaid
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-rose-50 text-rose-800 border-rose-200'
                        }`}
                      >
                        {isPaid ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                        {isPaid ? 'PAID' : 'DUE'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-aura-900">
                      {u.credits ?? 0}
                    </td>
                    <td className="py-3 px-4">
                      {hasAlert ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300">
                          <ShieldAlert className="w-3 h-3 text-amber-600" />
                          Alert Logged
                        </span>
                      ) : (
                        <span className="text-[10px] text-aura-400">Clear</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleViewMedical(u)}
                          className="p-1.5 rounded-lg text-aura-500 hover:text-amber-700 hover:bg-amber-50 transition-colors"
                          title="Inspect Medical Sheet"
                        >
                          <HeartPulse className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleQuickWhatsApp(u)}
                          disabled={nudgingId === u.id}
                          className="p-1.5 rounded-lg text-aura-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors disabled:opacity-40"
                          title={isPaid ? 'Send Schedule Reminder' : 'Send Payment Due Alert'}
                        >
                          {nudgingId === u.id ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                          ) : (
                            <MessageSquare className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() => setEditingUser(u)}
                          className="p-1.5 rounded-lg text-aura-500 hover:text-sage-700 hover:bg-sage-50 transition-colors"
                          title="Edit Member"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-aura-100 flex items-center justify-between text-xs text-aura-600">
          <div>
            Showing {(currentPage - 1) * pageSize + 1} to{' '}
            {Math.min(currentPage * pageSize, users.length)} of {users.length} members
          </div>
          <div className="flex items-center gap-1">
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => p - 1)}
              className="px-3 py-1 rounded-lg border border-aura-200 disabled:opacity-40 hover:bg-aura-50 transition-colors"
            >
              Previous
            </button>
            <span className="px-2 font-medium">
              Page {currentPage} of {totalPages}
            </span>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => p + 1)}
              className="px-3 py-1 rounded-lg border border-aura-200 disabled:opacity-40 hover:bg-aura-50 transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Edit User Modal */}
      <Modal
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
        title={`Edit Member: ${editingUser?.name || ''}`}
        maxWidth="max-w-md"
      >
        {editingUser && (
          <form onSubmit={handleSaveUser} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-aura-700 mb-1">Full Name</label>
              <input
                type="text"
                value={editingUser.name}
                onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
              />
            </div>

            <div>
              <label className="block font-semibold text-aura-700 mb-1">Mobile Number</label>
              <input
                type="text"
                value={editingUser.phone}
                onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-aura-700 mb-1">Assigned Batch</label>
              <input
                type="text"
                value={editingUser.batch || ''}
                onChange={(e) => setEditingUser({ ...editingUser, batch: e.target.value })}
                className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Fee Status</label>
                <select
                  value={editingUser.fee_status || 'due'}
                  onChange={(e) => setEditingUser({ ...editingUser, fee_status: e.target.value })}
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                >
                  <option value="paid">Paid</option>
                  <option value="due">Due / Pending</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-aura-700 mb-1">Session Credits</label>
                <input
                  type="number"
                  min="0"
                  value={editingUser.credits ?? 0}
                  onChange={(e) => setEditingUser({ ...editingUser, credits: e.target.value })}
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-aura-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-3.5 py-2 rounded-xl border border-aura-200 text-aura-600 hover:bg-aura-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updating}
                className="px-4 py-2 rounded-xl bg-sage-600 hover:bg-sage-700 text-white font-semibold flex items-center gap-1.5"
              >
                {updating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Inspect Member Medical Record Modal */}
      <Modal
        isOpen={medicalModal.open}
        onClose={() => setMedicalModal({ open: false, user: null, record: null, loading: false })}
        title={`Medical Profile: ${medicalModal.user?.name || ''}`}
        maxWidth="max-w-lg"
      >
        {medicalModal.loading ? (
          <LoadingSpinner size="sm" text="Fetching member spine & health profile..." />
        ) : medicalModal.record ? (
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
              <div className="font-bold text-amber-900 mb-1">Spinal Conditions</div>
              <div className="text-aura-800">
                {medicalModal.record.spinal_conditions || 'None reported'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-aura-50 border border-aura-200">
              <div className="font-bold text-aura-800 mb-1">Injuries & Surgeries</div>
              <div className="text-aura-700">
                <strong>Injuries:</strong> {medicalModal.record.injuries || 'None'}
                <br />
                <strong>Surgeries:</strong> {medicalModal.record.surgeries || 'None'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-aura-50 border border-aura-200">
              <div className="font-bold text-aura-800 mb-1">Pregnancy & Flexibility</div>
              <div className="text-aura-700">
                <strong>Status:</strong> {medicalModal.record.pregnancy_status || 'Not applicable'}
                <br />
                <strong>Flexibility:</strong> {medicalModal.record.flexibility_notes || 'Standard'}
              </div>
            </div>
            {medicalModal.record.emergency_contact?.name && (
              <div className="p-3 rounded-xl bg-white border border-aura-200">
                <div className="font-bold text-aura-800 mb-1">Emergency Contact</div>
                <div className="text-aura-700">
                  {medicalModal.record.emergency_contact.name} (
                  {medicalModal.record.emergency_contact.relation}) —{' '}
                  {medicalModal.record.emergency_contact.phone}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-aura-500 py-4 text-center">
            No medical intake profile recorded for this member.
          </p>
        )}
      </Modal>
    </div>
  );
};

export default UserDirectory;
