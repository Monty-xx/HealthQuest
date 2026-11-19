import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar, PlusCircle, FileText, MessageSquare, Shield,
  Activity, Heart, Sparkles, Clock, TrendingUp, Brain, LogOut,
  CheckCircle, XCircle, Users, ExternalLink, Settings,
} from "lucide-react";
import MyAppointments from "./MyAppointments";
import BookAppointment from "./BookAppointment";
import MyEHR from "./MyEHR";
import Consents from "./Consents";
import Messaging from "./Messaging";
import NotificationBell from "../components/NotificationBell";
import ProfileSettings from "./ProfileSettings";
import { supabase } from '../supabaseClient';

const HEALTH_TIPS = [
  "Aim for 8 glasses of water daily – hydration boosts energy and skin health.",
  "Taking a 10‑minute walk after meals improves digestion and blood sugar.",
  "Sleep 7–8 hours – it strengthens your immune system and memory.",
  "Practice deep breathing for 2 minutes to reduce stress instantly.",
  "Eat a handful of leafy greens daily – folate supports heart and brain health.",
  "Take the stairs when you can – small bursts of movement add up.",
  "Get 15 minutes of sunlight before noon – boosts vitamin D and mood.",
];

const HEALTH_RESOURCES = [
  { label: "Understanding blood pressure", url: "https://www.mayoclinic.org/diseases-conditions/high-blood-pressure/symptoms-causes/syc-20373410" },
  { label: "Heart-healthy living", url: "https://www.cdc.gov/heartdisease/" },
  { label: "Physical activity guidelines", url: "https://www.who.int/news-room/fact-sheets/detail/physical-activity" },
  { label: "Healthy eating basics", url: "https://www.nutrition.gov/topics/basic-nutrition" },
  { label: "Sleep & sleep health", url: "https://www.nhlbi.nih.gov/health-topics/sleep-deprivation-and-deficiency" },
  { label: "Mental health topics", url: "https://www.nimh.nih.gov/health/topics" },
  { label: "Diabetes prevention", url: "https://www.cdc.gov/diabetes/prevention/" },
  { label: "Adult vaccination schedule", url: "https://www.cdc.gov/vaccines/schedules/" },
  { label: "Quit smoking resources", url: "https://www.cdc.gov/tobacco/quit_smoking/" },
  { label: "Cancer screening guide", url: "https://www.cancer.gov/about-cancer/screening" },
];

