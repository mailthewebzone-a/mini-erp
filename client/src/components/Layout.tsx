import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Receipt,
  Users,
  Truck,
  UserCog,
  FileText,
  ClipboardList,
  BarChart3,
  Settings,
  Wallet,
  History,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  KeyRound,
  Building2,
  Banknote,
  IdCard,
  HandCoins,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '../api';
import { useAuth } from '../auth';
import { useSettings } from '../settings';
import { Logo } from './Logo';
import ChangePassword from './ChangePassword';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  roles?: Role[]; // who sees it; everyone if not set
}

// NEW PAGE? Add it here, in App.tsx, and (optionally) in pageTitles below.
const sections: { title: string; items: NavItem[] }[] = [
  { title: 'Overview', items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    title: 'Sales',
    items: [
      { to: '/sales', label: 'Sales Orders', icon: Receipt },
      { to: '/invoices', label: 'Invoices', icon: FileText },
      { to: '/payments', label: 'Payments', icon: Wallet },
      { to: '/customers', label: 'Customers', icon: Users },
    ],
  },
  {
    title: 'Purchasing',
    items: [
      { to: '/purchases', label: 'Purchase Orders', icon: ClipboardList },
      { to: '/suppliers', label: 'Suppliers', icon: Truck },
    ],
  },
  { title: 'Inventory', items: [{ to: '/products', label: 'Products & Stock', icon: Package }] },
  {
    title: 'Finance',
    items: [{ to: '/expenses', label: 'Expenses', icon: HandCoins, roles: ['admin', 'manager'] }],
  },
  {
    title: 'HR',
    items: [
      { to: '/employees', label: 'Employees', icon: IdCard, roles: ['admin', 'manager'] },
      { to: '/payroll', label: 'Payroll', icon: Banknote, roles: ['admin', 'manager'] },
    ],
  },
  {
    title: 'Admin',
    items: [
      { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['admin', 'manager'] },
      { to: '/users', label: 'Users', icon: UserCog, roles: ['admin'] },
      { to: '/settings', label: 'Settings', icon: Settings, roles: ['admin'] },
      { to: '/activity', label: 'Activity Log', icon: History, roles: ['admin'] },
    ],
  },
];

// Top-bar title by the first part of the URL: /sales/123 -> "Sales Orders"
const pageTitles: Record<string, string> = {
  '': 'Dashboard',
  sales: 'Sales Orders',
  invoices: 'Invoices',
  payments: 'Payments',
  customers: 'Customers',
  purchases: 'Purchase Orders',
  suppliers: 'Suppliers',
  products: 'Products & Stock',
  expenses: 'Expenses',
  employees: 'Employees',
  payroll: 'Payroll',
  reports: 'Reports',
  users: 'Users',
  settings: 'Settings',
  activity: 'Activity Log',
};

function initials(name = '') {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function Sidebar({ onNavigate, onChangePassword }: { onNavigate?: () => void; onChangePassword: () => void }) {
  const { user, logout, can } = useAuth();
  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-300">
      <div className="px-5 py-5">
        <Logo light />
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
        {sections.map((section) => {
          const items = section.items.filter((i) => !i.roles || can(...i.roles));
          if (items.length === 0) return null;
          return (
            <div key={section.title}>
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{section.title}</p>
              <div className="space-y-0.5">
                {items.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === '/'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                        isActive ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-900/40' : 'hover:bg-slate-800/70 hover:text-white'
                      }`
                    }
                  >
                    <Icon size={18} />
                    {label}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-3">
        <div className="flex items-center gap-2 rounded-lg px-2 py-2">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 text-sm font-semibold text-white">
            {initials(user?.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user?.name}</p>
            <p className="flex items-center gap-1 text-xs capitalize text-slate-400">
              <ShieldCheck size={12} /> {user?.role}
            </p>
          </div>
          <button onClick={onChangePassword} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white" title="Change password" aria-label="Change password">
            <KeyRound size={17} />
          </button>
          <button onClick={logout} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white" title="Log out" aria-label="Log out">
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const { pathname } = useLocation();
  const { settings } = useSettings();
  const title = pageTitles[pathname.split('/')[1] ?? ''] ?? '';

  useEffect(() => {
    document.title = title ? `${title} · ${settings.companyName}` : settings.companyName;
  }, [title, settings.companyName]);

  useEffect(() => setMenuOpen(false), [pathname]);

  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const openPassword = () => setChangingPassword(true);

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block print:hidden">
        <Sidebar onChangePassword={openPassword} />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 shadow-2xl">
            <button className="absolute right-3 top-5 z-10 rounded-lg p-1 text-slate-400 hover:text-white" onClick={() => setMenuOpen(false)} aria-label="Close menu">
              <X size={20} />
            </button>
            <Sidebar onNavigate={() => setMenuOpen(false)} onChangePassword={openPassword} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64 print:pl-0">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur sm:px-6 print:hidden">
          <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div className="mr-auto">
            <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
            <p className="hidden text-xs text-slate-500 sm:block">{today}</p>
          </div>
          <span className="hidden items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-sm text-slate-600 md:flex">
            <Building2 size={16} /> {settings.companyName}
          </span>
        </header>

        <main className="mx-auto max-w-7xl p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      {changingPassword && <ChangePassword onClose={() => setChangingPassword(false)} />}
    </div>
  );
}
