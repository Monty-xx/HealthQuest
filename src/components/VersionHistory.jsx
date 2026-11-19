import { useEffect, useState } from "react";
import {
  X, Clock, User, FileText, Activity, Pill, ChevronRight, History,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import { logAction } from "../lib/auditLog";

export default function VersionHistory({ recordId, onClose, profile }) {
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(recordId);

  useEffect(() => {
    async function load() {
      setLoading(true);

      // Walk backwards from the requested record via previous_version_id
      const chain = [];
      let currentId = recordId;

      while (currentId) {
        const { data, error } = await supabase
  .from("electronic_medical_records")
  .select(`
    id, clinic_id, patient_id,
    title, record_type, content, diagnosis, medications,
    visit_date, created_at, updated_at, is_active,
    previous_version_id, change_type, change_reason,
    author:profiles!electronic_medical_records_author_doctor_id_fkey(full_name)
  `)
  .eq("id", currentId)
  .single();

        if (error || !data) break;
        chain.push(data);
        currentId = data.previous_version_id;
      }

      // Reverse so newest is first
      setVersions(chain.reverse());
      setLoading(false);

      // Log the history view
if (profile && chain.length > 0) {
  const newest = chain[chain.length - 1];
  await logAction({
    profile,
    clinicId: newest.clinic_id,
    action: 'view_record_history',
    entityType: 'emr',
    entityId: recordId,
    patientId: newest.patient_id,
    metadata: {
      title: newest.title,
      versions: chain.length,
    },
  });
}

    }
    load();
  }, [recordId]);

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-center px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-secondary text-lg">Record History</h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <p className="text-center text-gray-500 py-8">Loading versions…</p>
          ) : versions.length === 0 ? (
            <p className="text-center text-gray-500 py-8">
              Could not load record history.
            </p>
          ) : versions.length === 1 ? (
            <div className="text-center py-8 text-gray-500">
              <FileText className="w-10 h-10 mx-auto mb-3 text-gray-300" />
              <p className="font-medium text-slate-700 mb-1">First version</p>
              <p className="text-sm">
                This record has not been updated since it was created.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-slate-500 mb-2">
                {versions.length} versions — newest first
              </p>
              {versions.map((v, idx) => {
                const isCurrent = idx === 0;
                const isExpanded = expandedId === v.id;
                const versionNumber = versions.length - idx;

                return (
                  <div
                    key={v.id}
                    className={`border rounded-xl transition ${
                      isCurrent
                        ? "border-primary/40 bg-primary/5"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : v.id)}
                      className="w-full flex items-center justify-between gap-3 p-3 text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            isCurrent
                              ? "bg-primary text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          v{versionNumber}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-slate-800 text-sm truncate">
                              {v.title}
                            </p>
                            {isCurrent && (
                              <span className="text-[10px] uppercase font-semibold bg-primary text-white px-1.5 py-0.5 rounded-full">
                                Current
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" />
                            {new Date(v.updated_at || v.created_at).toLocaleString()}
                            {v.author?.full_name && (
                              <>
                                <span className="mx-1">·</span>
                                <User className="w-3 h-3" />
                                {v.author.full_name}
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          isExpanded ? "rotate-90" : ""
                        }`}
                      />
                    </button>

                    {isExpanded && (
                      <div className="px-3 pb-3 border-t border-slate-100 pt-3 space-y-2.5 text-sm">
                        {v.change_reason && (
                          <div className="bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 text-xs text-amber-800">
                            <span className="font-semibold">Change reason: </span>
                            {v.change_reason}
                          </div>
                        )}

                        {v.diagnosis && v.diagnosis.length > 0 && (
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold flex items-center gap-1 mb-1">
                              <Activity className="w-3 h-3" /> Diagnosis
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {v.diagnosis.map((d, i) => (
                                <span
                                  key={i}
                                  className="bg-red-50 text-red-700 text-xs px-2 py-0.5 rounded-full"
                                >
                                  {d}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {v.medications && v.medications.length > 0 && (
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold flex items-center gap-1 mb-1">
                              <Pill className="w-3 h-3" /> Medications
                            </p>
                            <ul className="list-disc list-inside text-slate-700 space-y-0.5">
                              {v.medications.map((m, i) => (
                                <li key={i} className="text-sm">
                                  {m.name} – {m.dosage}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {v.content?.notes && (
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">
                              Clinical notes
                            </p>
                            <p className="text-slate-600 italic bg-slate-50 rounded p-2 text-sm">
                              {v.content.notes}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}