import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import { logAction } from "../lib/auditLog";
import {
  Shield, FileText, X, Eye, Download, Send, CheckCircle, Clock,
} from "lucide-react";

export default function StaffConsents({ profile }) {
  const [consents, setConsents] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [allPatients, setAllPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [clinicId, setClinicId] = useState(null);

  const [viewingPatient, setViewingPatient] = useState(null);
  const [patientRecords, setPatientRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(false);

  // Request form state
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestPatientId, setRequestPatientId] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => { fetchData(); }, [profile.id]);

  async function fetchData() {
    setLoading(true);
    const { data: clinicData } = await supabase
      .from("staff_clinic_assignments")
      .select("clinic_id")
      .eq("profile_id", profile.id)
      .limit(1)
      .maybeSingle();

    if (!clinicData) { setLoading(false); return; }
    const cid = clinicData.clinic_id;
    setClinicId(cid);

    // Active consents for my clinic
    const { data: consentsData } = await supabase
      .from("consents")
      .select(`
        id, can_view, can_download, granted_at, expires_at,
        patient:profiles!consents_patient_id_fkey(id, full_name, email)
      `)
      .eq("clinic_id", cid)
      .is("revoked_at", null)
      .order("granted_at", { ascending: false });
    setConsents(consentsData || []);

    // Requests I've sent
    const { data: reqData } = await supabase
      .from("consent_requests")
      .select(`
        id, reason, status, created_at, responded_at,
        patient:profiles!consent_requests_patient_id_fkey(full_name)
      `)
      .eq("clinic_id", cid)
      .order("created_at", { ascending: false })
      .limit(10);
    setSentRequests(reqData || []);

    // Patients in my clinic (for the request form)
    const { data: patientList } = await supabase
      .from("patient_clinic_assignments")
      .select("patient:profiles!patient_clinic_assignments_patient_id_fkey(id, full_name, email)")
      .eq("clinic_id", cid);
    setAllPatients((patientList || []).map((p) => p.patient).filter(Boolean));

    setLoading(false);
  }

  async function viewRecords(consent) {
    setViewingPatient(consent);
    setLoadingRecords(true);
    const { data } = await supabase
      .from("electronic_medical_records")
      .select(`
        id, title, record_type, content, diagnosis, medications, visit_date, created_at,
        clinic:clinics(name),
        doctor:profiles!electronic_medical_records_author_doctor_id_fkey(full_name)
      `)
      .eq("patient_id", consent.patient.id)
      .eq("is_active", true)
      .order("visit_date", { ascending: false });
    setPatientRecords(data || []);
    setLoadingRecords(false);

    await logAction({
      profile, clinicId, action: "view_consented_records",
      entityType: "patient_records", entityId: consent.patient.id,
      patientId: consent.patient.id,
      metadata: { patient_name: consent.patient.full_name },
    });
  }

  async function sendRequest() {
    if (!requestPatientId) return alert("Please select a patient");
    if (!requestReason.trim()) return alert("Please provide a reason");
    setSending(true);

    const patient = allPatients.find((p) => String(p.id) === String(requestPatientId));

    const { error } = await supabase.from("consent_requests").insert({
      clinic_id: clinicId,
      patient_id: requestPatientId,
      requested_by: profile.id,
      requester_name: profile.full_name,
      reason: requestReason.trim(),
      status: "pending",
    });

    setSending(false);
    if (error) { alert("Failed: " + error.message); return; }

    await logAction({
      profile, clinicId, action: "request_consent",
      entityType: "consent_request", entityId: requestPatientId,
      patientId: requestPatientId,
      metadata: { patient_name: patient?.full_name, reason: requestReason.trim() },
    });

    setRequestPatientId(""); setRequestReason(""); setShowRequestForm(false);
    fetchData();
    alert("Consent request sent. The patient will see it on their Consents tab.");
  }

  if (loading) return <div className="text-center py-8 text-gray-500">Loading…</div>;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-secondary flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary" /> Patient Consents
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Manage record-sharing access with your patients.
          </p>
        </div>
        <button
          onClick={() => setShowRequestForm(!showRequestForm)}
          className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition flex items-center gap-2 self-start sm:self-auto"
        >
          <Send className="w-4 h-4" /> Request Consent
        </button>
      </div>

      {/* Request Form */}
      {showRequestForm && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
          <h3 className="font-semibold text-secondary mb-3">Request Consent from a Patient</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Patient</label>
              <select
                value={requestPatientId}
                onChange={(e) => setRequestPatientId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg p-2"
              >
                <option value="">Select a patient</option>
                {allPatients.map((p) => (
                  <option key={p.id} value={p.id}>{p.full_name} ({p.email})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Reason</label>
              <textarea
                value={requestReason}
                onChange={(e) => setRequestReason(e.target.value)}
                rows="2"
                placeholder="e.g., Continuity of care — patient transferring to this clinic"
                className="w-full border border-slate-300 rounded-lg p-2"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={sendRequest}
                disabled={sending}
                className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {sending ? "Sending…" : "Send Request"}
              </button>
              <button
                onClick={() => setShowRequestForm(false)}
                className="border border-slate-300 px-4 py-2 rounded-lg text-sm hover:bg-white"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Consents */}
      <div>
        <h3 className="text-lg font-semibold text-emerald-700 flex items-center gap-2 mb-3">
          <CheckCircle className="w-5 h-5" /> Active Consents ({consents.length})
        </h3>
        {consents.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-gray-500">
            <Shield className="w-12 h-12 mx-auto text-gray-300 mb-3" />
            <p>No patients have granted your clinic consent yet.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {consents.map((c) => (
              <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-l-4 border-l-emerald-500">
                <div>
                  <p className="font-bold text-secondary text-lg">{c.patient.full_name}</p>
                  <p className="text-sm text-gray-500">{c.patient.email}</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {c.can_view && <span className="text-[10px] uppercase font-bold bg-green-100 text-green-700 px-2 py-0.5 rounded-full flex items-center gap-1"><Eye className="w-3 h-3" /> View</span>}
                    {c.can_download && <span className="text-[10px] uppercase font-bold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full flex items-center gap-1"><Download className="w-3 h-3" /> Download</span>}
                    <span className="text-xs text-gray-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {c.expires_at ? `Expires ${new Date(c.expires_at).toLocaleDateString()}` : "No expiry"}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => viewRecords(c)}
                  className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition flex items-center gap-2 shrink-0"
                >
                  <FileText className="w-4 h-4" /> View Records
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sent Requests */}
      <div>
        <h3 className="text-lg font-semibold text-slate-700 flex items-center gap-2 mb-3">
          <Send className="w-5 h-5" /> Recent Requests Sent
        </h3>
        {sentRequests.length === 0 ? (
          <p className="text-sm text-gray-500 bg-white border border-slate-200 rounded-xl p-6 text-center">
            You haven't sent any consent requests yet.
          </p>
        ) : (
          <div className="grid gap-2">
            {sentRequests.map((r) => (
              <div key={r.id} className="bg-white border border-slate-200 rounded-lg p-3 flex justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 truncate">{r.patient?.full_name}</p>
                  {r.reason && <p className="text-xs text-slate-500 italic truncate">"{r.reason}"</p>}
                  <p className="text-xs text-slate-400 mt-1">{new Date(r.created_at).toLocaleString()}</p>
                </div>
                <span className={`shrink-0 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full self-start ${
                  r.status === "approved" ? "bg-emerald-100 text-emerald-700" :
                  r.status === "denied" ? "bg-red-100 text-red-700" :
                  "bg-amber-100 text-amber-700"
                }`}>
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Record Viewer Modal (unchanged) */}
      {viewingPatient && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setViewingPatient(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center px-5 py-4 border-b border-slate-200">
              <div>
                <h3 className="font-bold text-secondary text-lg">Records: {viewingPatient.patient.full_name}</h3>
                <p className="text-xs text-emerald-700 bg-emerald-50 px-2 py-1 rounded inline-flex items-center gap-1 mt-1 font-medium">
                  <Shield className="w-3 h-3" /> Accessed via patient consent
                </p>
              </div>
              <button onClick={() => setViewingPatient(null)} className="text-gray-400 hover:text-gray-600 p-1" aria-label="Close"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 bg-slate-50">
              {loadingRecords ? (
                <p className="text-center text-gray-500 py-10">Loading records…</p>
              ) : patientRecords.length === 0 ? (
                <p className="text-center text-gray-500 py-10">No active records found.</p>
              ) : (
                <div className="space-y-4">
                  {patientRecords.map((record) => (
                    <div key={record.id} className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h4 className="font-bold text-secondary text-md">{record.title}</h4>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {record.clinic?.name} · Dr. {record.doctor?.full_name} · {new Date(record.visit_date).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="text-xs font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full capitalize">
                          {record.record_type.replace("_", " ")}
                        </span>
                      </div>
                      {record.diagnosis?.length > 0 && (
                        <div className="mt-2 text-sm">
                          <span className="text-xs font-semibold text-gray-500 uppercase">Diagnoses: </span>
                          {record.diagnosis.join(", ")}
                        </div>
                      )}
                      {record.medications?.length > 0 && (
                        <div className="mt-1 text-sm">
                          <span className="text-xs font-semibold text-gray-500 uppercase">Medications: </span>
                          {record.medications.map((m) => `${m.name} (${m.dosage})`).join(", ")}
                        </div>
                      )}
                      {record.content?.notes && (
                        <div className="mt-3 text-sm text-gray-700 bg-slate-50 p-3 rounded-lg border border-slate-100">
                          <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide block mb-1">Clinical Notes</span>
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