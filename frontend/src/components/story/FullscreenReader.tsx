import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

import type { Story } from "../../api/stories";
import { imageUrl } from "../../api/stories";

interface FullscreenReaderProps {
  story: Story;
  startPage?: number;
  onClose: () => void;
}

export default function FullscreenReader({
  story,
  startPage = 0,
  onClose,
}: FullscreenReaderProps) {
  const [idx, setIdx] = useState(startPage);
  const [direction, setDirection] = useState(0);

  const pages = story.pages;
  const page = pages[idx];
  const isFirst = idx === 0;
  const isLast = idx === pages.length - 1;

  const go = useCallback(
    (dir: -1 | 1) => {
      setDirection(dir);
      setIdx((i) => Math.max(0, Math.min(pages.length - 1, i + dir)));
    },
    [pages.length],
  );

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        if (!isLast) go(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (!isFirst) go(-1);
      } else if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [go, isFirst, isLast, onClose]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  if (!page) return null;

  const imgSrc = imageUrl(page.image_path);

  return (
    <div className="fixed inset-0 z-[200] flex flex-col bg-[#0a0118]">
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-2.5 text-white/60 backdrop-blur-sm transition hover:bg-white/20 hover:text-white"
      >
        <X size={22} />
      </button>

      {/* Page counter */}
      <div className="absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-white/60 backdrop-blur-sm">
        {idx + 1} / {pages.length}
      </div>

      {/* Main content area */}
      <div className="relative flex flex-1 overflow-hidden pt-14 pb-0">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={page.id}
            initial={{ opacity: 0, x: direction * 80 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -80 }}
            transition={{ duration: 0.35, ease: "easeInOut" }}
            className={
              /* Mobile: vertical stack / Desktop: side by side */
              "flex h-full w-full flex-col lg:flex-row"
            }
          >
            {/* Illustration */}
            <div className="relative flex-shrink-0 lg:w-1/2 lg:h-full">
              {imgSrc ? (
                <div className="flex h-full items-center justify-center p-4 lg:p-6">
                  <img
                    src={imgSrc}
                    alt={`Page ${page.page_number}`}
                    className="max-h-[40vh] w-auto rounded-2xl object-contain shadow-2xl shadow-black/40 lg:max-h-full lg:max-w-full"
                  />
                </div>
              ) : (
                <div className="flex h-48 items-center justify-center text-6xl lg:h-full">
                  🖼️
                </div>
              )}
            </div>

            {/* Text */}
            <div className="flex flex-1 items-start overflow-y-auto px-6 py-4 lg:items-center lg:px-10 lg:py-8">
              <p className="font-body text-lg leading-relaxed text-white/90 lg:text-xl xl:text-2xl whitespace-pre-line">
                {page.text_content}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Navigation buttons */}
      <div className="flex items-center justify-between px-4 py-4 sm:px-8">
        <button
          onClick={() => go(-1)}
          disabled={isFirst}
          className="flex items-center gap-2 rounded-2xl bg-white/10 px-5 py-3 font-semibold text-white/80 backdrop-blur-sm transition hover:bg-white/20 disabled:opacity-20 disabled:hover:bg-white/10"
        >
          <ChevronLeft size={22} />
          <span className="hidden sm:inline">Précédente</span>
        </button>

        {isLast ? (
          <button
            onClick={onClose}
            className="rounded-2xl bg-primary px-6 py-3 font-bold text-white shadow-lg shadow-primary/30 transition hover:bg-primary-dark"
          >
            Fin de l'histoire
          </button>
        ) : (
          <button
            onClick={() => go(1)}
            className="flex items-center gap-2 rounded-2xl bg-white/10 px-5 py-3 font-semibold text-white/80 backdrop-blur-sm transition hover:bg-white/20"
          >
            <span className="hidden sm:inline">Suivante</span>
            <ChevronRight size={22} />
          </button>
        )}
      </div>

      {/* Touch zones for swipe-like tap navigation */}
      <div
        className="absolute left-0 top-14 h-[calc(100%-8rem)] w-1/5 cursor-pointer lg:w-[10%]"
        onClick={() => !isFirst && go(-1)}
      />
      <div
        className="absolute right-0 top-14 h-[calc(100%-8rem)] w-1/5 cursor-pointer lg:w-[10%]"
        onClick={() => !isLast && go(1)}
      />
    </div>
  );
}
