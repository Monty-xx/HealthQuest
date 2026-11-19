import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar, Clock, MapPin, XCircle, CheckCircle,
  AlertCircle, Briefcase, Archive,
} from 'lucide-react';
import { supabase } from '../supabaseClient';

const getStatusConfig = (status) => {
  switch (status) {
    case 'scheduled':
      return { label: 'Scheduled', bg: 'bg-blue-100', text: 'text-blue-800', border: 'border-blue-400', icon: Calendar, cardGradient: 'from-blue-50 to-white' };
    case 'confirmed':
      return { label: 'Confirmed', bg: 'bg-green-100', text: 'text-green-800', border: 'border-green-500', icon: CheckCircle, cardGradient: 'from-green-50 to-white' };
    case 'completed':
      return { label: 'Completed', bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-400', icon: CheckCircle, cardGradient: 'from-gray-50 to-white' };
    case 'cancelled':
      return { label: 'Cancelled', bg: 'bg-red-100', text: 'text-red-800', border: 'border-red-500', icon: XCircle, cardGradient: 'from-red-50 to-white' };
    case 'no_show':
      return { label: 'No Show', bg: 'bg-red-100', text: 'text-red-800', border: 'border-red-500', icon: XCircle, cardGradient: 'from-red-50 to-white' };
    default:
      return { label: status, bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300', icon: AlertCircle, cardGradient: 'from-gray-50 to-white' };
  }
};

export default function MyAppointments({ profile, refreshKey = 0, onRefresh }) {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('upcoming');
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data, error } = await supabase
        .from('appointments')
        .select(`
          id, appointment_time, status, reason,
          doctor:profiles!appointments_doctor_id_fkey(full_name, specialty),
          clinic:clinics(name)
        `)
        .eq('patient_id', profile.id)
        .order('appointment_time', { ascending: true });
      if (error) console.error('Appointments load error:', error);
      setAppointments((data || []).map(a => ({
        id: a.id,
        doctor_name: a.doctor?.full_name || 'Doctor',
        clinic_name: a.clinic?.name || 'Clinic',
        appointment_time: a.appointment_time,
        status: a.status,
        reason: a.reason,
        specialty: a.doctor?.specialty || 'General',
      })));
      setLoading(false);
    }
    load();
  }, [profile.id, refreshKey]);

  const cancelAppointment = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    setCancellingId(id);
    const { error } = await supabase.from('appointments').update({ status: 'cancelled' }).eq('id', id);
    setCancellingId(null);
    if (error) { alert('Cancel failed: ' + error.message); return; }
    setAppointments(prev => prev.map(a => a.id === id ? { ...a, status: 'cancelled' } : a));
    setFilter('past'); // auto-switch so user sees it moved
    if (onRefresh) onRefresh();
  };

  if (loading) return <div className="text-center py-8 text-gray-500">Loading appointments…</div>;

  const now = new Date();

  // FIXED: only active statuses live in Upcoming
  const upcoming = appointments.filter(a =>
    new Date(a.appointment_time) >= now && ['scheduled', 'confirmed'].includes(a.status)
  );

  // FIXED: completed/cancelled/no_show ALWAYS go to Past, regardless of date
  const past = appointments.filter(a =>
    new Date(a.appointment_time) < now || ['cancelled', 'no_show', 'completed'].includes(a.status)
  );

  const displayed = filter === 'upcoming' ? upcoming : past;

  return (
    <div className="space-y-6">
      <div className="flex gap-2 bg-white/40 rounded-xl p-1 shadow-sm">
        <button
          onClick={() => setFilter('upcoming')}
          className={`flex-1 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
            filter === 'upcoming' ? 'bg-gradient-to-r from-primary to-secondary text-white shadow-md' : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Calendar className="w-4 h-4" /> Upcoming ({upcoming.length})
        </button>
        <button
          onClick={() => setFilter('past')}
          className={`flex-1 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
            filter === 'past' ? 'bg-gradient-to-r from-primary to-secondary text-white shadow-md' : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Archive className="w-4 h-4" /> Past & Cancelled ({past.length})
        </button>
      </div>

      {displayed.length === 0 ? (
        <div className="bg-white/60 rounded-2xl p-8 text-center text-gray-500 border border-primary/10">
          <Calendar className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p>No {filter} appointments.</p>
          {filter === 'upcoming' && <p className="text-sm">Use the Book tab to schedule one.</p>}
        </div>
      ) : (
        <div className="space-y-4">
          {displayed.map((app, idx) => {
            const cfg = getStatusConfig(app.status);
            const Icon = cfg.icon;
            const isPast = new Date(app.appointment_time) < now;
            const cancellable = !isPast && ['scheduled', 'confirmed'].includes(app.status);
            return (
              <motion.div
                key={app.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className={`bg-gradient-to-r ${cfg.cardGradient} rounded-xl shadow-md hover:shadow-lg transition-all border-l-4 ${cfg.border}`}
              >
                <div className="p-5">
                  <div className="flex flex-col md:flex-row justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h3 className="text-lg font-bold text-secondary">{app.doctor_name}</h3>
                          <div className="flex items-center gap-2 text-sm text-gray-500 mt-0.5">
                            <Briefcase className="w-3 h-3" /> <span>{app.specialty}</span>
                          </div>
                        </div>
                        <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${cfg.bg} ${cfg.text} shadow-sm`}>
                          <Icon className="w-3.5 h-3.5" /> <span>{cfg.label}</span>
                        </div>
                      </div>
                      <div className="space-y-1.5 mt-3">
                        <div className="flex items-center gap-2 text-sm text-gray-700 flex-wrap">
                          <Calendar className="w-4 h-4 text-primary" />
                          <span className="font-medium">
                            {new Date(app.appointment_time).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
                          </span>
                          <Clock className="w-4 h-4 text-primary ml-2" />
                          <span className="font-medium">
                            {new Date(app.appointment_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-gray-700">
                          <MapPin className="w-4 h-4 text-primary" />
                          <span>{app.clinic_name}</span>
                        </div>
                        {app.reason && (
                          <div className="flex items-start gap-2 text-sm text-gray-600 mt-2 p-2 bg-primary/5 rounded-lg italic">
                            <span className="text-primary text-xs font-semibold uppercase tracking-wide">Reason:</span>
                            <span>{app.reason}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    {cancellable && (
                      <div className="flex gap-2 items-start">
                        <button
                          onClick={() => cancelAppointment(app.id)}
                          disabled={cancellingId === app.id}
                          className="bg-red-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-red-600 transition shadow-sm disabled:opacity-50"
                        >
                          {cancellingId === app.id ? 'Cancelling…' : 'Cancel'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}