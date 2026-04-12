import { useState, useEffect } from "react";
import { Save, Zap, Eye, EyeOff, CheckCircle, XCircle } from "lucide-react";
import Button from "../ui/Button";
import Spinner from "../ui/Spinner";
import { useSettingsStore } from "../../store/useSettingsStore";

export default function SettingsPanel() {
  const { settings, loading, load, update, testConnection } = useSettingsStore();

  const [provider, setProvider] = useState("gemini");
  const [geminiKey, setGeminiKey] = useState("");
  const [geminiModel, setGeminiModel] = useState("gemini-2.5-flash");
  const [anthropicKey, setAnthropicKey] = useState("");
  const [anthropicModel, setAnthropicModel] = useState("claude-opus-4-6");
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showAnthropicKey, setShowAnthropicKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!settings) return;
    setProvider(settings.llm_provider);
    setGeminiModel(settings.gemini_text_model);
    setAnthropicModel(settings.anthropic_model);
  }, [settings]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await update({
        llm_provider: provider,
        ...(geminiKey && { gemini_api_key: geminiKey }),
        gemini_text_model: geminiModel,
        ...(anthropicKey && { anthropic_api_key: anthropicKey }),
        anthropic_model: anthropicModel,
      });
      setGeminiKey("");
      setAnthropicKey("");
      setTestResult(null);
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
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setProvider(p.id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 font-semibold transition-all ${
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

      {/* Gemini Config */}
      <section className="rounded-3xl bg-white p-6 shadow-lg shadow-primary/5 sm:p-8">
        <h2 className="mb-4 font-display text-lg font-bold text-primary-dark">
          Google Gemini
        </h2>
        <p className="mb-3 text-xs text-primary-dark/40">
          La clé Gemini est utilisée pour le texte (si sélectionné) et pour les illustrations (Nano Banana 2).
        </p>
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-primary-dark/70">
              Clé API {settings?.gemini_api_key_set && <span className="text-accent-green">(configurée)</span>}
            </label>
            <div className="relative">
              <input
                type={showGeminiKey ? "text" : "password"}
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder={settings?.gemini_api_key_set ? "••••••••" : "Coller la clé ici..."}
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
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-primary-dark/70">
              Modèle texte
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
              Clé API {settings?.anthropic_api_key_set && <span className="text-accent-green">(configurée)</span>}
            </label>
            <div className="relative">
              <input
                type={showAnthropicKey ? "text" : "password"}
                value={anthropicKey}
                onChange={(e) => setAnthropicKey(e.target.value)}
                placeholder={settings?.anthropic_api_key_set ? "••••••••" : "Coller la clé ici..."}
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
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-primary-dark/70">
              Modèle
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
