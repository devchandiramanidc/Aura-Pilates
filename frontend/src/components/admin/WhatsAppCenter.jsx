import React, { useState, useEffect, useMemo } from 'react';
import api from '../../api/axios';
import { cachedGet, getCachedSync } from '../../api/cache';
import { formatDate, getInitials } from '../../utils/helpers';
import LoadingSpinner from '../common/LoadingSpinner';
import Modal from '../common/Modal';
import {
  Send,
  MessageSquare,
  CheckCircle2,
  Clock,
  Sparkles,
  RefreshCw,
  Mail,
  Search,
  Users,
  X,
} from 'lucide-react';

const TEMPLATES = [
  {
    id: 'schedule_reminder',
    name: 'Class Schedule Reminder',
    code: 'pilates_schedule_reminder',
    icon: Clock,
    description: 'Reminds members about upcoming Reformer bookings with date, slot time, and assigned trainer.',
    preview: 'Hi {{1}}, reminder for your upcoming {{2}} on {{3}} with {{4}}. See you on the Reformer!',
  },
  {
    id: 'payment_due',
    name: 'Payment & Renewal Alert',
    code: 'pilates_payment_due',
    icon: Sparkles,
    description: 'Notifies members with 0 credits or due fee status to renew their 10-Class or Unlimited Pack.',
    preview: 'Hi {{1}}, your fee for {{3}} ({{2}}) is due. Click here to renew your sessions: {{4}}',
  },
  {
    id: 'announcement',
    name: 'Studio Masterclass Announcement',
    code: 'pilates_announcement',
    icon: MessageSquare,
    description: 'Broadcasts specialty studio workshops, Sound Bath clinics, and schedule updates to the entire studio.',
    preview: 'Namaste {{1}}! {{2}}: {{3}} Spots are limited to 6 carriages.',
  },
];

