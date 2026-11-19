import { motion } from 'framer-motion';
import { LogOut } from 'lucide-react';

export default function DashboardShell({
  profile,
  onLogout,
  title,
  subtitle,
  tabs,
  activeTab,
  setActiveTab,
  children,
}) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50">
      {/* Top bar */}
      <header className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <img src="/Logo_Fill.png" alt="HealthQuest" className="h-9 w-auto" />
            <span className="font-bold text-secondary hidden sm:block">HealthQuest</span>
            <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-semibold capitalize">
              {profile.role}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold text-sm shadow">
              {profile.full_name?.charAt(0) || 'U'}
            </div>
            <span className="text-sm font-medium text-secondary hidden md:block">
              {profile.full_name}
            </span>
            <button
              onClick={onLogout}
              className="text-gray-400 hover:text-red-500 transition p-2"
              aria-label="Logout"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {title && (
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-secondary">{title}</h1>
            {subtitle && <p className="text-gray-500 text-sm mt-1">{subtitle}</p>}
          </div>
        )}

        {/* Pill tabs */}
        <div className="bg-white/70 backdrop-blur-sm rounded-2xl p-1 shadow-sm border border-primary/10 mb-6 inline-flex flex-wrap gap-1">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium text-sm transition-all ${
                activeTab === tab.id
                  ? 'bg-secondary text-white shadow-md'
                  : 'text-gray-600 hover:bg-white/60'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-md p-6 border border-primary/10"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}