import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { supabase } from './supabaseClient';
import Homepage from './pages/Homepage';
import Login from './pages/Login';
import PatientDashboard from './pages/PatientDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import AdminDashboard from './pages/AdminDashboard';
import LoadingSpinner from './components/LoadingSpinner';
import SessionTimeout from './components/SessionTimeout';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(authUser) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .single();
    if (error) {
      console.error('Profile load failed:', error);
      setUser(null);
    } else {
      setUser({ ...authUser, ...data });
    }
    setLoading(false);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) loadProfile(session.user);
      else setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) loadProfile(session.user);
      else setUser(null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      console.error('Login failed:', error.message);
      return false;
    }
    return true;
  };

  const handleSignup = async (email, password, fullName, role, inviteCode) => {
  // 1. Validate invite code via SECURITY DEFINER function (works for anon users)
  const { data: clinicIdResult, error: codeError } = await supabase
    .rpc('validate_invite_code', {
      p_code: inviteCode.trim(),
      p_role: role,
    });

  if (codeError) {
    console.error('Invite code check error:', codeError);
    alert('Could not verify invite code: ' + codeError.message);
    return false;
  }

  if (!clinicIdResult) {
    alert(`Invalid ${role === 'patient' ? 'patient' : 'staff'} invite code. Try: ${role === 'patient' ? 'CLINIC-A-PATIENT' : 'CLINIC-A-STAFF'}`);
    return false;
  }

  const clinicId = clinicIdResult;

  // 2. Create auth user
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, role } },
  });

  if (error) {
    console.error('Signup failed:', error.message);
    return false;
  }

  const userId = data.user?.id;
  if (!userId) {
    console.error('No user id returned');
    return false;
  }

  // 3. Link to clinic
  if (role === 'patient') {
    await supabase.from('patient_clinic_assignments').insert({
      patient_id: userId,
      clinic_id: clinicId,
      is_approved_for_messaging: false,
    });
  } else {
    await supabase.from('staff_clinic_assignments').insert({
      profile_id: userId,
      clinic_id: clinicId,
      role_in_clinic: role,
    });
  }

  return true;
};

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    window.location.href = '/login';
  };

  if (loading) return <LoadingSpinner />;

  const role = String(user?.role || '').toLowerCase();

  return (
  <BrowserRouter>
    {user && <SessionTimeout onTimeout={handleLogout} />}
    <Routes>
        <Route path="/" element={<Homepage />} />
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Login onLogin={handleLogin} onSignup={handleSignup} />
            )
          }
        />
        <Route
          path="/dashboard"
          element={
            !user ? (
              <Navigate to="/login" replace />
            ) : role === 'patient' ? (
              <PatientDashboard profile={user} onLogout={handleLogout} />
            ) : role === 'doctor' ? (
              <DoctorDashboard profile={user} onLogout={handleLogout} />
            ) : role === 'admin' ? (
              <AdminDashboard profile={user} onLogout={handleLogout} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;