import { useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Check,
  ImagePlus,
  BookOpen,
} from "lucide-react";

import Button from "../ui/Button";
import Spinner from "../ui/Spinner";
import ChildForm from "./ChildForm";
import ThemeSelector, { CUSTOM_THEME_ID } from "./ThemeSelector";
import DurationPicker from "./DurationPicker";
import CustomThemeForm, {
  EMPTY_CUSTOM_THEME,
  buildCustomThemeDetails,
  customThemeTitle,
  type CustomThemeFields,
} from "./CustomThemeForm";
import { THEMES, DURATIONS } from "../../lib/themes";
import {
  generateStoryText,
  generateImages,
  type SSEEvent,
} from "../../api/generation";

interface FormState {
  name: string;
  age: number;
  gender: string;
  themeId: string;
  customTheme: CustomThemeFields;
  duration: number;
}

export default function CreationWizard() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>({
    name: "",
    age: 4,
    gender: "fille",
    themeId: "",
    customTheme: EMPTY_CUSTOM_THEME,
    duration: 10,
  });
  const [generating, setGenerating] = useState(false);
  const [generatingImages, setGeneratingImages] = useState(false);
  const [progress, setProgress] = useState<string[]>([]);
  const [storyId, setStoryId] = useState<number | null>(null);
  const [textDone, setTextDone] = useState(false);
  const [imagesDone, setImagesDone] = useState(false);
  const [error, setError] = useState("");

  const isCustom = form.themeId === CUSTOM_THEME_ID;

  const steps = useMemo(() => {
    const base = [
      { title: "L'enfant", subtitle: "Parle-nous du petit lecteur" },
      { title: "Le thème", subtitle: "Choisis un univers magique" },
    ];
    if (isCustom) {
      base.push({ title: "Ton thème", subtitle: "Décris les éléments de ton histoire" });
    }
    base.push(
      { title: "La durée", subtitle: "Combien de temps pour l'histoire ?" },
      { title: "C'est parti !", subtitle: "Vérifie et lance la magie" },
    );
    return base;
  }, [isCustom]);

  const STEP_CHILD = 0;
  const STEP_THEME = 1;
  const STEP_CUSTOM = isCustom ? 2 : -1;
  const STEP_DURATION = isCustom ? 3 : 2;
  const STEP_SUMMARY = isCustom ? 4 : 3;

  const updateField = useCallback((field: string, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  }, []);

  const canNext = () => {
    if (step === STEP_CHILD) return form.name.trim().length > 0;
    if (step === STEP_THEME) return form.themeId !== "";
    if (step === STEP_CUSTOM) return form.customTheme.title.trim().length > 0;
    if (step === STEP_DURATION) return form.duration > 0;
    return true;
  };

  const resolvedThemeName = isCustom
    ? customThemeTitle(form.customTheme)
    : THEMES.find((t) => t.id === form.themeId)?.name || form.themeId;

  const handleGenerate = () => {
    setGenerating(true);
    setProgress([]);
    setError("");
    setTextDone(false);
    setImagesDone(false);

    generateStoryText(
      {
        child_name: form.name.trim(),
        child_age: form.age,
        child_gender: form.gender,
        theme: resolvedThemeName,
        custom_theme_details: isCustom ? buildCustomThemeDetails(form.customTheme) : undefined,
        duration_minutes: form.duration,
      },
      (evt: SSEEvent) => {
        if (evt.event === "story_created") {
          setStoryId(Number(evt.data));
        }
        if (evt.event === "progress") {
          setProgress((prev) => {
            if (prev.length === 0) return [evt.data];
            const last = prev[prev.length - 1];
            const isOllamaProgress = (s: string) =>
              s.includes("tokens)") || s.includes("réfléchit") || s.includes("Écriture") || s.includes("Chargement");
            if (isOllamaProgress(evt.data) && isOllamaProgress(last)) {
              return [...prev.slice(0, -1), evt.data];
            }
            return [...prev, evt.data];
          });
        } else if (evt.event === "status") {
          setProgress((prev) => [...prev, evt.data]);
        }
      },
      () => {
        setGenerating(false);
        setTextDone(true);
      },
      (err: string) => {
        setError(err);
        setGenerating(false);
      },
    );
  };

  const handleGenerateImages = () => {
    if (!storyId) return;
    setGeneratingImages(true);
    setProgress([]);
    setError("");

    generateImages(
      storyId,
      (evt: SSEEvent) => {
        if (evt.event !== "done") {
          setProgress((prev) => [...prev, evt.data]);
        }
      },
      () => {
        setGeneratingImages(false);
        setImagesDone(true);
      },
      (err: string) => {
        setError(err);
        setGeneratingImages(false);
      },
    );
  };

  const theme = THEMES.find((t) => t.id === form.themeId);
  const duration = DURATIONS.find((d) => d.value === form.duration);

  const isWorking = generating || generatingImages;
  const showResult = storyId && (textDone || imagesDone) && !isWorking;

  if (isWorking || showResult) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl"
        >
          {isWorking && (
            <>
              <div className="mb-6 flex flex-col items-center gap-3">
                <Spinner className="h-10 w-10 text-primary" />
                <h2 className="font-display text-xl font-bold text-primary-dark">
                  {generating ? "Création du texte..." : "Génération des images..."}
                </h2>
              </div>
              <div className="space-y-2">
                {progress.map((msg, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center gap-2 text-sm text-primary-dark/70"
                  >
                    <Check size={14} className="shrink-0 text-accent-green" />
                    {msg}
                  </motion.div>
                ))}
              </div>
            </>
          )}

          {showResult && (
            <div className="flex flex-col items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent-green/10">
                <Check size={32} className="text-accent-green" />
              </div>
              <h2 className="font-display text-xl font-bold text-primary-dark">
                {imagesDone ? "Histoire complète !" : "Texte de l'histoire prêt !"}
              </h2>

              {textDone && !imagesDone && (
                <p className="text-center text-sm text-primary-dark/50">
                  Tu peux lire l'histoire ou générer les illustrations maintenant.
                </p>
              )}

              <div className="flex flex-col gap-2 w-full">
                <Button onClick={() => navigate(`/story/${storyId}`)} className="w-full">
                  <BookOpen size={18} />
                  {imagesDone ? "Lire l'histoire" : "Voir l'histoire"}
                </Button>

                {textDone && !imagesDone && (
                  <Button
                    variant="secondary"
                    onClick={handleGenerateImages}
                    className="w-full"
                  >
                    <ImagePlus size={18} />
                    Générer les illustrations
                  </Button>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-600">
              {error}
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      {/* Stepper */}
      <div className="mb-8 flex items-center justify-center gap-2">
        {steps.map((_s, i) => (
          <div key={i} className="flex items-center gap-2">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition-all ${
                i === step
                  ? "bg-primary text-white shadow-md shadow-primary/25"
                  : i < step
                    ? "bg-accent-green text-white"
                    : "bg-primary/10 text-primary-dark/40"
              }`}
            >
              {i < step ? <Check size={16} /> : i + 1}
            </div>
            {i < steps.length - 1 && (
              <div
                className={`h-0.5 w-8 rounded-full transition-colors sm:w-12 ${
                  i < step ? "bg-accent-green" : "bg-primary/10"
                }`}
              />
            )}
          </div>
        ))}
      </div>

      {/* Title */}
      <div className="mb-6 text-center">
        <h2 className="font-display text-2xl font-bold text-primary-dark">
          {steps[step].title}
        </h2>
        <p className="mt-1 text-sm text-primary-dark/50">{steps[step].subtitle}</p>
      </div>

      {/* Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          transition={{ duration: 0.25 }}
          className="rounded-3xl bg-white p-6 shadow-lg shadow-primary/5 sm:p-8"
        >
          {step === STEP_CHILD && (
            <ChildForm
              name={form.name}
              age={form.age}
              gender={form.gender}
              onChange={updateField}
            />
          )}
          {step === STEP_THEME && (
            <ThemeSelector
              selected={form.themeId}
              onSelect={(id) => updateField("themeId", id)}
            />
          )}
          {step === STEP_CUSTOM && (
            <CustomThemeForm
              fields={form.customTheme}
              onChange={(fields) => setForm((prev) => ({ ...prev, customTheme: fields }))}
            />
          )}
          {step === STEP_DURATION && (
            <DurationPicker
              value={form.duration}
              onChange={(v) => updateField("duration", v)}
            />
          )}
          {step === STEP_SUMMARY && (
            <div className="space-y-4">
              <SummaryRow label="Prénom" value={form.name} />
              <SummaryRow label="Âge" value={`${form.age} ans`} />
              <SummaryRow label="Sexe" value={form.gender} />
              {isCustom ? (
                <>
                  <SummaryRow
                    label="Thème"
                    value={`✨ ${customThemeTitle(form.customTheme)}`}
                  />
                  {form.customTheme.setting && (
                    <SummaryRow label="Lieu" value={form.customTheme.setting} />
                  )}
                  {form.customTheme.mainCharacter && (
                    <SummaryRow label="Personnage" value={form.customTheme.mainCharacter} />
                  )}
                  {form.customTheme.companion && (
                    <SummaryRow label="Compagnon" value={form.customTheme.companion} />
                  )}
                  {form.customTheme.magicItem && (
                    <SummaryRow label="Objet magique" value={form.customTheme.magicItem} />
                  )}
                  {form.customTheme.mood && (
                    <SummaryRow label="Ambiance" value={form.customTheme.mood} />
                  )}
                  {form.customTheme.lesson && (
                    <SummaryRow label="Leçon" value={form.customTheme.lesson} />
                  )}
                </>
              ) : (
                <SummaryRow
                  label="Thème"
                  value={`${theme?.icon || ""} ${theme?.name || form.themeId}`}
                />
              )}
              <SummaryRow label="Durée" value={duration?.label || `${form.duration} min`} />
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Navigation */}
      <div className="mt-6 flex items-center justify-between">
        <Button
          variant="ghost"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
        >
          <ArrowLeft size={18} />
          Retour
        </Button>

        {step < steps.length - 1 ? (
          <Button onClick={() => setStep((s) => s + 1)} disabled={!canNext()}>
            Suivant
            <ArrowRight size={18} />
          </Button>
        ) : (
          <Button size="lg" onClick={handleGenerate}>
            <Sparkles size={20} />
            Générer l'histoire
          </Button>
        )}
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-cream px-4 py-3">
      <span className="text-sm font-semibold text-primary-dark/50">{label}</span>
      <span className="font-semibold text-primary-dark">{value}</span>
    </div>
  );
}
