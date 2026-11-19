import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle, BarChart3, KeyRound, Inbox, Calendar,
  LogOut, ChevronRight, Activity, Shield, Building2, Settings,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import AdminApprovals from "./AdminApprovals";
import AdminAnalytics from "./AdminAnalytics";
import AdminCodes from "./AdminCodes";
import AdminCrossRequests from "./AdminCrossRequests";
import AdminAuditLog from "./AdminAuditLog";
import NotificationBell from "../components/NotificationBell";
import StaffConsents from "./StaffConsents";
import ProfileSettings from "./ProfileSettings";


export default function AdminDashboard({ profile, onLogout }) {
  const [activeTab, setActiveTab] = useState("approvals");
  const [clinicId, setClinicId] = useState(null);
  const [clinicName, setClinicName] = useState("");
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [crossRequests, setCrossRequests] = useState(0);
  const [totalPatients, setTotalPatients] = useState(0);
  const [totalAppointments, setTotalAppointments] = useState(0);
  const [completionRate, setCompletionRate] = useState(0);
  const [recentAppointments, setRecentAppointments] = useState([]);
  const [inviteCodes, setInviteCodes] = useState({ patient: "", staff: "" });
  const [widgetsLoading, setWidgetsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const tabs = [
  { id: "approvals", label: "Approvals", icon: CheckCircle, badge: pendingApprovals, component: AdminApprovals },
  { id: "analytics", label: "Analytics", icon: BarChart3, component: AdminAnalytics },
  { id: "codes", label: "Invite Codes", icon: KeyRound, component: AdminCodes },
  //{ id: "crossRequests", label: "Cross-Clinic", icon: Inbox, badge: crossRequests, component: AdminCrossRequests },
  { id: "auditLog", label: "Audit Log", icon: Shield, component: AdminAuditLog },
  { id: "consents", label: "Patient Consents", icon: Shield, component: StaffConsents },
  { id: "profile", label: "", icon: Settings, component: ProfileSettings },
];

  useEffect(() => {
    supabase
      .from("staff_clinic_assignments")
      .select("clinic_id, clinic:clinics(name, patient_invite_code, staff_invite_code)")
      .eq("profile_id", profile.id)
      .eq("role_in_clinic", "admin")
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setClinicId(data.clinic_id);
          setClinicName(data.clinic?.name || "");
          setInviteCodes({
            patient: data.clinic?.patient_invite_code || "",
            staff: data.clinic?.staff_invite_code || "",
          });
        }
      });
  }, [profile.id]);

  useEffect(() => {
    if (!clinicId) return;
    setWidgetsLoading(true);

    Promise.all([
      supabase.from("patient_clinic_assignments")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinicId)
        .eq("is_approved_for_messaging", false),
      supabase.from("ehr_access_requests")
        .select("id", { count: "exact", head: true })
        .contains("requested_source_clinic_ids", [clinicId])
        .eq("status", "pending_clinic"),
      supabase.from("patient_clinic_assignments")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinicId),
      supabase.from("appointments")
        .select("id, status, appointment_time, patient:profiles!appointments_patient_id_fkey(full_name), doctor:profiles!appointments_doctor_id_fkey(full_name)")
        .eq("clinic_id", clinicId)
        .order("appointment_time", { ascending: false }),
    ]).then(([pendingRes, crossRes, patientsRes, appsRes]) => {
      setPendingApprovals(pendingRes.count || 0);
      setCrossRequests(crossRes.count || 0);
      setTotalPatients(patientsRes.count || 0);
      const apps = appsRes.data || [];
      setTotalAppointments(apps.length);
      const completed = apps.filter(a => a.status === "completed").length;
      const tracked = apps.filter(a => ["completed", "cancelled", "no_show"].includes(a.status)).length;
      setCompletionRate(tracked > 0 ? Math.round((completed / tracked) * 100) : 0);
      setRecentAppointments(apps.slice(0, 4));
      setWidgetsLoading(false);
    });
  }, [clinicId, refreshKey]);

  const ActiveComponent = tabs.find(t => t.id === activeTab)?.component;

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      <div className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full">
        <div className="bg-white rounded-lg border border-slate-200 border-t-4 border-t-secondary shadow-sm p-5 mb-5">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center text-white font-semibold text-lg">
                {profile.full_name?.charAt(0) || "A"}
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Clinic Administrator</p>
<h1 className="text-xl font-semibold text-slate-900">
  {profile.full_name?.split(" ")[0] || "Admin"}
