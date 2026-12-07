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
  LogOut,
  Menu,
  X,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../auth';
import { Logo } from './Logo';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  soon?: boolean;
}

// NEW MODULE? Add it here: set `to` and remove `soon`.
const sections: { title: string; items: NavItem[] }[] = [
  { title: 'Overview', items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    title: 'Sales',
    items: [
      { to: '/sales', label: 'Sales Orders', icon: Receipt, soon: true },
      { to: '/invoices', label: 'Invoices', icon: FileText, soon: true },
      { to: '/customers', label: 'Customers', icon: Users },
    ],
  },
  {
    title: 'Purchasing',
    items: [
      { to: '/purchases', label: 'Purchase Orders', icon: ClipboardList, soon: true },
      { to: '/suppliers', label: 'Suppliers', icon: Truck },
    ],
  },
  {
    title: 'Inventory',
    items: [{ to: '/products', label: 'Products & Stock', icon: Package }],
  },
  {
    title: 'Admin',
    items: [
      { to: '/reports', label: 'Reports', icon: BarChart3, soon: true },
      { to: '/users', label: 'Users', icon: UserCog, soon: true },
      { to: '/settings', label: 'Settings', icon: Settings, soon: true },
    ],
  },
];

// Title shown in the top bar for each page.
const pageTitles: Record<string, string> = {
  '/': 'Dashboard',
  '/products': 'Products & Stock',
  '/customers': 'Customers',
  '/suppliers': 'Suppliers',
};

function initials(name = '') {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-300">
      <div className="px-5 py-5">
        <Logo light />
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
        {sections.map((section) => (
          <div key={section.title}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{section.title}</p>
            <div className="space-y-1">
              {section.items.map(({ to, label, icon: Icon, soon }) =>
                soon ? (
                  <span key={to} className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600">
                    <Icon size={18} />
                    {label}
                    <span className="ml-auto rounded-md bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-500">Soon</span>
                  </span>
                ) : (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === '/'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                        isActive
                          ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-900/40'
                          : 'hover:bg-slate-800/70 hover:text-white'
                      }`
                    }
                  >
                    <Icon size={18} />
                    {label}
                  </NavLink>
                )
              )}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-800 p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 text-sm font-semibold text-white">
            {initials(user?.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user?.name}</p>
            <p className="flex items-center gap-1 text-xs capitalize text-slate-400">
              <ShieldCheck size={12} /> {user?.role}
            </p>
          </div>
          <button onClick={logout} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white" title="Log out" aria-label="Log out">
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const title = pageTitles[pathname] ?? '';

  useEffect(() => {
    document.title = title ? `${title} · Nexora ERP` : 'Nexora ERP';
  }, [title]);

  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <Sidebar />
      </aside>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 shadow-2xl">
            <button className="absolute right-3 top-5 z-10 rounded-lg p-1 text-slate-400 hover:text-white" onClick={() => setMenuOpen(false)} aria-label="Close menu">
              <X size={20} />
            </button>
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
            <p className="hidden text-xs text-slate-500 sm:block">{today}</p>
          </div>
        </header>

        <main className="mx-auto max-w-7xl p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
