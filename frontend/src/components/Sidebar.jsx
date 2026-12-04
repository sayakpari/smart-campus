import { NavLink } from 'react-router-dom';
import { GraduationCap, X } from 'lucide-react';
import { NAVIGATION } from '@/utils/navigation.js';

export default function Sidebar({ role, open, onClose }) {
  const sections = NAVIGATION[role] || [];
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={onClose} aria-hidden />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-primary-950 text-primary-100 transition-transform duration-200 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-primary-700 p-1.5"><GraduationCap className="h-5 w-5 text-white" aria-hidden /></div>
            <div>
              <p className="text-sm font-semibold leading-tight text-white">Smart Campus</p>
              <p className="text-[11px] leading-tight text-primary-300">University Management</p>
            </div>
          </div>
          <button type="button" className="rounded p-1 text-primary-300 hover:text-white lg:hidden" onClick={onClose} aria-label="Close menu"><X className="h-5 w-5" /></button>
        </div>
        <nav aria-label="Main navigation" className="flex-1 space-y-5 overflow-y-auto px-3 pb-6 pt-2">
          {sections.map((s) => (
            <div key={s.section}>
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-primary-400">{s.section}</p>
              <ul className="space-y-0.5">
                {s.items.map(({ to, label, icon: Icon, end }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={end}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${isActive ? 'bg-primary-800 font-medium text-white' : 'text-primary-200 hover:bg-primary-900 hover:text-white'}`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden />
                      {label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
