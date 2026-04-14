import api from "./client";

export interface Settings {
  llm_provider: string;
  gemini_api_key_set: boolean;
  gemini_text_model: string;
  anthropic_api_key_set: boolean;
  anthropic_model: string;
  ollama_url: string;
  ollama_model: string;
  image_provider: string;
  comfyui_url: string;
}

export interface SettingsUpdate {
  llm_provider?: string;
  gemini_api_key?: string;
  gemini_text_model?: string;
  anthropic_api_key?: string;
  anthropic_model?: string;
  ollama_url?: string;
  ollama_model?: string;
  image_provider?: string;
  comfyui_url?: string;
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

export async function fetchOllamaModels(): Promise<string[]> {
  const { data } = await api.get<{ models: string[] }>("/settings/ollama-models");
  return data.models;
}

export async function testImageConnection(
  imageProvider: string,
  comfyuiUrl: string,
): Promise<{ ok: boolean; message: string }> {
  const { data } = await api.post("/settings/test-image-connection", {
    image_provider: imageProvider,
    comfyui_url: comfyuiUrl,
  });
  return data;
}