</h1>
<p className="text-sm text-slate-500 flex items-center gap-1 mt-0.5">
  <Building2 className="w-3.5 h-3.5" />
  {clinicName || "Loading clinic..."}
</p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Stat label="Pending" value={pendingApprovals} tone={pendingApprovals > 0 ? "red" : "blue"} />
              <Stat label="Patients" value={totalPatients} tone="blue" />
              <Stat label="Completion" value={`${completionRate}%`} tone="emerald" />
              <NotificationBell profile={profile} />
              <button
                onClick={() => { if (window.confirm("Log out?")) onLogout(); }}
                className="ml-2 p-2 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                title="Logout" aria-label="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-1 inline-flex flex-wrap gap-1">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition ${
                    activeTab === tab.id ? "bg-secondary text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <tab.icon className="w-4 h-4" /> {tab.label}
                  {tab.badge > 0 && (
                    <span className={`ml-0.5 text-[10px] font-bold rounded-full px-1.5 py-0.5 ${
                      activeTab === tab.id ? "bg-white/20 text-white" : "bg-red-500 text-white"
                    }`}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="bg-white rounded-lg border border-slate-200 shadow-sm p-5"
            >
              {ActiveComponent && (
                <ActiveComponent
                  profile={profile}
                  onRefresh={() => setRefreshKey(k => k + 1)}
                />
              )}
            </motion.div>
          </div>

          <div className="space-y-4">
            <Widget title="Quick Actions" icon={Activity} accent="blue">
              <div className="space-y-0.5">
                <ActionRow icon={CheckCircle} label="Approve Patients" badge={pendingApprovals} onClick={() => setActiveTab("approvals")} />
                <ActionRow icon={Inbox} label="Cross-Clinic Requests" badge={crossRequests} onClick={() => setActiveTab("crossRequests")} />
                <ActionRow icon={KeyRound} label="Manage Invite Codes" onClick={() => setActiveTab("codes")} />
              </div>
            </Widget>

            <Widget title="Invite Codes" icon={KeyRound} accent="amber">
              <div className="space-y-2.5">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">Patient</p>
                  <code className="block bg-amber-50/50 border border-amber-100 p-2 rounded text-sm font-mono text-slate-800">
                    {inviteCodes.patient || "—"}
                  </code>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">Staff</p>
                  <code className="block bg-amber-50/50 border border-amber-100 p-2 rounded text-sm font-mono text-slate-800">
                    {inviteCodes.staff || "—"}
                  </code>
                </div>
              </div>
            </Widget>

            <Widget title="Recent Appointments" icon={Calendar} accent="blue">
              {widgetsLoading ? (
                <p className="text-sm text-slate-400 py-3 text-center">Loading…</p>
              ) : recentAppointments.length === 0 ? (
                <p className="text-sm text-slate-500 py-3 text-center">No appointments yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentAppointments.map(a => (
                    <div key={a.id} className="flex items-start gap-2.5 py-2.5">
                      <div className={`p-1.5 rounded-md shrink-0 mt-0.5 ${
                        a.status === "completed" ? "bg-blue-50" :
                        a.status === "cancelled" ? "bg-red-50" :
                        a.status === "no_show" ? "bg-orange-50" : "bg-slate-100"
                      }`}>
                        <Calendar className={`w-3.5 h-3.5 ${
                          a.status === "completed" ? "text-blue-600" :
                          a.status === "cancelled" ? "text-red-600" :
                          a.status === "no_show" ? "text-orange-600" : "text-slate-500"
                        }`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {a.patient?.full_name || "Patient"}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          Dr. {a.doctor?.full_name?.split(" ").slice(-1)[0] || "Doctor"} ·{" "}
                          {new Date(a.appointment_time).toLocaleDateString([], { month: "short", day: "numeric" })}
                        </p>
                      </div>
                      <StatusPill status={a.status} />
                    </div>
                  ))}
                </div>
              )}
            </Widget>

            <Widget title="Clinic Summary" icon={BarChart3} accent="emerald">
              <div className="grid grid-cols-2 gap-2">
                <div className="text-center p-3 bg-blue-50 border border-blue-100 rounded-md">
                  <div className="text-2xl font-semibold text-blue-900">{totalAppointments}</div>
                  <div className="text-[10px] uppercase tracking-wide text-blue-700/70 mt-0.5">Appointments</div>
                </div>
                <div className="text-center p-3 bg-emerald-50 border border-emerald-100 rounded-md">
                  <div className="text-2xl font-semibold text-emerald-900">{totalPatients}</div>
                  <div className="text-[10px] uppercase tracking-wide text-emerald-700/70 mt-0.5">Patients</div>
                </div>
              </div>
            </Widget>
          </div>
        </div>
      </div>

      <footer className="border-t border-slate-200 bg-white py-3 mt-auto">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap justify-between items-center text-xs text-slate-500">
          <div>© 2026 HealthQuest — HIPAA compliant platform</div>
          <div className="flex gap-5">
            <a href="#" onClick={(e) => e.preventDefault()} className="hover:text-slate-700">Privacy</a>
            <a href="#" onClick={(e) => e.preventDefault()} className="hover:text-slate-700">Terms</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

const STAT_TONES = {
  blue:    "bg-blue-50 border-blue-100 text-blue-900",
  indigo:  "bg-indigo-50 border-indigo-100 text-indigo-900",
  emerald: "bg-emerald-50 border-emerald-100 text-emerald-900",
  red:     "bg-red-50 border-red-200 text-red-900",
};

function Stat({ label, value, tone = "blue" }) {
  return (
    <div className={`text-center rounded-md px-3 py-1.5 border min-w-[72px] ${STAT_TONES[tone] || STAT_TONES.blue}`}>
      <div className="text-lg font-semibold leading-tight">{value}</div>
      <div className="text-[10px] uppercase tracking-wide opacity-70">{label}</div>
    </div>
  );
}

const ACCENT_ICON = {
  blue:    "bg-blue-50 text-blue-600",
  violet:  "bg-violet-50 text-violet-600",
  amber:   "bg-amber-50 text-amber-600",
  emerald: "bg-emerald-50 text-emerald-600",
  slate:   "bg-slate-100 text-slate-600",
};

function Widget({ title, icon: Icon, accent = "slate", children }) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center gap-2 bg-slate-50/50">
        <div className={`p-1 rounded ${ACCENT_ICON[accent]}`}>
          <Icon className="w-3.5 h-3.5" />
        </div>
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

function ActionRow({ icon: Icon, label, badge, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-between p-2 rounded-md hover:bg-slate-50 transition text-left"
    >
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 text-slate-400" />
        <span className="text-sm text-slate-700">{label}</span>
      </div>
      <div className="flex items-center gap-2">
        {badge > 0 && (
          <span className="bg-red-100 text-red-700 text-xs font-semibold rounded-full px-2 py-0.5">
            {badge}
          </span>
        )}
        <ChevronRight className="w-4 h-4 text-slate-400" />
      </div>
    </button>
  );
}

function StatusPill({ status }) {
  const styles = {
    completed: "bg-blue-100 text-blue-700",
    cancelled: "bg-red-100 text-red-700",
    no_show: "bg-orange-100 text-orange-700",
    confirmed: "bg-emerald-100 text-emerald-700",
    scheduled: "bg-slate-100 text-slate-600",
  };
  return (
    <span className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full shrink-0 ${styles[status] || "bg-slate-100 text-slate-600"}`}>
      {status.replace("_", " ")}
    </span>
  );
}