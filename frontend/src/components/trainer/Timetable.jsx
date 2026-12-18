import React, { useState, useEffect, useMemo } from 'react';
import api from '../../api/axios';
import { cachedGet, getCachedSync } from '../../api/cache';
import { useAuth } from '../../hooks/useAuth';
import { getApparatusColor } from '../../utils/helpers';
import LoadingSpinner from '../common/LoadingSpinner';
import Modal from '../common/Modal';
import {
  Calendar,
  Users,
  ShieldAlert,
  CheckCircle2,
  ChevronRight,
  UserCheck,
  Save,
  XCircle,
  Clock,
} from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const BASE_TIME_SLOTS = ['06:30 AM', '07:30 AM', '08:30 AM', '09:00 AM', '05:00 PM', '06:00 PM', '07:00 PM'];

const Timetable = ({ onToast }) => {
  const [viewMode, setViewMode] = useState('daily'); // 'daily' | 'weekly'
  const [scope, setScope] = useState('all'); // 'my' | 'all'
  const [selectedDay, setSelectedDay] = useState('Monday');
  const cachedSessions = getCachedSync('/sessions');
  const [sessions, setSessions] = useState(cachedSessions?.sessions || []);
  const [loading, setLoading] = useState(!cachedSessions);
  const [manifestModal, setManifestModal] = useState({
    open: false,
    session: null,
    attendees: [],
    loading: false,
  });
  const [savingBookingId, setSavingBookingId] = useState(null);
  const { user } = useAuth();

  useEffect(() => {
    const fetchTimetable = async () => {
      try {
        if (sessions.length === 0) setLoading(true);
        const data = await cachedGet('/sessions');
        if (data?.success) {
          setSessions(data.sessions || []);
        }
      } catch (err) {
        onToast('Failed to load instructor timetable: ' + err.message, 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchTimetable();
  }, []);

  const openManifest = async (session) => {
    setManifestModal({ open: true, session, attendees: [], loading: true });
    try {
      const res = await api.get(`/bookings/session/${session.id}`);
      if (res.data.success) {
        setManifestModal((prev) => ({
          ...prev,
          attendees: res.data.attendees || [],
          loading: false,
        }));
      }
    } catch (err) {
      onToast('Error loading class roster: ' + err.message, 'error');
      setManifestModal((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleAttendanceUpdate = async (bookingId, attendanceStatus, trainerNotes) => {
    setSavingBookingId(bookingId);
    try {
      const res = await api.put(`/bookings/${bookingId}/attendance`, {
        attendance_status: attendanceStatus,
        trainer_notes: trainerNotes,
      });

      if (res.data.success) {
        setManifestModal((prev) => ({
          ...prev,
          attendees: prev.attendees.map((a) =>
            a.booking_id === bookingId
              ? { ...a, attendance_status: attendanceStatus, trainer_notes: trainerNotes }
              : a
          ),
        }));
        onToast('Attendance & apparatus cues saved.', 'success');
      }
    } catch (err) {
      onToast('Could not save attendance: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setSavingBookingId(null);
    }
  };

  const updateLocalNote = (bookingId, notes) => {
    setManifestModal((prev) => ({
      ...prev,
      attendees: prev.attendees.map((a) =>
        a.booking_id === bookingId ? { ...a, trainer_notes: notes } : a
      ),
    }));
  };

  const trainerSessions = useMemo(() => {
    if (scope === 'all' || !user) return sessions;
    const assigned = sessions.filter(
      (s) =>
        s.trainer_id === user.id ||
        (user.name && s.trainer_name?.toLowerCase().includes(user.name.split(' ')[0].toLowerCase()))
    );
    return assigned;
  }, [sessions, scope, user]);

  const timeSlots = useMemo(() => {
    const slotSet = new Set(BASE_TIME_SLOTS);
    trainerSessions.forEach((s) => {
      if (s.start_time) slotSet.add(s.start_time);
    });
    return Array.from(slotSet);
  }, [trainerSessions]);

  if (loading) {
    return <LoadingSpinner text="Loading your instructor timetable..." />;
  }

  const dailySessions = trainerSessions.filter(
    (s) => (s.day_of_week || 'Monday').toLowerCase() === selectedDay.toLowerCase()
  );

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header & View Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-aura-200">
        <div>
          <h2 className="text-2xl font-serif font-medium text-aura-900 tracking-wide">
            Trainer Class Timetable
          </h2>
          <p className="text-sm text-aura-500 mt-0.5">
            Inspect morning & evening apparatus batches, mark attendance, and verify student spine alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-aura-100 p-1 rounded-xl">
            <button
              onClick={() => setScope('my')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                scope === 'my'
                  ? 'bg-sage-600 text-white shadow-xs'
                  : 'text-aura-600 hover:text-aura-900'
              }`}
            >
              My Assigned
            </button>
            <button
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                scope === 'all'
                  ? 'bg-sage-600 text-white shadow-xs'
                  : 'text-aura-600 hover:text-aura-900'
              }`}
            >
              All Studio
            </button>
          </div>

          <div className="flex items-center gap-1 bg-aura-100 p-1 rounded-xl">
            <button
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'daily'
                  ? 'bg-white text-aura-900 shadow-xs'
                  : 'text-aura-600 hover:text-aura-900'
              }`}
            >
              Daily View
            </button>
            <button
              onClick={() => setViewMode('weekly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'weekly'
                  ? 'bg-white text-aura-900 shadow-xs'
                  : 'text-aura-600 hover:text-aura-900'
              }`}
            >
              Weekly Grid
            </button>
          </div>
        </div>
      </div>

      {/* Daily View Day Pills */}
      {viewMode === 'daily' && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {DAYS.map((day) => {
            const countForDay = trainerSessions.filter(
              (s) => (s.day_of_week || '').toLowerCase() === day.toLowerCase()
            ).length;
            return (
              <button
                key={day}
                onClick={() => setSelectedDay(day)}
                className={`px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all flex items-center gap-2 ${
                  selectedDay === day
                    ? 'bg-sage-600 text-white font-semibold shadow-xs'
                    : 'bg-white text-aura-700 border border-aura-200 hover:bg-aura-50'
                }`}
              >
                <span>{day}</span>
                {countForDay > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                      selectedDay === day
                        ? 'bg-white/20 text-white'
                        : 'bg-aura-100 text-aura-600'
                    }`}
                  >
                    {countForDay}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Daily Mode List */}
      {viewMode === 'daily' ? (
        dailySessions.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-aura-200">
            <Calendar className="w-8 h-8 text-aura-300 mx-auto mb-2" />
            <h4 className="text-sm font-semibold text-aura-800">
              No Batches Scheduled for {selectedDay}
            </h4>
            <p className="text-xs text-aura-500 mt-1">
              {scope === 'my'
                ? 'Switch to "All Studio" above to inspect classes led by fellow instructors.'
                : 'Enjoy your rest day or check other days on the schedule.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {dailySessions.map((session) => {
              const appColor = getApparatusColor(session.apparatus);
              const booked = session.booked_count ?? 0;
              const cap = session.capacity ?? 6;
              const isFull = booked >= cap;

              return (
                <div
                  key={session.id}
                  className="bg-white rounded-2xl p-5 border border-aura-200 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${appColor.bg}`}
                      >
                        {appColor.label}
                      </span>
                      <span className="text-xs font-mono font-medium text-aura-500">
                        {session.start_time} - {session.end_time}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-aura-900 mb-1">{session.title}</h3>
                    <p className="text-xs text-aura-500 mb-4">
                      Lead: <strong className="text-aura-700">{session.trainer_name}</strong> •{' '}
                      <span className="capitalize">{(session.level || 'all_levels').replace('_', ' ')}</span>
                    </p>

                    <div className="p-3 rounded-xl bg-aura-50/70 border border-aura-100 flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2 text-xs text-aura-700">
                        <Users className="w-4 h-4 text-sage-600" />
                        <span>Registered Students:</span>
                      </div>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                          isFull
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-sage-100 text-sage-800'
                        }`}
                      >
                        {booked} / {cap} {session.apparatus === 'reformer' ? 'Reformers' : 'Slots'}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => openManifest(session)}
                    className="w-full py-2.5 px-3 rounded-xl bg-aura-100 hover:bg-sage-50 text-aura-800 hover:text-sage-800 text-xs font-semibold border border-aura-200 hover:border-sage-300 transition-colors flex items-center justify-center gap-2"
                  >
                    <UserCheck className="w-4 h-4 text-sage-600" />
                    <span>Open Roster, Check-In & Spine Alerts</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* Weekly Grid View */
        <div className="bg-white rounded-2xl border border-aura-200 overflow-x-auto shadow-xs">
          <table className="w-full text-xs text-left min-w-[780px]">
            <thead className="bg-aura-50 border-b border-aura-200 text-aura-700 font-semibold uppercase tracking-wider">
              <tr>
                <th className="p-3 w-28">Time Slot</th>
                {DAYS.map((d) => (
                  <th key={d} className="p-3 text-center">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-aura-100">
              {timeSlots.map((time) => (
                <tr key={time} className="hover:bg-aura-50/30">
                  <td className="p-3 font-mono font-medium text-aura-500 bg-aura-50/40">
                    {time}
                  </td>
                  {DAYS.map((d) => {
                    const matches = trainerSessions.filter(
                      (s) =>
                        (s.day_of_week || '').toLowerCase() === d.toLowerCase() &&
                        (s.start_time || '').toLowerCase() === time.toLowerCase()
                    );

                    if (matches.length === 0) {
                      return (
                        <td key={d} className="p-2 text-center text-aura-300">
                          -
                        </td>
                      );
                    }

                    return (
                      <td key={d} className="p-2 space-y-1.5">
                        {matches.map((match) => {
                          const appStyle = getApparatusColor(match.apparatus);
                          return (
                            <button
                              key={match.id}
                              onClick={() => openManifest(match)}
                              className={`w-full text-left p-2 rounded-xl border text-[11px] transition-all hover:shadow-xs ${appStyle.bg}`}
                            >
                              <div className="font-bold truncate">{match.title}</div>
                              <div className="text-[10px] opacity-80 mt-0.5">
                                {match.booked_count ?? 0}/{match.capacity ?? 6} booked
                              </div>
                            </button>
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
      )}

      {/* Session Attendees Manifest Modal */}
      <Modal
        isOpen={manifestModal.open}
        onClose={() =>
          setManifestModal({ open: false, session: null, attendees: [], loading: false })
        }
        title={`Student Roster: ${manifestModal.session?.title || 'Pilates Class'}`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-aura-600 bg-aura-50 p-3 rounded-xl border border-aura-200">
            <div>
              <strong>Apparatus:</strong> {manifestModal.session?.apparatus?.toUpperCase()} (Capped at{' '}
              {manifestModal.session?.capacity ?? 6})
            </div>
            <div>
              <strong>Time:</strong> {manifestModal.session?.start_time} -{' '}
              {manifestModal.session?.end_time}
            </div>
          </div>

          {manifestModal.loading ? (
            <LoadingSpinner size="sm" text="Retrieving attendee medical history..." />
          ) : manifestModal.attendees.length === 0 ? (
            <div className="text-center py-8 text-xs text-aura-400">
              No students have registered for this slot yet.
            </div>
          ) : (
            <div className="space-y-3 max-h-[28rem] overflow-y-auto pr-1">
              {manifestModal.attendees.map((attendee) => {
                const med = attendee.medical_summary;
                const hasAlert = attendee.has_medical_alert;
                const attStatus = attendee.attendance_status || 'pending';
                const isSaving = savingBookingId === attendee.booking_id;

                return (
                  <div
                    key={attendee.booking_id}
                    className={`p-4 rounded-xl border transition-all ${
                      hasAlert ? 'bg-amber-50/40 border-amber-200' : 'bg-white border-aura-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-aura-900">{attendee.name}</span>
                        <span className="text-xs font-mono text-aura-500">{attendee.phone}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {hasAlert ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                            <ShieldAlert className="w-3 h-3 text-amber-600" />
                            Medical Alert
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Cleared
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Attendance Quick Toggle */}
                    <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-y border-aura-100/80 my-2 text-[11px]">
                      <span className="font-semibold text-aura-600">Check-in Status:</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            handleAttendanceUpdate(
                              attendee.booking_id,
                              'attended',
                              attendee.trainer_notes || ''
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold transition-all ${
                            attStatus === 'attended'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-aura-700 border-aura-200 hover:bg-emerald-50'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Attended</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            handleAttendanceUpdate(
                              attendee.booking_id,
                              'no_show',
                              attendee.trainer_notes || ''
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold transition-all ${
                            attStatus === 'no_show'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white text-aura-700 border-aura-200 hover:bg-rose-50'
                          }`}
                        >
                          <XCircle className="w-3 h-3" />
                          <span>No-Show</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            handleAttendanceUpdate(
                              attendee.booking_id,
                              'pending',
                              attendee.trainer_notes || ''
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold transition-all ${
                            attStatus === 'pending'
                              ? 'bg-aura-700 text-white border-aura-700'
                              : 'bg-white text-aura-500 border-aura-200 hover:bg-aura-50'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>Pending</span>
                        </button>
                      </div>
                    </div>

                    {med ? (
                      <div className="space-y-1 text-xs text-aura-700 bg-white/80 p-2.5 rounded-lg border border-aura-100 mt-2">
                        {med.spinal_conditions && med.spinal_conditions !== 'None' && (
                          <div>
                            <strong className="text-amber-800">Spine:</strong>{' '}
                            {med.spinal_conditions}
                          </div>
                        )}
                        {med.injuries && med.injuries !== 'None' && (
                          <div>
                            <strong className="text-aura-800">Injuries:</strong> {med.injuries}
                          </div>
                        )}
                        {med.pregnancy_status && med.pregnancy_status !== 'Not applicable' && (
                          <div>
                            <strong className="text-purple-800">Pregnancy:</strong>{' '}
                            {med.pregnancy_status}
                          </div>
                        )}
                        {med.emergency_contact?.phone && (
                          <div className="text-[11px] text-aura-500 pt-1 border-t border-aura-100 mt-1">
                            Emergency: {med.emergency_contact.name} ({med.emergency_contact.relation}) -{' '}
                            {med.emergency_contact.phone}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-aura-400 italic">
                        No medical notes submitted yet.
                      </p>
                    )}

                    {/* Apparatus Spring / Progression Cue */}
                    <div className="mt-2.5 flex items-center gap-2">
                      <input
                        type="text"
                        value={attendee.trainer_notes || ''}
                        onChange={(e) => updateLocalNote(attendee.booking_id, e.target.value)}
                        placeholder="Add spring cue (e.g., 1 Red + 1 Blue, footbar low)..."
                        className="flex-1 px-2.5 py-1.5 bg-white border border-aura-200 rounded-lg text-[11px] text-aura-800 focus:outline-none focus:border-sage-600"
                      />
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          handleAttendanceUpdate(
                            attendee.booking_id,
                            attStatus,
                            attendee.trainer_notes || ''
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sage-600 hover:bg-sage-700 text-white text-[11px] font-semibold disabled:opacity-50"
                      >
                        <Save className="w-3 h-3" />
                        <span>Save Cue</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default Timetable;
