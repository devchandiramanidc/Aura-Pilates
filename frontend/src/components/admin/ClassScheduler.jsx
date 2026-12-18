import React, { useState, useEffect, useMemo } from 'react';
import api from '../../api/axios';
import { cachedGet, getCachedSync } from '../../api/cache';
import { getApparatusColor } from '../../utils/helpers';
import LoadingSpinner from '../common/LoadingSpinner';
import Modal from '../common/Modal';
import { Plus, Trash2 } from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const BASE_TIME_SLOTS = ['06:30 AM', '07:30 AM', '08:30 AM', '09:00 AM', '05:00 PM', '06:00 PM', '07:00 PM'];

const ClassScheduler = ({ onToast }) => {
  const cachedSessions = getCachedSync('/sessions');
  const cachedTrainers = getCachedSync('/users/trainers');
  const [sessions, setSessions] = useState(cachedSessions?.sessions || []);
  const [trainers, setTrainers] = useState(cachedTrainers?.trainers || []);
  const [loading, setLoading] = useState(!cachedSessions);
  const [sessionModal, setSessionModal] = useState({ open: false, isEditing: false, data: null });
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async (force = false) => {
    try {
      if (sessions.length === 0) setLoading(true);
      const [sessionsData, trainersData] = await Promise.all([
        cachedGet('/sessions', { force }),
        cachedGet('/users/trainers', { force }),
      ]);

      if (sessionsData?.success) {
        setSessions(sessionsData.sessions || []);
      }
      if (trainersData?.success) {
        setTrainers(trainersData.trainers || []);
      }
    } catch (err) {
      onToast('Error loading studio schedule: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openCreateModal = () => {
    setSessionModal({
      open: true,
      isEditing: false,
      data: {
        title: '',
        trainer_id: trainers[0]?.id || '',
        start_time: '07:30 AM',
        end_time: '08:25 AM',
        apparatus: 'reformer',
        capacity: 6,
        day_of_week: 'Monday',
        level: 'all_levels',
      },
    });
  };

  const openEditModal = (session) => {
    setSessionModal({
      open: true,
      isEditing: true,
      data: { ...session },
    });
  };

  const handleSaveSession = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const { isEditing, data } = sessionModal;

    try {
      if (isEditing) {
        const res = await api.put(`/sessions/${data.id}`, data);
        if (res.data.success) {
          onToast('Class slot updated successfully', 'success');
          setSessionModal({ open: false, isEditing: false, data: null });
          fetchData();
        }
      } else {
        const res = await api.post('/sessions', data);
        if (res.data.success) {
          onToast('New Pilates session added to studio timetable', 'success');
          setSessionModal({ open: false, isEditing: false, data: null });
          fetchData();
        }
      }
    } catch (err) {
      onToast(err.response?.data?.message || 'Error saving session', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSession = async (id) => {
    if (!window.confirm('Are you sure you want to delete this session from the studio schedule?')) {
      return;
    }

    try {
      const res = await api.delete(`/sessions/${id}`);
      if (res.data.success) {
        onToast('Session removed from timetable', 'success');
        setSessionModal({ open: false, isEditing: false, data: null });
        fetchData();
      }
    } catch (err) {
      onToast('Could not delete session: ' + err.message, 'error');
    }
  };

  const timeSlots = useMemo(() => {
    const set = new Set(BASE_TIME_SLOTS);
    sessions.forEach((s) => {
      if (s.start_time) set.add(s.start_time);
    });
    return Array.from(set);
  }, [sessions]);

  if (loading) {
    return <LoadingSpinner text="Rendering studio capacity grid..." />;
  }

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-aura-200">
        <div>
          <h2 className="text-2xl font-serif font-medium text-aura-900 tracking-wide">
            Studio Class Scheduler
          </h2>
          <p className="text-sm text-aura-500 mt-0.5">
            Balance Reformer bay capacities (max 6 students), assign instructors, and prevent overbooking.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-xs font-semibold uppercase tracking-wider shadow-sm transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Add Class Slot</span>
        </button>
      </div>

      {/* Scheduler Calendar Grid */}
      <div className="bg-white rounded-2xl border border-aura-200 overflow-x-auto shadow-xs">
        <table className="w-full text-xs text-left min-w-[850px]">
          <thead className="bg-aura-50 border-b border-aura-200 text-aura-700 font-semibold uppercase tracking-wider">
            <tr>
              <th className="p-3.5 w-32">Time Slot</th>
              {DAYS.map((d) => (
                <th key={d} className="p-3.5 text-center">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-aura-100">
            {timeSlots.map((time) => (
              <tr key={time} className="hover:bg-aura-50/20">
                <td className="p-3 font-mono font-medium text-aura-500 bg-aura-50/40">{time}</td>
                {DAYS.map((d) => {
                  const matches = sessions.filter(
                    (s) =>
                      (s.day_of_week || '').toLowerCase() === d.toLowerCase() &&
                      (s.start_time || '').toLowerCase() === time.toLowerCase()
                  );

                  if (matches.length === 0) {
                    return (
                      <td key={d} className="p-2 text-center">
                        <button
                          onClick={() => {
                            setSessionModal({
                              open: true,
                              isEditing: false,
                              data: {
                                title: 'Open Reformer Slot',
                                trainer_id: trainers[0]?.id || '',
                                start_time: time,
                                end_time: '08:25 AM',
                                apparatus: 'reformer',
                                capacity: 6,
                                day_of_week: d,
                                level: 'all_levels',
                              },
                            });
                          }}
                          className="w-full py-3 text-aura-300 hover:text-sage-600 hover:bg-sage-50/50 rounded-xl border border-dashed border-aura-200 transition-colors text-[10px] font-medium"
                        >
                          + Open Slot
                        </button>
                      </td>
                    );
                  }

                  return (
                    <td key={d} className="p-2 space-y-1.5">
                      {matches.map((match) => {
                        const appStyle = getApparatusColor(match.apparatus);
                        const booked = match.booked_count ?? 0;
                        const cap = match.capacity ?? 6;
                        const percent = Math.min(100, Math.round((booked / cap) * 100));

                        const isFull = booked >= cap;
                        const isNearlyFull = percent >= 75;

                        return (
                          <div
                            key={match.id}
                            onClick={() => openEditModal(match)}
                            className={`p-2.5 rounded-xl border cursor-pointer transition-all hover:shadow-sm ${appStyle.bg}`}
                          >
                            <div className="font-bold text-aura-900 truncate leading-tight">
                              {match.title}
                            </div>
                            <div className="text-[10px] text-aura-600 mt-1 flex items-center justify-between">
                              <span>{match.trainer_name}</span>
                              <span className="font-bold">{booked}/{cap}</span>
                            </div>

                            {/* Capacity Usage Bar */}
                            <div className="w-full h-1.5 bg-aura-200/60 rounded-full mt-2 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isFull ? 'bg-rose-500' : isNearlyFull ? 'bg-amber-500' : 'bg-sage-600'
                                }`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Session Modal */}
      <Modal
        isOpen={sessionModal.open}
        onClose={() => setSessionModal({ open: false, isEditing: false, data: null })}
        title={sessionModal.isEditing ? 'Edit Pilates Session' : 'Create New Class Slot'}
        maxWidth="max-w-md"
      >
        {sessionModal.data && (
          <form onSubmit={handleSaveSession} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-aura-700 mb-1">Session Title</label>
              <input
                type="text"
                required
                value={sessionModal.data.title}
                onChange={(e) =>
                  setSessionModal({
                    ...sessionModal,
                    data: { ...sessionModal.data, title: e.target.value },
                  })
                }
                placeholder="Dawn Reformer Flow"
                className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
              />
            </div>

            <div>
              <label className="block font-semibold text-aura-700 mb-1">Assigned Trainer</label>
              <select
                required
                value={sessionModal.data.trainer_id}
                onChange={(e) =>
                  setSessionModal({
                    ...sessionModal,
                    data: { ...sessionModal.data, trainer_id: e.target.value },
                  })
                }
                className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
              >
                {trainers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.specialty})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Day of Week</label>
                <select
                  value={sessionModal.data.day_of_week}
                  onChange={(e) =>
                    setSessionModal({
                      ...sessionModal,
                      data: { ...sessionModal.data, day_of_week: e.target.value },
                    })
                  }
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-aura-700 mb-1">Apparatus</label>
                <select
                  value={sessionModal.data.apparatus}
                  onChange={(e) => {
                    const app = e.target.value;
                    const defaultCap = app === 'reformer' ? 6 : app === 'cadillac' ? 4 : 10;
                    setSessionModal({
                      ...sessionModal,
                      data: { ...sessionModal.data, apparatus: app, capacity: defaultCap },
                    });
                  }}
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                >
                  <option value="reformer">Reformer (Studio Bay)</option>
                  <option value="cadillac">Cadillac Trapeze</option>
                  <option value="mat">Mat Core & Decompression</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Start Time</label>
                <input
                  type="text"
                  required
                  value={sessionModal.data.start_time}
                  onChange={(e) =>
                    setSessionModal({
                      ...sessionModal,
                      data: { ...sessionModal.data, start_time: e.target.value },
                    })
                  }
                  placeholder="07:30 AM"
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-aura-700 mb-1">End Time</label>
                <input
                  type="text"
                  required
                  value={sessionModal.data.end_time}
                  onChange={(e) =>
                    setSessionModal({
                      ...sessionModal,
                      data: { ...sessionModal.data, end_time: e.target.value },
                    })
                  }
                  placeholder="08:25 AM"
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-aura-700 mb-1">Capacity Limit</label>
              <input
                type="number"
                min="1"
                max="20"
                value={sessionModal.data.capacity}
                onChange={(e) =>
                  setSessionModal({
                    ...sessionModal,
                    data: { ...sessionModal.data, capacity: parseInt(e.target.value, 10) || 6 },
                  })
                }
                className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
              />
              <p className="text-[10px] text-aura-400 mt-1">
                Note: Safe clinical reformer spacing protocol mandates a maximum cap of 6 carriages.
              </p>
            </div>

            <div className="pt-3 border-t border-aura-100 flex items-center justify-between">
              {sessionModal.isEditing ? (
                <button
                  type="button"
                  onClick={() => handleDeleteSession(sessionModal.data.id)}
                  className="text-xs text-rose-600 hover:text-rose-800 font-semibold flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Class</span>
                </button>
              ) : <div />}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSessionModal({ open: false, isEditing: false, data: null })}
                  className="px-3.5 py-2 rounded-xl border border-aura-200 text-aura-600 hover:bg-aura-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-sage-600 hover:bg-sage-700 text-white font-semibold"
                >
                  {sessionModal.isEditing ? 'Save Changes' : 'Create Session'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default ClassScheduler;
