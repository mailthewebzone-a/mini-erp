import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';

// NEW MODULE? Add it here: set `to` and remove `soon`.
const modules = [
  { to: '/', label: 'Dashboard', icon: '📊' },
  { to: '/products', label: 'Inventory', icon: '📦' },
  { to: '/sales', label: 'Sales', icon: '🧾', soon: true },
  { to: '/customers', label: 'Customers', icon: '👥', soon: true },
  { to: '/purchases', label: 'Purchasing', icon: '🚚', soon: true },
  { to: '/hr', label: 'HR', icon: '🧑‍💼', soon: true },
  { to: '/accounting', label: 'Accounting', icon: '💰', soon: true },
];

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col bg-slate-900 p-4 text-slate-300 md:flex">
        <div className="mb-8 px-2 text-xl font-bold text-white">⚙️ MiniERP</div>
        <nav className="flex flex-col gap-1">
          {modules.map((m) =>
            m.soon ? (
              <span key={m.to} className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-500">
                {m.icon} {m.label}
                <span className="ml-auto rounded bg-slate-800 px-1.5 text-[10px] uppercase">soon</span>
              </span>
            ) : (
              <NavLink
                key={m.to}
                to={m.to}
                end={m.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 ${isActive ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800'}`
                }
              >
                {m.icon} {m.label}
              </NavLink>
            )
          )}
        </nav>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
          <span className="font-semibold md:hidden">⚙️ MiniERP</span>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span>
              {user?.name}{' '}
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs capitalize text-indigo-700">{user?.role}</span>
            </span>
            <button className="btn btn-ghost" onClick={logout}>
              Log out
            </button>
          </div>
        </header>
        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
