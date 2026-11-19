import { useState, useRef, useEffect } from "react";
import {
  MessageSquare, Send, CheckCheck, Check, Search, Shield,
  AlertCircle,
} from "lucide-react";
import { supabase } from "../supabaseClient";

export default function DoctorMessaging({ profile }) {
  const [conversations, setConversations] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [clinicId, setClinicId] = useState(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [initialized, setInitialized] = useState(false);

  const messagesContainerRef = useRef(null);

  // ---- 1. Find doctor's clinic ----
  useEffect(() => {
    supabase
      .from("staff_clinic_assignments")
      .select("clinic_id")
      .eq("profile_id", profile.id)
      .eq("role_in_clinic", "doctor")
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setClinicId(data.clinic_id);
        setInitialized(true);
      });
  }, [profile.id]);

  // ---- 2. Load approved patients + message summaries ----
  useEffect(() => {
    if (!clinicId) return;
    async function load() {
      const { data: patients } = await supabase
        .from("patient_clinic_assignments")
        .select("patient_id, profiles:patient_id(full_name)")
        .eq("clinic_id", clinicId)
        .eq("is_approved_for_messaging", true);

      const list = (patients || []).map((p) => ({
        id: p.patient_id,
        name: p.profiles?.full_name || "Patient",
      }));

      const { data: msgs } = await supabase
        .from("messages")
        .select("id, sender_id, receiver_id, content, is_read, sent_at")
        .or(`sender_id.eq.${profile.id},receiver_id.eq.${profile.id}`)
        .order("sent_at", { ascending: true });

      const map = new Map();
      list.forEach((p) =>
        map.set(p.id, { ...p, lastMessage: null, lastTime: null, unread: 0 })
      );

      (msgs || []).forEach((m) => {
        const otherId =
          m.sender_id === profile.id ? m.receiver_id : m.sender_id;
        if (!map.has(otherId)) return;
        const conv = map.get(otherId);
        conv.lastMessage = m.content;
        conv.lastTime = m.sent_at;
        if (m.receiver_id === profile.id && !m.is_read) conv.unread++;
      });

      setConversations(Array.from(map.values()));
      if (!selectedPatientId && list.length > 0) {
        setSelectedPatientId(list[0].id);
      }
    }
    load();
  }, [clinicId, profile.id, selectedPatientId]);

  // ---- 3. Load current thread ----
  useEffect(() => {
    if (!selectedPatientId) return;
    async function load() {
      setLoadingThread(true);
      const { data } = await supabase
        .from("messages")
        .select("id, sender_id, receiver_id, content, is_read, sent_at")
        .or(
          `and(sender_id.eq.${profile.id},receiver_id.eq.${selectedPatientId}),` +
            `and(sender_id.eq.${selectedPatientId},receiver_id.eq.${profile.id})`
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
  }, [selectedPatientId, profile.id]);

  // ---- 4. Realtime subscription ----
  useEffect(() => {
    if (!selectedPatientId || !profile?.id) return;

    const channel = supabase
      .channel(`dmessages:${profile.id}:${selectedPatientId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        async (payload) => {
          const msg = payload.new;
          const involvesUs =
            (msg.sender_id === profile.id &&
              msg.receiver_id === selectedPatientId) ||
            (msg.sender_id === selectedPatientId &&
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

            setConversations((prev) =>
              prev.map((c) =>
                c.id === msg.sender_id
                  ? {
                      ...c,
                      lastMessage: msg.content,
                      lastTime: msg.sent_at,
                      unread: 0,
                    }
                  : c
              )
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
              msg.receiver_id === selectedPatientId) ||
            (msg.sender_id === selectedPatientId &&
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
  }, [selectedPatientId, profile.id]);

  // ---- 5. Auto-scroll within chat container only ----
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages]);

  // ---- 6. Send ----
  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedPatientId || !clinicId) return;
    setSending(true);
    const content = newMessage.trim();
    setNewMessage("");

    const { data, error } = await supabase
      .from("messages")
      .insert({
        clinic_id: clinicId,
        sender_id: profile.id,
        receiver_id: selectedPatientId,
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

    setConversations((prev) =>
      prev.map((c) =>
        c.id === selectedPatientId
          ? { ...c, lastMessage: content, lastTime: data.sent_at }
          : c
      )
    );
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!initialized)
    return <div className="text-center py-8 text-gray-500">Loading…</div>;
  if (!clinicId)
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-6 text-center">
        <AlertCircle className="w-10 h-10 text-yellow-500 mx-auto mb-2" />
        <p className="text-sm text-gray-700">
          You are not assigned to a clinic yet.
        </p>
      </div>
    );

  const filtered = conversations.filter((c) =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const selectedPatient = conversations.find(
    (c) => c.id === selectedPatientId
  );

  return (
    <div className="flex h-[600px] bg-gray-100 rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
      {/* SIDEBAR */}
      <div className="w-72 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-3 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2 mb-2">
            <MessageSquare className="w-4 h-4 text-primary" />
            <h2 className="font-semibold text-secondary text-sm">
              Patient Messages
            </h2>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search patients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-2 py-1.5 border border-gray-200 rounded-lg text-xs bg-white focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="text-xs text-gray-500 p-4 text-center">
              No approved patients yet.
            </p>
          ) : (
            filtered.map((conv) => (
              <button
                key={conv.id}
                onClick={() => setSelectedPatientId(conv.id)}
                className={`w-full text-left p-3 transition-all border-b border-gray-100 ${
                  selectedPatientId === conv.id
                    ? "bg-primary/10 border-l-4 border-l-primary"
                    : "hover:bg-gray-50"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-secondary to-primary flex items-center justify-center text-white text-sm font-bold shrink-0">
                    {conv.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline gap-1">
                      <p className="font-semibold text-secondary text-sm truncate">
                        {conv.name}
                      </p>
                      {conv.lastTime && (
                        <span className="text-[10px] text-gray-400 whitespace-nowrap shrink-0">
                          {new Date(conv.lastTime).toLocaleDateString([], {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 truncate">
                      {conv.lastMessage || "No messages yet"}
                    </p>
                    {conv.unread > 0 && (
                      <span className="inline-block mt-1 bg-primary text-white text-[10px] rounded-full px-1.5 py-0.5">
                        {conv.unread}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* CHAT AREA */}
      {selectedPatient ? (
        <div className="flex-1 flex flex-col bg-gradient-to-br from-gray-50 to-gray-100">
          <div className="p-3 border-b border-gray-200 bg-white/80 backdrop-blur-sm flex justify-between items-center">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-secondary to-primary flex items-center justify-center text-white text-sm font-bold">
                {selectedPatient.name.charAt(0)}
              </div>
              <div>
                <p className="font-semibold text-secondary text-sm">
                  {selectedPatient.name}
                </p>
                <p className="text-xs text-gray-500">Patient</p>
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
                No messages yet.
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
              placeholder={`Reply to ${selectedPatient.name}…`}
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
            <p>Select a patient to start messaging.</p>
          </div>
        </div>
      )}
    </div>
  );
}