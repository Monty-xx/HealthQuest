import { useEffect, useMemo, useState } from "react";
import {
  Shield, Clock, User, FileText, Activity, RefreshCw,
  Filter, ChevronDown, Building2, Eye, MessageSquare,
} from "lucide-react";
import { supabase } from "../supabaseClient";

// Icon + color per action type
const ACTION_META = {
  view_record_history: { icon: Eye,          color: "text-slate-600 bg-slate-100",    label: "Viewed record history" },
  create_emr:          { icon: FileText,     color: "text-green-700 bg-green-100",     label: "Created EMR" },
  update_emr:          { icon: FileText,     color: "text-amber-700 bg-amber-100",     label: "Updated EMR" },
  grant_consent:       { icon: Shield,       color: "text-blue-700 bg-blue-100",       label: "Granted consent" },
  revoke_consent:      { icon: Shield,       color: "text-red-700 bg-red-100",         label: "Revoked consent" },
  approve_messaging:   { icon: MessageSquare, color: "text-purple-700 bg-purple-100",  label: "Approved messaging" },
  approve_ehr_access:  { icon: Shield,       color: "text-emerald-700 bg-emerald-100", label: "Approved EHR access" },
  deny_ehr_access:     { icon: Shield,       color: "text-rose-700 bg-rose-100",       label: "Denied EHR access" },
};

const FILTERS = [
  { id: "all", label: "All actions" },
  { id: "view_record_history", label: "Record views" },
  { id: "create_emr", label: "EMR creations" },
  { id: "update_emr", label: "EMR updates" },
  { id: "grant_consent", label: "Consent grants" },
  { id: "revoke_consent", label: "Consent revokes" },
  { id: "approve_messaging", label: "Messaging approvals" },
];

export default function AdminAuditLog({ profile }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [clinicId, setClinicId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Load admin's clinic
  useEffect(() => {
    supabase
      .from("staff_clinic_assignments")
      .select("clinic_id")
      .eq("profile_id", profile.id)
      .eq("role_in_clinic", "admin")
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setClinicId(data.clinic_id);
        else setLoading(false);
      });
  }, [profile.id]);

  // Load logs
  useEffect(() => {
    if (!clinicId) return;
    async function load() {
      setLoading(true);
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) console.error(error);
      setLogs(data || []);
      setLoading(false);
    }
    load();
  }, [clinicId, refreshKey]);

  const filtered = useMemo(() => {
    return filter === "all" ? logs : logs.filter((l) => l.action === filter);
  }, [logs, filter]);

  const stats = useMemo(() => {
    const uniqueActors = new Set(logs.map((l) => l.actor_id)).size;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayCount = logs.filter(
      (l) => new Date(l.created_at) >= todayStart
    ).length;
    return {
      total: logs.length,
      actors: uniqueActors,
      today: todayCount,
    };
  }, [logs]);

  function relativeTime(d) {
    const diff = Date.now() - new Date(d).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(d).toLocaleDateString();
  }

  if (loading && !clinicId) {
    return <div className="text-center py-8 text-gray-500">Loading…</div>;
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5">
        <div>
          <h2 className="text-2xl font-bold text-secondary flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary" /> Audit Log
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Record of every access and action taken within your clinic.
          </p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="appearance-none pl-9 pr-8 py-2 border border-slate-200 rounded-lg bg-white text-sm focus:ring-2 focus:ring-primary"
            >
              {FILTERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          </div>
          <button
            onClick={() => setRefreshKey((k) => k + 1)}
            className="p-2 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 transition"
            title="Refresh"
            aria-label="Refresh"
          >
            <RefreshCw className={`w-4 h-4 text-slate-600 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-blue-700">{stats.total}</div>
          <div className="text-[10px] uppercase tracking-wide text-blue-600">Total entries</div>
        </div>
        <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-emerald-700">{stats.actors}</div>
          <div className="text-[10px] uppercase tracking-wide text-emerald-600">Unique actors</div>
        </div>
        <div className="bg-purple-50 border border-purple-100 rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-purple-700">{stats.today}</div>
          <div className="text-[10px] uppercase tracking-wide text-purple-600">Today</div>
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-gray-500">
          <Activity className="w-12 h-12 mx-auto text-gray-300 mb-3" />
          <p className="font-medium text-slate-700 mb-1">
            {logs.length === 0 ? "No activity recorded yet" : "No matching entries"}
          </p>
          <p className="text-sm">
            {logs.length === 0
              ? "Actions taken by users in your clinic will appear here."
              : "Try a different filter."}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {filtered.map((log) => {
            const meta = ACTION_META[log.action] || {
              icon: Activity,
              color: "text-slate-600 bg-slate-100",
              label: log.action,
            };
            const Icon = meta.icon;

            return (
              <div
                key={log.id}
                className="flex items-start gap-3 p-3 hover:bg-slate-50/50"
              >
                <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${meta.color}`}>
                  <Icon className="w-4 h-4" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-semibold text-slate-800 text-sm">
                      {log.actor_name}
                    </span>
                    <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded-full">
                      {log.actor_role}
                    </span>
                    <span className="text-sm text-slate-600">{meta.label}</span>
                  </div>

                  {log.metadata?.title && (
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      "{log.metadata.title}"
                      {log.metadata.clinic_name && ` · ${log.metadata.clinic_name}`}
                    </p>
                  )}
                  {log.metadata?.reason && (
                    <p className="text-xs text-slate-500 mt-0.5 italic truncate">
                      {log.metadata.reason}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 text-xs text-slate-400 whitespace-nowrap shrink-0">
                  <Clock className="w-3 h-3" />
                  {relativeTime(log.created_at)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}