import api from "./client";

export interface Settings {
  llm_provider: string;
  gemini_api_key_set: boolean;
  gemini_text_model: string;
  anthropic_api_key_set: boolean;
  anthropic_model: string;
}

export interface SettingsUpdate {
  llm_provider?: string;
  gemini_api_key?: string;
  gemini_text_model?: string;
  anthropic_api_key?: string;
  anthropic_model?: string;
}

export async function fetchSettings(): Promise<Settings> {
  const { data } = await api.get<Settings>("/settings/");
  return data;
}

export async function updateSettings(payload: SettingsUpdate): Promise<Settings> {
  const { data } = await api.put<Settings>("/settings/", payload);
  return data;
}

export async function testConnection(): Promise<{ ok: boolean; message: string }> {
  const { data } = await api.post("/settings/test-connection");
  return data;
}
