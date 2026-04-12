import { create } from "zustand";
import {
  fetchSettings,
  updateSettings as apiUpdateSettings,
  testConnection as apiTestConnection,
  type Settings,
  type SettingsUpdate,
} from "../api/settings";

interface SettingsState {
  settings: Settings | null;
  loading: boolean;
  load: () => Promise<void>;
  update: (payload: SettingsUpdate) => Promise<void>;
  testConnection: () => Promise<{ ok: boolean; message: string }>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: null,
  loading: false,

  load: async () => {
    set({ loading: true });
    try {
      const settings = await fetchSettings();
      set({ settings });
    } finally {
      set({ loading: false });
    }
  },

  update: async (payload: SettingsUpdate) => {
    const settings = await apiUpdateSettings(payload);
    set({ settings });
  },

  testConnection: async () => {
    return apiTestConnection();
  },
}));
