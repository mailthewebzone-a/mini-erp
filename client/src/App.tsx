import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Contacts from './pages/Contacts';

export default function App() {
  const { user, loading } = useAuth();

  if (loading) return <div className="grid h-screen place-items-center text-slate-500">Loading…</div>;
  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<Products />} />
        {/* key= makes React start fresh when switching between the two */}
        <Route path="customers" element={<Contacts key="customer" type="customer" />} />
        <Route path="suppliers" element={<Contacts key="supplier" type="supplier" />} />
        {/* NEW MODULE? Add a route here and a link in components/Layout.tsx */}
        <Route path="*" element={<Navigate to="/" />} />
      </Route>
    </Routes>
  );
}
