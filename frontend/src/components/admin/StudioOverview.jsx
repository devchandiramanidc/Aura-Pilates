import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { cachedGet, getCachedSync } from '../../api/cache';
import { formatCurrency, formatDate } from '../../utils/helpers';
import LoadingSpinner from '../common/LoadingSpinner';
import Modal from '../common/Modal';
import {
  IndianRupee,
  Users,
  Activity,
  ShieldAlert,
  BellRing,
  Sparkles,
  Plus,
  Edit,
  Trash2,
  Calendar,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';

const StudioOverview = ({ onToast, onNavigateTab }) => {
  const cachedMetrics = getCachedSync('/admin/overview');
  const cachedEvents = getCachedSync('/events');

  const [metrics, setMetrics] = useState(cachedMetrics?.metrics || null);
  const [events, setEvents] = useState(cachedEvents?.events || []);
  const [loading, setLoading] = useState(!cachedMetrics);
  const [runningReminders, setRunningReminders] = useState(false);
  const [reminderLog, setReminderLog] = useState('');
  const [eventModal, setEventModal] = useState({ open: false, isEditing: false, data: null });
  const [savingEvent, setSavingEvent] = useState(false);

  const fetchOverviewData = async (force = false) => {
    try {
      if (!metrics) setLoading(true);
      const [overviewData, eventsData] = await Promise.all([
        cachedGet('/admin/overview', { force }),
        cachedGet('/events', { force }),
      ]);

      if (overviewData?.success) {
        setMetrics(overviewData.metrics);
      }
      if (eventsData?.success) {
        setEvents(eventsData.events || []);
      }
    } catch (err) {
      onToast('Error loading studio overview: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverviewData();
  }, []);

  const handleTriggerReminders = async () => {
    setRunningReminders(true);
    setReminderLog('');
    try {
      const res = await api.post('/whatsapp/send-daily-reminders');
      if (res.data.success) {
        setReminderLog(res.data.output || 'Daily reminders processed.');
        onToast('Daily WhatsApp reminder sweep completed!', 'success');
      }
    } catch (err) {
      onToast('Could not run daily reminders: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setRunningReminders(false);
    }
  };

  const openCreateEvent = () => {
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    setEventModal({
      open: true,
      isEditing: false,
      data: {
        title: '',
        date: nextWeek.toISOString().split('T')[0],
        time: 'Saturday 10:00 AM - 12:00 PM',
        fee: '₹1,500',
        instructor: 'Zara Fernandez',
        description: '',
        image_url: '',
      },
    });
  };

  const openEditEvent = (ev) => {
    setEventModal({
      open: true,
      isEditing: true,
      data: { ...ev },
    });
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    setSavingEvent(true);
    const { isEditing, data } = eventModal;
    try {
      if (isEditing) {
        const res = await api.put(`/events/${data.id}`, data);
        if (res.data.success) {
          onToast('Workshop updated successfully.', 'success');
        }
      } else {
        const res = await api.post('/events', data);
        if (res.data.success) {
          onToast('New studio workshop published!', 'success');
        }
      }
      setEventModal({ open: false, isEditing: false, data: null });
      fetchOverviewData();
    } catch (err) {
      onToast('Error saving event: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDeleteEvent = async (id) => {
    if (!window.confirm('Delete this special event from client listings?')) return;
    try {
      const res = await api.delete(`/events/${id}`);
      if (res.data.success) {
        onToast('Event removed.', 'success');
        fetchOverviewData();
      }
    } catch (err) {
      onToast('Failed to delete event: ' + err.message, 'error');
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading studio intelligence & KPIs..." />;
  }

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-aura-200">
        <div>
          <h2 className="text-2xl font-serif font-medium text-aura-900 tracking-wide">
            Studio Manager Overview
          </h2>
          <p className="text-sm text-aura-500 mt-0.5">
            Real-time studio revenue, apparatus occupancy, member health flags, and workshop publishing.
          </p>
        </div>

        <button
          onClick={handleTriggerReminders}
          disabled={runningReminders}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-xs font-semibold uppercase tracking-wider shadow-sm transition-all disabled:opacity-60"
        >
          {runningReminders ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <BellRing className="w-4 h-4" />
          )}
          <span>Run Daily Reminders Now</span>
        </button>
      </div>

      {/* Reminder Execution Output */}
      {reminderLog && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Artisan `pilates:send-reminders` Output</span>
          </div>
          <pre className="whitespace-pre-wrap font-mono text-[11px] bg-white/80 p-3 rounded-xl border border-emerald-100 text-emerald-900">
            {reminderLog}
          </pre>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-aura-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-aura-400">
              Studio Revenue
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-aura-900 mt-2">
            {formatCurrency(metrics?.total_revenue ?? 0)}
          </div>
          <div className="text-xs text-aura-500 mt-1">
            {metrics?.paid_clients ?? 0} Paid •{' '}
            <span className="text-rose-600 font-semibold">{metrics?.due_clients ?? 0} Due</span>
          </div>
        </div>

        <div
          onClick={() => onNavigateTab && onNavigateTab('directory')}
          className="bg-white rounded-2xl p-5 border border-aura-200 shadow-xs hover:border-sage-400 cursor-pointer transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-aura-400">
              Total Studio Users
            </span>
            <div className="w-8 h-8 rounded-xl bg-sage-50 text-sage-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-aura-900 mt-2">{metrics?.total_users ?? 0}</div>
          <div className="text-xs text-aura-500 mt-1">
            {metrics?.total_clients ?? 0} Clients • {metrics?.total_trainers ?? 0} Trainers
          </div>
        </div>

        <div
          onClick={() => onNavigateTab && onNavigateTab('scheduler')}
          className="bg-white rounded-2xl p-5 border border-aura-200 shadow-xs hover:border-sage-400 cursor-pointer transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-aura-400">
              Bay Utilization
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-aura-900 mt-2">
            {metrics?.capacity_utilization ?? 0}%
          </div>
          <div className="w-full h-1.5 bg-aura-100 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-sage-600 rounded-full transition-all"
              style={{ width: `${metrics?.capacity_utilization ?? 0}%` }}
            />
          </div>
          <div className="text-[11px] text-aura-500 mt-1.5">
            {metrics?.total_booked_spots ?? 0}/{metrics?.total_capacity_spots ?? 0} weekly spots filled
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-aura-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-aura-400">
              Spine / Injury Alerts
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-amber-800 mt-2">
            {metrics?.medical_alerts ?? 0}
          </div>
          <div className="text-xs text-aura-500 mt-1">
            Flagged clients synced to Trainer manifests
          </div>
        </div>
      </div>

      {/* Apparatus & Operations Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-aura-200 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-aura-400 mb-3">
            Apparatus Schedule Mix
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-aura-700 font-medium">Balanced Body Reformer</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
                {metrics?.apparatus_breakdown?.reformer ?? 0} classes
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-aura-700 font-medium">Cadillac Trapeze</span>
              <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 font-bold border border-purple-200">
                {metrics?.apparatus_breakdown?.cadillac ?? 0} classes
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-aura-700 font-medium">Mat Core & Spine Flow</span>
              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200">
                {metrics?.apparatus_breakdown?.mat ?? 0} classes
              </span>
            </div>
          </div>
        </div>

        {/* Special Events Manager */}
        <div className="md:col-span-2 bg-white rounded-2xl p-5 border border-aura-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sage-600" />
                <h3 className="text-sm font-bold text-aura-900">
                  Special Workshops & Sound Baths
                </h3>
              </div>
              <p className="text-xs text-aura-500 mt-0.5">
                Events published here appear immediately in the Client Portal.
              </p>
            </div>

            <button
              onClick={openCreateEvent}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-xs font-semibold transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Workshop</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {events.length === 0 ? (
              <p className="text-xs text-aura-400 italic py-4 text-center">
                No workshops created yet.
              </p>
            ) : (
              events.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3.5 rounded-xl bg-aura-50/60 border border-aura-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-aura-900">{ev.title}</span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-aura-200 text-aura-800">
                        {ev.fee}
                      </span>
                    </div>
                    <div className="text-xs text-aura-500 mt-1 flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatDate(ev.date)}
                      </span>
                      <span>{ev.time}</span>
                      <span>• {ev.rsvp_count ?? 0} client RSVPs</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-center">
                    <button
                      onClick={() => openEditEvent(ev)}
                      className="p-1.5 rounded-lg text-aura-500 hover:text-sage-700 hover:bg-white border border-transparent hover:border-aura-200 transition-colors"
                      title="Edit Workshop"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteEvent(ev.id)}
                      className="p-1.5 rounded-lg text-aura-500 hover:text-rose-600 hover:bg-white border border-transparent hover:border-rose-200 transition-colors"
                      title="Delete Workshop"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Create / Edit Event Modal */}
      <Modal
        isOpen={eventModal.open}
        onClose={() => setEventModal({ open: false, isEditing: false, data: null })}
        title={eventModal.isEditing ? 'Edit Studio Workshop' : 'Publish New Studio Event'}
        maxWidth="max-w-md"
      >
        {eventModal.data && (
          <form onSubmit={handleSaveEvent} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-aura-700 mb-1">Workshop Title</label>
              <input
                type="text"
                required
                value={eventModal.data.title}
                onChange={(e) =>
                  setEventModal({
                    ...eventModal,
                    data: { ...eventModal.data, title: e.target.value },
                  })
                }
                placeholder="Weekend Mat & Sound Bath"
                className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={eventModal.data.date}
                  onChange={(e) =>
                    setEventModal({
                      ...eventModal,
                      data: { ...eventModal.data, date: e.target.value },
                    })
                  }
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Entry Fee</label>
                <input
                  type="text"
                  required
                  value={eventModal.data.fee}
                  onChange={(e) =>
                    setEventModal({
                      ...eventModal,
                      data: { ...eventModal.data, fee: e.target.value },
                    })
                  }
                  placeholder="₹1,500"
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Time Window</label>
                <input
                  type="text"
                  value={eventModal.data.time || ''}
                  onChange={(e) =>
                    setEventModal({
                      ...eventModal,
                      data: { ...eventModal.data, time: e.target.value },
                    })
                  }
                  placeholder="Saturday 10:00 AM"
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Lead Instructor</label>
                <input
                  type="text"
                  value={eventModal.data.instructor || ''}
                  onChange={(e) =>
                    setEventModal({
                      ...eventModal,
                      data: { ...eventModal.data, instructor: e.target.value },
                    })
                  }
                  placeholder="Zara Fernandez"
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-aura-700 mb-1">Description</label>
              <textarea
                rows={3}
                required
                value={eventModal.data.description}
                onChange={(e) =>
                  setEventModal({
                    ...eventModal,
                    data: { ...eventModal.data, description: e.target.value },
                  })
                }
                placeholder="Restorative Pilates session followed by singing bowl healing..."
                className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
              />
            </div>

            <div className="pt-3 border-t border-aura-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEventModal({ open: false, isEditing: false, data: null })}
                className="px-3.5 py-2 rounded-xl border border-aura-200 text-aura-600 hover:bg-aura-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEvent}
                className="px-4 py-2 rounded-xl bg-sage-600 hover:bg-sage-700 text-white font-semibold"
              >
                {savingEvent ? 'Saving...' : eventModal.isEditing ? 'Update Event' : 'Publish Event'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default StudioOverview;
