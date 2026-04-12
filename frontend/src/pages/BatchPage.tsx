import { useState, useCallback, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Layers,
  Check,
  X,
  Loader2,
  Clock,
  ArrowLeft,
  ImagePlus,
  BookOpen,
} from "lucide-react";

import Button from "../components/ui/Button";
import ChildForm from "../components/creation/ChildForm";
import DurationPicker from "../components/creation/DurationPicker";
import { THEMES, DURATIONS } from "../lib/themes";
import {
  generateStoryText,
  generateImages,
  type SSEEvent,
} from "../api/generation";

type ThemeStatus =
  | "pending"
  | "generating_text"
  | "text_ready"
  | "generating_images"
  | "done"
  | "error";

interface ThemeProgress {
  themeId: string;
  status: ThemeStatus;
  storyId?: number;
  message?: string;
}

export default function BatchPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    age: 4,
    gender: "fille",
    duration: 10,
  });
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState<"idle" | "texts" | "texts_done" | "images" | "all_done">("idle");
  const [themeProgress, setThemeProgress] = useState<ThemeProgress[]>([]);
  const abortRef = useRef(false);

  const updateField = useCallback((field: string, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  }, []);

  const canStart = form.name.trim().length > 0 && form.duration > 0;

  const updateTheme = (themeId: string, patch: Partial<ThemeProgress>) => {
    setThemeProgress((prev) =>
      prev.map((tp) => (tp.themeId === themeId ? { ...tp, ...patch } : tp)),
    );
  };

  const generateOneText = (themeName: string, themeId: string): Promise<void> => {
    return new Promise((resolve) => {
      updateTheme(themeId, { status: "generating_text", message: "Génération du texte..." });

      generateStoryText(
        {
          child_name: form.name.trim(),
          child_age: form.age,
          child_gender: form.gender,
          theme: themeName,
          duration_minutes: form.duration,
        },
        (evt: SSEEvent) => {
          if (evt.event === "story_created") {
            updateTheme(themeId, { storyId: Number(evt.data) });
          }
          if (evt.event === "progress" || evt.event === "status") {
            updateTheme(themeId, { message: evt.data });
          }
        },
        () => {
          updateTheme(themeId, { status: "text_ready", message: "Texte prêt" });
          resolve();
        },
        (err: string) => {
          updateTheme(themeId, { status: "error", message: err });
          resolve();
        },
      );
    });
  };

  const generateOneImages = (themeId: string, storyId: number): Promise<void> => {
    return new Promise((resolve) => {
      updateTheme(themeId, { status: "generating_images", message: "Illustrations..." });

      generateImages(
        storyId,
        (evt: SSEEvent) => {
          if (evt.event === "progress" || evt.event === "status") {
            updateTheme(themeId, { message: evt.data });
          }
        },
        () => {
          updateTheme(themeId, { status: "done", message: "Terminé" });
          resolve();
        },
        (err: string) => {
          updateTheme(themeId, { status: "error", message: err });
          resolve();
        },
      );
    });
  };

  const handleStartTexts = async () => {
    abortRef.current = false;
    setRunning(true);
    setPhase("texts");
    setThemeProgress(
      THEMES.map((t) => ({ themeId: t.id, status: "pending" as ThemeStatus })),
    );

    for (const theme of THEMES) {
      if (abortRef.current) break;
      await generateOneText(theme.name, theme.id);
    }

    setRunning(false);
    setPhase("texts_done");
  };

  const handleStartImages = async () => {
    abortRef.current = false;
    setRunning(true);
    setPhase("images");

    const currentProgress = themeProgress.filter(
      (tp) => tp.status === "text_ready" && tp.storyId,
    );

    for (const tp of currentProgress) {
      if (abortRef.current) break;
      await generateOneImages(tp.themeId, tp.storyId!);
    }

    setRunning(false);
    setPhase("all_done");
  };

  const handleStop = () => {
    abortRef.current = true;
  };

  const textReadyCount = themeProgress.filter(
    (t) => t.status === "text_ready" || t.status === "done" || t.status === "generating_images",
  ).length;
  const doneCount = themeProgress.filter((t) => t.status === "done").length;
  const errorCount = themeProgress.filter((t) => t.status === "error").length;
  const totalThemes = THEMES.length;

  const duration = DURATIONS.find((d) => d.value === form.duration);

  // --- Form view ---
  if (phase === "idle") {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="mb-6">
          <Link to="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft size={16} />
              Retour à la bibliothèque
            </Button>
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 text-center"
        >
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary shadow-lg shadow-primary/25">
            <Layers size={28} className="text-white" />
          </div>
          <h2 className="font-display text-2xl font-bold text-primary-dark">
            Générer toutes les histoires
          </h2>
          <p className="mt-1 text-sm text-primary-dark/50">
            Crée automatiquement 1 histoire pour chacun des {totalThemes} thèmes
          </p>
        </motion.div>

        <div className="mb-6 rounded-3xl bg-white p-6 shadow-lg shadow-primary/5 sm:p-8">
          <h3 className="mb-4 font-display text-lg font-bold text-primary-dark">
            Profil de l'enfant
          </h3>
          <ChildForm
            name={form.name}
            age={form.age}
            gender={form.gender}
            onChange={updateField}
          />
        </div>

        <div className="mb-6 rounded-3xl bg-white p-6 shadow-lg shadow-primary/5 sm:p-8">
          <h3 className="mb-4 font-display text-lg font-bold text-primary-dark">
            Durée de chaque histoire
          </h3>
          <DurationPicker
            value={form.duration}
            onChange={(v) => updateField("duration", v)}
          />
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-primary/5 to-secondary/5 p-6 sm:p-8">
          <h3 className="mb-3 font-display text-lg font-bold text-primary-dark">
            Récapitulatif
          </h3>
          <div className="mb-4 space-y-2 text-sm text-primary-dark/70">
            <p>
              <span className="font-semibold">{totalThemes} histoires</span> vont
              être générées pour{" "}
              <span className="font-semibold">{form.name || "..."}</span>,{" "}
              <span className="font-semibold">{form.age} ans</span>,{" "}
              <span className="font-semibold">{form.gender}</span>
            </p>
            <p>
              Durée de chaque histoire :{" "}
              <span className="font-semibold">{duration?.label || `${form.duration} min`}</span>{" "}
              ({duration?.description || ""})
            </p>
            <p className="flex items-center gap-1.5 text-xs text-primary-dark/40">
              <Clock size={12} />
              Les textes sont générés d'abord, puis vous pouvez lancer les illustrations
            </p>
          </div>
          <Button size="lg" onClick={handleStartTexts} disabled={!canStart} className="w-full">
            <Layers size={20} />
            Générer les {totalThemes} textes d'histoires
          </Button>
        </div>
      </div>
    );
  }

  // --- Progress view ---
  const progressPercent =
    phase === "texts" || phase === "texts_done"
      ? Math.round(((textReadyCount + errorCount) / totalThemes) * 100)
      : Math.round(((doneCount + errorCount) / totalThemes) * 100);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <Link to="/">
          <Button variant="ghost" size="sm" disabled={running}>
            <ArrowLeft size={16} />
            Retour
          </Button>
        </Link>
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        {/* Header */}
        <div className="mb-6 text-center">
          <h2 className="font-display text-2xl font-bold text-primary-dark">
            {phase === "texts" && "Génération des textes..."}
            {phase === "texts_done" && "Textes prêts !"}
            {phase === "images" && "Génération des illustrations..."}
            {phase === "all_done" && "Génération terminée !"}
          </h2>
          <p className="mt-1 text-sm text-primary-dark/50">
            {form.name} — {form.age} ans — {duration?.label || `${form.duration} min`}
          </p>
        </div>

        {/* Progress bar */}
        <div className="mb-2 overflow-hidden rounded-full bg-primary/10">
          <motion.div
            className="h-3 rounded-full bg-gradient-to-r from-primary to-secondary"
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
        <p className="mb-6 text-center text-sm font-semibold text-primary-dark/50">
          {phase === "texts" || phase === "texts_done"
            ? `${textReadyCount} / ${totalThemes} textes`
            : `${doneCount} / ${totalThemes} histoires illustrées`}
          {errorCount > 0 && (
            <span className="text-red-400">
              {" "}
              ({errorCount} erreur{errorCount > 1 ? "s" : ""})
            </span>
          )}
        </p>

        {/* Confirmation banner for images */}
        {phase === "texts_done" && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 rounded-2xl bg-gradient-to-r from-secondary/10 to-primary/10 p-5 text-center"
          >
            <p className="mb-3 font-semibold text-primary-dark">
              {textReadyCount} texte{textReadyCount > 1 ? "s" : ""} prêt
              {textReadyCount > 1 ? "s" : ""}. Voulez-vous générer les illustrations ?
            </p>
            <div className="flex items-center justify-center gap-3">
              <Button size="lg" onClick={handleStartImages}>
                <ImagePlus size={20} />
                Générer les illustrations
              </Button>
              <Link to="/">
                <Button variant="ghost">
                  Plus tard
                </Button>
              </Link>
            </div>
          </motion.div>
        )}

        {/* Theme list */}
        <div className="space-y-2">
          {THEMES.map((theme) => {
            const tp = themeProgress.find((t) => t.themeId === theme.id);
            const status = tp?.status || "pending";

            return (
              <motion.div
                key={theme.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 transition-colors ${
                  status === "generating_text" || status === "generating_images"
                    ? "bg-primary/5 ring-2 ring-primary/20"
                    : status === "done"
                      ? "bg-accent-green/5"
                      : status === "text_ready"
                        ? "bg-blue-50"
                        : status === "error"
                          ? "bg-red-50"
                          : "bg-white"
                }`}
              >
                <span className="text-xl">{theme.icon}</span>
                <span className="flex-1 text-sm font-semibold text-primary-dark/80">
                  {theme.name}
                </span>

                {status === "pending" && (
                  <Clock size={16} className="text-primary-dark/20" />
                )}
                {(status === "generating_text" || status === "generating_images") && (
                  <div className="flex items-center gap-2">
                    <span className="max-w-[180px] truncate text-xs text-primary/70">
                      {tp?.message}
                    </span>
                    <Loader2 size={16} className="animate-spin text-primary" />
                  </div>
                )}
                {status === "text_ready" && (
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-600">
                      Texte prêt
                    </span>
                    {tp?.storyId && (
                      <button
                        onClick={() => navigate(`/story/${tp.storyId}`)}
                        className="text-xs font-semibold text-primary underline-offset-2 hover:underline"
                      >
                        Voir
                      </button>
                    )}
                  </div>
                )}
                {status === "done" && (
                  <div className="flex items-center gap-2">
                    <Check size={16} className="text-accent-green" />
                    {tp?.storyId && (
                      <button
                        onClick={() => navigate(`/story/${tp.storyId}`)}
                        className="text-xs font-semibold text-primary underline-offset-2 hover:underline"
                      >
                        Lire
                      </button>
                    )}
                  </div>
                )}
                {status === "error" && (
                  <div className="flex items-center gap-1 text-red-400">
                    <X size={16} />
                    <span className="max-w-[180px] truncate text-xs">{tp?.message}</span>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="mt-8 flex items-center justify-center gap-4">
          {running ? (
            <Button variant="danger" onClick={handleStop}>
              <X size={18} />
              Arrêter
            </Button>
          ) : phase === "all_done" ? (
            <>
              <Link to="/">
                <Button size="lg">
                  <BookOpen size={18} />
                  Voir la bibliothèque
                </Button>
              </Link>
              <Button variant="ghost" onClick={() => { setPhase("idle"); setThemeProgress([]); }}>
                Recommencer
              </Button>
            </>
          ) : null}
        </div>
      </motion.div>
    </div>
  );
}
