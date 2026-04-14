import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  RefreshCw,
  Trash2,
  Maximize2,
  BookOpen,
  ImagePlus,
  Check,
  Loader2,
  Download,
} from "lucide-react";

import type { Story, StoryPage, ExportFormat } from "../../api/stories";
import { imageUrl, exportStoryUrl } from "../../api/stories";
import { generateImages, type SSEEvent } from "../../api/generation";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import PageEditor from "./PageEditor";
import FullscreenReader from "./FullscreenReader";

interface StoryViewerProps {
  story: Story;
  onUpdatePage: (pageId: number, payload: { text_content?: string; image_prompt?: string }) => Promise<void>;
  onDeletePage: (pageId: number) => Promise<void>;
  onRegenerateImage: (pageId: number, prompt?: string) => Promise<void>;
  onReload?: () => void;
}

export default function StoryViewer({
  story,
  onUpdatePage,
  onDeletePage,
  onRegenerateImage,
  onReload,
}: StoryViewerProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [editingPage, setEditingPage] = useState<StoryPage | null>(null);
  const [fullscreenImg, setFullscreenImg] = useState("");
  const [regenerating, setRegenerating] = useState(false);
  const [reading, setReading] = useState(false);
  const [genImagesRunning, setGenImagesRunning] = useState(false);
  const [genImagesProgress, setGenImagesProgress] = useState<string[]>([]);
  const [genImagesDone, setGenImagesDone] = useState(false);
  const [regenPage, setRegenPage] = useState<StoryPage | null>(null);
  const [regenPrompt, setRegenPrompt] = useState("");
  const [showExportMenu, setShowExportMenu] = useState(false);

  const pages = story.pages;
  const page = pages[currentIdx];

  const prev = useCallback(() => setCurrentIdx((i) => Math.max(0, i - 1)), []);
  const next = useCallback(
    () => setCurrentIdx((i) => Math.min(pages.length - 1, i + 1)),
    [pages.length],
  );

  const openRegenModal = (p: StoryPage) => {
    setRegenPage(p);
    setRegenPrompt(p.image_prompt);
  };

  const handleRegenerate = async () => {
    if (!regenPage) return;
    setRegenerating(true);
    try {
      await onRegenerateImage(regenPage.id, regenPrompt || undefined);
      setRegenPage(null);
    } finally {
      setRegenerating(false);
    }
  };

  const hasNoImages = pages.every((p) => !p.image_path);
  const isTextReady = story.status === "text_ready" || hasNoImages;

  const handleGenerateImages = () => {
    setGenImagesRunning(true);
    setGenImagesProgress([]);
    setGenImagesDone(false);

    generateImages(
      story.id,
      (evt: SSEEvent) => {
        if (evt.event === "progress" || evt.event === "status") {
          setGenImagesProgress((prev) => [...prev, evt.data]);
        }
      },
      () => {
        setGenImagesRunning(false);
        setGenImagesDone(true);
        onReload?.();
      },
      () => {
        setGenImagesRunning(false);
      },
    );
  };

  if (!pages.length) {
    return (
      <div className="flex flex-col items-center py-16 text-primary-dark/40">
        <span className="text-5xl">📭</span>
        <p className="mt-4 font-display text-lg font-semibold">
          Aucune page dans cette histoire
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="mx-auto max-w-3xl">
        {/* Title + Read button + Export */}
        <div className="mb-6 flex flex-col items-center gap-3">
          <h1 className="text-center font-display text-3xl font-bold text-primary-dark">
            {story.title}
          </h1>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button onClick={() => setReading(true)} size="lg">
              <BookOpen size={20} />
              Lire l'histoire
            </Button>
            <div className="relative">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowExportMenu((v) => !v)}
              >
                <Download size={16} />
                Exporter
              </Button>
              {showExportMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowExportMenu(false)} />
                  <div className="absolute right-0 z-50 mt-1 w-48 overflow-hidden rounded-xl bg-white shadow-xl shadow-primary/15 ring-1 ring-primary/10">
                    {(
                      [
                        { fmt: "epub" as ExportFormat, label: "EPUB (liseuse / iPad)" },
                        { fmt: "html" as ExportFormat, label: "HTML (navigateur)" },
                        { fmt: "zip" as ExportFormat, label: "ZIP (réimportable)" },
                      ] as const
                    ).map(({ fmt, label }) => (
                      <a
                        key={fmt}
                        href={exportStoryUrl(story.id, fmt)}
                        download
                        className="block px-4 py-2.5 text-sm font-medium text-primary-dark transition hover:bg-primary/5"
                        onClick={() => setShowExportMenu(false)}
                      >
                        {label}
                      </a>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Image generation banner */}
        {isTextReady && !genImagesDone && (
          <div className="mb-4 rounded-2xl bg-gradient-to-r from-secondary/10 to-primary/10 p-5">
            {genImagesRunning ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 font-semibold text-primary-dark">
                  <Loader2 size={18} className="animate-spin text-primary" />
                  Génération de TOUTES les illustrations...
                </div>
                <div className="space-y-1">
                  {genImagesProgress.map((msg, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-primary-dark/60">
                      <Check size={12} className="text-accent-green" />
                      {msg}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
                <div className="flex-1">
                  <p className="font-semibold text-primary-dark">
                    Les illustrations n'ont pas encore été générées
                  </p>
                  <p className="text-sm text-primary-dark/50">
                    Ceci génèrera une image pour chaque page de l'histoire.
                  </p>
                </div>
                <Button onClick={handleGenerateImages}>
                  <ImagePlus size={18} />
                  Générer toutes les images
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Page viewer */}
        <div className="overflow-hidden rounded-3xl bg-white shadow-xl shadow-primary/10">
          <AnimatePresence mode="wait">
            <motion.div
              key={page.id}
              initial={{ opacity: 0, x: 60 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -60 }}
              transition={{ duration: 0.35 }}
            >
              {/* Illustration */}
              <div
                className="relative aspect-[4/3] cursor-pointer overflow-hidden bg-gradient-to-br from-primary-light/10 to-secondary-light/10"
                onClick={() => {
                  const src = imageUrl(page.image_path);
                  if (src) setFullscreenImg(src);
                }}
              >
                {page.image_path ? (
                  <img
                    src={imageUrl(page.image_path)}
                    alt={`Page ${page.page_number}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-6xl text-primary-dark/10">
                    🖼️
                  </div>
                )}
                <button
                  className="absolute right-3 top-3 rounded-full bg-white/80 p-2 text-primary-dark/50 shadow backdrop-blur transition hover:text-primary-dark"
                  onClick={(e) => {
                    e.stopPropagation();
                    const src = imageUrl(page.image_path);
                    if (src) setFullscreenImg(src);
                  }}
                >
                  <Maximize2 size={16} />
                </button>
              </div>

              {/* Text */}
              <div className="p-6 sm:p-8">
                <p className="font-body text-lg leading-relaxed text-primary-dark/80 whitespace-pre-line">
                  {page.text_content}
                </p>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Page actions */}
          <div className="flex items-center justify-center gap-2 border-t border-primary/5 px-6 py-3">
            <Button variant="ghost" size="sm" onClick={() => setEditingPage(page)}>
              <Pencil size={14} />
              Éditer
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openRegenModal(page)}
            >
              <RefreshCw size={14} />
              Régénérer l'image
            </Button>
            {pages.length > 1 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await onDeletePage(page.id);
                  setCurrentIdx((i) => Math.max(0, i - 1));
                }}
                className="text-red-400 hover:text-red-500"
              >
                <Trash2 size={14} />
                Supprimer
              </Button>
            )}
          </div>
        </div>

        {/* Navigation */}
        <div className="mt-6 flex items-center justify-between">
          <Button variant="ghost" onClick={prev} disabled={currentIdx === 0}>
            <ChevronLeft size={20} />
            Précédente
          </Button>
          <span className="text-sm font-semibold text-primary-dark/40">
            {currentIdx + 1} / {pages.length}
          </span>
          <Button variant="ghost" onClick={next} disabled={currentIdx === pages.length - 1}>
            Suivante
            <ChevronRight size={20} />
          </Button>
        </div>
      </div>

      {/* Edit modal */}
      <Modal
        open={!!editingPage}
        onClose={() => setEditingPage(null)}
        title="Éditer la page"
      >
        {editingPage && (
          <PageEditor
            page={editingPage}
            onSave={async (payload) => {
              await onUpdatePage(editingPage.id, payload);
              setEditingPage(null);
            }}
            onCancel={() => setEditingPage(null)}
          />
        )}
      </Modal>

      {/* Regenerate image modal */}
      <Modal
        open={!!regenPage}
        onClose={() => { if (!regenerating) setRegenPage(null); }}
        title={`Régénérer l'image — Page ${regenPage?.page_number || ""}`}
      >
        {regenPage && (
          <div className="space-y-4">
            {regenPage.image_path && (
              <div className="overflow-hidden rounded-xl">
                <img
                  src={imageUrl(regenPage.image_path)}
                  alt="Image actuelle"
                  className="w-full object-cover"
                />
                <p className="mt-1 text-center text-xs text-primary-dark/30">Image actuelle</p>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-primary-dark/70">
                Prompt de l'illustration
              </label>
              <p className="mb-2 text-xs text-primary-dark/40">
                Modifiez le prompt ci-dessous pour ajuster l'image générée. Le prompt est en anglais.
              </p>
              <textarea
                value={regenPrompt}
                onChange={(e) => setRegenPrompt(e.target.value)}
                rows={5}
                className="w-full rounded-xl border-2 border-primary/10 bg-cream p-3 font-body text-sm text-primary-dark outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/10"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRegenPage(null)}
                disabled={regenerating}
              >
                Annuler
              </Button>
              <Button
                size="sm"
                onClick={handleRegenerate}
                disabled={regenerating || !regenPrompt.trim()}
              >
                {regenerating ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <RefreshCw size={16} />
                )}
                {regenerating ? "Génération..." : "Régénérer cette image"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Fullscreen image */}
      <Modal open={!!fullscreenImg} onClose={() => setFullscreenImg("")}>
        {fullscreenImg && (
          <img
            src={fullscreenImg}
            alt="Illustration"
            className="w-full rounded-2xl"
          />
        )}
      </Modal>

      {/* Fullscreen reading mode */}
      {reading && (
        <FullscreenReader
          story={story}
          startPage={currentIdx}
          onClose={() => setReading(false)}
        />
      )}
    </>
  );
}
