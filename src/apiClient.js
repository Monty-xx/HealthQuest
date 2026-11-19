
const API_URL = import.meta.env.VITE_API_URL || '/healthquest/api';
const API_BASE = 'http://localhost/healthquest/api';

export const apiClient = {
  async signup(email, password, full_name, role) {
    const res = await fetch(`${API_BASE}/signup.php`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, full_name, role }),
    });
    return res.json();
  },

  async login(email, password) {
  const res = await fetch(`${API_URL}/login.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  // Normalize: whatever shape PHP returns, produce { success, user }
  return {
    success: data.success,
    user: data.user || data.profile || data.data?.user || data.data || null,
  };
},

  async logout() {
    const res = await fetch(`${API_BASE}/logout.php`, {
      method: 'POST',
      credentials: 'include',
    });
    return res.json();
  },

  async getUser() {
    const res = await fetch(`${API_BASE}/get_user.php`, {
      credentials: 'include',
    });
    return res.json();
  },
  async getAppointments(filter = 'upcoming') {
  try {
    const res = await fetch(`${API_BASE}/get_appointments.php?filter=${filter}`, {
      credentials: 'include',
    });
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('getAppointments error:', error);
    return [];
  }
},
  async cancelAppointment(appointmentId) {
    const res = await fetch(`${API_BASE}/cancel_appointment.php`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appointment_id: appointmentId }),
    });
    return res.json();
  },

  async getClinics() {
    const res = await fetch(`${API_BASE}/get_clinics.php`, {
      credentials: 'include',
    });
    return res.json();
  },

  async getAvailableSlots(doctorId, date) {
    const res = await fetch(`${API_BASE}/get_available_slots.php?doctor_id=${doctorId}&date=${date}`, {
      credentials: 'include',
    });
    return res.json();
  },

  async bookAppointment(doctorId, clinicId, date, time, reason) {
    const res = await fetch(`${API_BASE}/book_appointment.php`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ doctor_id: doctorId, clinic_id: clinicId, date, time, reason }),
    });
    return res.json();
  },

  async getConsents() {
    const res = await fetch(`${API_BASE}/get_consents.php`, {
      credentials: 'include',
    });
    return res.json();
  },

  async grantConsent(clinicId, canView, canDownload) {
    const res = await fetch(`${API_BASE}/grant_consent.php`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clinic_id: clinicId, can_view: canView, can_download: canDownload }),
    });
    return res.json();
  },

  async revokeConsent(consentId) {
    const res = await fetch(`${API_BASE}/revoke_consent.php`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ consent_id: consentId }),
    });
    return res.json();
  },

  async getConversations() {
    const res = await fetch(`${API_BASE}/get_messages.php`, {
      credentials: 'include',
    });
    return res.json();
  },

  async getMessagesWithDoctor(doctorId) {
    const res = await fetch(`${API_BASE}/get_messages.php?doctor_id=${doctorId}`, {
      credentials: 'include',
    });
    return res.json();
  },

  async sendMessage(receiverId, clinicId, content) {
    const res = await fetch(`${API_BASE}/send_message.php`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ receiver_id: receiverId, clinic_id: clinicId, content }),
    });
    return res.json();
  },

  async getEHR() {
    const res = await fetch(`${API_BASE}/get_ehr.php`, {
      credentials: 'include',
    });
    return res.json();
  },

  async getNotifications(unreadOnly = false) {
    const res = await fetch(`${API_BASE}/get_notifications.php?unread=${unreadOnly}`, {
      credentials: 'include',
    });
    return res.json();
  },
};