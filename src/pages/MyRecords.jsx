import { useEffect, useState } from "react";
import {
  FileText, Edit, Plus, X, Activity, Pill, History, Save, Trash2,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import VersionHistory from "../components/VersionHistory";
import { logAction } from "../lib/auditLog";

export default function MyRecords({ profile, onRefresh }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingRecord, setEditingRecord] = useState(null);
  const [historyRecordId, setHistoryRecordId] = useState(null);

  useEffect(() => {
    loadRecords();
  }, [profile.id]);

  async function loadRecords() {
    setLoading(true);
    const { data, error } = await supabase
  .from("electronic_medical_records")
  .select(`
    id, clinic_id, patient_id, author_doctor_id,
    title, record_type, content, diagnosis, medications,
    visit_date, created_at, previous_version_id,
    patient:profiles!electronic_medical_records_patient_id_fkey(full_name)
  `)
  .eq("author_doctor_id", profile.id)
  .eq("is_active", true)
  .order("visit_date", { ascending: false });

    if (error) console.error(error);
    setRecords(data || []);
    setLoading(false);
  }

  async function handleSaveEdit(payload) {
    if (!editingRecord) return;

    const { error: insertError } = await supabase
      .from("electronic_medical_records")
      .insert({
        clinic_id: editingRecord.clinic_id,
        patient_id: editingRecord.patient_id,
        author_doctor_id: editingRecord.author_doctor_id,
        title: payload.title,
        record_type: editingRecord.record_type,
        content: { notes: payload.notes },
        diagnosis: payload.diagnosis,
        medications: payload.medications,
        visit_date: editingRecord.visit_date,
        previous_version_id: editingRecord.id,
        is_active: true,
        change_type: "update",
        change_reason: payload.changeReason || "Record updated",
        created_by: profile.id,
        updated_by: profile.id,
        updated_at: new Date().toISOString(),
      });

    if (insertError) {
      alert("Failed to save new version: " + insertError.message);
      return;
    }

    const { error: updateError } = await supabase
      .from("electronic_medical_records")
      .update({ is_active: false })
      .eq("id", editingRecord.id);

    if (updateError) {
      console.warn("Could not deactivate old version:", updateError.message);
    }

    await logAction({
  profile,
  clinicId: editingRecord.clinic_id,
  action: 'update_emr',
  entityType: 'emr',
  entityId: editingRecord.id,
  patientId: editingRecord.patient_id,
  metadata: {
    title: payload.title,
    reason: payload.changeReason,
    previous_version_id: editingRecord.id,
  },
});

setEditingRecord(null);

    setEditingRecord(null);
    await loadRecords();
    if (onRefresh) onRefresh();
  }

  if (loading) {
    return <div className="text-center py-8 text-gray-500">Loading records…</div>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-5">
        <div>
          <h2 className="text-2xl font-bold text-secondary">My Records</h2>
          <p className="text-sm text-gray-500 mt-1">
            Records you've authored. Editing a record creates a new version —
            nothing is ever deleted.
          </p>
        </div>
        <span className="text-sm text-slate-500">
          {records.length} active record{records.length !== 1 ? "s" : ""}
        </span>
      </div>

      {records.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-gray-500">
          <FileText className="w-12 h-12 mx-auto text-gray-300 mb-3" />
          <p className="font-medium text-slate-700 mb-1">No records yet</p>
          <p className="text-sm">
            Use the Create EMR tab to add your first clinical record.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {records.map((rec) => (
            <div
              key={rec.id}
              className="bg-white border border-slate-200 rounded-xl p-4 hover:shadow-md transition"
            >
              <div className="flex justify-between items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h3 className="font-semibold text-secondary">{rec.title}</h3>
                    {rec.previous_version_id && (
                      <span className="text-[10px] uppercase font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                        Updated
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-600">
                    Patient: <span className="font-medium">{rec.patient?.full_name || "—"}</span>
                    {" · "}
                    Visit: {new Date(rec.visit_date).toLocaleDateString()}
                  </p>

                  {rec.diagnosis && rec.diagnosis.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {rec.diagnosis.map((d, i) => (
                        <span
                          key={i}
                          className="bg-red-50 text-red-700 text-xs px-2 py-0.5 rounded-full"
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  )}

                  {rec.medications && rec.medications.length > 0 && (
                    <div className="flex items-center gap-1 mt-2 text-xs text-gray-600">
                      <Pill className="w-3 h-3" />
                      {rec.medications.map((m) => m.name).join(", ")}
                    </div>
                  )}
                </div>

                <div className="flex gap-1 shrink-0">
                  <button
                    onClick={() => setHistoryRecordId(rec.id)}
                    className="text-slate-500 hover:text-primary hover:bg-primary/10 p-2 rounded-lg transition"
                    title="View history"
                    aria-label="View history"
                  >
                    <History className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setEditingRecord(rec)}
                    className="text-slate-500 hover:text-primary hover:bg-primary/10 p-2 rounded-lg transition"
                    title="Edit"
                    aria-label="Edit"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editingRecord && (
        <EditRecordModal
          record={editingRecord}
          onCancel={() => setEditingRecord(null)}
          onSave={handleSaveEdit}
        />
      )}

      {historyRecordId && (
  <VersionHistory
    recordId={historyRecordId}
    onClose={() => setHistoryRecordId(null)}
    profile={profile}
  />
)}
    </div>
  );
}

// ---------- Edit Modal ----------

function EditRecordModal({ record, onCancel, onSave }) {
  const [title, setTitle] = useState(record.title);
  const [diagnosis, setDiagnosis] = useState(record.diagnosis || []);
  const [diagInput, setDiagInput] = useState("");
  const [medications, setMedications] = useState(
    record.medications?.length
      ? record.medications
      : [{ name: "", dosage: "" }]
  );
  const [notes, setNotes] = useState(record.content?.notes || "");
  const [changeReason, setChangeReason] = useState("");

  const addDiagnosis = () => {
    const d = diagInput.trim();
    if (d && !diagnosis.includes(d)) setDiagnosis([...diagnosis, d]);
    setDiagInput("");
  };
  const removeDiagnosis = (d) => setDiagnosis(diagnosis.filter((x) => x !== d));

  const addMed = () => setMedications([...medications, { name: "", dosage: "" }]);
  const updateMed = (i, field, val) => {
    const copy = [...medications];
    copy[i][field] = val;
    setMedications(copy);
  };
  const removeMed = (i) =>
    setMedications(medications.filter((_, idx) => idx !== i));

  const handleSave = () => {
    if (!title.trim()) return alert("Title is required");
    if (!changeReason.trim())
      return alert("Please provide a reason for this change");

    const cleanMeds = medications.filter(
      (m) => m.name.trim() && m.dosage.trim()
    );
    onSave({
      title: title.trim(),
      diagnosis,
      medications: cleanMeds,
      notes,
      changeReason: changeReason.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center px-5 py-4 border-b border-slate-200">
          <div>
            <h3 className="font-bold text-secondary text-lg">Edit Record</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Saving will create a new version. The previous version remains
              available in history.
            </p>
          </div>
          <button
            onClick={onCancel}
            className="text-gray-400 hover:text-gray-600 p-1"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Title
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Diagnoses
            </label>
            <div className="flex gap-2 mb-2">
              <input
                value={diagInput}
                onChange={(e) => setDiagInput(e.target.value)}
                onKeyDown={(e) =>
                  e.key === "Enter" &&
                  (e.preventDefault(), addDiagnosis())
                }
                placeholder="Type a diagnosis and press Enter"
                className="flex-1 border border-slate-300 rounded-lg p-2"
              />
              <button
                type="button"
                onClick={addDiagnosis}
                className="bg-primary text-white px-3 rounded-lg"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {diagnosis.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-1 bg-red-50 text-red-700 px-2 py-1 rounded-full text-sm"
                >
                  {d}
                  <button
                    onClick={() => removeDiagnosis(d)}
                    aria-label={`Remove ${d}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Medications
            </label>
            <div className="space-y-2">
              {medications.map((m, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    placeholder="Medication name"
                    value={m.name}
                    onChange={(e) => updateMed(i, "name", e.target.value)}
                    className="flex-1 border border-slate-300 rounded-lg p-2"
                  />
                  <input
                    placeholder="Dosage"
                    value={m.dosage}
                    onChange={(e) => updateMed(i, "dosage", e.target.value)}
                    className="flex-1 border border-slate-300 rounded-lg p-2"
                  />
                  <button
                    type="button"
                    onClick={() => removeMed(i)}
                    disabled={medications.length === 1}
                    aria-label="Remove medication"
                    className="text-red-500 hover:text-red-700 px-2 disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={addMed}
              className="mt-2 text-primary text-sm font-medium flex items-center gap-1"
            >
              <Plus className="w-4 h-4" /> Add medication
            </button>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Clinical notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows="3"
              className="w-full border border-slate-300 rounded-lg p-2"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Reason for change <span className="text-red-500">*</span>
            </label>
            <input
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              placeholder="e.g., Corrected dosage, added new diagnosis"
              className="w-full border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-primary focus:border-transparent"
            />
            <p className="text-xs text-slate-500 mt-1">
              Recorded alongside the new version for audit purposes.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
          <button
            onClick={onCancel}
            className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-white"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-blue-700 flex items-center gap-1.5 font-medium"
          >
            <Save className="w-4 h-4" /> Save as new version
          </button>
        </div>
      </div>
    </div>
  );
}