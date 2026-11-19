import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield, Eye, Download, Trash2, Plus, CheckCircle, XCircle, 
  AlertCircle, FileText, Clock, Building2,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import { logAction } from "../lib/auditLog";

const DURATION_OPTIONS = [
  { value: "6", label: "6 months" },
  { value: "12", label: "1 year" },
  { value: "24", label: "2 years" },
  { value: "indefinite", label: "Indefinite (until revoked)" },
];

export default function Consents({ profile }) {
  const [consents, setConsents] = useState([]);
  const [requests, setRequests] = useState([]);
  const [allClinics, setAllClinics] = useState([]);
  const [selectedClinic, setSelectedClinic] = useState("");
  const [canView, setCanView] = useState(true);
  const [canDownload, setCanDownload] = useState(false);
  const [duration, setDuration] = useState("indefinite");
  const [showForm, setShowForm] = useState(false);
  const [selectedConsentForModal, setSelectedConsentForModal] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadConsents() {
    const { data, error } = await supabase
      .from("consents")
      .select("id, clinic_id, can_view, can_download, granted_at, expires_at, revoked_at, clinic:clinics(name)")
      .eq("patient_id", profile.id)
      .is("revoked_at", null);
    if (error) console.error(error);
    setConsents(
      (data || []).map((c) => ({
        id: c.id,
        clinic_id: c.clinic_id,
        clinic: c.clinic?.name || "Clinic",
        view: c.can_view,
        download: c.can_download,
        grantedAt: c.granted_at,
        expiresAt: c.expires_at,
      }))
    );
  }

  async function loadRequests() {
    const { data, error } = await supabase
      .from("consent_requests")
      .select("id, clinic_id, reason, requester_name, created_at, clinic:clinics(name)")
      .eq("patient_id", profile.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    if (error) console.error(error);
    setRequests(data || []);
  }

  useEffect(() => {
    Promise.all([loadConsents(), loadRequests()]).then(() => setLoading(false));
    supabase
      .from("clinics")
      .select("id, name")
      .order("name")
      .then(({ data }) => setAllClinics(data || []));
  }, [profile.id]);

  async function revokeConsent(id) {
    if (!window.confirm("Revoke this consent? The clinic will no longer have access.")) return;
    const target = consents.find((c) => c.id === id);
    const { error } = await supabase
      .from("consents")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", id);
    if (error) { alert("Failed: " + error.message); return; }

    await logAction({
      profile, clinicId: target?.clinic_id,
      action: "revoke_consent", entityType: "consent",
      entityId: id, patientId: profile.id,
      metadata: { clinic_name: target?.clinic },
    });
    setConsents(consents.filter((c) => c.id !== id));
  }

  async function grantConsent() {
    if (!selectedClinic) return;
    const clinicIdNum = Number(selectedClinic);
    const clinicName = allClinics.find((c) => String(c.id) === String(selectedClinic))?.name;

    // Calculate expiry
    let expiresAt = null;
    if (duration !== "indefinite") {
      const d = new Date();
      d.setMonth(d.getMonth() + Number(duration));
      expiresAt = d.toISOString();
    }

    const { error } = await supabase.from("consents").insert({
      patient_id: profile.id,
      clinic_id: clinicIdNum,
      can_view: canView,
      can_download: canDownload,
      expires_at: expiresAt,
    });
    if (error) { alert("Failed to grant consent: " + error.message); return; }

    await logAction({
      profile, clinicId: clinicIdNum, action: "grant_consent",
      entityType: "consent", entityId: clinicIdNum, patientId: profile.id,
      metadata: { clinic_name: clinicName, can_view: canView, can_download: canDownload, expires_at: expiresAt },
    });

    setSelectedClinic(""); setCanView(true); setCanDownload(false);
    setDuration("indefinite"); setShowForm(false);
    loadConsents();
  }

  async function approveRequest(req) {
    // 1. Create the consent
    const { error: consentError } = await supabase.from("consents").insert({
      patient_id: profile.id,
      clinic_id: req.clinic_id,
      can_view: true,
      can_download: false,
      expires_at: null,
    });
    if (consentError) { alert("Failed: " + consentError.message); return; }

    // 2. Mark request as approved
    await supabase.from("consent_requests").update({
      status: "approved", responded_at: new Date().toISOString(),
    }).eq("id", req.id);

    await logAction({
      profile, clinicId: req.clinic_id, action: "grant_consent",
      entityType: "consent_request", entityId: req.id, patientId: profile.id,
      metadata: { clinic_name: req.clinic?.name, via: "request_approval" },
    });

    loadConsents();
    loadRequests();
  }

  async function denyRequest(req) {
    if (!window.confirm("Deny this request?")) return;
    await supabase.from("consent_requests").update({
      status: "denied", responded_at: new Date().toISOString(),
    }).eq("id", req.id);
    loadRequests();
  }

  const closeModal = () => setSelectedConsentForModal(null);

  if (loading) return <div className="text-center py-8 text-gray-500">Loading…</div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-secondary">Data Sharing Consents</h2>
          <p className="text-gray-500 text-sm mt-1">
            Manage which clinics can access your health records.
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl shadow-md hover:bg-blue-700 transition"
        >
          <Plus className="w-4 h-4" /> Grant New Consent
        </button>
      </div>

      {/* Pending Requests from Clinics */}
      {requests.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-amber-700 flex items-center gap-2">
            <AlertCircle className="w-5 h-5" /> Pending Requests ({requests.length})
          </h3>
          {requests.map((req) => (
            <div
              key={req.id}
              className="bg-amber-50 border border-amber-200 rounded-xl p-4 shadow-sm"
            >
              <div className="flex flex-col sm:flex-row justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Building2 className="w-4 h-4 text-amber-600" />
                    <span className="font-bold text-secondary">{req.clinic?.name}</span>
                  </div>
                  <p className="text-sm text-gray-700">
                    Requested access to your records
                    {req.requester_name && <> · by {req.requester_name}</>}
                  </p>
                  {req.reason && (
                    <p className="text-sm text-gray-600 italic mt-1">"{req.reason}"</p>
                  )}
                  <p className="text-xs text-gray-400 mt-2">
                    {new Date(req.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => approveRequest(req)}
                    className="flex items-center gap-1 bg-emerald-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 transition"
                  >
                    <CheckCircle className="w-4 h-4" /> Approve
                  </button>
                  <button
                    onClick={() => denyRequest(req)}
                    className="flex items-center gap-1 bg-red-100 text-red-700 px-3 py-2 rounded-lg text-sm font-medium hover:bg-red-200 transition"
                  >
                    <XCircle className="w-4 h-4" /> Deny
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Grant New Consent Form */}
      {showForm && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="bg-white rounded-xl p-5 shadow-md border border-primary/20"
        >
          <h3 className="font-semibold text-secondary mb-3 flex items-center gap-2">
            <Shield className="w-5 h-5" /> New Consent
          </h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Clinic</label>
              <select
                value={selectedClinic}
                onChange={(e) => setSelectedClinic(e.target.value)}
                className="w-full border border-gray-200 rounded-xl p-2 focus:ring-2 focus:ring-primary"
              >
                <option value="">Select a clinic</option>
                {allClinics.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Duration</label>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full border border-gray-200 rounded-xl p-2 focus:ring-2 focus:ring-primary"
              >
                {DURATION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div className="flex gap-4">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={canView} onChange={(e) => setCanView(e.target.checked)} />
                Allow view
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={canDownload} onChange={(e) => setCanDownload(e.target.checked)} />
                Allow download
              </label>
            </div>

            <div className="flex gap-3 pt-2">
              <button onClick={grantConsent} className="bg-primary text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-blue-700 transition">
                Grant Consent
              </button>
              <button onClick={() => setShowForm(false)} className="border border-gray-300 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-100 transition">
                Cancel
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Active Consents */}
      <div className="space-y-3">
        <h3 className="text-lg font-semibold text-primary flex items-center gap-2">
          <Shield className="w-5 h-5" /> Active Consents ({consents.length})
        </h3>
        {consents.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-gray-500">
            <Shield className="w-12 h-12 mx-auto text-gray-300 mb-3" />
            <p>No active consents.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {consents.map((consent) => (
              <div
                key={consent.id}
                className="bg-white rounded-xl p-4 shadow-sm border border-primary/10 hover:shadow-md transition cursor-pointer"
                onClick={() => setSelectedConsentForModal(consent)}
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="font-semibold text-secondary">{consent.clinic}</div>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {consent.view && (
                        <span className="inline-flex items-center gap-1 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                          <Eye className="w-3 h-3" /> View
                        </span>
                      )}
                      {consent.download && (
                        <span className="inline-flex items-center gap-1 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                          <Download className="w-3 h-3" /> Download
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-3 mt-2 text-xs text-gray-500">
                      <span>Granted: {new Date(consent.grantedAt).toLocaleDateString()}</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {consent.expiresAt
                          ? `Expires: ${new Date(consent.expiresAt).toLocaleDateString()}`
                          : "No expiry"}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); revokeConsent(consent.id); }}
                    className="text-red-500 hover:text-red-700 p-1 rounded-full transition"
                    title="Revoke consent"
                    aria-label="Revoke consent"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Terms Modal */}
      <AnimatePresence>
        {selectedConsentForModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={closeModal}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-secondary">Consent Details</h3>
                <button onClick={closeModal} className="text-gray-400 hover:text-gray-600" aria-label="Close">✕</button>
              </div>
              <div className="space-y-3 text-gray-700 text-sm">
                <p>You have granted <strong>{selectedConsentForModal.clinic}</strong>:</p>
                <ul className="list-disc pl-5 space-y-1">
                  {selectedConsentForModal.view && <li>View your health records</li>}
                  {selectedConsentForModal.download && <li>Download copies of your records</li>}
                </ul>
                <p>
                  {selectedConsentForModal.expiresAt
                    ? `This consent expires on ${new Date(selectedConsentForModal.expiresAt).toLocaleDateString()}.`
                    : "This consent has no expiry and remains active until you revoke it."}
                </p>
                <p>You may revoke it at any time from your Consents tab.</p>
              </div>
              <button onClick={closeModal} className="mt-5 bg-primary text-white w-full py-2 rounded-xl font-medium">Understood</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}