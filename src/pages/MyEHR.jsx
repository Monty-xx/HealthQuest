import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  FileText, Search, Calendar, Building2, Stethoscope,
  Pill, Activity, Download, Eye, History
} from "lucide-react";
import { supabase } from "../supabaseClient";
import VersionHistory from "../components/VersionHistory";

export default function MyEHR({ profile }) {
  const [records, setRecords] = useState([]);
  const [sharedRecordIds, setSharedRecordIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [historyRecordId, setHistoryRecordId] = useState(null);

  useEffect(() => {
    async function loadRecords() {
      setLoading(true);

      // 1. Fetch the patient's active EMRs
      const { data: emrData, error: emrError } = await supabase
        .from("electronic_medical_records")
        .select(`
          id, title, record_type, content, diagnosis, medications, visit_date, created_at,
          clinic:clinics(name),
          doctor:profiles!electronic_medical_records_author_doctor_id_fkey(full_name)
        `)
        .eq("patient_id", profile.id)
        .eq("is_active", true)
        .order("visit_date", { ascending: false });

      if (emrError) console.error("Error loading EMRs:", emrError);

      // 2. Fetch which of these EMRs have been shared externally
      const { data: sharedData, error: sharedError } = await supabase
        .from("shared_health_records")
        .select("source_emr_id")
        .eq("patient_id", profile.id);

      if (sharedError) console.error("Error loading shared records:", sharedError);

      if (sharedData) {
        // Store the IDs of records that have been shared
        setSharedRecordIds(sharedData.map((r) => r.source_emr_id));
      }

      if (emrData) {
        setRecords(
          emrData.map((r) => ({
            id: r.id,
            type: "emr",
            title: r.title,
            clinic: r.clinic?.name || "Clinic",
            doctor: r.doctor?.full_name || "Doctor",
            date: r.visit_date || r.created_at,
            diagnosis: r.diagnosis || [],
            medications: r.medications || [],
            notes: r.content?.notes || "",
          }))
        );
      }

      setLoading(false);
    }

    loadRecords();
  }, [profile.id]);

  const filteredRecords = records.filter((record) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      record.title?.toLowerCase().includes(q) ||
      record.clinic?.toLowerCase().includes(q) ||
      record.doctor?.toLowerCase().includes(q) ||
      record.diagnosis.some((d) => d?.toLowerCase().includes(q));
    const matchesType = filterType === "all" || record.type === filterType;
    return matchesSearch && matchesType;
  });

  if (loading) return <div className="text-center py-8 text-gray-500">Loading records…</div>;

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-secondary">Health Records</h2>
          <p className="text-gray-500 text-sm mt-1">Your medical history from your clinics.</p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search records..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-primary bg-white/80"
          />
        </div>
      </div>

      {/* Records List */}
      {filteredRecords.length === 0 ? (
        <div className="bg-white/60 rounded-2xl p-8 text-center text-gray-500 border border-primary/10">
          <FileText className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p>No health records yet.</p>
          <p className="text-sm">Records created by your doctor will appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRecords.map((record, index) => {
            const isShared = sharedRecordIds.includes(record.id);

            return (
              <motion.div
                key={record.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-white/80 rounded-xl shadow-md border-l-4 border-primary"
              >
                <div className="p-5">
                  <div className="flex flex-col md:flex-row justify-between gap-4">
                    
                    <div className="flex-1">
                      {/* Title & Shared Badge */}
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h3 className="text-lg font-bold text-secondary">{record.title}</h3>
                        {isShared && (
                          <span className="text-[10px] uppercase font-bold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Eye className="w-3 h-3" /> Shared Externally
                          </span>
                        )}
                      </div>
                      
                      {/* Meta info */}
                      <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-gray-500">
                        <span className="flex items-center gap-1"><Building2 className="w-3 h-3" /> {record.clinic}</span>
                        <span className="flex items-center gap-1"><Stethoscope className="w-3 h-3" /> {record.doctor}</span>
                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(record.date).toLocaleDateString()}</span>
                      </div>

                      {/* Diagnosis */}
                      {record.diagnosis.length > 0 && (
                        <div className="mt-3">
                          <span className="text-xs font-semibold uppercase text-gray-500 flex items-center gap-1"><Activity className="w-3 h-3" /> Diagnosis</span>
                          <div className="flex flex-wrap gap-2 mt-1">
                            {record.diagnosis.map((d, i) => (
                              <span key={i} className="bg-red-50 text-red-700 text-xs px-2 py-1 rounded-full">{d}</span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Medications */}
                      {record.medications.length > 0 && (
                        <div className="mt-3">
                          <span className="text-xs font-semibold uppercase text-gray-500 flex items-center gap-1"><Pill className="w-3 h-3" /> Medications</span>
                          <ul className="list-disc list-inside text-sm text-gray-700 mt-1 space-y-0.5">
                            {record.medications.map((med, i) => (
                              <li key={i}>{med.name} – {med.dosage}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Notes */}
                      {record.notes && (
                        <div className="mt-3 p-2 bg-gray-50 rounded-lg text-sm text-gray-600 italic">{record.notes}</div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 items-start">
                      <button
                        onClick={() => setHistoryRecordId(record.id)}
                        className="text-slate-500 hover:text-primary hover:bg-primary/10 p-2 rounded-full transition"
                        title="View version history"
                        aria-label="View version history"
                      >
                        <History className="w-5 h-5" />
                      </button>
                      <button className="text-primary hover:bg-primary/10 p-2 rounded-full transition" title="Download" aria-label="Download">
                        <Download className="w-5 h-5" />
                      </button>
                    </div>

                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Version History Modal */}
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