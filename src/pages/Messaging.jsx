import { useState, useRef, useEffect } from "react";
import {
  MessageSquare, Send, CheckCheck, Check, Search, Shield,
  AlertCircle, Building2, Lock,
} from "lucide-react";
import { supabase } from "../supabaseClient";

export default function Messaging({ profile }) {
  const [clinics, setClinics] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState(null);
  const [selectedClinicId, setSelectedClinicId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const messagesContainerRef = useRef(null);

  // ---- 1. Load clinics + doctors + message summaries ----
  useEffect(() => {
    async function load() {
      setLoading(true);

      const { data: assignments } = await supabase
        .from("patient_clinic_assignments")
        .select("clinic_id, is_approved_for_messaging, clinic:clinics(name)")
        .eq("patient_id", profile.id);

      if (!assignments || assignments.length === 0) {
        setClinics([]);
        setLoading(false);
        return;
      }

      const clinicIds = assignments.map((a) => a.clinic_id);

      const { data: staffData } = await supabase
        .from("staff_clinic_assignments")
        .select("clinic_id, profile_id, profiles:profile_id(full_name, specialty)")
        .in("clinic_id", clinicIds)
        .eq("role_in_clinic", "doctor");

      const { data: msgs } = await supabase
        .from("messages")
        .select("id, clinic_id, sender_id, receiver_id, content, is_read, sent_at")
        .or(`sender_id.eq.${profile.id},receiver_id.eq.${profile.id}`)
        .order("sent_at", { ascending: true });

      const grouped = assignments.map((a) => {
        const doctorsForClinic = (staffData || [])
          .filter((s) => s.clinic_id === a.clinic_id)
          .map((s) => {
            const doctorMsgs = (msgs || []).filter(
              (m) =>
                m.clinic_id === a.clinic_id &&
                (m.sender_id === s.profile_id || m.receiver_id === s.profile_id)
            );
            const lastMsg = doctorMsgs[doctorMsgs.length - 1];
            const unread = doctorMsgs.filter(
              (m) => m.receiver_id === profile.id && !m.is_read
            ).length;
            return {
              id: s.profile_id,
              name: s.profiles?.full_name || "Doctor",
              specialty: s.profiles?.specialty || "Doctor",
              lastMessage: lastMsg?.content || null,
              lastTime: lastMsg?.sent_at || null,
              unread,
            };
          });

        return {
          clinic_id: a.clinic_id,
          clinic_name: a.clinic?.name || "Clinic",
          is_approved: a.is_approved_for_messaging,
          doctors: doctorsForClinic,
        };
      });

      setClinics(grouped);

      const firstApproved = grouped.find(
        (g) => g.is_approved && g.doctors.length > 0
      );
      if (firstApproved && !selectedDoctorId) {
        setSelectedDoctorId(firstApproved.doctors[0].id);
        setSelectedClinicId(firstApproved.clinic_id);
      }

      setLoading(false);
    }
    load();
  }, [profile.id]);

  // ---- 2. Load the current thread when doctor selected ----
  useEffect(() => {
    if (!selectedDoctorId) return;
    async function load() {
      setLoadingThread(true);
      const { data } = await supabase
        .from("messages")
        .select("id, sender_id, receiver_id, content, is_read, sent_at")
        .or(
          `and(sender_id.eq.${profile.id},receiver_id.eq.${selectedDoctorId}),` +
            `and(sender_id.eq.${selectedDoctorId},receiver_id.eq.${profile.id})`
        )
        .order("sent_at", { ascending: true });
      setMessages(data || []);
      setLoadingThread(false);

      const unread = (data || []).filter(
        (m) => m.receiver_id === profile.id && !m.is_read
      );
      if (unread.length > 0) {
        await supabase
          .from("messages")
          .update({ is_read: true })
          .in("id", unread.map((m) => m.id));
      }
    }
    load();
  }, [selectedDoctorId, profile.id]);

  // ---- 3. Realtime subscription ----
  useEffect(() => {
    if (!selectedDoctorId || !profile?.id) return;

    const channel = supabase
      .channel(`messages:${profile.id}:${selectedDoctorId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        async (payload) => {
          const msg = payload.new;
          const involvesUs =
            (msg.sender_id === profile.id &&
              msg.receiver_id === selectedDoctorId) ||
            (msg.sender_id === selectedDoctorId &&
              msg.receiver_id === profile.id);

          if (!involvesUs) return;

          setMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });

          if (msg.receiver_id === profile.id && !msg.is_read) {
            await supabase
              .from("messages")
              .update({ is_read: true })
              .eq("id", msg.id);

            setClinics((prev) =>
              prev.map((c) => ({
                ...c,
                doctors: c.doctors.map((d) =>
                  d.id === msg.sender_id
                    ? {
                        ...d,
                        lastMessage: msg.content,
                        lastTime: msg.sent_at,
                        unread: 0,
                      }
                    : d
                ),
              }))
            );
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages" },
        (payload) => {
          const msg = payload.new;
          const involvesUs =
            (msg.sender_id === profile.id &&
              msg.receiver_id === selectedDoctorId) ||
            (msg.sender_id === selectedDoctorId &&
              msg.receiver_id === profile.id);
          if (!involvesUs) return;
          setMessages((prev) =>
            prev.map((m) => (m.id === msg.id ? { ...m, ...msg } : m))
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedDoctorId, profile.id]);

  // ---- 4. Auto-scroll within chat container only (never the page) ----
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages]);

  // ---- 5. Send ----
  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedDoctorId || !selectedClinicId) return;
    setSending(true);
    const content = newMessage.trim();
    setNewMessage("");

    const { data, error } = await supabase
      .from("messages")
      .insert({
        clinic_id: selectedClinicId,
        sender_id: profile.id,
        receiver_id: selectedDoctorId,
        content,
      })
      .select()
      .single();

    setSending(false);
    if (error) {
      alert("Send failed: " + error.message);
      setNewMessage(content);
      return;
    }
    setMessages((prev) => {
  if (prev.some((m) => m.id === data.id)) return prev;
  return [...prev, data];
});

    // Update sidebar preview for this doctor
    setClinics((prev) =>
      prev.map((c) => ({
        ...c,
        doctors: c.doctors.map((d) =>
          d.id === selectedDoctorId
            ? { ...d, lastMessage: content, lastTime: data.sent_at }
            : d
        ),
      }))
    );
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const selectedDoctor = clinics
    .flatMap((c) =>
      c.doctors.map((d) => ({
        ...d,
        clinic_id: c.clinic_id,
        clinic_name: c.clinic_name,
      }))
    )
    .find((d) => d.id === selectedDoctorId);

  const selectedClinic = clinics.find((c) => c.clinic_id === selectedClinicId);

  if (loading)
    return <div className="text-center py-8 text-gray-500">Loading…</div>;

  if (clinics.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-6 max-w-md text-center">
          <AlertCircle className="w-10 h-10 text-yellow-500 mx-auto mb-2" />
          <h3 className="font-bold text-secondary mb-1">No clinics linked yet</h3>
          <p className="text-sm text-gray-600">
            Book an appointment at any clinic to be able to message its doctors.
          </p>
        </div>
      </div>
    );
  }

  const q = searchTerm.toLowerCase();

  return (
    <div className="flex h-[600px] bg-gray-100 rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
      {/* SIDEBAR */}
      <div className="w-72 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-3 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2 mb-2">
            <MessageSquare className="w-4 h-4 text-primary" />
            <h2 className="font-semibold text-secondary text-sm">Messages</h2>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search doctors..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-2 py-1.5 border border-gray-200 rounded-lg text-xs bg-white focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {clinics.map((clinic) => {
            const filteredDoctors = clinic.doctors.filter((d) =>
              d.name.toLowerCase().includes(q)
            );
            if (filteredDoctors.length === 0 && clinic.is_approved) return null;

            return (
              <div key={clinic.clinic_id}>
                <div className="px-3 py-2 bg-slate-50 border-y border-slate-100 flex items-center gap-1.5">
                  <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 truncate">
                    {clinic.clinic_name}
                  </p>
                  {!clinic.is_approved && (
                    <Lock className="w-3 h-3 text-amber-500 shrink-0 ml-auto" />
                  )}
                </div>

                {!clinic.is_approved && (
                  <div className="p-3 text-xs text-amber-800 bg-amber-50/50">
                    Awaiting approval from {clinic.clinic_name}. Once approved,
                    you can message its doctors here.
                  </div>
                )}

                {clinic.is_approved &&
                  filteredDoctors.map((doctor) => (
                    <button
                      key={doctor.id}
                      onClick={() => {
                        setSelectedDoctorId(doctor.id);
                        setSelectedClinicId(clinic.clinic_id);
                      }}
                      className={`w-full text-left p-3 transition-all border-b border-gray-100 ${
                        selectedDoctorId === doctor.id
                          ? "bg-primary/10 border-l-4 border-l-primary"
                          : "hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white text-sm font-bold shrink-0">
                          {doctor.name.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-baseline gap-1">
                            <p className="font-semibold text-secondary text-sm truncate">
                              {doctor.name}
                            </p>
                            {doctor.lastTime && (
                              <span className="text-[10px] text-gray-400 whitespace-nowrap shrink-0">
                                {new Date(doctor.lastTime).toLocaleDateString(
                                  [],
                                  { month: "short", day: "numeric" }
                                )}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500 truncate">
                            {doctor.lastMessage || doctor.specialty}
                          </p>
                          {doctor.unread > 0 && (
                            <span className="inline-block mt-1 bg-primary text-white text-[10px] rounded-full px-1.5 py-0.5">
                              {doctor.unread}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
              </div>
            );
          })}
        </div>
      </div>

      {/* CHAT AREA */}
      {selectedDoctor && selectedClinic?.is_approved ? (
        <div className="flex-1 flex flex-col bg-gradient-to-br from-gray-50 to-gray-100">
          <div className="p-3 border-b border-gray-200 bg-white/80 backdrop-blur-sm flex justify-between items-center">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white text-sm font-bold">
                {selectedDoctor.name.charAt(0)}
              </div>
              <div>
                <p className="font-semibold text-secondary text-sm">
                  {selectedDoctor.name}
                </p>
                <p className="text-xs text-gray-500">
                  {selectedDoctor.specialty} · {selectedDoctor.clinic_name}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-green-600 text-xs">
              <Shield className="w-3.5 h-3.5" /> Secure
            </div>
          </div>

          <div
            ref={messagesContainerRef}
            className="flex-1 overflow-y-auto p-4 space-y-2.5"
          >
            {loadingThread ? (
              <p className="text-center text-gray-400 text-sm py-4">Loading…</p>
            ) : messages.length === 0 ? (
              <p className="text-center text-gray-400 text-sm py-8">
                No messages yet. Say hello to {selectedDoctor.name}!
              </p>
            ) : (
              messages.map((msg) => {
                const mine = msg.sender_id === profile.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[75%] rounded-2xl px-3.5 py-2 shadow-sm ${
                        mine
                          ? "bg-primary text-white rounded-br-sm"
                          : "bg-white text-gray-800 rounded-bl-sm"
                      }`}
                    >
                      <p className="text-sm break-words whitespace-pre-wrap">
                        {msg.content}
                      </p>
                      <div
                        className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
                          mine ? "opacity-70" : "text-gray-400"
                        }`}
                      >
                        <span>
                          {new Date(msg.sent_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        {mine &&
                          (msg.is_read ? (
                            <CheckCheck className="w-3 h-3" />
                          ) : (
                            <Check className="w-3 h-3" />
                          ))}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="p-3 border-t border-gray-200 bg-white/80 backdrop-blur-sm flex gap-2">
            <textarea
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder={`Message ${selectedDoctor.name}…`}
              className="flex-1 border border-gray-300 rounded-xl px-3 py-2 resize-none focus:ring-2 focus:ring-primary focus:border-transparent bg-white text-sm"
              rows="1"
            />
            <button
              type="button"
              onClick={sendMessage}
              disabled={!newMessage.trim() || sending}
              className="bg-gradient-to-r from-primary to-secondary text-white p-2 rounded-xl hover:shadow-md transition disabled:opacity-50"
              aria-label="Send"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-gray-400 bg-gray-50">
          <div className="text-center">
            <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>Select a doctor from an approved clinic to message.</p>
          </div>
        </div>
      )}
    </div>
  );
}