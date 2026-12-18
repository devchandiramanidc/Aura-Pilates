import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import LoadingSpinner from '../common/LoadingSpinner';
import {
  ShieldAlert,
  Search,
  HeartPulse,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const ClientMedicalSheet = ({ onToast }) => {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [medicalRecord, setMedicalRecord] = useState(null);
  const [search, setSearch] = useState('');
  const [filterAlertOnly, setFilterAlertOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recordLoading, setRecordLoading] = useState(false);

  useEffect(() => {
    const fetchClients = async () => {
      try {
        setLoading(true);
        const res = await api.get('/bookings?scope=studio');
        if (res.data.success) {
          const uniqueClients = [];
          const seen = new Set();

          for (const b of res.data.bookings || []) {
            if (b.user_id && !seen.has(b.user_id)) {
              seen.add(b.user_id);
              uniqueClients.push({
                id: b.user_id,
                name: b.user_name || 'Pilates Member',
                phone: b.user_phone || 'N/A',
                batch: b.session_title || 'Reformer Batch',
                apparatus: b.apparatus || 'reformer',
                has_medical_alert: Boolean(b.has_medical_alert),
              });
            }
          }

          setUsers(uniqueClients);
        }
      } catch (err) {
        onToast('Error loading client directory: ' + err.message, 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchClients();
  }, []);

  const handleSelectClient = async (client) => {
    if (selectedUser?.id === client.id) {
      setSelectedUser(null);
      setMedicalRecord(null);
      return;
    }

    setSelectedUser(client);
    setRecordLoading(true);
    try {
      const res = await api.get(`/medical-records/${client.id}`);
      if (res.data.success) {
        setMedicalRecord(res.data.record);
        // Sync alert status from fresh record
        setUsers((prev) =>
          prev.map((u) =>
            u.id === client.id
              ? { ...u, has_medical_alert: Boolean(res.data.record?.has_alerts) }
              : u
          )
        );
      }
    } catch (err) {
      onToast('Could not fetch medical history for this member', 'warning');
      setMedicalRecord(null);
    } finally {
      setRecordLoading(false);
    }
  };

  const filteredClients = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) || u.phone.includes(search);
    if (filterAlertOnly) {
      return matchesSearch && u.has_medical_alert;
    }
    return matchesSearch;
  });

  if (loading) {
    return <LoadingSpinner text="Loading client health roster..." />;
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="border-b border-aura-200 pb-4">
        <h2 className="text-2xl font-serif font-medium text-aura-900 tracking-wide">
          Client Medical Sheets
        </h2>
        <p className="text-sm text-aura-500 mt-0.5">
          Confidential health profiles, herniation indicators, and spine safety protocols for members
          in your classes.
        </p>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-aura-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name or mobile number..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
          />
        </div>

        <button
          onClick={() => setFilterAlertOnly(!filterAlertOnly)}
          className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-2 ${
            filterAlertOnly
              ? 'bg-amber-100 border-amber-300 text-amber-900 shadow-xs'
              : 'bg-white border-aura-200 text-aura-700 hover:bg-aura-50'
          }`}
        >
          <ShieldAlert className="w-4 h-4 text-amber-600" />
          <span>
            Show Alerts Only ({users.filter((u) => u.has_medical_alert).length})
          </span>
        </button>
      </div>

      {/* Client List */}
      <div className="space-y-3">
        {filteredClients.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-2xl border border-aura-200 text-xs text-aura-400">
            No matching clients found.
          </div>
        ) : (
          filteredClients.map((client) => {
            const isExpanded = selectedUser?.id === client.id;

            return (
              <div
                key={client.id}
                className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden ${
                  isExpanded
                    ? 'border-sage-500 shadow-md ring-2 ring-sage-50'
                    : client.has_medical_alert
                    ? 'border-amber-200 shadow-xs hover:border-amber-300'
                    : 'border-aura-200 shadow-xs hover:border-aura-300'
                }`}
              >
                <div
                  onClick={() => handleSelectClient(client)}
                  className="p-4 cursor-pointer flex flex-wrap items-center justify-between gap-3 hover:bg-aura-50/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-full border flex items-center justify-center text-xs font-bold ${
                        client.has_medical_alert
                          ? 'bg-amber-100 border-amber-300 text-amber-900'
                          : 'bg-aura-100 border-aura-200 text-aura-800'
                      }`}
                    >
                      {client.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-aura-900">{client.name}</h4>
                        {client.has_medical_alert ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                            <ShieldAlert className="w-3 h-3 text-amber-600" />
                            Alert
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" />
                            Cleared
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-aura-500 flex items-center gap-2 mt-0.5">
                        <span>{client.phone}</span>
                        <span>•</span>
                        <span>Batch: {client.batch}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <span className="text-xs font-semibold text-sage-700 bg-sage-50 border border-sage-200 px-2.5 py-1 rounded-lg">
                      {isExpanded ? 'Hide Health Profile' : 'Inspect Health Sheet'}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-aura-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-aura-400" />
                    )}
                  </div>
                </div>

                {/* Expanded Medical Sheet */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-aura-100 bg-aura-50/30">
                    {recordLoading ? (
                      <LoadingSpinner size="sm" text="Fetching confidential medical history..." />
                    ) : medicalRecord ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                        <div className="p-4 rounded-xl bg-white border border-aura-200 space-y-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-amber-800 uppercase tracking-wider">
                            <HeartPulse className="w-4 h-4 text-amber-600" />
                            <span>Spine & Disc Mechanics</span>
                          </div>
                          <p className="text-xs text-aura-800 font-medium">
                            {medicalRecord.spinal_conditions || 'No specific spine condition logged.'}
                          </p>
                        </div>

                        <div className="p-4 rounded-xl bg-white border border-aura-200 space-y-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-aura-800 uppercase tracking-wider">
                            <ShieldAlert className="w-4 h-4 text-aura-600" />
                            <span>Joint Injuries & Surgeries</span>
                          </div>
                          <p className="text-xs text-aura-700">
                            <strong>Injuries:</strong> {medicalRecord.injuries || 'None'}
                            <br />
                            <strong>Surgeries:</strong> {medicalRecord.surgeries || 'None'}
                          </p>
                        </div>

                        <div className="p-4 rounded-xl bg-white border border-aura-200 space-y-2">
                          <div className="text-xs font-bold text-aura-800 uppercase tracking-wider">
                            Pregnancy & Flexibility Notes
                          </div>
                          <p className="text-xs text-aura-700">
                            <strong>Status:</strong> {medicalRecord.pregnancy_status || 'Not applicable'}
                            <br />
                            <strong>Flexibility:</strong>{' '}
                            {medicalRecord.flexibility_notes || 'Standard range'}
                          </p>
                        </div>

                        <div className="p-4 rounded-xl bg-white border border-aura-200 space-y-2">
                          <div className="text-xs font-bold text-aura-800 uppercase tracking-wider">
                            Emergency Contact
                          </div>
                          <p className="text-xs text-aura-700">
                            {medicalRecord.emergency_contact?.name ? (
                              <>
                                <strong>{medicalRecord.emergency_contact.name}</strong> (
                                {medicalRecord.emergency_contact.relation})
                                <br />
                                <span>Phone: {medicalRecord.emergency_contact.phone}</span>
                              </>
                            ) : (
                              'No emergency contact registered.'
                            )}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-aura-500 py-3 italic">
                        No medical intake profile saved yet for this client.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ClientMedicalSheet;
