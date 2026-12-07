import { createContext, useContext, ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, Settings } from './api';
import { setCurrency } from './lib/format';

// Company settings (name, address, currency, tax...) loaded once for the whole app.
const defaults: Settings = { companyName: 'Nexora', currency: 'PKR', taxRate: 0, demoMode: false };

interface SettingsState {
  settings: Settings;
  loading: boolean;
  refresh: () => void;
}

const SettingsContext = createContext<SettingsState | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get<Settings>('/settings')).data,
    staleTime: 5 * 60_000,
  });
  const settings = data ?? defaults;
  setCurrency(settings.currency);

  return (
    <SettingsContext.Provider value={{ settings, loading: isLoading, refresh: () => qc.invalidateQueries({ queryKey: ['settings'] }) }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
