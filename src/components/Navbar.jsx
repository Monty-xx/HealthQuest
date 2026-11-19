import { apiClient } from '../apiClient';
import NotificationBell from './NotificationBell';

export default function Navbar({ profile, onLogout }) {
  const handleLogout = async () => {
    await apiClient.logout();
    if (onLogout) onLogout();
  };

  return (
    <nav className="bg-gradient-to-r from-primary to-secondary text-white shadow-md sticky top-0 z-20 p-4">
      <div className="max-w-7xl mx-auto flex justify-between items-center">
        <span className="text-2xl font-bold">HealthQuest</span>
        <div className="flex items-center gap-4">
          <NotificationBell userId={profile.id} />
          <span>{profile.full_name} ({profile.role})</span>
          <button
            onClick={handleLogout}
            className="bg-white/20 px-3 py-1 rounded-full text-sm hover:bg-white/30 transition"
          >
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}