import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { useSettings } from './settings';
import Layout from './components/Layout';
import { Loading } from './components/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Contacts from './pages/Contacts';
import Orders from './pages/Orders';
import OrderEditor from './pages/OrderEditor';
import OrderView from './pages/OrderView';
import Invoices from './pages/Invoices';
import InvoiceView from './pages/InvoiceView';
import Payments from './pages/Payments';
import PrintDocument from './pages/PrintDocument';
import Reports from './pages/Reports';
import Users from './pages/Users';
import SettingsPage from './pages/SettingsPage';
import Activity from './pages/Activity';
import Expenses from './pages/Expenses';
import Employees from './pages/Employees';
import Payroll, { PayrollView, PayslipsPrint } from './pages/Payroll';
import type { Role } from './api';

// Shows the page only to the given roles (the server checks again).
function Only({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { can } = useAuth();
  return can(...roles) ? <>{children}</> : <Navigate to="/" replace />;
}

export default function App() {
  const { user, loading } = useAuth();
  const { loading: settingsLoading } = useSettings();

  if (loading || settingsLoading)
    return (
      <div className="grid h-screen place-items-center">
        <Loading />
      </div>
    );

  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  // key= makes React start fresh when switching between two uses of the same page.
  return (
    <Routes>
      {/* Print pages: full screen, no sidebar */}
      <Route path="print/invoice/:id" element={<PrintDocument kind="invoice" />} />
      <Route path="print/purchase/:id" element={<PrintDocument kind="purchase" />} />
      <Route path="print/payroll/:id" element={<Only roles={['admin', 'manager']}><PayslipsPrint /></Only>} />

      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />

        <Route path="sales" element={<Orders key="sales" kind="sales" />} />
        <Route path="sales/new" element={<Only roles={['admin', 'manager']}><OrderEditor key="sales-new" kind="sales" /></Only>} />
        <Route path="sales/:id" element={<OrderView key="sales-view" kind="sales" />} />
        <Route path="sales/:id/edit" element={<Only roles={['admin', 'manager']}><OrderEditor key="sales-edit" kind="sales" /></Only>} />
        <Route path="invoices" element={<Invoices />} />
        <Route path="invoices/:id" element={<InvoiceView />} />
        <Route path="payments" element={<Payments />} />
        <Route path="customers" element={<Contacts key="customer" type="customer" />} />

        <Route path="purchases" element={<Orders key="purchase" kind="purchase" />} />
        <Route path="purchases/new" element={<Only roles={['admin', 'manager']}><OrderEditor key="purchase-new" kind="purchase" /></Only>} />
        <Route path="purchases/:id" element={<OrderView key="purchase-view" kind="purchase" />} />
        <Route path="purchases/:id/edit" element={<Only roles={['admin', 'manager']}><OrderEditor key="purchase-edit" kind="purchase" /></Only>} />
        <Route path="suppliers" element={<Contacts key="supplier" type="supplier" />} />

        <Route path="products" element={<Products />} />

        <Route path="expenses" element={<Only roles={['admin', 'manager']}><Expenses /></Only>} />
        <Route path="employees" element={<Only roles={['admin', 'manager']}><Employees /></Only>} />
        <Route path="payroll" element={<Only roles={['admin', 'manager']}><Payroll /></Only>} />
        <Route path="payroll/:id" element={<Only roles={['admin', 'manager']}><PayrollView /></Only>} />

        <Route path="reports" element={<Only roles={['admin', 'manager']}><Reports /></Only>} />
        <Route path="users" element={<Only roles={['admin']}><Users /></Only>} />
        <Route path="settings" element={<Only roles={['admin']}><SettingsPage /></Only>} />
        <Route path="activity" element={<Only roles={['admin']}><Activity /></Only>} />

        <Route path="*" element={<Navigate to="/" />} />
      </Route>
    </Routes>
  );
}
