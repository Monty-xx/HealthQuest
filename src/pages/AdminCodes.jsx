import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

export default function AdminCodes({ profile, onRefresh }) {
  const [codes, setCodes] = useState({ patientCode: '', staffCode: '' })
  const [clinicId, setClinicId] = useState(null)

  useEffect(() => {
    fetchCodes()
  }, [])

  async function fetchCodes() {
    const { data: clinicData } = await supabase
      .from('staff_clinic_assignments')
      .select('clinic_id')
      .eq('profile_id', profile.id)
      .eq('role_in_clinic', 'admin')
      .limit(1)
    if (!clinicData?.length) return
    setClinicId(clinicData[0].clinic_id)
    const { data: clinic } = await supabase
      .from('clinics')
      .select('patient_invite_code, staff_invite_code')
      .eq('id', clinicData[0].clinic_id)
      .single()
    if (clinic) setCodes({ patientCode: clinic.patient_invite_code, staffCode: clinic.staff_invite_code })
  }

   async function regenerate(type) {
    const newCode = `HEALTH-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const update = type === 'patient'
      ? { patient_invite_code: newCode }
      : { staff_invite_code: newCode };

    const { error } = await supabase.from('clinics').update(update).eq('id', clinicId);
    if (error) { alert('Regenerate failed: ' + error.message); return; }

    await fetchCodes();
    if (onRefresh) onRefresh();   // refreshes the invite-code widget in admin sidebar
  }

  return (
    <div className="max-w-lg">
      <h2 className="text-2xl font-bold mb-6">Invite Codes</h2>
      <div className="bg-white rounded-xl shadow p-6 space-y-6">
        <div>
          <label className="block font-semibold mb-2">Patient Invite Code</label>
          <code className="block bg-gray-100 p-3 rounded font-mono mb-2">{codes.patientCode}</code>
          <button onClick={() => regenerate('patient')} className="btn-secondary text-sm">Regenerate Patient Code</button>
        </div>
        <div>
          <label className="block font-semibold mb-2">Staff Invite Code</label>
          <code className="block bg-gray-100 p-3 rounded font-mono mb-2">{codes.staffCode}</code>
          <button onClick={() => regenerate('staff')} className="btn-secondary text-sm">Regenerate Staff Code</button>
        </div>
      </div>
    </div>
  )
}