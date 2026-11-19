import { useState, useRef } from 'react';
import { User, Phone, Mail, Shield, Camera, Save, KeyRound } from 'lucide-react';
import { supabase } from '../supabaseClient';

export default function ProfileSettings({ profile, onLogout }) {
  const [fullName, setFullName] = useState(profile.full_name || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url || '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const fileInputRef = useRef(null);

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('Image must be under 5 MB');
      return;
    }

    setUploading(true);
    const ext = file.name.split('.').pop().toLowerCase();
    const filePath = `${profile.id}/avatar.${ext}`;

    // Upload (upsert so re-uploading replaces the old one)
    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, file, { upsert: true, cacheControl: '3600' });

    if (uploadError) {
      setUploading(false);
      alert('Upload failed: ' + uploadError.message);
      return;
    }

    // Get public URL with cache-buster so the new image loads immediately
    const { data: urlData } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath);
    const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

    // Save to profile row
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ avatar_url: publicUrl })
      .eq('id', profile.id);

    setUploading(false);

    if (updateError) {
      alert('Could not save avatar URL: ' + updateError.message);
      return;
    }

    setAvatarUrl(publicUrl);
    // Trigger page reload so all components pick up the new avatar
    setTimeout(() => window.location.reload(), 400);
  }

  async function handleSaveProfile() {
    if (!fullName.trim()) return alert('Full name is required');
    setSaving(true);

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
      })
      .eq('id', profile.id);

    setSaving(false);

    if (error) {
      alert('Save failed: ' + error.message);
      return;
    }

    alert('Profile updated');
    setTimeout(() => window.location.reload(), 400);
  }

  async function handleChangePassword() {
    if (newPassword.length < 8) {
      alert('Password must be at least 8 characters');
      return;
    }
    setPasswordSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordSaving(false);

    if (error) {
      alert('Password update failed: ' + error.message);
      return;
    }
    setNewPassword('');
    alert('Password changed successfully');
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">

      {/* AVATAR */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
        <h3 className="font-bold text-secondary mb-4 text-lg">Profile Picture</h3>
        <div className="flex items-center gap-5">
          <div className="relative">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={fullName}
                className="w-24 h-24 rounded-full object-cover border-4 border-slate-100 shadow"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-secondary to-primary flex items-center justify-center text-white font-bold text-3xl shadow">
                {(fullName || 'U').charAt(0)}
              </div>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="absolute bottom-0 right-0 bg-primary text-white p-2 rounded-full shadow-md hover:bg-blue-700 transition disabled:opacity-50"
              title="Upload new photo"
              aria-label="Upload new photo"
            >
              <Camera className="w-4 h-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleAvatarUpload}
              className="hidden"
            />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-800">
              {uploading ? 'Uploading…' : 'Click the camera to upload'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              JPG, PNG, WebP, or GIF · max 5 MB
            </p>
          </div>
        </div>
      </div>

      {/* PROFILE DETAILS */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-4">
        <h3 className="font-bold text-secondary text-lg">Profile Details</h3>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">
            <User className="w-3.5 h-3.5 inline mr-1" /> Full name
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-primary focus:border-transparent"
            placeholder="Your full name"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">
            <Mail className="w-3.5 h-3.5 inline mr-1" /> Email
          </label>
          <input
            type="email"
            value={profile.email || ''}
            disabled
            className="w-full border border-slate-200 rounded-lg p-2.5 bg-slate-50 text-slate-500 cursor-not-allowed"
          />
          <p className="text-xs text-slate-500 mt-1">
            Email is managed by your login. Contact admin to change.
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">
            <Phone className="w-3.5 h-3.5 inline mr-1" /> Phone number
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-primary focus:border-transparent"
            placeholder="+1-473-555-0100"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            onClick={handleSaveProfile}
            disabled={saving}
            className="bg-primary text-white px-5 py-2.5 rounded-lg font-medium hover:bg-blue-700 transition flex items-center gap-2 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* PASSWORD */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-4">
        <h3 className="font-bold text-secondary text-lg flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-slate-400" /> Change Password
        </h3>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">
            New password
          </label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-primary focus:border-transparent"
          />
        </div>

        <div className="flex justify-end">
          <button
            onClick={handleChangePassword}
            disabled={passwordSaving || !newPassword}
            className="bg-slate-800 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-slate-900 transition disabled:opacity-50"
          >
            {passwordSaving ? 'Updating…' : 'Update Password'}
          </button>
        </div>
      </div>

      {/* LOGOUT */}
      <div className="bg-red-50 border border-red-200 rounded-xl p-5 flex items-center justify-between">
        <div>
          <p className="font-semibold text-red-800">Sign out of your account</p>
          <p className="text-xs text-red-600 mt-0.5">You will need to log back in to access the platform</p>
        </div>
        <button
          onClick={() => { if (window.confirm('Log out?')) onLogout(); }}
          className="bg-red-500 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-600 transition"
        >
          Log Out
        </button>
      </div>

    </div>
  );
}