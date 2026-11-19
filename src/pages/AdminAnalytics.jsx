import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, CartesianGrid,
} from 'recharts';
import { Users, CalendarCheck, CheckCircle } from 'lucide-react';

const COLORS = ['#0D6EFD', '#0A2D5E', '#93C5FD', '#F59E0B', '#EF4444'];

export default function AdminAnalytics({ profile }) {
  const [stats, setStats] = useState({ totalPatients: 0, totalAppointments: 0, completedAppointments: 0 });
  const [last7Days, setLast7Days] = useState([]);
  const [statusBreakdown, setStatusBreakdown] = useState([]);

  useEffect(() => { fetchClinicAndStats(); }, []);

  async function fetchClinicAndStats() {
    const { data: clinicData } = await supabase
      .from('staff_clinic_assignments')
      .select('clinic_id')
      .eq('profile_id', profile.id)
      .eq('role_in_clinic', 'admin')
      .limit(1);
    if (!clinicData?.length) return;
    const cid = clinicData[0].clinic_id;

    const { count: patients } = await supabase
      .from('patient_clinic_assignments')
      .select('*', { count: 'exact', head: true })
      .eq('clinic_id', cid);

    const { data: apps } = await supabase
      .from('appointments')
      .select('status, appointment_time')
      .eq('clinic_id', cid);

    const total = apps?.length || 0;
    const completed = apps?.filter(a => a.status === 'completed').length || 0;
    setStats({ totalPatients: patients || 0, totalAppointments: total, completedAppointments: completed });

    // Last 7 days appointments
    const buckets = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0];
      buckets[key] = { date: key, label: d.toLocaleDateString(undefined, { weekday: 'short' }), count: 0 };
    }
    apps?.forEach(a => {
      const key = a.appointment_time?.split('T')[0];
      if (buckets[key]) buckets[key].count++;
    });
    setLast7Days(Object.values(buckets));

    // Status breakdown
    const statusMap = {};
    apps?.forEach(a => { statusMap[a.status] = (statusMap[a.status] || 0) + 1; });
    setStatusBreakdown(
      Object.entries(statusMap).map(([name, value]) => ({ name: name.replace('_', ' '), value }))
    );
  }

  const completionRate = stats.totalAppointments
    ? ((stats.completedAppointments / stats.totalAppointments) * 100).toFixed(1)
    : 0;

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Clinic Analytics</h2>

      {/* KPI cards */}
      <div className="grid md:grid-cols-3 gap-6 mb-6">
        <div className="bg-white rounded-xl shadow p-6 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <Users className="w-6 h-6 text-primary" />
          </div>
          <div>
            <div className="text-3xl font-bold text-primary">{stats.totalPatients}</div>
            <div className="text-gray-600 text-sm mt-1">Total Patients</div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow p-6 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-secondary/10 flex items-center justify-center">
            <CalendarCheck className="w-6 h-6 text-secondary" />
          </div>
          <div>
            <div className="text-3xl font-bold text-secondary">{stats.totalAppointments}</div>
            <div className="text-gray-600 text-sm mt-1">Total Appointments</div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow p-6 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
            <CheckCircle className="w-6 h-6 text-green-600" />
          </div>
          <div>
            <div className="text-3xl font-bold text-green-600">{stats.completedAppointments}</div>
            <div className="text-gray-600 text-sm mt-1">Completed Visits</div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="font-semibold text-secondary mb-4">Appointments (last 7 days)</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={last7Days}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#0D6EFD" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="font-semibold text-secondary mb-4">Appointment status breakdown</h3>
          {statusBreakdown.length === 0 ? (
            <p className="text-gray-500 text-sm py-12 text-center">No data yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={statusBreakdown}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label
                >
                  {statusBreakdown.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="mt-6 bg-white rounded-xl shadow p-6">
        <p className="text-gray-600">
          Completion rate: <span className="font-bold text-primary text-xl">{completionRate}%</span>
        </p>
      </div>
    </div>
  );
}