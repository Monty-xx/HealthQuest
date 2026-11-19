import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { CheckCircle, Mail } from 'lucide-react';
import { logAction } from "../lib/auditLog";

export default function AdminApprovals({ profile, onRefresh }) {
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState(null);

  useEffect(() => {
    fetchClinicAndPending();
  }, []);

  async function fetchClinicAndPending() {
    setLoading(true);
    const { data: clinicData } = await supabase
      .from('staff_clinic_assignments')
      .select('clinic_id')
      .eq('profile_id', profile.id)
      .eq('role_in_clinic', 'admin')
      .limit(1);

    const cid = clinicData?.[0]?.clinic_id;
    if (!cid) { setLoading(false); return; }

    const { data } = await supabase
      .from('patient_clinic_assignments')
      .select('id, patient_id, patient:profiles!patient_clinic_assignments_patient_id_fkey(full_name, email)')
      .eq('clinic_id', cid)
      .eq('is_approved_for_messaging', false);

    setPending(data || []);
    setLoading(false);
  }

  async function approve(id) {
    setApprovingId(id);
    const { error } = await supabase
      .from('patient_clinic_assignments')
      .update({
        is_approved_for_messaging: true,
        approved_by: profile.id,
        approved_at: new Date().toISOString(),
      })
      .eq('id', id);

    setApprovingId(null);
    if (error) { alert('Approve failed: ' + error.message); return; }

await logAction({
  profile,
  clinicId: clinicId,
  action: 'approve_messaging',
  entityType: 'patient_clinic_assignment',
  entityId: id,
  patientId: pending.find(p => p.id === id)?.patient_id,
  metadata: { patient_name: pending.find(p => p.id === id)?.patient?.full_name },
});

    await fetchClinicAndPending();
    if (onRefresh) onRefresh();   // ← notify parent dashboard to refresh badges
  }

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6 text-secondary">Patient Messaging Approvals</h2>

      {loading ? (
        <p className="text-gray-500 py-8 text-center">Loading…</p>
      ) : pending.length === 0 ? (
        <div className="bg-white/60 rounded-xl p-8 text-center text-gray-500 border border-primary/10">
          <CheckCircle className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p>No pending approvals.</p>
          <p className="text-sm">New patient signups will appear here.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {pending.map(p => (
            <div
              key={p.id}
              className="bg-white rounded-xl shadow p-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 border-l-4 border-primary"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold shrink-0">
                  {(p.patient?.full_name || 'P').charAt(0)}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-secondary truncate">
                    {p.patient?.full_name || 'Patient'}
                  </p>
                  <p className="text-sm text-gray-500 flex items-center gap-1 truncate">
                    <Mail className="w-3 h-3" /> {p.patient?.email || '—'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => approve(p.id)}
                disabled={approvingId === p.id}
                className="btn-primary text-sm whitespace-nowrap disabled:opacity-50"
              >
                {approvingId === p.id ? 'Approving…' : 'Approve Messaging'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}