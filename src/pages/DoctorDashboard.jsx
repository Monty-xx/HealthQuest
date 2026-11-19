import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  ClipboardList, FilePlus, Search, Clock, FileText,
  AlertCircle, LogOut, ChevronRight, MessageSquare,
  FileClock, Shield, Settings,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import DoctorSchedule from "./DoctorSchedule";
import CreateEMR from "./CreateEMR";
import EHRRequests from "./EHRRequests";
import DoctorMessaging from "./DoctorMessaging";
import MyRecords from "./MyRecords";
import NotificationBell from "../components/NotificationBell";
import StaffConsents from "./StaffConsents";
import ProfileSettings from "./ProfileSettings";

export default function DoctorDashboard({ profile, onLogout }) {
  const [activeTab, setActiveTab] = useState("schedule");
  const [clinicId, setClinicId] = useState(null);
  const [clinicName, setClinicName] = useState("");
  const [todayCount, setTodayCount] = useState(0);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [patientsSeen, setPatientsSeen] = useState(0);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [recentEMRs, setRecentEMRs] = useState([]);
  const [todaySchedule, setTodaySchedule] = useState([]);
  const [widgetsLoading, setWidgetsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const tabs = [
  { id: "schedule", label: "Schedule", icon: ClipboardList, component: DoctorSchedule },
  { id: "messages", label: "Messages", icon: MessageSquare, badge: unreadMessages, component: DoctorMessaging },
  { id: "createEMR", label: "Create EMR", icon: FilePlus, component: CreateEMR },
  { id: "myRecords", label: "My Records", icon: FileClock, component: MyRecords }, 
  //{ id: "ehrRequests", label: "EHR Requests", icon: Search, component: EHRRequests },
  { id: "consents", label: "Patient Consents", icon: Shield, component: StaffConsents },
  { id: "profile", label: "", icon: Settings, component: ProfileSettings },
];

  useEffect(() => {
  supabase
    .from("staff_clinic_assignments")
    .select("clinic_id, clinic:clinics(name)")
    .eq("profile_id", profile.id)
    .eq("role_in_clinic", "doctor")
    .limit(1)
    .maybeSingle()
    .then(({ data }) => { 
      if (data) {
        setClinicId(data.clinic_id); 
        setClinicName(data.clinic?.name || "");
      } 
    });
}, [profile.id]);

  useEffect(() => {
    if (!clinicId) return;
    setWidgetsLoading(true);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString();

    Promise.all([
      supabase.from("appointments")
        .select("id, appointment_time, status, reason, patient:profiles!appointments_patient_id_fkey(full_name)")
        .eq("doctor_id", profile.id)
        .gte("appointment_time", todayStart)
        .lt("appointment_time", todayEnd)
        .order("appointment_time", { ascending: true }),
      supabase.from("appointments")
        .select("id, status, patient_id, appointment_time")
        .eq("doctor_id", profile.id),
      supabase.from("ehr_access_requests")
        .select("id", { count: "exact", head: true })
        .contains("requested_source_clinic_ids", [clinicId])
        .eq("status", "pending_clinic"),
      supabase.from("electronic_medical_records")
        .select("id, title, created_at, patient:profiles!electronic_medical_records_patient_id_fkey(full_name)")
        .eq("author_doctor_id", profile.id)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(4),
      // Unread messages for this doctor
      supabase.from("messages")
        .select("id", { count: "exact", head: true })
        .eq("receiver_id", profile.id)
        .eq("is_read", false),
    ]).then(([todayRes, allRes, reqRes, emrRes, msgRes]) => {
      const todayApps = todayRes.data || [];
      setTodayCount(todayApps.filter(a => a.status !== "cancelled").length);
      setTodaySchedule(todayApps.slice(0, 3));
      const all = allRes.data || [];
      setUpcomingCount(all.filter(a => new Date(a.appointment_time) >= now && ["scheduled", "confirmed"].includes(a.status)).length);
      setPatientsSeen(new Set(all.filter(a => a.status === "completed").map(a => a.patient_id)).size);
      setPendingRequests(reqRes.count || 0);
      setRecentEMRs(emrRes.data || []);
      setUnreadMessages(msgRes.count || 0);
      setWidgetsLoading(false);
    });
  }, [clinicId, profile.id, refreshKey]);

  const ActiveComponent = tabs.find(t => t.id === activeTab)?.component;

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      <div className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full">
        {/* HEADER — white with navy top accent */}
        <div className="bg-white rounded-lg border border-slate-200 border-t-4 border-t-secondary shadow-sm p-5 mb-5">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center text-white font-semibold text-lg">
                {profile.full_name?.charAt(0) || "D"}
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-secondary/70 font-semibold">Doctor Portal</p>
                <h1 className="text-xl font-semibold text-slate-900">
                  Dr. {profile.full_name?.split(" ").slice(-1)[0] || "Doctor"}
                </h1>
                <p className="text-sm text-slate-500">
  {profile.specialty || "General Practice"} · <span className="font-semibold text-slate-700">{clinicName}</span>
</p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Stat label="Today" value={todayCount} tone="blue" />
              <Stat label="Upcoming" value={upcomingCount} tone="indigo" />
              <Stat label="Patients" value={patientsSeen} tone="emerald" />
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
            {/* Tabs */}
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-1 inline-flex flex-wrap gap-1">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition ${
                    activeTab === tab.id
                      ? "bg-secondary text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100"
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

          {/* SIDEBAR */}
          <div className="space-y-4">
            <Widget title="Today's Schedule" icon={Clock} accent="blue">
              {widgetsLoading ? (
                <p className="text-sm text-slate-400 py-3 text-center">Loading…</p>
              ) : todaySchedule.length === 0 ? (
                <p className="text-sm text-slate-500 py-3 text-center">No appointments today.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {todaySchedule.map(appt => (
                    <div key={appt.id} className="flex items-start gap-2.5 py-2.5">
                      <div className="bg-blue-50 p-1.5 rounded-md shrink-0">
                        <Clock className="w-3.5 h-3.5 text-blue-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {appt.patient?.full_name || "Patient"}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {new Date(appt.appointment_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          {appt.reason && ` · ${appt.reason}`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Widget>

            <Widget title="Action Needed" icon={AlertCircle} accent="amber">
              <div className="space-y-0.5">
                <ActionRow
                  icon={Search}
                  label="EHR Access Requests"
                  badge={pendingRequests}
                  badgeTone="red"
                  onClick={() => setActiveTab("ehrRequests")}
                />
                <ActionRow
                  icon={MessageSquare}
                  label="Unread Messages"
                  badge={unreadMessages}
                  badgeTone="blue"
                  onClick={() => setActiveTab("messages")}
                />
              </div>
            </Widget>

            <Widget title="Recent Records" icon={FileText} accent="violet">
              {widgetsLoading ? (
                <p className="text-sm text-slate-400 py-3 text-center">Loading…</p>
              ) : recentEMRs.length === 0 ? (
                <p className="text-sm text-slate-500 py-3 text-center">No records yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentEMRs.map(r => (
                    <div key={r.id} className="flex items-start gap-2.5 py-2.5">
                      <div className="bg-violet-50 p-1.5 rounded-md shrink-0 mt-0.5">
                        <FileText className="w-3.5 h-3.5 text-violet-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-700 truncate font-medium">{r.title}</p>
                        <p className="text-xs text-slate-500 truncate">{r.patient?.full_name || "Patient"}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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

function ActionRow({ icon: Icon, label, badge, badgeTone = "red", onClick }) {
  const badgeStyles = badgeTone === "blue"
    ? "bg-blue-100 text-blue-700"
    : "bg-red-100 text-red-700";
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
          <span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${badgeStyles}`}>
            {badge}
          </span>
        )}
        <ChevronRight className="w-4 h-4 text-slate-400" />
      </div>
    </button>
  );
}