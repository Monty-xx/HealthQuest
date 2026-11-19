import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../supabaseClient';
import {
  ChevronLeft, ChevronRight, CheckCircle, Calendar as CalIcon, List,
} from 'lucide-react';

const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_STYLES = {
  scheduled: 'bg-slate-50 border-l-2 border-slate-400 text-slate-700',
  confirmed: 'bg-emerald-50 border-l-2 border-emerald-500 text-emerald-800',
  completed: 'bg-blue-50 border-l-2 border-blue-400 text-blue-800',
  cancelled: 'bg-red-50 border-l-2 border-red-400 text-red-700 line-through opacity-70',
  no_show: 'bg-orange-50 border-l-2 border-orange-400 text-orange-800',
};

function getSunday(d) {
  const date = new Date(d);
  const day = date.getDay();
  const sunday = new Date(date);
  sunday.setDate(date.getDate() - day);
  sunday.setHours(0, 0, 0, 0);
  return sunday;
}

function formatKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isToday(d) {
  return formatKey(d) === formatKey(new Date());
}

export default function DoctorSchedule({ profile, onRefresh }) {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('grid');
  const [weekStart, setWeekStart] = useState(() => getSunday(new Date()));

  useEffect(() => { loadWeek(); }, [weekStart, profile.id]);

  async function loadWeek() {
    setLoading(true);
    const start = new Date(weekStart);
    const end = new Date(weekStart);
    end.setDate(end.getDate() + 7);

    const { data, error } = await supabase
      .from('appointments')
      .select(`
        id, appointment_time, status, reason,
        patient:profiles!appointments_patient_id_fkey(full_name),
        clinic:clinics(name)
      `)
      .eq('doctor_id', profile.id)
      .gte('appointment_time', start.toISOString())
      .lt('appointment_time', end.toISOString())
      .order('appointment_time', { ascending: true });

    if (error) console.error(error);
    setAppointments(data || []);
    setLoading(false);
  }

  async function markCompleted(id) {
    const { error } = await supabase.from('appointments').update({ status: 'completed' }).eq('id', id);
    if (error) { alert('Failed: ' + error.message); return; }
    await loadWeek();
    if (onRefresh) onRefresh();
  }

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      return d;
    });
  }, [weekStart]);

  const apptsByDayHour = useMemo(() => {
    const map = {};
    appointments.forEach(a => {
      const d = new Date(a.appointment_time);
      const key = `${formatKey(d)}|${String(d.getHours()).padStart(2, '0')}`;
      (map[key] ||= []).push(a);
    });
    return map;
  }, [appointments]);

  const prevWeek = () => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() - 7);
    setWeekStart(d);
  };
  const nextWeek = () => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + 7);
    setWeekStart(d);
  };
  const goToday = () => setWeekStart(getSunday(new Date()));

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5">
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={prevWeek} aria-label="Previous week" className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50">
            <ChevronLeft className="w-4 h-4 text-slate-600" />
          </button>
          <button onClick={goToday} className="px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-sm text-slate-700 font-medium">
            Today
          </button>
          <button onClick={nextWeek} aria-label="Next week" className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50">
            <ChevronRight className="w-4 h-4 text-slate-600" />
          </button>
          <h2 className="ml-2 text-base sm:text-lg font-semibold text-slate-900">
            {weekStart.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}
            {' – '}
            {weekDays[6].toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
          </h2>
        </div>
        <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
          <button
            onClick={() => setView('grid')}
            className={`px-3 py-1 text-xs rounded-md transition flex items-center gap-1 ${
              view === 'grid' ? 'bg-white shadow-sm text-slate-900 font-semibold' : 'text-slate-600'
            }`}
          >
            <CalIcon className="w-3 h-3" /> Grid
          </button>
          <button
            onClick={() => setView('list')}
            className={`px-3 py-1 text-xs rounded-md transition flex items-center gap-1 ${
              view === 'list' ? 'bg-white shadow-sm text-slate-900 font-semibold' : 'text-slate-600'
            }`}
          >
            <List className="w-3 h-3" /> List
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-slate-500">
          Loading schedule…
        </div>
      ) : view === 'grid' ? (
        <GridView weekDays={weekDays} apptsByDayHour={apptsByDayHour} />
      ) : (
        <ListView appointments={appointments} onMarkCompleted={markCompleted} />
      )}
    </div>
  );
}