const WhatsAppCenter = ({ onToast }) => {
  const cachedUsers = getCachedSync('/users');
  const cachedLogs = getCachedSync('/whatsapp/logs');

  const [users, setUsers] = useState(cachedUsers?.users || []);
  const [logs, setLogs] = useState(cachedLogs?.logs || []);
  const [emailLogs, setEmailLogs] = useState(cachedLogs?.email_logs || []);
  const [logTab, setLogTab] = useState('email'); // 'email' | 'whatsapp'
  const [channel, setChannel] = useState('both'); // 'both' | 'email' | 'whatsapp'
  const [loading, setLoading] = useState(!cachedUsers);
  const [dispatchMode, setDispatchMode] = useState('all'); // 'all' | 'filter' | 'single'
  const [selectedTemplate, setSelectedTemplate] = useState('schedule_reminder');
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [excludedIds, setExcludedIds] = useState(new Set());
  const [recipientSearch, setRecipientSearch] = useState('');
  const [filterRole, setFilterRole] = useState('client');
  const [filterFeeStatus, setFilterFeeStatus] = useState('all');
  const [customParams, setCustomParams] = useState({
    session_title: 'Morning Reformer Session',
    time: 'Tomorrow at 07:30 AM',
    studio: 'Aura Studio 1 (Reformer Bay)',
    amount: '₹7,500',
    package: '10-Class Reformer Renewal Pack',
    title: 'Weekend Mat & Tibetan Sound Bath',
    details: 'Immerse in restorative decompression followed by singing bowl frequencies this Saturday.',
  });
  const [sending, setSending] = useState(false);
  const [confirmModal, setConfirmModal] = useState(false);

  const fetchNotificationData = async (force = false) => {
    try {
      if (!users.length) setLoading(true);
      const [usersData, logsData] = await Promise.all([
        cachedGet('/users', { force }),
        cachedGet('/whatsapp/logs', { force }),
      ]);

      if (usersData?.success) {
        setUsers(usersData.users || []);
        const clientIds = (usersData.users || [])
          .filter((u) => u.role === 'client')
          .map((u) => u.id);
        setSelectedUserIds((prev) => (prev.length ? prev : clientIds));
      }
      if (logsData?.success) {
        setLogs(logsData.logs || []);
        setEmailLogs(logsData.email_logs || []);
      }
    } catch (err) {
      onToast('Error loading notification center: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotificationData();
  }, []);

  const baseRecipients = useMemo(() => {
    if (dispatchMode === 'all') {
      return users;
    }
    if (dispatchMode === 'single') {
      return users.filter((u) => selectedUserIds.includes(u.id));
    }
    return users.filter((u) => {
      const matchRole = filterRole === 'all' || u.role === filterRole;
      const matchFee = filterFeeStatus === 'all' || u.fee_status === filterFeeStatus;
      return matchRole && matchFee;
    });
  }, [users, dispatchMode, selectedUserIds, filterRole, filterFeeStatus]);

  const activeRecipients = useMemo(
    () => baseRecipients.filter((u) => !excludedIds.has(u.id)),
    [baseRecipients, excludedIds]
  );

  const visiblePreviewRecipients = useMemo(() => {
    const q = recipientSearch.trim().toLowerCase();
    if (!q) return baseRecipients;
    return baseRecipients.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.phone || '').includes(q) ||
        (u.email || '').toLowerCase().includes(q)
    );
  }, [baseRecipients, recipientSearch]);

  const toggleExcludeRecipient = (id) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleTriggerDispatch = async () => {
    setSending(true);
    setConfirmModal(false);

    try {
      const targetUserIds = activeRecipients.map((r) => r.id);

      if (targetUserIds.length === 0) {
        onToast('No recipients matched the selected criteria.', 'warning');
        setSending(false);
        return;
      }

      const res = await api.post('/whatsapp/send', {
        user_ids: targetUserIds,
        template: selectedTemplate,
        channel,
        params: customParams,
      });

      if (res.data.success) {
        onToast(
          res.data.message ||
            `Notifications dispatched! WhatsApp: ${res.data.whatsapp_sent ?? 0}, Email: ${res.data.email_sent ?? 0}.`,
          'success'
        );
        fetchNotificationData(true);
      } else {
        onToast(res.data.message || 'Notification broadcast failed', 'error');
      }
    } catch (err) {
      onToast(err.response?.data?.message || 'Error communicating with Meta Graph API', 'error');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Connecting to Meta WhatsApp Cloud API Center..." />;
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-aura-200">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-serif font-medium text-aura-900 tracking-wide">
              Direct WhatsApp Notification Center
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              Meta Graph v21.0 Active
            </span>
          </div>
          <p className="text-sm text-aura-500 mt-0.5">
            Dispatch pre-approved Meta WhatsApp templates to single members, filtered cohorts, or all 45 studio users.
          </p>
        </div>
      </div>

      {/* Step 1: Recipient Mode Selector */}
      <div className="bg-white rounded-2xl p-6 border border-aura-200 shadow-xs space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-aura-500">
          Step 1: Target Recipient Audience
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setDispatchMode('all')}
            className={`p-4 rounded-xl border text-left transition-all ${
              dispatchMode === 'all'
                ? 'border-sage-600 bg-sage-50/50 ring-2 ring-sage-100'
                : 'border-aura-200 hover:border-aura-300'
            }`}
          >
            <div className="text-sm font-bold text-aura-900">All Studio Users</div>
            <div className="text-xs text-aura-500 mt-1">Broadcast to all 45 registered members</div>
          </button>

          <button
            type="button"
            onClick={() => setDispatchMode('filter')}
            className={`p-4 rounded-xl border text-left transition-all ${
              dispatchMode === 'filter'
                ? 'border-sage-600 bg-sage-50/50 ring-2 ring-sage-100'
                : 'border-aura-200 hover:border-aura-300'
            }`}
          >
            <div className="text-sm font-bold text-aura-900">Filtered Segment</div>
            <div className="text-xs text-aura-500 mt-1">Filter by role or fee payment status</div>
          </button>

          <button
            type="button"
            onClick={() => setDispatchMode('single')}
            className={`p-4 rounded-xl border text-left transition-all ${
              dispatchMode === 'single'
                ? 'border-sage-600 bg-sage-50/50 ring-2 ring-sage-100'
                : 'border-aura-200 hover:border-aura-300'
            }`}
          >
            <div className="text-sm font-bold text-aura-900">Individual Member</div>
            <div className="text-xs text-aura-500 mt-1">Select specific client from list</div>
          </button>
        </div>

        {/* Filter Details */}
        {dispatchMode === 'filter' && (
          <div className="p-4 rounded-xl bg-aura-50 border border-aura-200 flex flex-wrap gap-4 text-xs">
            <div>
              <label className="block font-semibold text-aura-700 mb-1">Filter Role</label>
              <select
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value)}
                className="p-2 bg-white border border-aura-200 rounded-lg text-aura-900"
              >
                <option value="all">All Roles</option>
                <option value="client">Clients Only</option>
                <option value="trainer">Trainers Only</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-aura-700 mb-1">Filter Fee Status</label>
              <select
                value={filterFeeStatus}
                onChange={(e) => setFilterFeeStatus(e.target.value)}
                className="p-2 bg-white border border-aura-200 rounded-lg text-aura-900"
              >
                <option value="all">All Fee Status</option>
                <option value="due">Fee Due ⚠️</option>
                <option value="paid">Fee Paid ✅</option>
              </select>
            </div>
          </div>
        )}

        {/* Single Member Select */}
        {dispatchMode === 'single' && (
          <div className="p-4 rounded-xl bg-aura-50 border border-aura-200 text-xs">
            <label className="block font-semibold text-aura-700 mb-1">Select Member</label>
            <select
              value={selectedUserIds[0] || ''}
              onChange={(e) => setSelectedUserIds([e.target.value])}
              className="w-full p-2.5 bg-white border border-aura-200 rounded-lg text-aura-900"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.phone}) — {u.role}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-3 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-xs text-aura-600 font-medium flex items-center gap-2">
              <Users className="w-4 h-4 text-sage-600" />
              <span>
                Ready to dispatch to <strong>{activeRecipients.length}</strong> recipient(s)
                {excludedIds.size > 0 && ` (${excludedIds.size} excluded)`}.
              </span>
              {excludedIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setExcludedIds(new Set())}
                  className="text-[11px] font-semibold text-sage-700 hover:underline"
                >
                  Reset exclusions
                </button>
              )}
            </div>

            {baseRecipients.length > 3 && (
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-aura-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={recipientSearch}
                  onChange={(e) => setRecipientSearch(e.target.value)}
                  placeholder="Filter recipients list..."
                  className="w-full pl-8 pr-3 py-1.5 bg-aura-50/70 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:border-sage-600"
                />
              </div>
            )}
          </div>

          {/* Visible Recipients Preview List */}
          <div className="rounded-xl border border-aura-200 bg-aura-50/40 max-h-56 overflow-y-auto divide-y divide-aura-100">
            {visiblePreviewRecipients.length === 0 ? (
              <div className="p-4 text-center text-xs text-aura-400">
                No recipients match the current filter.
              </div>
            ) : (
              visiblePreviewRecipients.map((r) => {
                const isExcluded = excludedIds.has(r.id);
                const isDue = (r.fee_status || '').toLowerCase() === 'due';
                return (
                  <div
                    key={r.id}
                    className={`px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs transition-colors ${
                      isExcluded ? 'opacity-45 bg-aura-100/50' : 'bg-white/70 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-aura-200 text-aura-800 flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                        {getInitials(r.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-aura-900 truncate">{r.name}</div>
                        <div className="text-[11px] text-aura-500 truncate">
                          <span className="font-mono">{r.phone || 'No phone'}</span>
                          {r.email ? ` • ${r.email}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          isDue
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {isDue ? 'DUE' : 'PAID'}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleExcludeRecipient(r.id)}
                        title={isExcluded ? 'Include recipient' : 'Exclude recipient'}
                        className={`p-1 rounded-lg border transition-colors ${
                          isExcluded
                            ? 'bg-sage-600 text-white border-sage-600'
                            : 'text-aura-400 hover:text-rose-600 hover:bg-rose-50 border-aura-200'
                        }`}
                      >
                        {isExcluded ? <CheckCircle2 className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Step 2: Approved Template Cards */}
      <div className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-aura-500">
          Step 2: Choose Meta Approved Template
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {TEMPLATES.map((tmpl) => {
            const Icon = tmpl.icon;
            const isSelected = selectedTemplate === tmpl.id;

            return (
              <div
                key={tmpl.id}
                onClick={() => setSelectedTemplate(tmpl.id)}
                className={`p-5 rounded-2xl border cursor-pointer transition-all duration-200 flex flex-col justify-between ${
                  isSelected
                    ? 'border-sage-600 bg-white shadow-md ring-2 ring-sage-100'
                    : 'bg-white border-aura-200 hover:border-aura-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-8 h-8 rounded-lg bg-sage-50 text-sage-700 flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    {isSelected && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sage-600 text-white">
                        Selected
                      </span>
                    )}
                  </div>

                  <h4 className="text-sm font-bold text-aura-900">{tmpl.name}</h4>
                  <p className="text-xs text-aura-500 mt-1 leading-relaxed">{tmpl.description}</p>

                  <div className="mt-4 p-3 rounded-xl bg-aura-50 text-[11px] font-mono text-aura-700 border border-aura-200/60 leading-relaxed">
                    {tmpl.preview}
                  </div>
                </div>

                <div className="mt-4 text-[10px] text-aura-400 font-mono">
                  Meta Template: {tmpl.code}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step 3: Customize Template Variables & Live Preview */}
      <div className="bg-white rounded-2xl p-6 border border-aura-200 shadow-xs grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-aura-500">
            Step 3: Customize Template Variables
          </h3>

          {selectedTemplate === 'schedule_reminder' && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Class Name {'({{2}})'}</label>
                <input
                  type="text"
                  value={customParams.session_title}
                  onChange={(e) => setCustomParams({ ...customParams, session_title: e.target.value })}
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Date & Time {'({{3}})'}</label>
                <input
                  type="text"
                  value={customParams.time}
                  onChange={(e) => setCustomParams({ ...customParams, time: e.target.value })}
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Studio / Instructor {'({{4}})'}</label>
                <input
                  type="text"
                  value={customParams.studio}
                  onChange={(e) => setCustomParams({ ...customParams, studio: e.target.value })}
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
            </div>
          )}

          {selectedTemplate === 'payment_due' && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Package Name {'({{3}})'}</label>
                <input
                  type="text"
                  value={customParams.package}
                  onChange={(e) => setCustomParams({ ...customParams, package: e.target.value })}
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Due Amount {'({{2}})'}</label>
                <input
                  type="text"
                  value={customParams.amount}
                  onChange={(e) => setCustomParams({ ...customParams, amount: e.target.value })}
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
            </div>
          )}

          {selectedTemplate === 'announcement' && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Announcement Headline {'({{2}})'}</label>
                <input
                  type="text"
                  value={customParams.title}
                  onChange={(e) => setCustomParams({ ...customParams, title: e.target.value })}
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-aura-700 mb-1">Message Details {'({{3}})'}</label>
                <textarea
                  rows={3}
                  value={customParams.details}
                  onChange={(e) => setCustomParams({ ...customParams, details: e.target.value })}
                  className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-aura-900"
                />
              </div>
            </div>
          )}
        </div>

        {/* Live WhatsApp Bubble Preview */}
        <div className="flex flex-col justify-between bg-[#efeae2] rounded-2xl p-5 border border-aura-200">
          <div className="text-[11px] font-bold uppercase tracking-wider text-aura-600 mb-3">
            Live WhatsApp Preview ({activeRecipients[0]?.name || 'Priya Sharma'})
          </div>
          <div className="bg-white rounded-2xl rounded-tl-none p-4 shadow-sm border border-stone-200/80 text-xs text-stone-800 leading-relaxed space-y-2">
            <div className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
              AuraPilates Verified Business
            </div>
            <p>
              {selectedTemplate === 'schedule_reminder' &&
                `Hi ${activeRecipients[0]?.name || 'Priya Sharma'}, reminder for your upcoming ${customParams.session_title} on ${customParams.time} at ${customParams.studio}. See you on the Reformer!`}
              {selectedTemplate === 'payment_due' &&
                `Hi ${activeRecipients[0]?.name || 'Priya Sharma'}, your fee for ${customParams.package} (${customParams.amount}) is due. Renew your sessions directly in the AuraPilates Client Portal.`}
              {selectedTemplate === 'announcement' &&
                `Namaste ${activeRecipients[0]?.name || 'Priya Sharma'}! ${customParams.title}: ${customParams.details} Spots are limited to 6 carriages.`}
            </p>
            <div className="text-[10px] text-right text-stone-400">12:00 PM ✓✓</div>
          </div>
          <div className="text-[10px] text-aura-500 mt-3">
            Variables are automatically personalized with each recipient&apos;s name.
          </div>
        </div>
      </div>

      {/* Trigger Button & Delivery Channel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl bg-white border border-aura-200 shadow-xs">
        <div>
          <div className="text-sm font-bold text-aura-900">Ready to dispatch reminders?</div>
          <div className="text-xs text-aura-500 mt-0.5">
            Targeting <strong>{activeRecipients.length}</strong> member(s) across{' '}
            <strong>
              {channel === 'both' ? 'WhatsApp + Email' : channel === 'email' ? 'Email' : 'WhatsApp'}
            </strong>
            .
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-aura-50 border border-aura-200 text-xs font-semibold text-aura-800 focus:outline-none focus:border-sage-600"
          >
            <option value="both">WhatsApp + Email</option>
            <option value="email">Email Only</option>
            <option value="whatsapp">WhatsApp Only</option>
          </select>

          <button
            type="button"
            disabled={sending || activeRecipients.length === 0}
            onClick={() => setConfirmModal(true)}
            className="px-6 py-3 rounded-xl bg-sage-600 hover:bg-sage-700 text-white font-semibold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm transition-all disabled:opacity-50"
          >
            {sending ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Send Notifications</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Dispatch History Log */}
      <div className="bg-white rounded-2xl border border-aura-200 overflow-hidden shadow-xs">
        <div className="p-5 border-b border-aura-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-aura-900">Notification Dispatch Log</h3>
            <p className="text-xs text-aura-500">
              Email delivery tracking &amp; Meta WhatsApp WAMID logs
            </p>
          </div>
          <div className="flex items-center gap-1 bg-aura-100 p-1 rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setLogTab('email')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                logTab === 'email'
                  ? 'bg-white text-aura-900 shadow-xs'
                  : 'text-aura-600 hover:text-aura-900'
              }`}
            >
              <Mail className="w-3.5 h-3.5 text-sage-600" />
              <span>Email ({emailLogs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setLogTab('whatsapp')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                logTab === 'whatsapp'
                  ? 'bg-white text-aura-900 shadow-xs'
                  : 'text-aura-600 hover:text-aura-900'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span>WhatsApp ({logs.length})</span>
            </button>
          </div>
        </div>

        {logTab === 'email' ? (
          emailLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-aura-400">
              No email reminders dispatched yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-aura-50/70 border-b border-aura-100 text-aura-600 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Recipient Email</th>
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aura-100 text-aura-800">
                  {emailLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-aura-50/40 transition-colors">
                      <td className="py-3 px-4 font-medium">{log.email}</td>
                      <td className="py-3 px-4 text-aura-700">{log.subject}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                          <CheckCircle2 className="w-3 h-3" />
                          {log.status || 'delivered'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-aura-500">{formatDate(log.timestamp)}</td>
                      <td className="py-3 px-4 font-mono text-[10px] text-aura-500">
                        {log.mode || 'local_fallback'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-aura-400">
            No WhatsApp notifications dispatched yet in this environment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-aura-50/70 border-b border-aura-100 text-aura-600 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4">Recipient Phone</th>
                  <th className="py-3 px-4">Template</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Meta Message ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aura-100 text-aura-800">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-aura-50/40 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium">{log.phone}</td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-[11px] bg-aura-100 px-2 py-0.5 rounded text-aura-700">
                        {log.template}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                        <CheckCircle2 className="w-3 h-3" />
                        {log.status || 'delivered'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-aura-500">{formatDate(log.timestamp)}</td>
                    <td className="py-3 px-4 font-mono text-[10px] text-aura-400 truncate max-w-xs">
                      {log.meta_message_id || 'wamid.simulated'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      <Modal
        isOpen={confirmModal}
        onClose={() => setConfirmModal(false)}
        title="Confirm WhatsApp Cloud API Broadcast"
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs">
          <p className="text-aura-700 leading-relaxed">
            You are about to dispatch <strong>pilates_{selectedTemplate}</strong> template to{' '}
            <strong>{activeRecipients.length} recipient(s)</strong> via Meta Graph API.
          </p>

          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 leading-relaxed">
            <strong>Sandbox Safety:</strong> If Meta API credentials are unset or demo placeholders in `.env`, notifications are automatically recorded to local simulation logs with valid WAMID identifiers.
          </div>

          <div className="pt-3 border-t border-aura-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmModal(false)}
              className="px-3.5 py-2 rounded-xl border border-aura-200 text-aura-600 hover:bg-aura-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={handleTriggerDispatch}
              className="px-4 py-2 rounded-xl bg-sage-600 hover:bg-sage-700 text-white font-semibold flex items-center gap-2"
            >
              {sending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : 'Confirm & Dispatch'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default WhatsAppCenter;
