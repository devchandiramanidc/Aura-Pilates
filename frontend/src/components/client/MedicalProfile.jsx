import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import LoadingSpinner from '../common/LoadingSpinner';
import { ShieldAlert, HeartPulse, Save, RefreshCw, CheckCircle2, User, Phone } from 'lucide-react';

const COMMON_SPINE_TAGS = [
  'L4-L5 Disc Herniation',
  'L5-S1 Bulge',
  'Scoliosis (Thoracic/Lumbar)',
  'Cervical Spondylosis (Neck)',
  'Lordosis / Anterior Pelvic Tilt',
  'Kyphosis (Upper Back)',
  'Spinal Stenosis',
  'No Spinal Concerns',
];

const MedicalProfile = ({ onToast }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    injuries: '',
    spinal_conditions: '',
    surgeries: '',
    pregnancy_status: 'Not applicable',
    flexibility_notes: '',
    emergency_contact: {
      name: '',
      phone: '',
      relation: '',
    },
  });

  useEffect(() => {
    const fetchRecord = async () => {
      try {
        setLoading(true);
        const res = await api.get('/medical-records');
        if (res.data.success && res.data.record) {
          const rec = res.data.record;
          setFormData({
            injuries: rec.injuries || '',
            spinal_conditions: rec.spinal_conditions || '',
            surgeries: rec.surgeries || '',
            pregnancy_status: rec.pregnancy_status || 'Not applicable',
            flexibility_notes: rec.flexibility_notes || '',
            emergency_contact: {
              name: rec.emergency_contact?.name || '',
              phone: rec.emergency_contact?.phone || '',
              relation: rec.emergency_contact?.relation || '',
            },
          });
        }
      } catch (err) {
        onToast('Failed to load health history: ' + err.message, 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchRecord();
  }, []);

  const handleToggleTag = (tag) => {
    if (tag === 'No Spinal Concerns') {
      setFormData((prev) => ({ ...prev, spinal_conditions: 'No Spinal Concerns' }));
      return;
    }

    const current = formData.spinal_conditions;
    if (current.includes(tag)) {
      const updated = current
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s !== tag && s !== 'No Spinal Concerns')
        .join(', ');
      setFormData((prev) => ({ ...prev, spinal_conditions: updated }));
    } else {
      const cleaned = current
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s && s !== 'No Spinal Concerns');
      cleaned.push(tag);
      setFormData((prev) => ({ ...prev, spinal_conditions: cleaned.join(', ') }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/medical-records', formData);
      if (res.data.success) {
        onToast('Medical intake form saved. Your assigned trainer will review this before class.', 'success');
      } else {
        onToast(res.data.message || 'Error saving profile', 'error');
      }
    } catch (err) {
      onToast('Error updating medical records: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Retrieving medical & spinal history..." />;
  }

  return (
    <div className="space-y-6 max-w-4xl animate-slide-up">
      <div className="border-b border-aura-200 pb-4">
        <h2 className="text-2xl font-serif font-medium text-aura-900 tracking-wide">
          My Medical &amp; Spine Profile
        </h2>
        <p className="text-sm text-aura-500 mt-0.5">
          Crucial intake for injury prevention. Our trainers check this sheet before every reformer session to cue safe spring tensions.
        </p>
      </div>

      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Trainer Confidentiality Notice:</strong> Your spinal notes, herniation histories, and surgical details are shared strictly in read-only mode with certified Aura instructors leading your booked sessions.
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Spinal Conditions Quick Select */}
        <div className="bg-white rounded-2xl p-6 border border-aura-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-aura-900">
            <HeartPulse className="w-4 h-4 text-sage-600" />
            <span>Spinal Conditions & Disc History</span>
          </div>

          <p className="text-xs text-aura-500">
            Select any conditions that apply so trainers can modify roll-downs and flexion exercises:
          </p>

          <div className="flex flex-wrap gap-2">
            {COMMON_SPINE_TAGS.map((tag) => {
              const isSelected = formData.spinal_conditions.includes(tag);
              return (
                <button
                  type="button"
                  key={tag}
                  onClick={() => handleToggleTag(tag)}
                  className={`text-xs px-3 py-1.5 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-sage-600 text-white border-sage-600 font-semibold shadow-xs'
                      : 'bg-aura-50 text-aura-700 border-aura-200 hover:bg-aura-100'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-semibold text-aura-700 uppercase tracking-wider mb-1">
              Detailed Spinal / Disc Notes
            </label>
            <textarea
              rows={2}
              value={formData.spinal_conditions}
              onChange={(e) => setFormData({ ...formData, spinal_conditions: e.target.value })}
              placeholder="e.g. L4-L5 herniation diagnosed in 2023; avoid aggressive flexion."
              className="w-full p-3 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
            />
          </div>
        </div>

        {/* General Injuries & Surgeries */}
        <div className="bg-white rounded-2xl p-6 border border-aura-200 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-aura-900">Injuries & Surgical History</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-aura-700 uppercase tracking-wider mb-1">
                Joint / Muscle Injuries
              </label>
              <textarea
                rows={3}
                value={formData.injuries}
                onChange={(e) => setFormData({ ...formData, injuries: e.target.value })}
                placeholder="e.g. Left shoulder impingement, right knee meniscus tear, plantar fasciitis"
                className="w-full p-3 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-aura-700 uppercase tracking-wider mb-1">
                Past Surgeries
              </label>
              <textarea
                rows={3}
                value={formData.surgeries}
                onChange={(e) => setFormData({ ...formData, surgeries: e.target.value })}
                placeholder="e.g. C-section (2022), ACL reconstruction (2019)"
                className="w-full p-3 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-aura-700 uppercase tracking-wider mb-1">
                Pregnancy / Post-Natal Status
              </label>
              <select
                value={formData.pregnancy_status}
                onChange={(e) => setFormData({ ...formData, pregnancy_status: e.target.value })}
                className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
              >
                <option value="Not applicable">Not applicable</option>
                <option value="Pre-natal (1st Trimester)">Pre-natal (1st Trimester)</option>
                <option value="Pre-natal (2nd Trimester)">Pre-natal (2nd Trimester)</option>
                <option value="Pre-natal (3rd Trimester)">Pre-natal (3rd Trimester)</option>
                <option value="Post-natal (< 6 months postpartum)">Post-natal (&lt; 6 months postpartum)</option>
                <option value="Post-natal (6-12 months postpartum)">Post-natal (6-12 months postpartum)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-aura-700 uppercase tracking-wider mb-1">
                Flexibility & Movement Limitations
              </label>
              <input
                type="text"
                value={formData.flexibility_notes}
                onChange={(e) => setFormData({ ...formData, flexibility_notes: e.target.value })}
                placeholder="e.g. Extremely tight hamstrings, vertigo on inverted moves"
                className="w-full p-2.5 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
              />
            </div>
          </div>
        </div>

        {/* Emergency Contact */}
        <div className="bg-white rounded-2xl p-6 border border-aura-200 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-aura-900">Emergency Contact Information</h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-aura-700 uppercase tracking-wider mb-1">
                Contact Name
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-aura-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={formData.emergency_contact.name}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      emergency_contact: { ...formData.emergency_contact, name: e.target.value },
                    })
                  }
                  placeholder="Kunal Sharma"
                  className="w-full pl-8 pr-3 py-2 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-aura-700 uppercase tracking-wider mb-1">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-aura-400 absolute left-3 top-3" />
                <input
                  type="tel"
                  value={formData.emergency_contact.phone}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      emergency_contact: { ...formData.emergency_contact, phone: e.target.value },
                    })
                  }
                  placeholder="+91 98112 23344"
                  className="w-full pl-8 pr-3 py-2 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-aura-700 uppercase tracking-wider mb-1">
                Relationship
              </label>
              <input
                type="text"
                value={formData.emergency_contact.relation}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    emergency_contact: { ...formData.emergency_contact, relation: e.target.value },
                  })
                }
                placeholder="Spouse / Parent / Sibling"
                className="w-full px-3 py-2 bg-aura-50/50 border border-aura-200 rounded-xl text-xs text-aura-900 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-600"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-xs font-semibold uppercase tracking-wider shadow-sm flex items-center gap-2 transition-all disabled:opacity-50"
        >
          {saving ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>Save & Update Medical Profile</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};

export default MedicalProfile;