export default function PatientDashboard({ profile, onLogout }) {
  const [activeTab, setActiveTab] = useState("appointments");
  const [refreshKey, setRefreshKey] = useState(0);
  const [tipIndex, setTipIndex] = useState(0);

// Auto-cycle health tips every 8 seconds
useEffect(() => {
  const timer = setInterval(() => {
    setTipIndex(prev => (prev + 1) % HEALTH_TIPS.length);
  }, 8000);
  return () => clearInterval(timer);
}, []);

  // Widget state
  const [nextAppointment, setNextAppointment] = useState(null);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [recordsCount, setRecordsCount] = useState(0);
  const [adherence, setAdherence] = useState(null); // null = new patient
  const [activity, setActivity] = useState([]);
  const [careTeam, setCareTeam] = useState([]);
  const [widgetsLoading, setWidgetsLoading] = useState(true);

  const handleLogout = () => {
    if (window.confirm("Are you sure you want to log out?")) onLogout();
  };

  const tabs = [
    { id: "appointments", label: "Appointments", icon: Calendar },
    { id: "book", label: "Book", icon: PlusCircle },
    { id: "ehr", label: "Health Records", icon: FileText },
    { id: "consents", label: "Consents", icon: Shield },
    { id: "messages", label: "Messages", icon: MessageSquare },
    { id: "profile", label: "", icon: Settings }, 
  ];

  // Fetch all widget data in parallel
  useEffect(() => {
    setWidgetsLoading(true);

    Promise.all([
      // 1. Next appointment
      supabase
        .from('appointments')
        .select('id, appointment_time, doctor:profiles!appointments_doctor_id_fkey(full_name, specialty), clinic:clinics(name)')
        .eq('patient_id', profile.id)
        .gte('appointment_time', new Date().toISOString())
        .in('status', ['scheduled', 'confirmed'])
        .order('appointment_time', { ascending: true })
        .limit(1),

      // 2. All appointments (for counts + adherence)
      supabase
        .from('appointments')
        .select('id, status, appointment_time, created_at, doctor:profiles!appointments_doctor_id_fkey(full_name)')
        .eq('patient_id', profile.id),

      // 3. EMR count
      supabase
        .from('electronic_medical_records')
        .select('id', { count: 'exact', head: true })
        .eq('patient_id', profile.id)
        .eq('is_active', true),

      // 4. Recent EMRs (for activity + care team derived from records)
      supabase
        .from('electronic_medical_records')
        .select('id, title, created_at, doctor:profiles!electronic_medical_records_author_doctor_id_fkey(full_name, specialty)')
        .eq('patient_id', profile.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(5),

      // 5. Recent consents (for activity)
      supabase
        .from('consents')
        .select('id, granted_at, clinic:clinics(name)')
        .eq('patient_id', profile.id)
        .order('granted_at', { ascending: false })
        .limit(3),
    ]).then(([nextRes, allRes, recRes, emrRes, consentRes]) => {
      // Next appointment
      const row = nextRes.data?.[0];
      setNextAppointment(row ? {
        doctor: row.doctor?.full_name || 'Doctor',
        specialty: row.doctor?.specialty || 'General',
        date: row.appointment_time,
        clinic: row.clinic?.name,
      } : null);

      // Counts + adherence
      const all = allRes.data || [];
      const now = new Date();
      const upcoming = all.filter(a =>
        new Date(a.appointment_time) >= now && ['scheduled', 'confirmed'].includes(a.status)
      );
      setUpcomingCount(upcoming.length);

      const completed = all.filter(a => a.status === 'completed').length;
      const tracked = all.filter(a => ['completed', 'cancelled', 'no_show'].includes(a.status)).length;
      setAdherence(tracked > 0 ? Math.round((completed / tracked) * 100) : null);

      setRecordsCount(recRes.count || 0);

      // Activity feed
      const acts = [];
      all.forEach(a => {
        const date = a.created_at || a.appointment_time;
        if (a.status === 'cancelled') {
          acts.push({ id: `a-${a.id}`, text: `Cancelled with ${a.doctor?.full_name || 'doctor'}`, date, icon: XCircle, color: 'text-red-500', bg: 'bg-red-50' });
        } else if (a.status === 'completed') {
          acts.push({ id: `a-${a.id}`, text: `Visit with ${a.doctor?.full_name || 'doctor'}`, date, icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50' });
        } else if (['scheduled', 'confirmed'].includes(a.status)) {
          acts.push({ id: `a-${a.id}`, text: `Booked with ${a.doctor?.full_name || 'doctor'}`, date, icon: Calendar, color: 'text-primary', bg: 'bg-primary/10' });
        }
      });
      (emrRes.data || []).forEach(r => {
        acts.push({ id: `r-${r.id}`, text: `New record: ${r.title}`, date: r.created_at, icon: FileText, color: 'text-primary', bg: 'bg-primary/10' });
      });
      (consentRes.data || []).forEach(c => {
        acts.push({ id: `c-${c.id}`, text: `Shared records with ${c.clinic?.name || 'clinic'}`, date: c.granted_at, icon: Shield, color: 'text-secondary', bg: 'bg-secondary/10' });
      });
      acts.sort((a, b) => new Date(b.date) - new Date(a.date));
      setActivity(acts.slice(0, 5));

      // Care team (unique doctors from records + appointments)
      const doctorsMap = new Map();
      (emrRes.data || []).forEach(r => {
        if (r.doctor?.full_name && !doctorsMap.has(r.doctor.full_name)) {
          doctorsMap.set(r.doctor.full_name, {
            name: r.doctor.full_name,
            specialty: r.doctor.specialty || 'Doctor',
          });
        }
      });
      all.forEach(a => {
        if (a.doctor?.full_name && !doctorsMap.has(a.doctor.full_name)) {
          doctorsMap.set(a.doctor.full_name, {
            name: a.doctor.full_name,
            specialty: 'Doctor',
          });
        }
      });
      setCareTeam(Array.from(doctorsMap.values()).slice(0, 4));

      setWidgetsLoading(false);
    });
  }, [profile.id, refreshKey]);

  const relativeTime = (dateStr) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString();
  };

  const scorePct = adherence ?? 0;
  const scoreRingOffset = 125.6 - (125.6 * (scorePct / 100));
  const scoreLabel = adherence === null ? 'New' : adherence >= 80 ? 'Excellent' : adherence >= 60 ? 'Good' : 'Needs Attention';

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-800 via-slate-900 to-blue-900">
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary/10 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-secondary/10 rounded-full blur-3xl animate-float-slow" />
        <div className="absolute top-1/3 left-1/4 w-64 h-64 bg-blue-300/10 rounded-full blur-3xl animate-pulse-slow" />
      </div>

      <div className="relative z-10 flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        {/* HEADER */}
        <div className="relative overflow-hidden bg-white/95 backdrop-blur-sm rounded-2xl p-6 mb-8 shadow-2xl border border-white/30 transition-all duration-500 hover:scale-[1.01]">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-300/20 via-primary/20 to-indigo-300/20 animate-gradient bg-[length:400%_400%]"></div>
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="absolute top-2 left-10 text-primary/20 animate-float"><Heart className="w-8 h-8" /></div>
            <div className="absolute bottom-3 right-20 text-secondary/20 animate-float-slow"><Sparkles className="w-6 h-6" /></div>
            <div className="absolute top-1/2 right-5 text-primary/10 animate-float"><Activity className="w-10 h-10" /></div>
            <div className="absolute bottom-10 left-1/4 text-blue-300/20 animate-pulse-slow"><Calendar className="w-8 h-8" /></div>
          </div>

          <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-secondary to-primary flex items-center justify-center text-white font-bold text-2xl shadow-lg ring-4 ring-primary/40 animate-pulse-slow">
                {profile.full_name?.charAt(0) || "P"}
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-secondary to-primary bg-clip-text text-transparent">
                  Hello, {profile.full_name?.split(" ")[0] || "Patient"}!
                </h1>
                <div className="flex items-center gap-2 text-sm text-gray-600 mt-1">
                  <Heart className="w-4 h-4 text-primary animate-pulse" fill="#0D6EFD" fillOpacity="0.5" />
                  <span>Stay healthy, stay happy</span>
                </div>
              </div>
            </div>

            {/* Care Score ring */}
            <div className="flex items-center gap-4 bg-white/40 backdrop-blur-sm rounded-2xl px-5 py-2 shadow-md border border-primary/30 hover:shadow-primary/20 transition-all duration-300">
              <div className="relative w-12 h-12">
                <svg className="w-12 h-12 transform -rotate-90">
                  <defs>
                    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#0D6EFD" />
                      <stop offset="100%" stopColor="#0A2D5E" />
                    </linearGradient>
                  </defs>
                  <circle cx="24" cy="24" r="20" stroke="#e2e8f0" strokeWidth="4" fill="none" />
                  {adherence !== null && (
                    <circle
                      cx="24" cy="24" r="20" stroke="url(#grad)" strokeWidth="4" fill="none"
                      style={{ strokeDasharray: 125.6, strokeDashoffset: scoreRingOffset, transition: 'stroke-dashoffset 0.8s ease' }}
                    />
                  )}
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-primary">
                  {adherence === null ? '—' : `${adherence}%`}
                </span>
              </div>
              <div>
                <p className="text-xs text-gray-500">Care Score</p>
                <p className="text-sm font-semibold bg-gradient-to-r from-secondary to-primary bg-clip-text text-transparent">
                  {widgetsLoading ? '…' : scoreLabel}
                </p>
              </div>
            </div>

            {/* Pills */}
            <div className="flex gap-3 items-center">
              <div className="group text-center bg-gradient-to-br from-blue-50 to-white rounded-xl px-4 py-2 shadow-md border border-primary/30 hover:scale-105">
                <div className="text-primary font-bold text-xl">{upcomingCount}</div>
                <div className="text-xs text-gray-600 group-hover:text-secondary">Upcoming</div>
              </div>
              <div className="group text-center bg-gradient-to-br from-indigo-50 to-white rounded-xl px-4 py-2 shadow-md border border-primary/30 hover:scale-105">
                <div className="text-primary font-bold text-xl">{recordsCount}</div>
                <div className="text-xs text-gray-600 group-hover:text-secondary">Records</div>
              </div>
              <NotificationBell profile={profile} />
              <button
                onClick={handleLogout}
                className="text-gray-400 hover:text-red-400 transition-colors p-2"
                title="Logout" aria-label="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="relative z-10 mt-5 flex items-center gap-3 p-3 bg-primary/10 rounded-xl border border-primary/20 overflow-hidden">
  <Sparkles className="w-5 h-5 text-primary shrink-0 animate-spin-slow" />
  <div className="flex-1 min-w-0" style={{ minHeight: '20px' }}>
    <AnimatePresence mode="wait">
      <motion.p
        key={tipIndex}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.35 }}
        className="text-sm text-gray-800"
      >
        <span className="font-bold text-primary">Daily insight: </span>
        {HEALTH_TIPS[tipIndex]}
      </motion.p>
    </AnimatePresence>
  </div>
  {/* Non-clickable progress dots */}
  <div className="flex gap-1 shrink-0">
    {HEALTH_TIPS.map((_, i) => (
      <span
        key={i}
        className={`w-1.5 h-1.5 rounded-full transition-all ${
          i === tipIndex ? 'bg-primary w-4' : 'bg-primary/30'
        }`}
      />
    ))}
  </div>
</div>
        </div>

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white/60 rounded-2xl p-1 shadow-sm border border-primary/20">
              <div className="flex flex-wrap gap-1">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium transition-all ${activeTab === tab.id ? "bg-secondary text-white shadow-md" : "text-gray-600 hover:bg-gray-100"}`}
                  >
                    <tab.icon className="w-4 h-4" /><span>{tab.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-md p-6 border border-primary/10"
            >
              {activeTab === "appointments" && (
  <MyAppointments
    profile={profile}
    refreshKey={refreshKey}
    onRefresh={() => setRefreshKey(k => k + 1)}
  />
)}
              {activeTab === "book" && <BookAppointment profile={profile} onBookingComplete={() => setRefreshKey(k => k + 1)} />}
              {activeTab === "ehr" && <MyEHR profile={profile} />}
              {activeTab === "consents" && <Consents profile={profile} />}
              {activeTab === "messages" && <Messaging profile={profile} />}
              {activeTab === "profile" && <ProfileSettings profile={profile} onLogout={onLogout} />}
            </motion.div>
          </div>

          {/* SIDEBAR */}
          <div className="space-y-6">
            {/* RECENT ACTIVITY — real */}
            <div className="bg-white/90 rounded-2xl shadow-md border-l-4 border-secondary overflow-hidden">
              <div className="bg-secondary px-5 py-3">
                <h2 className="text-white font-bold flex items-center gap-2"><Activity className="w-5 h-5" /> Recent Activity</h2>
              </div>
              <div className="p-4">
                {widgetsLoading ? (
                  <p className="text-sm text-gray-400 py-4 text-center">Loading…</p>
                ) : activity.length === 0 ? (
                  <p className="text-sm text-gray-500 py-4 text-center">No activity yet.</p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {activity.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div key={item.id} className="flex items-start gap-3 py-3">
                          <div className={`${item.bg} p-2 rounded-full`}>
                            <Icon className={`w-4 h-4 ${item.color}`} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-gray-700 truncate">{item.text}</p>
                            <p className="text-xs text-gray-400">{relativeTime(item.date)}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* NEXT APPOINTMENT — real */}
            <div className="bg-white/90 rounded-2xl shadow-md border-l-4 border-primary overflow-hidden">
              <div className="bg-primary px-5 py-3">
                <h2 className="text-white font-bold flex items-center gap-2"><Calendar className="w-5 h-5" /> Next Appointment</h2>
              </div>
              <div className="p-5 text-center">
                {nextAppointment ? (
                  <>
                    <p className="text-sm text-gray-600">You have an appointment with</p>
                    <p className="font-bold text-secondary text-lg mt-1">{nextAppointment.doctor}</p>
                    <p className="text-sm text-gray-500">{nextAppointment.specialty}</p>
                    <div className="mt-2 inline-flex items-center gap-1 bg-primary/10 px-3 py-1 rounded-full text-primary text-xs font-semibold">
                      <Clock className="w-3 h-3" />
                      {new Date(nextAppointment.date).toLocaleDateString()} at{' '}
                      {new Date(nextAppointment.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </>
                ) : (
                  <p className="text-gray-500 text-sm">No upcoming appointments.<br />Use the Book tab to schedule one.</p>
                )}
              </div>
            </div>

            {/* CARE TEAM — new widget */}
            <div className="bg-white/90 rounded-2xl shadow-md border-l-4 border-primary overflow-hidden">
              <div className="bg-primary px-5 py-3">
                <h2 className="text-white font-bold flex items-center gap-2"><Users className="w-5 h-5" /> Your Care Team</h2>
              </div>
              <div className="p-4">
                {careTeam.length === 0 ? (
                  <p className="text-sm text-gray-500 py-2 text-center">No doctors yet. Book an appointment to get started.</p>
                ) : (
                  <div className="space-y-3">
                    {careTeam.map((doc) => (
                      <div key={doc.name} className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold text-sm shadow-sm">
                          {doc.name.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-secondary truncate">{doc.name}</p>
                          <p className="text-xs text-gray-500">{doc.specialty}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* HEALTH RESOURCES — expanded */}
<div className="bg-white/90 rounded-2xl shadow-md border-l-4 border-secondary overflow-hidden">
  <div className="bg-secondary px-5 py-3">
    <h2 className="text-white font-bold flex items-center gap-2">
      <Brain className="w-5 h-5" /> Health Resources
    </h2>
  </div>
  <div className="p-4 space-y-2 max-h-[340px] overflow-y-auto">
    {HEALTH_RESOURCES.map((r) => (
      <a
        key={r.url}
        href={r.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-between gap-2 text-sm text-gray-700 hover:text-primary hover:bg-primary/5 px-2 py-1.5 rounded-lg transition"
      >
        <span className="truncate">{r.label}</span>
        <ExternalLink className="w-3 h-3 shrink-0" />
      </a>
    ))}
  </div>
</div>
          </div>
        </div>
      </div>

      <footer className="relative z-10 mt-12 py-4 bg-white/10 backdrop-blur-sm border-t border-white/20">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap justify-between items-center text-xs text-gray-300">
          <div>© 2026 HealthQuest – HIPAA compliant platform</div>
          <div className="flex gap-6">
            <a href="#" onClick={(e) => e.preventDefault()} className="hover:text-white transition">Privacy</a>
            <a href="#" onClick={(e) => e.preventDefault()} className="hover:text-white transition">Terms</a>
            <a href="#" onClick={(e) => e.preventDefault()} className="hover:text-white transition">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}