import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar, Clock, User, MapPin, CheckCircle, ChevronRight, Building2, X,
} from 'lucide-react';
import { supabase } from '../supabaseClient';

const TIME_SLOTS = ['09:00','09:30','10:00','10:30','11:00','11:30','12:00','13:00','13:30','14:00','14:30','15:00','15:30','16:00','16:30','17:00'];

export default function BookAppointment({ profile, onBookingComplete }) {
  const [clinics, setClinics] = useState([]);
  const [selectedClinic, setSelectedClinic] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [reason, setReason] = useState('');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [isBooking, setIsBooking] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [loadingClinics, setLoadingClinics] = useState(true);

  // 1. Load clinics
  useEffect(() => {
    supabase.from('clinics').select('id, name, address').order('name').then(({ data, error }) => {
      if (error) console.error(error);
      setClinics(data || []);
      setLoadingClinics(false);
    });
  }, []);

  // 2. Load doctors for selected clinic
  useEffect(() => {
    if (!selectedClinic) { setDoctors([]); return; }
    supabase
      .from('staff_clinic_assignments')
      .select('profile_id, profiles:profile_id(full_name)')
      .eq('clinic_id', selectedClinic.id)
      .eq('role_in_clinic', 'doctor')
      .then(({ data, error }) => {
        if (error) console.error(error);
        setDoctors((data || []).map(d => ({
          id: d.profile_id,
          full_name: d.profiles?.full_name || 'Doctor',
        })));
      });
  }, [selectedClinic]);

  // 3. Load available slots for selected doctor + date
  useEffect(() => {
    if (!selectedDoctor || !selectedDate) { setAvailableSlots([]); return; }
    const dayStart = `${selectedDate}T00:00:00`;
    const dayEnd = `${selectedDate}T23:59:59`;
    supabase
      .from('appointments')
      .select('appointment_time, status')
      .eq('doctor_id', selectedDoctor.id)
      .gte('appointment_time', dayStart)
      .lte('appointment_time', dayEnd)
      .then(({ data, error }) => {
        if (error) console.error(error);
        const taken = new Set(
          (data || [])
            .filter(a => a.status !== 'cancelled')
            .map(a => {
              const d = new Date(a.appointment_time);
              return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
            })
        );
        setAvailableSlots(TIME_SLOTS.map(t => ({ time: t, available: !taken.has(t) })));
      });
  }, [selectedDoctor, selectedDate]);

  const handleClinicSelect = (c) => {
    setSelectedClinic(c); setSelectedDoctor(null); setSelectedDate(''); setSelectedTime(''); setAvailableSlots([]);
  };
  const handleDoctorSelect = (d) => {
    setSelectedDoctor(d); setSelectedDate(''); setSelectedTime(''); setAvailableSlots([]);
  };

  const handleBook = async () => {
    if (!selectedClinic || !selectedDoctor || !selectedDate || !selectedTime) return;
    setIsBooking(true);
    const { error } = await supabase.from('appointments').insert({
      clinic_id: selectedClinic.id,
      doctor_id: selectedDoctor.id,
      patient_id: profile.id,
      appointment_time: `${selectedDate}T${selectedTime}:00`,
      reason: reason || null,
      status: 'scheduled',
    });
    setIsBooking(false);
    if (error) { alert('Booking failed: ' + error.message); return; }
    setShowModal(true);
    if (onBookingComplete) onBookingComplete();
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedClinic(null); setSelectedDoctor(null); setSelectedDate('');
    setSelectedTime(''); setReason(''); setAvailableSlots([]);
  };

  if (loadingClinics) return <div className="text-center py-8 text-gray-500">Loading clinics…</div>;
  if (clinics.length === 0) return <div className="text-center py-8 text-gray-500">No clinics available.</div>;

  return (
    <div className="space-y-6">
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 p-6 text-center"
            >
              <div className="flex justify-end">
                <button onClick={closeModal} className="text-gray-400 hover:text-gray-600" aria-label="Close"><X className="w-5 h-5" /></button>
              </div>
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <CheckCircle className="w-8 h-8 text-green-600" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-secondary mb-2">Appointment Booked!</h3>
              <p className="text-gray-600 mb-4">
                Your appointment with {selectedDoctor?.full_name} on {selectedDate ? new Date(selectedDate).toLocaleDateString() : ''} at {selectedTime} has been confirmed.
              </p>
              <button onClick={closeModal} className="bg-primary text-white px-6 py-2 rounded-full font-semibold hover:bg-blue-700 transition">OK</button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Step 1: Clinic */}
      <div>
        <h2 className="text-xl font-semibold text-secondary mb-4 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-primary" /> 1. Choose a clinic
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          {clinics.map(clinic => (
            <motion.div
              key={clinic.id} whileHover={{ y: -2 }} onClick={() => handleClinicSelect(clinic)}
              className={`cursor-pointer rounded-xl p-4 transition-all ${
                selectedClinic?.id === clinic.id ? 'bg-primary/10 border-2 border-primary shadow-md' : 'bg-white/80 border border-gray-200 hover:shadow-md'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white">
                  <Building2 className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start">
                    <h3 className="font-bold text-secondary">{clinic.name}</h3>
                    {selectedClinic?.id === clinic.id && <CheckCircle className="w-5 h-5 text-primary" />}
                  </div>
                  {clinic.address && (
                    <p className="text-sm text-gray-500 flex items-center gap-1 mt-1"><MapPin className="w-3 h-3" /> {clinic.address}</p>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Step 2: Doctor */}
      {selectedClinic && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border-t border-gray-200 pt-6">
          <h2 className="text-xl font-semibold text-secondary mb-4 flex items-center gap-2">
            <User className="w-5 h-5 text-primary" /> 2. Choose a doctor
          </h2>
          {doctors.length === 0 ? (
            <p className="text-gray-500 text-sm">No doctors assigned to this clinic yet.</p>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {doctors.map(doctor => (
                <motion.div
                  key={doctor.id} whileHover={{ y: -2 }} onClick={() => handleDoctorSelect(doctor)}
                  className={`cursor-pointer rounded-xl p-4 transition-all ${
                    selectedDoctor?.id === doctor.id ? 'bg-primary/10 border-2 border-primary shadow-md' : 'bg-white/80 border border-gray-200 hover:shadow-md'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white">
                      <User className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <h3 className="font-bold text-secondary">{doctor.full_name}</h3>
                        {selectedDoctor?.id === doctor.id && <CheckCircle className="w-5 h-5 text-primary" />}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* Step 3: Date */}
      {selectedDoctor && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border-t border-gray-200 pt-6">
          <h2 className="text-xl font-semibold text-secondary mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" /> 3. Pick a date
          </h2>
          <input
            type="date" value={selectedDate}
            onChange={(e) => { setSelectedDate(e.target.value); setSelectedTime(''); }}
            className="px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary"
            min={new Date().toISOString().split('T')[0]}
          />
        </motion.div>
      )}

      {/* Step 4: Time slots */}
      {selectedDate && availableSlots.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border-t border-gray-200 pt-6">
          <h2 className="text-xl font-semibold text-secondary mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" /> 4. Choose a time
          </h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {availableSlots.map(slot => (
              <button
                key={slot.time} disabled={!slot.available} onClick={() => setSelectedTime(slot.time)}
                className={`py-2 rounded-xl font-medium text-sm transition ${
                  selectedTime === slot.time ? 'bg-primary text-white shadow-md'
                  : slot.available ? 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
              >
                {slot.time}
              </button>
            ))}
          </div>
        </motion.div>
      )}

      {/* Step 5: Confirm */}
      {selectedTime && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border-t border-gray-200 pt-6">
          <h2 className="text-xl font-semibold text-secondary mb-4 flex items-center gap-2">
            <User className="w-5 h-5 text-primary" /> 5. Reason (optional)
          </h2>
          <textarea
            value={reason} onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Annual checkup, follow-up…"
            className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary focus:border-transparent"
            rows="3"
          />
          <div className="flex justify-end gap-3 mt-4">
            <button
              onClick={() => {
                setSelectedClinic(null); setSelectedDoctor(null); setSelectedDate('');
                setSelectedTime(''); setReason(''); setAvailableSlots([]);
              }}
              className="px-5 py-2 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50 transition"
            >
              Start Over
            </button>
            <button
              onClick={handleBook} disabled={isBooking}
              className="bg-gradient-to-r from-primary to-secondary text-white px-6 py-2 rounded-xl font-semibold shadow-md transition hover:shadow-lg disabled:opacity-50"
            >
              {isBooking ? 'Booking…' : 'Confirm Appointment'}
              {!isBooking && <ChevronRight className="w-4 h-4 inline ml-1" />}
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}