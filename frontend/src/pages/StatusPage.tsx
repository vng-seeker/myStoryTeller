import { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ImagePlus,
  Check,
  Clock,
  Loader2,
  BookOpen,
  AlertCircle,
  FileText,
  RefreshCw,
} from "lucide-react";

import Button from "../components/ui/Button";
import Spinner from "../components/ui/Spinner";
import { fetchStories, type StorySummary } from "../api/stories";
import { generateImages, type SSEEvent } from "../api/generation";

type ImageGenStatus = "idle" | "generating" | "done" | "error";

interface StoryGenState {
  story: StorySummary;
  imageStatus: ImageGenStatus;
  message?: string;
}

export default function StatusPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stories, setStories] = useState<StoryGenState[]>([]);
  const [generatingAll, setGeneratingAll] = useState(false);
  const abortRef = useRef(false);

  const load = async () => {
    setLoading(true);
    try {
      const all = await fetchStories(100, 0);
      setStories((prev) =>
        all.map((s) => {
          const existing = prev.find((p) => p.story.id === s.id);
          if (existing && existing.imageStatus === "generating") {
            return { ...existing, story: s };
          }
          return {
            story: s,
            imageStatus: (existing?.imageStatus ?? "idle") as ImageGenStatus,
            message: existing?.message,
          };
        }),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const hasInProgress = stories.some(
      (s) =>
        s.story.status === "generating" ||
        s.story.status === "generating_images" ||
        s.imageStatus === "generating",
    );
    if (!hasInProgress) return;
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, [stories]);

  const updateStoryState = (id: number, patch: Partial<StoryGenState>) => {
    setStories((prev) =>
      prev.map((s) => (s.story.id === id ? { ...s, ...patch } : s)),
    );
  };

  const generateImagesForOne = (storyId: number): Promise<void> => {
    return new Promise((resolve) => {
      updateStoryState(storyId, { imageStatus: "generating", message: "Démarrage..." });

      generateImages(
        storyId,
        (evt: SSEEvent) => {
          if (evt.event === "progress" || evt.event === "status") {
            updateStoryState(storyId, { message: evt.data });
          }
        },
        () => {
          updateStoryState(storyId, {
            imageStatus: "done",
            message: "Illustrations terminées",
            story: undefined as unknown as StorySummary, // will be merged
          });
          setStories((prev) =>
            prev.map((s) =>
              s.story.id === storyId
                ? { ...s, imageStatus: "done", message: "Terminé", story: { ...s.story, status: "complete" } }
                : s,
            ),
          );
          resolve();
        },
        (err: string) => {
          updateStoryState(storyId, { imageStatus: "error", message: err });
          resolve();
        },
      );
    });
  };

  const handleGenerateAll = async () => {
    abortRef.current = false;
    setGeneratingAll(true);
    const pending = stories.filter(
      (s) =>
        s.story.status === "text_ready" &&
        s.imageStatus !== "generating" &&
        s.imageStatus !== "done",
    );

    for (const s of pending) {
      if (abortRef.current) break;
      await generateImagesForOne(s.story.id);
    }

    setGeneratingAll(false);
  };

  const handleStop = () => {
    abortRef.current = true;
  };

  const textReadyStories = stories.filter((s) => s.story.status === "text_ready" && s.imageStatus !== "done");
  const generatingStories = stories.filter(
    (s) => s.story.status === "generating" || s.story.status === "generating_images" || s.imageStatus === "generating",
  );
  const completeStories = stories.filter(
    (s) => s.story.status === "complete" || s.imageStatus === "done",
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Spinner className="h-10 w-10 text-primary" />
        <p className="text-sm text-primary-dark/40">Chargement...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center justify-between">
        <Link to="/">
          <Button variant="ghost" size="sm">
            <ArrowLeft size={16} />
            Retour
          </Button>
        </Link>
        <Button variant="ghost" size="sm" onClick={load}>
          <RefreshCw size={16} />
          Actualiser
        </Button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 text-center"
      >
        <h2 className="font-display text-2xl font-bold text-primary-dark">
          Suivi des générations
        </h2>
        <p className="mt-1 text-sm text-primary-dark/50">
          {stories.length} histoire{stories.length > 1 ? "s" : ""} au total
        </p>
      </motion.div>

      {/* Summary cards */}
      <div className="mb-8 grid grid-cols-3 gap-3">
        <SummaryCard
          icon={<FileText size={20} />}
          label="Texte prêt"
          count={textReadyStories.length}
          color="bg-blue-50 text-blue-600"
        />
        <SummaryCard
          icon={<Loader2 size={20} className={generatingStories.length > 0 ? "animate-spin" : ""} />}
          label="En cours"
          count={generatingStories.length}
          color="bg-amber-50 text-amber-600"
        />
        <SummaryCard
          icon={<Check size={20} />}
          label="Terminées"
          count={completeStories.length}
          color="bg-green-50 text-accent-green"
        />
      </div>

      {/* Batch images button */}
      {textReadyStories.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 rounded-2xl bg-gradient-to-r from-secondary/10 to-primary/10 p-5 text-center"
        >
          <p className="mb-3 font-semibold text-primary-dark">
            {textReadyStories.length} histoire{textReadyStories.length > 1 ? "s" : ""} en attente
            d'illustrations
          </p>
          {generatingAll ? (
            <Button variant="danger" onClick={handleStop}>
              <Loader2 size={18} className="animate-spin" />
              Arrêter la génération
            </Button>
          ) : (
            <Button size="lg" onClick={handleGenerateAll}>
              <ImagePlus size={20} />
              Générer toutes les illustrations
            </Button>
          )}
        </motion.div>
      )}

      {/* Stories list */}
      {stories.length === 0 ? (
        <div className="py-16 text-center text-primary-dark/40">
          <p className="text-lg font-semibold">Aucune histoire</p>
          <p className="mt-1 text-sm">Créez une histoire pour la voir apparaître ici.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {stories.map((item) => (
            <StoryRow
              key={item.story.id}
              item={item}
              onGenerateImages={() => generateImagesForOne(item.story.id)}
              onNavigate={() => navigate(`/story/${item.story.id}`)}
              disabled={generatingAll}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  count,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  count: number;
  color: string;
}) {
  return (
    <div className={`flex flex-col items-center gap-1 rounded-2xl p-4 ${color}`}>
      {icon}
      <span className="text-2xl font-bold">{count}</span>
      <span className="text-xs font-semibold opacity-70">{label}</span>
    </div>
  );
}

function StoryRow({
  item,
  onGenerateImages,
  onNavigate,
  disabled,
}: {
  item: StoryGenState;
  onGenerateImages: () => void;
  onNavigate: () => void;
  disabled: boolean;
}) {
  const { story, imageStatus, message } = item;
  const isTextReady = story.status === "text_ready" && imageStatus !== "done";
  const isGenerating =
    story.status === "generating" ||
    story.status === "generating_images" ||
    imageStatus === "generating";
  const isComplete = story.status === "complete" || imageStatus === "done";
  const isError = story.status === "error" || imageStatus === "error";

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      className={`flex items-center gap-3 rounded-xl px-4 py-3 transition-colors ${
        isGenerating
          ? "bg-primary/5 ring-2 ring-primary/20"
          : isComplete
            ? "bg-accent-green/5"
            : isTextReady
              ? "bg-blue-50"
              : isError
                ? "bg-red-50"
                : "bg-white"
      }`}
    >
      {/* Status icon */}
      <div className="flex-shrink-0">
        {isGenerating && <Loader2 size={18} className="animate-spin text-primary" />}
        {isComplete && <Check size={18} className="text-accent-green" />}
        {isTextReady && <FileText size={18} className="text-blue-500" />}
        {isError && <AlertCircle size={18} className="text-red-400" />}
        {!isGenerating && !isComplete && !isTextReady && !isError && (
          <Clock size={18} className="text-primary-dark/20" />
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-primary-dark/80 truncate">{story.title}</p>
        <p className="text-xs text-primary-dark/40 truncate">
          {story.child_name} · {story.theme} · {story.duration_minutes} min
          {isGenerating && message && (
            <span className="ml-1 text-primary/70">— {message}</span>
          )}
          {isError && message && (
            <span className="ml-1 text-red-400">— {message}</span>
          )}
        </p>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {isTextReady && !disabled && (
          <button
            onClick={onGenerateImages}
            className="flex items-center gap-1 rounded-lg bg-secondary/10 px-3 py-1.5 text-xs font-semibold text-secondary transition hover:bg-secondary/20"
          >
            <ImagePlus size={14} />
            Illustrer
          </button>
        )}
        <button
          onClick={onNavigate}
          className="flex items-center gap-1 rounded-lg bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
        >
          <BookOpen size={14} />
          {isComplete ? "Lire" : "Voir"}
        </button>
      </div>
    </motion.div>
  );
}
