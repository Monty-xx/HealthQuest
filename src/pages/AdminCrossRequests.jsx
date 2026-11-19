import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { Inbox, Building2, User, FileText, CheckCircle } from 'lucide-react';

export default function AdminCrossRequests({ profile, onRefresh }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState(null);

  useEffect(() => {
    fetchClinicAndRequests();
  }, []);

  async function fetchClinicAndRequests() {
    setLoading(true);
    const { data: clinicData } = await supabase
      .from('staff_clinic_assignments')
      .select('clinic_id')
      .eq('profile_id', profile.id)
      .eq('role_in_clinic', 'admin')
      .limit(1);

    if (!clinicData?.length) { setLoading(false); return; }

    const { data } = await supabase
      .from('ehr_access_requests')
      .select('*, requesting_clinic:clinics!requesting_clinic_id(name), target_patient:profiles!target_patient_id(full_name)')
      .contains('requested_source_clinic_ids', [clinicData[0].clinic_id])
      .eq('status', 'pending_clinic');

    setRequests(data || []);
    setLoading(false);
  }

  async function approve(id) {
    setApprovingId(id);
    const { error } = await supabase
      .from('ehr_access_requests')
      .update({
        status: 'approved',
        access_granted_until: new Date(Date.now() + 30 * 86400000).toISOString(),
      })
      .eq('id', id);

    setApprovingId(null);
    if (error) { alert('Approve failed: ' + error.message); return; }

    await fetchClinicAndRequests();
    if (onRefresh) onRefresh();
  }

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6 text-secondary">Cross-Clinic EHR Access Requests</h2>

      {loading ? (
        <p className="text-gray-500 py-8 text-center">Loading…</p>
      ) : requests.length === 0 ? (
        <div className="bg-white/60 rounded-xl p-8 text-center text-gray-500 border border-primary/10">
          <Inbox className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p>No pending cross-clinic requests.</p>
          <p className="text-sm">When another clinic requests access to one of your patients' records, it will appear here.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {requests.map(req => (
            <div key={req.id} className="bg-white rounded-xl shadow p-4 border-l-4 border-primary">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <Building2 className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-gray-500">Requesting clinic:</span>
                  <span className="font-semibold text-secondary">
                    {req.requesting_clinic?.name || 'Unknown'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <User className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-gray-500">Patient:</span>
                  <span className="font-semibold text-secondary">
                    {req.target_patient?.full_name || 'Unknown'}
                  </span>
                </div>
                <div className="flex items-start gap-2 text-sm">
                  <FileText className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span className="text-gray-500 shrink-0">Reason:</span>
                  <span className="text-gray-700 italic">
                    {req.request_reason || 'Not provided'}
                  </span>
                </div>
              </div>
              <button
                onClick={() => approve(req.id)}
                disabled={approvingId === req.id}
                className="btn-primary mt-4 text-sm flex items-center gap-2 disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" />
                {approvingId === req.id ? 'Approving…' : 'Approve Access'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}