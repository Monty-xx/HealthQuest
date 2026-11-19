import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { logAction } from '../lib/auditLog';
import {
  Search, CheckCircle, XCircle, FileText, X, Eye, Clock, AlertCircle
} from 'lucide-react';

export default function EHRRequests({ profile, onRefresh }) {
  const [clinicId, setClinicId] = useState(null);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [grantedAccess, setGrantedAccess] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Modal state for viewing records
  const [viewingGrant, setViewingGrant] = useState(null); // The grant object
  const [viewingRecords, setViewingRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    // 1. Get doctor's clinic
    const { data: clinicData } = await supabase
      .from('staff_clinic_assignments')
      .select('clinic_id, clinic:clinics(name)')
      .eq('profile_id', profile.id)
      .limit(1)
      .maybeSingle();

    if (!clinicData) { setLoading(false); return; }
    const cid = clinicData.clinic_id;
    setClinicId(cid);

    // 2. Incoming requests (where my clinic is the source)
    const { data: incoming } = await supabase
      .from('ehr_access_requests')
      .select('*, requesting_clinic:clinics!requesting_clinic_id(name), target_patient:profiles!target_patient_id(full_name)')
      .contains('requested_source_clinic_ids', [cid])
      .eq('status', 'pending_clinic');
    setIncomingRequests(incoming || []);

    // 3. Granted access (where my clinic is the requester)
    const { data: granted } = await supabase
      .from('ehr_access_requests')
      .select('*, target_patient:profiles!target_patient_id(full_name)')
      .eq('requesting_clinic_id', cid)
      .eq('status', 'approved')
      .gte('access_granted_until', new Date().toISOString());
    setGrantedAccess(granted || []);

    setLoading(false);
  }

  async function handleApprove(id) {
    const { error } = await supabase.from('ehr_access_requests').update({
      status: 'approved',
      access_granted_until: new Date(Date.now() + 30 * 86400000).toISOString()
    }).eq('id', id);
    
    if (error) return alert('Approve failed: ' + error.message);
    await fetchData();
    if (onRefresh) onRefresh();
  }

  async function handleDeny(id) {
    const { error } = await supabase.from('ehr_access_requests').update({ status: 'denied' }).eq('id', id);
    if (error) return alert('Deny failed: ' + error.message);
    await fetchData();
    if (onRefresh) onRefresh();
  }

  async function viewRecords(grant) {
    setViewingGrant(grant);
    setLoadingRecords(true);

    // Fetch the actual EMRs from the source clinic(s)
    const { data, error } = await supabase
      .from('electronic_medical_records')
      .select(`
        id, title, record_type, content, diagnosis, medications, visit_date, created_at,
        clinic:clinics(name),
        doctor:profiles!electronic_medical_records_author_doctor_id_fkey(full_name)
      `)
      .eq('patient_id', grant.target_patient_id)
      .in('clinic_id', grant.requested_source_clinic_ids)
      .eq('is_active', true)
      .order('visit_date', { ascending: false });

    if (error) console.error(error);
    setViewingRecords(data || []);
    setLoadingRecords(false);

    // HIPAA: Log this cross-clinic view
    await logAction({
      profile,
      clinicId: clinicId,
      action: 'view_cross_clinic_ehr',
      entityType: 'patient_records',
      entityId: grant.target_patient_id,
      patientId: grant.target_patient_id,
      metadata: { patient_name: grant.target_patient.full_name }
    });
  }

  if (loading) return <div className="text-center py-8 text-gray-500">Loading…</div>;

  return (
    <div className="space-y-8">
      
      {/* INCOMING REQUESTS SECTION */}
      <div>
        <h2 className="text-xl font-bold mb-4 text-secondary flex items-center gap-2">
          <Search className="w-5 h-5 text-primary" /> Incoming Requests
        </h2>
        {incomingRequests.length === 0 ? (
          <p className="text-sm text-gray-500 bg-white border border-slate-200 rounded-xl p-6 text-center">
            No pending requests from other clinics.
          </p>
        ) : (
          <div className="grid gap-3">
            {incomingRequests.map(req => (
              <div key={req.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row justify-between gap-4">
                <div>
                  <p className="text-sm text-gray-500 font-semibold mb-1">Requesting Clinic</p>
                  <p className="font-bold text-secondary">{req.requesting_clinic?.name}</p>
                  <p className="text-sm text-gray-700 mt-2"><strong>Patient:</strong> {req.target_patient?.full_name}</p>
                  <p className="text-sm text-gray-700"><strong>Reason:</strong> {req.request_reason || 'Not provided'}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button onClick={() => handleApprove(req.id)} className="flex items-center gap-1 bg-emerald-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 transition">
                    <CheckCircle className="w-4 h-4" /> Approve
                  </button>
                  <button onClick={() => handleDeny(req.id)} className="flex items-center gap-1 bg-red-100 text-red-700 px-3 py-2 rounded-lg text-sm font-medium hover:bg-red-200 transition">
                    <XCircle className="w-4 h-4" /> Deny
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* GRANTED ACCESS SECTION */}
      <div>
        <h2 className="text-xl font-bold mb-4 text-secondary flex items-center gap-2">
          <Eye className="w-5 h-5 text-primary" /> Granted Access
        </h2>
        <p className="text-sm text-gray-500 mb-4">
          Records from other clinics that your clinic has active permission to view.
        </p>
        
        {grantedAccess.length === 0 ? (
          <p className="text-sm text-gray-500 bg-white border border-slate-200 rounded-xl p-6 text-center">
            Your clinic does not currently have access to any external records.
          </p>
        ) : (
          <div className="grid gap-3">
            {grantedAccess.map(grant => (
              <div key={grant.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-l-4 border-l-primary">
                <div>
                  <p className="font-bold text-secondary">{grant.target_patient?.full_name}</p>
                  <p className="text-sm text-gray-600 mt-1 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> 
                    Access expires: {new Date(grant.access_granted_until).toLocaleDateString()}
                  </p>
                </div>
                <button 
                  onClick={() => viewRecords(grant)}
                  className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition flex items-center gap-2 shrink-0"
                >
                  <FileText className="w-4 h-4" /> View Records
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* RECORD VIEWER MODAL */}
      {viewingGrant && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setViewingGrant(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center px-5 py-4 border-b border-slate-200">
              <div>
                <h3 className="font-bold text-secondary text-lg">External Records: {viewingGrant.target_patient?.full_name}</h3>
                <p className="text-xs text-amber-700 bg-amber-50 px-2 py-1 rounded inline-flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3 h-3" /> Cross-clinic access view
                </p>
              </div>
              <button onClick={() => setViewingGrant(null)} className="text-gray-400 hover:text-gray-600 p-1" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-5 bg-slate-50">
              {loadingRecords ? (
                <p className="text-center text-gray-500">Loading records…</p>
              ) : viewingRecords.length === 0 ? (
                <p className="text-center text-gray-500">No records found for this patient.</p>
              ) : (
                <div className="space-y-4">
                  {viewingRecords.map(record => (
                    <div key={record.id} className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h4 className="font-bold text-secondary text-md">{record.title}</h4>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {record.clinic?.name} · Dr. {record.doctor?.full_name} · {new Date(record.visit_date).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="text-xs font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full capitalize">
                          {record.record_type.replace('_', ' ')}
                        </span>
                      </div>
                      
                      {record.diagnosis?.length > 0 && (
                        <div className="mt-2 text-sm">
                          <span className="text-xs font-semibold text-gray-500 uppercase">Diagnoses: </span>
                          {record.diagnosis.join(', ')}
                        </div>
                      )}
                      
                      {record.medications?.length > 0 && (
                        <div className="mt-1 text-sm">
                          <span className="text-xs font-semibold text-gray-500 uppercase">Medications: </span>
                          {record.medications.map(m => `${m.name} (${m.dosage})`).join(', ')}
                        </div>
                      )}
                      
                      {record.content?.notes && (
                        <div className="mt-3 text-sm text-gray-700 bg-slate-50 p-2 rounded">
                          <span className="text-xs font-semibold text-gray-500 block mb-1">Clinical Notes</span>
                          {record.content.notes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}