function GridView({ weekDays, apptsByDayHour }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <div className="min-w-[720px]">
          <div className="grid grid-cols-8 border-b border-slate-200 bg-slate-50">
            <div className="p-2 text-[10px] uppercase tracking-wider text-slate-400 border-r border-slate-200">
              Time
            </div>
            {weekDays.map((d, i) => {
              const today = isToday(d);
              return (
                <div
                  key={i}
                  className={`p-2 text-center border-r border-slate-200 last:border-r-0 ${today ? 'bg-white' : ''}`}
                >
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    {DAYS_SHORT[i]}
                  </div>
                  <div className={`text-lg font-semibold ${today ? 'text-secondary' : 'text-slate-700'}`}>
                    {d.getDate()}
                  </div>
                </div>
              );
            })}
          </div>

          {HOURS.map(hour => (
            <div key={hour} className="grid grid-cols-8 border-b border-slate-100 last:border-b-0">
              <div className="p-2 text-[10px] text-slate-400 border-r border-slate-100 text-right bg-slate-50/70">
                {String(hour).padStart(2, '0')}:00
              </div>
              {weekDays.map((d, i) => {
                const key = `${formatKey(d)}|${String(hour).padStart(2, '0')}`;
                const cellAppts = apptsByDayHour[key] || [];
                return (
                  <div key={i} className="border-r border-slate-100 last:border-r-0 min-h-[56px] p-1 space-y-1">
                    {cellAppts.map(a => {
                      const style = STATUS_STYLES[a.status] || STATUS_STYLES.scheduled;
                      const time = new Date(a.appointment_time).toLocaleTimeString([], {
                        hour: '2-digit', minute: '2-digit',
                      });
                      const name = a.patient?.full_name || 'Patient';
                      return (
                        <div
                          key={a.id}
                          title={`${name} — ${a.reason || 'No reason'} (${a.status.replace('_', ' ')})`}
                          className={`text-[11px] rounded px-1.5 py-1 cursor-default ${style}`}
                        >
                          <div className="font-semibold truncate leading-tight">{name}</div>
                          <div className="opacity-75 truncate leading-tight">{time}</div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600">
        <Legend swatch="bg-slate-400" label="Scheduled" />
        <Legend swatch="bg-emerald-500" label="Confirmed" />
        <Legend swatch="bg-blue-400" label="Completed" />
        <Legend swatch="bg-red-400" label="Cancelled" />
        <Legend swatch="bg-orange-400" label="No Show" />
      </div>
    </div>
  );
}

function Legend({ swatch, label }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-sm ${swatch}`} /> {label}
    </span>
  );
}

function ListView({ appointments, onMarkCompleted }) {
  if (appointments.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-slate-500">
        <CalIcon className="w-10 h-10 mx-auto text-slate-300 mb-2" />
        <p className="font-medium text-slate-700">No appointments this week</p>
        <p className="text-sm mt-1">Use the arrows above to browse other weeks.</p>
      </div>
    );
  }
  return (
    <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
      {appointments.map(a => {
        const d = new Date(a.appointment_time);
        const statusStyle = STATUS_STYLES[a.status] || STATUS_STYLES.scheduled;
        return (
          <div key={a.id} className="flex items-center justify-between gap-3 p-3 hover:bg-slate-50">
            <div className="flex items-center gap-3 min-w-0">
              <div className="text-center px-2.5 py-1 bg-slate-100 rounded-md shrink-0 w-16">
                <div className="text-[10px] uppercase text-slate-500">
                  {d.toLocaleDateString(undefined, { weekday: 'short' })}
                </div>
                <div className="text-sm font-semibold text-slate-900 leading-tight">{d.getDate()}</div>
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 truncate">{a.patient?.full_name || 'Patient'}</div>
                <div className="text-xs text-slate-500 truncate">
                  {d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {a.reason ? ` · ${a.reason}` : ''}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full ${statusStyle.replace('border-l-2', '')}`}>
                {a.status.replace('_', ' ')}
              </span>
              {a.status === 'scheduled' && (
                <button
                  onClick={() => onMarkCompleted(a.id)}
                  className="text-xs px-2 py-1 bg-secondary text-white rounded-md hover:bg-slate-800 flex items-center gap-1"
                >
                  <CheckCircle className="w-3 h-3" /> Complete
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}