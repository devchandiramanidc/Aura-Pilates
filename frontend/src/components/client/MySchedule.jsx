import React, { useState, useEffect, useMemo } from 'react';
import api from '../../api/axios';
import { cachedGet, getCachedSync } from '../../api/cache';
import { useAuth } from '../../hooks/useAuth';
import { formatDate, getApparatusColor } from '../../utils/helpers';
import LoadingSpinner from '../common/LoadingSpinner';
import Modal from '../common/Modal';
import {
  Calendar,
  Clock,
  User,
  Repeat,
  PlusCircle,
  XCircle,
  Sparkles,
  Search,
  History,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

const APPARATUS_FILTERS = [
  { id: 'all', label: 'All Apparatus' },
  { id: 'reformer', label: 'Reformer' },
  { id: 'cadillac', label: 'Cadillac' },
  { id: 'mat', label: 'Mat Core' },
];

const MySchedule = ({ onToast }) => {
  const cachedBookings = getCachedSync('/bookings');
  const cachedSessions = getCachedSync('/sessions');
  const [bookings, setBookings] = useState(cachedBookings?.bookings || []);
  const [availableSessions, setAvailableSessions] = useState(cachedSessions?.sessions || []);
  const [loading, setLoading] = useState(!cachedBookings);
  const [viewFilter, setViewFilter] = useState('upcoming'); // 'upcoming' | 'history'
  const [rescheduleModal, setRescheduleModal] = useState({ open: false, booking: null });
  const [cancelModal, setCancelModal] = useState({ open: false, booking: null });
  const [bookModal, setBookModal] = useState(false);
  const [modalSearch, setModalSearch] = useState('');
  const [apparatusFilter, setApparatusFilter] = useState('all');
  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [submitting, setSubmitting] = useState(false);
  const { user, updateUser } = useAuth();

  const fetchScheduleData = async (force = false) => {
    try {
      if (bookings.length === 0) setLoading(true);
      const [bookingsData, sessionsData] = await Promise.all([
        cachedGet('/bookings', { force }),
        cachedGet('/sessions', { force }),
      ]);

      if (bookingsData?.success) {
        setBookings(bookingsData.bookings || []);
      }
      if (sessionsData?.success) {
        setAvailableSessions(sessionsData.sessions || []);
      }
    } catch (err) {
      onToast('Failed to load classes schedule: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScheduleData();
  }, []);

  const filteredModalSessions = useMemo(() => {
    return availableSessions.filter((s) => {
      const matchApp =
        apparatusFilter === 'all' ||
        (s.apparatus || '').toLowerCase() === apparatusFilter;
      const q = modalSearch.trim().toLowerCase();
      const matchQuery =
        !q ||
        (s.title || '').toLowerCase().includes(q) ||
        (s.trainer_name || '').toLowerCase().includes(q) ||
        (s.day_of_week || '').toLowerCase().includes(q);
      return matchApp && matchQuery;
    });
  }, [availableSessions, apparatusFilter, modalSearch]);

  const handleReschedule = async (newSessionId) => {
    if (!rescheduleModal.booking) return;
    setSubmitting(true);
    try {
      const response = await api.put(`/bookings/${rescheduleModal.booking.id}/reschedule`, {
        new_session_id: newSessionId,
        new_date: preferredDate,
      });

      if (response.data.success) {
        onToast('Session rescheduled successfully! WhatsApp confirmation sent.', 'success');
        setRescheduleModal({ open: false, booking: null });
        fetchScheduleData();
      } else {
        onToast(response.data.message || 'Reschedule failed', 'error');
      }
    } catch (err) {
      onToast(err.response?.data?.message || 'Error rescheduling class', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBookNew = async (sessionId) => {
    setSubmitting(true);
    try {
      const response = await api.post('/bookings', {
        session_id: sessionId,
        date: preferredDate,
      });

      if (response.data.success) {
        onToast('Class confirmed! See you on the Reformer.', 'success');
        setBookModal(false);
        if (user && user.credits > 0) {
          updateUser({ credits: user.credits - 1 });
        }
        fetchScheduleData();
      } else {
        onToast(response.data.message || 'Booking failed', 'error');
      }
    } catch (err) {
      onToast(err.response?.data?.message || 'Could not complete booking', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async () => {
    if (!cancelModal.booking) return;
    setSubmitting(true);
    try {
      const response = await api.delete(`/bookings/${cancelModal.booking.id}`);
      if (response.data.success) {
        onToast(response.data.message || 'Booking cancelled and 1 credit refunded.', 'success');
        if (user) {
          updateUser({ credits: (user.credits ?? 0) + 1 });
        }
        setCancelModal({ open: false, booking: null });
        fetchScheduleData();
      } else {
        onToast(response.data.message || 'Could not cancel booking', 'error');
      }
    } catch (err) {
      onToast(err.response?.data?.message || 'Error cancelling booking', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Fetching your booked Pilates sessions..." />;
  }

  const activeBookings = bookings.filter((b) => b.status !== 'cancelled');
  const historyBookings = bookings.filter(
    (b) => b.status === 'cancelled' || b.attendance_status === 'attended'
  );
  const displayedBookings = viewFilter === 'upcoming' ? activeBookings : historyBookings;

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-aura-200">
        <div>
          <h2 className="text-2xl font-serif font-medium text-aura-900 tracking-wide">
            My Class Schedule
          </h2>
          <p className="text-sm text-aura-500 mt-0.5">
            Manage your booked studio slots, apparatus reservations, and instant rescheduling.
          </p>
        </div>
        <button
          onClick={() => {
            setApparatusFilter('all');
            setModalSearch('');
            setBookModal(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-sm font-semibold shadow-sm transition-all"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Book a Session</span>
        </button>
      </div>

      {/* Quick Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-aura-200 shadow-xs">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-aura-400">
            Active Reservations
          </div>
          <div className="text-2xl font-bold text-aura-900 mt-1">{activeBookings.length}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-aura-200 shadow-xs">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-aura-400">
            Remaining Credits
          </div>
          <div className="text-2xl font-bold text-sage-700 mt-1">{user?.credits ?? 0}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 bg-white p-4 rounded-2xl border border-aura-200 shadow-xs">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-aura-400">
            Assigned Batch
          </div>
          <div className="text-sm font-semibold text-aura-800 mt-1.5 truncate">
            {user?.batch || 'Morning Reformer'}
          </div>
        </div>
      </div>

      {/* View Filter Tabs */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setViewFilter('upcoming')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            viewFilter === 'upcoming'
              ? 'bg-aura-900 text-white shadow-xs'
              : 'bg-white text-aura-600 border border-aura-200 hover:bg-aura-50'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Upcoming ({activeBookings.length})</span>
        </button>
        <button
          onClick={() => setViewFilter('history')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            viewFilter === 'history'
              ? 'bg-aura-900 text-white shadow-xs'
              : 'bg-white text-aura-600 border border-aura-200 hover:bg-aura-50'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Past & Cancelled ({historyBookings.length})</span>
        </button>
      </div>

      {/* Bookings List */}
      {displayedBookings.length === 0 ? (
        <div className="text-center py-12 px-6 rounded-2xl bg-white border border-aura-200/80 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-sage-50 text-sage-600 flex items-center justify-center mx-auto mb-3">
            <Calendar className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-aura-800">
            {viewFilter === 'upcoming' ? 'No Upcoming Classes' : 'No Past or Cancelled Classes'}
          </h3>
          <p className="text-sm text-aura-500 max-w-sm mx-auto mt-1 mb-5">
            {viewFilter === 'upcoming'
              ? 'You do not have any active reservations. Browse available morning or evening Reformer sessions to book!'
              : 'Your completed and cancelled studio bookings will appear here.'}
          </p>
          {viewFilter === 'upcoming' && (
            <button
              onClick={() => setBookModal(true)}
              className="px-4 py-2 rounded-xl bg-sage-600 text-white text-xs font-semibold hover:bg-sage-700 transition-colors"
            >
              Explore Available Slots
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedBookings.map((b) => {
            const apparatusStyle = getApparatusColor(b.apparatus);
            const isRescheduled = b.status === 'rescheduled';
            const isCancelled = b.status === 'cancelled';
            const isAttended = b.attendance_status === 'attended';

            return (
              <div
                key={b.id}
                className={`bg-white rounded-2xl p-5 border transition-all duration-200 flex flex-col justify-between ${
                  isCancelled
                    ? 'border-aura-200 opacity-70'
                    : 'border-aura-200 shadow-xs hover:shadow-md'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${apparatusStyle.bg}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${apparatusStyle.dot}`} />
                      {apparatusStyle.label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isAttended && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          Attended
                        </span>
                      )}
                      {isRescheduled && !isCancelled && (
                        <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                          Rescheduled
                        </span>
                      )}
                      {isCancelled && (
                        <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                          Cancelled
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="text-base font-semibold text-aura-900 mb-2">{b.session_title}</h3>

                  <div className="space-y-1.5 text-xs text-aura-600 mb-4">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-aura-400" />
                      <span>{formatDate(b.date)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-aura-400" />
                      <span>
                        {b.start_time}
                        {b.end_time ? ` - ${b.end_time}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-aura-400" />
                      <span>
                        Instructor: <strong className="text-aura-800">{b.trainer_name}</strong>
                      </span>
                    </div>
                  </div>

                  {b.trainer_notes && (
                    <div className="mb-4 p-2.5 rounded-xl bg-sage-50/70 border border-sage-200/80 text-[11px] text-sage-900">
                      <span className="font-semibold">Trainer Spring Cue:</span> {b.trainer_notes}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-aura-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-aura-400 font-mono">
                    ID: {b.id.substring(0, 8)}
                  </span>
                  {!isCancelled && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setCancelModal({ open: true, booking: b })}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition-all"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Cancel</span>
                      </button>
                      <button
                        onClick={() => {
                          setApparatusFilter('all');
                          setModalSearch('');
                          setRescheduleModal({ open: true, booking: b });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-aura-300 text-aura-700 hover:bg-aura-50 hover:border-aura-400 text-xs font-semibold transition-all"
                      >
                        <Repeat className="w-3.5 h-3.5 text-sage-600" />
                        <span>Reschedule</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reschedule Modal */}
      <Modal
        isOpen={rescheduleModal.open}
        onClose={() => setRescheduleModal({ open: false, booking: null })}
        title="Reschedule Class Slot"
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-aura-50 border border-aura-200 text-xs text-aura-700">
            Rescheduling:{' '}
            <strong className="text-aura-900">{rescheduleModal.booking?.session_title}</strong> (
            {formatDate(rescheduleModal.booking?.date)}). Pick a new date and open slot below:
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-aura-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={modalSearch}
                onChange={(e) => setModalSearch(e.target.value)}
                placeholder="Search class, day, or trainer..."
                className="w-full pl-8 pr-3 py-2 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:border-sage-600"
              />
            </div>
            <input
              type="date"
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
              className="px-3 py-2 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:border-sage-600"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {APPARATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setApparatusFilter(f.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                  apparatusFilter === f.id
                    ? 'bg-sage-600 text-white border-sage-600'
                    : 'bg-white text-aura-600 border-aura-200 hover:bg-aura-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {filteredModalSessions.map((s) => {
              const isCurrent = s.id === rescheduleModal.booking?.session_id;
              const isFull = (s.booked_count ?? 0) >= (s.capacity ?? 6);
              const appColor = getApparatusColor(s.apparatus);

              return (
                <div
                  key={s.id}
                  className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                    isCurrent
                      ? 'bg-aura-100/50 border-aura-300 opacity-60'
                      : isFull
                      ? 'bg-rose-50/40 border-rose-100 opacity-50'
                      : 'bg-white border-aura-200 hover:border-sage-400 hover:bg-sage-50/30'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-aura-900">{s.title}</span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${appColor.bg}`}
                      >
                        {s.apparatus}
                      </span>
                    </div>
                    <div className="text-xs text-aura-500 mt-1 flex items-center gap-3">
                      <span>
                        {s.day_of_week} • {s.start_time} - {s.end_time}
                      </span>
                      <span>Trainer: {s.trainer_name}</span>
                    </div>
                  </div>

                  <div>
                    {isCurrent ? (
                      <span className="text-xs text-aura-400 font-medium">Current Slot</span>
                    ) : isFull ? (
                      <span className="text-xs text-rose-600 font-medium">Full</span>
                    ) : (
                      <button
                        disabled={submitting}
                        onClick={() => handleReschedule(s.id)}
                        className="px-3 py-1.5 rounded-lg bg-sage-600 hover:bg-sage-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50"
                      >
                        Select Slot
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* Book New Session Modal */}
      <Modal
        isOpen={bookModal}
        onClose={() => setBookModal(false)}
        title="Reserve a Pilates Class"
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <p className="text-xs text-aura-600">
            Select an open morning or evening apparatus slot. Reformer classes are capped strictly at
            6 students to ensure precision instruction.
          </p>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-aura-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={modalSearch}
                onChange={(e) => setModalSearch(e.target.value)}
                placeholder="Search class, day, or trainer..."
                className="w-full pl-8 pr-3 py-2 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:border-sage-600"
              />
            </div>
            <input
              type="date"
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
              className="px-3 py-2 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:border-sage-600"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {APPARATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setApparatusFilter(f.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                  apparatusFilter === f.id
                    ? 'bg-sage-600 text-white border-sage-600'
                    : 'bg-white text-aura-600 border-aura-200 hover:bg-aura-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {filteredModalSessions.length === 0 ? (
              <div className="py-6 text-center text-xs text-aura-400">
                No classes match the selected filter.
              </div>
            ) : (
              filteredModalSessions.map((s) => {
                const isFull = (s.booked_count ?? 0) >= (s.capacity ?? 6);
                const spotsLeft = Math.max(0, (s.capacity ?? 6) - (s.booked_count ?? 0));
                const appColor = getApparatusColor(s.apparatus);

                return (
                  <div
                    key={s.id}
                    className={`p-3.5 rounded-xl border flex items-center justify-between transition-all ${
                      isFull
                        ? 'bg-rose-50/30 border-rose-100 opacity-60'
                        : 'bg-white border-aura-200 hover:border-sage-400 hover:bg-sage-50/20'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-aura-900">{s.title}</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${appColor.bg}`}
                        >
                          {s.apparatus}
                        </span>
                      </div>
                      <div className="text-xs text-aura-500 mt-1 flex items-center gap-3">
                        <span>
                          {s.day_of_week} • {s.start_time}
                        </span>
                        <span>By {s.trainer_name}</span>
                      </div>
                      <div className="text-[11px] text-sage-700 font-medium mt-1">
                        {isFull
                          ? '0 spots remaining'
                          : `${spotsLeft} of ${s.capacity ?? 6} spots left`}
                      </div>
                    </div>

                    <div>
                      {isFull ? (
                        <span className="text-xs text-rose-600 font-semibold">Waitlist</span>
                      ) : (
                        <button
                          disabled={submitting}
                          onClick={() => handleBookNew(s.id)}
                          className="px-3.5 py-1.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50"
                        >
                          Book Class
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </Modal>

      {/* Cancel Booking Confirmation Modal */}
      <Modal
        isOpen={cancelModal.open}
        onClose={() => setCancelModal({ open: false, booking: null })}
        title="Cancel Class Reservation"
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              Cancel <strong>{cancelModal.booking?.session_title}</strong> on{' '}
              <strong>{formatDate(cancelModal.booking?.date)}</strong>? Your spot will be released
              and <strong>1 session credit</strong> will be refunded immediately.
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCancelModal({ open: false, booking: null })}
              className="px-3.5 py-2 rounded-xl border border-aura-200 text-aura-700 hover:bg-aura-50 font-medium"
            >
              Keep Booking
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleCancelBooking}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-50"
            >
              {submitting ? 'Cancelling...' : 'Confirm Cancel & Refund'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default MySchedule;
