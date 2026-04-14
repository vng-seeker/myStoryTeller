import { useState, useEffect, useCallback } from "react";
import { Save, Zap, Eye, EyeOff, CheckCircle, XCircle, RefreshCw, Image } from "lucide-react";
import Button from "../ui/Button";
import Spinner from "../ui/Spinner";
import { useSettingsStore } from "../../store/useSettingsStore";
import { fetchOllamaModels, testImageConnection } from "../../api/settings";

export default function SettingsPanel() {
  const { settings, loading, load, update, testConnection } = useSettingsStore();

  const [provider, setProvider] = useState("gemini");
  const [geminiKey, setGeminiKey] = useState("");
  const [geminiModel, setGeminiModel] = useState("gemini-2.5-flash");
  const [anthropicKey, setAnthropicKey] = useState("");
  const [anthropicModel, setAnthropicModel] = useState("claude-opus-4-6");
  const [ollamaUrl, setOllamaUrl] = useState("http://host.docker.internal:11434");
  const [ollamaModel, setOllamaModel] = useState("qwen3.5:27b");
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaLoading, setOllamaLoading] = useState(false);
  const [imageProvider, setImageProvider] = useState("gemini");
  const [comfyuiUrl, setComfyuiUrl] = useState("http://host.docker.internal:8188");
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showAnthropicKey, setShowAnthropicKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingImage, setTestingImage] = useState(false);
  const [imageTestResult, setImageTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!settings) return;
    setProvider(settings.llm_provider);
    setGeminiModel(settings.gemini_text_model);
    setAnthropicModel(settings.anthropic_model);
    setOllamaUrl(settings.ollama_url);
    setOllamaModel(settings.ollama_model);
    setImageProvider(settings.image_provider || "gemini");
    setComfyuiUrl(settings.comfyui_url || "http://host.docker.internal:8188");
  }, [settings]);

  const refreshOllamaModels = useCallback(async () => {
    setOllamaLoading(true);
    try {
      const models = await fetchOllamaModels();
      setOllamaModels(models);
    } catch {
      setOllamaModels([]);
    } finally {
      setOllamaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (provider === "ollama") refreshOllamaModels();
  }, [provider, refreshOllamaModels]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await update({
        llm_provider: provider,
        ...(geminiKey && { gemini_api_key: geminiKey }),
        gemini_text_model: geminiModel,
        ...(anthropicKey && { anthropic_api_key: anthropicKey }),
        anthropic_model: anthropicModel,
        ollama_url: ollamaUrl,
        ollama_model: ollamaModel,
        image_provider: imageProvider,
        comfyui_url: comfyuiUrl,
      });
      setGeminiKey("");
      setAnthropicKey("");
      setTestResult(null);
      setImageTestResult(null);
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await testConnection();
      setTestResult(result);
    } catch {
      setTestResult({ ok: false, message: "Erreur de connexion." });
    } finally {
      setTesting(false);
    }
  };

  const handleTestImage = async () => {
    setTestingImage(true);
    setImageTestResult(null);
    try {
      const result = await testImageConnection(imageProvider, comfyuiUrl);
      setImageTestResult(result);
    } catch {
      setImageTestResult({ ok: false, message: "Erreur de connexion images." });
    } finally {
      setTestingImage(false);
    }
  };

  if (loading && !settings) {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="text-primary" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-8">
      {/* LLM Provider */}
      <section className="rounded-3xl bg-white p-6 shadow-lg shadow-primary/5 sm:p-8">
        <h2 className="mb-4 font-display text-lg font-bold text-primary-dark">
          Fournisseur de texte
        </h2>
        <div className="flex gap-3">
          {[
            { id: "gemini", label: "Google Gemini", icon: "✨" },
            { id: "anthropic", label: "Anthropic Claude", icon: "🤖" },
            { id: "ollama", label: "Ollama (local)", icon: "🏠" },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setProvider(p.id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition-all ${
                provider === p.id
                  ? "bg-primary text-white shadow-md shadow-primary/25"
                  : "border-2 border-primary/10 text-primary-dark/60 hover:border-primary/30"
              }`}
            >
              <span>{p.icon}</span>
              {p.label}
            </button>
          ))}
        </div>
      </section>

      {/* Image Provider */}
      <section className="rounded-3xl bg-white p-6 shadow-lg shadow-primary/5 sm:p-8">
        <h2 className="mb-4 font-display text-lg font-bold text-primary-dark">
          Fournisseur d'images
        </h2>
        <div className="flex gap-3">
          {[
            { id: "gemini", label: "Gemini API (cloud)", icon: "☁️" },
            { id: "comfyui", label: "ComfyUI (local)", icon: "🎨" },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setImageProvider(p.id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition-all ${
                imageProvider === p.id
                  ? "bg-primary text-white shadow-md shadow-primary/25"
                  : "border-2 border-primary/10 text-primary-dark/60 hover:border-primary/30"
              }`}
            >
              <span>{p.icon}</span>
              {p.label}
            </button>
          ))}
        </div>

        {imageProvider === "comfyui" && (
          <div className="mt-4 space-y-3">
            <p className="text-xs text-primary-dark/40">
              ComfyUI doit tourner nativement sur votre machine (pas dans Docker).
              SDXL-Lightning est recommande pour des illustrations rapides.
            </p>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-primary-dark/70">
                URL ComfyUI
              </label>
              <input
                type="text"
                value={comfyuiUrl}
                onChange={(e) => setComfyuiUrl(e.target.value)}
                placeholder="http://host.docker.internal:8188"
                className="w-full rounded-xl border-2 border-primary/10 bg-cream py-2.5 pl-3 pr-3 text-sm outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/10"
              />
            </div>
            <Button variant="ghost" size="sm" onClick={handleTestImage} disabled={testingImage}>
              {testingImage ? <Spinner className="h-4 w-4" /> : <Image size={16} />}
              Tester ComfyUI
            </Button>
            {imageTestResult && (
              <div
                className={`flex items-center gap-2 rounded-xl p-3 text-xs font-medium ${
                  imageTestResult.ok
                    ? "bg-green-50 text-green-700"
                    : "bg-red-50 text-red-600"
                }`}
              >
                {imageTestResult.ok ? <CheckCircle size={14} /> : <XCircle size={14} />}
                {imageTestResult.message}
              </div>
            )}
          </div>
        )}

        {imageProvider === "gemini" && (
          <p className="mt-3 text-xs text-primary-dark/40">
            Les illustrations seront generees via l'API Gemini. La cle API Gemini doit etre configuree ci-dessous.
          </p>
        )}
      </section>

      {/* Ollama Config */}
      <section className="rounded-3xl bg-white p-6 shadow-lg shadow-primary/5 sm:p-8">
        <h2 className="mb-4 font-display text-lg font-bold text-primary-dark">
          Ollama (local)
        </h2>
        <p className="mb-3 text-xs text-primary-dark/40">
          Generation de texte 100% locale via Ollama. Pas de cle API necessaire.
        </p>
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-primary-dark/70">
              URL du serveur Ollama
            </label>
            <input
              type="text"
              value={ollamaUrl}
              onChange={(e) => setOllamaUrl(e.target.value)}
              placeholder="http://host.docker.internal:11434"
              className="w-full rounded-xl border-2 border-primary/10 bg-cream py-2.5 pl-3 pr-3 text-sm outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/10"
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-sm font-semibold text-primary-dark/70">
                Modele
              </label>
              <button
                type="button"
                onClick={refreshOllamaModels}
                disabled={ollamaLoading}
                className="flex items-center gap-1 text-xs font-medium text-primary/60 transition hover:text-primary"
              >
                <RefreshCw size={12} className={ollamaLoading ? "animate-spin" : ""} />
                Detecter les modeles
              </button>
            </div>
            {ollamaModels.length > 0 ? (
              <select
                value={ollamaModel}
                onChange={(e) => setOllamaModel(e.target.value)}
                className="w-full rounded-xl border-2 border-primary/10 bg-cream py-2.5 pl-3 pr-8 text-sm outline-none transition focus:border-primary/30"
              >
                {ollamaModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={ollamaModel}
                onChange={(e) => setOllamaModel(e.target.value)}
                placeholder="qwen3.5:27b"
                className="w-full rounded-xl border-2 border-primary/10 bg-cream py-2.5 pl-3 pr-3 text-sm outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/10"
              />
            )}
            {ollamaModels.length > 0 && (
              <p className="mt-1 text-xs text-primary-dark/30">
                {ollamaModels.length} modele(s) detecte(s) sur le serveur
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Gemini Config */}
      <section className="rounded-3xl bg-white p-6 shadow-lg shadow-primary/5 sm:p-8">
        <h2 className="mb-4 font-display text-lg font-bold text-primary-dark">
          Google Gemini
        </h2>
        <p className="mb-3 text-xs text-primary-dark/40">
          {imageProvider === "gemini"
            ? "La cle Gemini est necessaire pour les illustrations."
            : "La cle Gemini est optionnelle si vous utilisez ComfyUI pour les images."}
          {provider === "gemini" && " Elle est aussi utilisee pour la generation de texte."}
        </p>
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-primary-dark/70">
              Cle API {settings?.gemini_api_key_set && <span className="text-accent-green">(configuree)</span>}
            </label>
            <div className="relative">
              <input
                type={showGeminiKey ? "text" : "password"}
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder={settings?.gemini_api_key_set ? "••••••••" : "Coller la cle ici..."}
                className="w-full rounded-xl border-2 border-primary/10 bg-cream py-2.5 pl-3 pr-10 text-sm outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/10"
              />
              <button
                type="button"
                onClick={() => setShowGeminiKey(!showGeminiKey)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-primary-dark/30 hover:text-primary-dark/60"
              >
                {showGeminiKey ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          {provider === "gemini" && (
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-primary-dark/70">
                Modele texte
              </label>
              <select
                value={geminiModel}
                onChange={(e) => setGeminiModel(e.target.value)}
                className="w-full rounded-xl border-2 border-primary/10 bg-cream py-2.5 pl-3 pr-8 text-sm outline-none transition focus:border-primary/30"
              >
                <option value="gemini-2.5-flash">Gemini 2.5 Flash (rapide, stable)</option>
                <option value="gemini-2.5-pro">Gemini 2.5 Pro (intelligent, stable)</option>
                <option value="gemini-3-flash-preview">Gemini 3 Flash (preview)</option>
                <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro (preview)</option>
              </select>
            </div>
          )}
        </div>
      </section>

      {/* Anthropic Config */}
      <section className="rounded-3xl bg-white p-6 shadow-lg shadow-primary/5 sm:p-8">
        <h2 className="mb-4 font-display text-lg font-bold text-primary-dark">
          Anthropic Claude
        </h2>
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-primary-dark/70">
              Cle API {settings?.anthropic_api_key_set && <span className="text-accent-green">(configuree)</span>}
            </label>
            <div className="relative">
              <input
                type={showAnthropicKey ? "text" : "password"}
                value={anthropicKey}
                onChange={(e) => setAnthropicKey(e.target.value)}
                placeholder={settings?.anthropic_api_key_set ? "••••••••" : "Coller la cle ici..."}
                className="w-full rounded-xl border-2 border-primary/10 bg-cream py-2.5 pl-3 pr-10 text-sm outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/10"
              />
              <button
                type="button"
                onClick={() => setShowAnthropicKey(!showAnthropicKey)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-primary-dark/30 hover:text-primary-dark/60"
              >
                {showAnthropicKey ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          {provider === "anthropic" && (
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-primary-dark/70">
                Modele
              </label>
              <select
                value={anthropicModel}
                onChange={(e) => setAnthropicModel(e.target.value)}
                className="w-full rounded-xl border-2 border-primary/10 bg-cream py-2.5 pl-3 pr-8 text-sm outline-none transition focus:border-primary/30"
              >
                <option value="claude-opus-4-6">Claude Opus 4.6 (le meilleur conteur)</option>
                <option value="claude-sonnet-4-20250514">Claude Sonnet 4 (rapide, bon)</option>
                <option value="claude-haiku-4-20250414">Claude Haiku 4 (ultra-rapide)</option>
              </select>
            </div>
          )}
        </div>
      </section>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? <Spinner className="h-4 w-4" /> : <Save size={18} />}
          Enregistrer
        </Button>
        <Button variant="ghost" onClick={handleTest} disabled={testing}>
          {testing ? <Spinner className="h-4 w-4" /> : <Zap size={18} />}
          Tester la connexion
        </Button>
      </div>

      {testResult && (
        <div
          className={`flex items-center gap-2 rounded-xl p-4 text-sm font-medium ${
            testResult.ok
              ? "bg-green-50 text-green-700"
              : "bg-red-50 text-red-600"
          }`}
        >
          {testResult.ok ? <CheckCircle size={18} /> : <XCircle size={18} />}
          {testResult.message}
        </div>
      )}
    </div>
  );
}
