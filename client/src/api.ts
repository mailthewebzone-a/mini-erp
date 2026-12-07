import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true, // send the httpOnly auth cookie
});

// If any request (other than login/me) comes back 401, the session has ended:
// tell AuthProvider so it shows the login page.
api.interceptors.response.use(undefined, (err) => {
  const url: string = err?.config?.url ?? '';
  if (err?.response?.status === 401 && !url.startsWith('/auth/')) {
    window.dispatchEvent(new Event('auth:expired'));
  }
  return Promise.reject(err);
});

export function errorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) return err.response?.data?.message ?? err.message;
  return 'Something went wrong';
}

// ---- Shared types (keep in sync with server models) ----
export type Role = 'admin' | 'manager' | 'staff';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Product {
  _id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  price: number;
  cost: number;
  quantity: number;
  reorderLevel: number;
  lowStock: boolean;
}

export type ContactType = 'customer' | 'supplier';

export interface Contact {
  _id: string;
  type: ContactType;
  code: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  city?: string;
  address?: string;
  taxNumber?: string;
  creditLimit: number;
  paymentTermsDays: number;
  notes?: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}
