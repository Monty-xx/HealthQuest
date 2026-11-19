import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { Plus, Trash2, X } from 'lucide-react';
import { logAction } from "../lib/auditLog";

export default function CreateEMR({ profile }) {
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState('');
  const [title, setTitle] = useState('');
  const [diagnosis, setDiagnosis] = useState([]); // array of strings
  const [diagInput, setDiagInput] = useState('');
  const [meds, setMeds] = useState([{ name: '', dosage: '' }]);
  const [notes, setNotes] = useState('');
  const [clinicId, setClinicId] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { fetchClinicAndPatients(); }, []);

  async function fetchClinicAndPatients() {
    const { data: clinicData, error: clinicError } = await supabase
      .from('staff_clinic_assignments')
      .select('clinic_id')
      .eq('profile_id', profile.id)
      .limit(1);
    if (clinicError) return console.error(clinicError);
    if (!clinicData?.length) return alert('You are not assigned to any clinic.');

    setClinicId(clinicData[0].clinic_id);

    const { data: appointments, error: appError } = await supabase
      .from('appointments')
      .select('patient_id, patient:profiles!patient_id(full_name)')
      .eq('doctor_id', profile.id)
      .order('appointment_time', { ascending: false });
    if (appError) return console.error(appError);

    const uniqueMap = new Map();
    appointments?.forEach(app => {
      if (!uniqueMap.has(app.patient_id) && app.patient) {
        uniqueMap.set(app.patient_id, app.patient.full_name);
      }
    });
    setPatients(Array.from(uniqueMap.entries()).map(([id, name]) => ({ id, name })));
  }

  const addDiagnosis = () => {
    const d = diagInput.trim();
    if (d && !diagnosis.includes(d)) setDiagnosis([...diagnosis, d]);
    setDiagInput('');
  };
  const removeDiagnosis = (d) => setDiagnosis(diagnosis.filter(x => x !== d));

  const addMed = () => setMeds([...meds, { name: '', dosage: '' }]);
  const updateMed = (i, field, val) => {
    const copy = [...meds]; copy[i][field] = val; setMeds(copy);
  };
  const removeMed = (i) => setMeds(meds.filter((_, idx) => idx !== i));

  async function saveEMR() {
    if (!clinicId) return alert('Clinic missing.');
    if (!title.trim()) return alert('Title is required.');
    if (!selectedPatient) return alert('Select a patient.');

    const medsArray = meds.filter(m => m.name.trim() && m.dosage.trim());

    setSaving(true);
    const { error } = await supabase.from('electronic_medical_records').insert({
      clinic_id: clinicId,
      patient_id: selectedPatient,
      author_doctor_id: profile.id,
      title,
      record_type: 'progress_note',
      content: { notes: notes || '' },
      diagnosis,
      medications: medsArray,
      visit_date: new Date().toISOString().split('T')[0],
      change_reason: 'Initial record',
      change_type: 'initial',
      created_by: profile.id,
      updated_by: profile.id,
    });
    setSaving(false);

    if (error) {
  console.error('Supabase insert error:', error);
  alert('Failed to save EMR: ' + error.message);
} else {
  await logAction({
    profile,
    clinicId,
    action: 'create_emr',
    entityType: 'emr',
    entityId: title,
    patientId: selectedPatient,
    metadata: { title, diagnosis_count: diagnosis.length },
  });
  alert('EMR saved successfully');
  setTitle('');
  setDiagnosis([]);
  setMeds([{ name: '', dosage: '' }]);
  setNotes('');
  setSelectedPatient('');
}
  }

  return (
    <div className="max-w-2xl">
      <h2 className="text-2xl font-bold mb-6">Create New EMR</h2>
      <div className="bg-white rounded-xl shadow p-6 space-y-4">
        <div>
          <label className="block font-semibold mb-2">Patient</label>
          <select
            value={selectedPatient}
            onChange={(e) => setSelectedPatient(e.target.value)}
            className="w-full border p-2 rounded-lg"
          >
            <option value="">Select patient</option>
            {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        <div>
          <label className="block font-semibold mb-2">Visit title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Annual checkup – follow-up"
            className="w-full border p-2 rounded-lg"
          />
        </div>

        {/* Diagnosis as tags */}
        <div>
          <label className="block font-semibold mb-2">Diagnoses</label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={diagInput}
              onChange={(e) => setDiagInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addDiagnosis())}
              placeholder="Type a diagnosis and press Enter"
              className="flex-1 border p-2 rounded-lg"
            />
            <button type="button" onClick={addDiagnosis} className="bg-primary text-white px-3 rounded-lg">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {diagnosis.map(d => (
              <span key={d} className="inline-flex items-center gap-1 bg-red-50 text-red-700 px-2 py-1 rounded-full text-sm">
                {d}
                <button onClick={() => removeDiagnosis(d)} aria-label={`Remove ${d}`}>
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Medications as dynamic list */}
        <div>
          <label className="block font-semibold mb-2">Medications</label>
          <div className="space-y-2">
            {meds.map((m, i) => (
              <div key={i} className="flex gap-2">
                <input
                  placeholder="Medication name"
                  value={m.name}
                  onChange={(e) => updateMed(i, 'name', e.target.value)}
                  className="flex-1 border p-2 rounded-lg"
                />
                <input
                  placeholder="Dosage (e.g., 10mg daily)"
                  value={m.dosage}
                  onChange={(e) => updateMed(i, 'dosage', e.target.value)}
                  className="flex-1 border p-2 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => removeMed(i)}
                  disabled={meds.length === 1}
                  aria-label="Remove medication"
                  className="text-red-500 hover:text-red-700 px-2 disabled:opacity-30"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={addMed}
            className="mt-2 text-primary text-sm font-medium flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> Add another medication
          </button>
        </div>

        <div>
          <label className="block font-semibold mb-2">Clinical notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows="4"
            className="w-full border p-2 rounded-lg"
            placeholder="Observations, plan, follow-up instructions…"
          />
        </div>

        <button
          onClick={saveEMR}
          disabled={saving}
          className="btn-primary w-full disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save EMR'}
        </button>
      </div>
    </div>
  );
}