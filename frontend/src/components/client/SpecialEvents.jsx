import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { formatDate } from '../../utils/helpers';
import LoadingSpinner from '../common/LoadingSpinner';
import { Calendar, Clock, Sparkles, User, Tag, Heart, Users, RefreshCw } from 'lucide-react';

const SpecialEvents = ({ onToast }) => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState(null);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const res = await api.get('/events');
      if (res.data.success) {
        setEvents(res.data.events || []);
      }
    } catch (err) {
      onToast('Failed to load events: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handleRegisterInterest = async (event) => {
    setSubmittingId(event.id);
    try {
      const res = await api.post(`/events/${event.id}/rsvp`);
      if (res.data.success) {
        setEvents((prev) =>
          prev.map((ev) =>
            ev.id === event.id
              ? {
                  ...ev,
                  is_registered: true,
                  rsvp_count: res.data.rsvp_count ?? (ev.rsvp_count || 0) + 1,
                }
              : ev
          )
        );
        onToast(
          `Interest registered for "${event.title}"! Our studio manager will confirm your spot via WhatsApp.`,
          'success'
        );
      }
    } catch (err) {
      onToast('Could not register interest: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setSubmittingId(null);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Fetching special studio masterclasses..." />;
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="pb-4 border-b border-aura-200">
        <h2 className="text-2xl font-serif font-medium text-aura-900 tracking-wide">
          Special Studio Events
        </h2>
        <p className="text-sm text-aura-500 mt-0.5">
          Curated weekend masterclasses, guest teacher workshops, and vibrational sound baths.
        </p>
      </div>

      {events.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-aura-200 text-xs text-aura-500">
          No upcoming workshops scheduled right now. Check back soon!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((ev) => {
            const isRegistered = !!ev.is_registered;
            const isSubmitting = submittingId === ev.id;
            return (
              <div
                key={ev.id}
                className="bg-white rounded-2xl border border-aura-200 overflow-hidden shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-44 w-full bg-aura-100 overflow-hidden">
                    <img
                      src={
                        ev.image_url ||
                        'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=800&q=80'
                      }
                      alt={ev.title}
                      className="w-full h-full object-cover transform hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-md px-2.5 py-1 rounded-full text-xs font-bold text-aura-900 shadow-sm flex items-center gap-1">
                      <Tag className="w-3 h-3 text-sage-600" />
                      <span>{ev.fee}</span>
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-sage-700 uppercase tracking-wider">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Studio Specialty</span>
                      </div>
                      {(ev.rsvp_count ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-aura-500">
                          <Users className="w-3 h-3" />
                          {ev.rsvp_count} interested
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-aura-900 leading-snug mb-2">
                      {ev.title}
                    </h3>

                    <p className="text-xs text-aura-600 line-clamp-3 mb-4 leading-relaxed">
                      {ev.description}
                    </p>

                    <div className="space-y-1.5 text-xs text-aura-500 pt-3 border-t border-aura-100">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-aura-400" />
                        <span>{formatDate(ev.date)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-aura-400" />
                        <span>{ev.time}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <User className="w-3.5 h-3.5 text-aura-400" />
                        <span>
                          Led by: <strong className="text-aura-700">{ev.instructor}</strong>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-5 pt-0">
                  <button
                    type="button"
                    onClick={() => handleRegisterInterest(ev)}
                    disabled={isRegistered || isSubmitting}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                      isRegistered
                        ? 'bg-sage-100 text-sage-800 border border-sage-200'
                        : 'bg-sage-600 hover:bg-sage-700 text-white shadow-xs'
                    } disabled:opacity-80`}
                  >
                    {isSubmitting ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Heart
                        className={`w-3.5 h-3.5 ${
                          isRegistered ? 'fill-sage-600 text-sage-600' : ''
                        }`}
                      />
                    )}
                    <span>{isRegistered ? 'Interest Registered ✓' : 'Register Interest'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SpecialEvents;
