import { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  PlusCircle,
  BookOpen,
  Search,
  Layers,
  Upload,
  Download,
  CheckSquare,
  Square,
  X,
} from "lucide-react";

import { useStoryStore } from "../store/useStoryStore";
import {
  importStory,
  exportAllStoriesUrl,
  exportSelection,
} from "../api/stories";
import StoryCard from "../components/story/StoryCard";
import Spinner from "../components/ui/Spinner";
import Button from "../components/ui/Button";
import { THEMES } from "../lib/themes";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function HomePage() {
  const navigate = useNavigate();
  const { stories, loading, loadStories, deleteStory } = useStoryStore();
  const [themeFilter, setThemeFilter] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [showExportAllMenu, setShowExportAllMenu] = useState(false);
  const [showSelExportMenu, setShowSelExportMenu] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    loadStories(themeFilter || undefined);
  }, [loadStories, themeFilter]);

  useEffect(() => {
    const hasInProgress = stories.some(
      (s) =>
        s.status === "generating" ||
        s.status === "generating_images" ||
        s.status === "text_ready",
    );
    if (!hasInProgress) return;
    const interval = setInterval(() => {
      loadStories(themeFilter || undefined);
    }, 5000);
    return () => clearInterval(interval);
  }, [stories, loadStories, themeFilter]);

  const handleDelete = async (id: number) => {
    if (confirmDelete === id) {
      await deleteStory(id);
      setConfirmDelete(null);
    } else {
      setConfirmDelete(id);
      setTimeout(() => setConfirmDelete(null), 3000);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportError("");
    try {
      const story = await importStory(file);
      navigate(`/story/${story.id}`);
    } catch {
      setImportError(
        "Échec de l'import. Vérifiez que le fichier est un export valide.",
      );
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () =>
    setSelected(new Set(stories.map((s) => s.id)));

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelected(new Set());
  };

  const handleExportSelection = async (fmt: "zip" | "epub") => {
    if (selected.size === 0) return;
    setExporting(true);
    setShowSelExportMenu(false);
    try {
      const blob = await exportSelection(Array.from(selected), fmt);
      downloadBlob(blob, `histoires-selection.zip`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      {/* Hero */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 text-center"
      >
        <h2 className="font-display text-3xl font-bold text-primary-dark sm:text-4xl">
          Ma bibliothèque
        </h2>
        <p className="mt-2 text-primary-dark/50">
          Toutes les histoires magiques créées pour tes enfants
        </p>
      </motion.div>

      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 sm:max-w-xs">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-primary-dark/30"
            size={18}
          />
          <select
            value={themeFilter}
            onChange={(e) => setThemeFilter(e.target.value)}
            className="w-full rounded-xl border-2 border-primary/10 bg-white py-2.5 pl-10 pr-4 text-sm font-medium text-primary-dark outline-none transition focus:border-primary/30"
          >
            <option value="">Tous les thèmes</option>
            {THEMES.map((t) => (
              <option key={t.id} value={t.name}>
                {t.icon} {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/create">
            <Button>
              <PlusCircle size={18} />
              Nouvelle histoire
            </Button>
          </Link>
          <Link to="/batch">
            <Button variant="secondary">
              <Layers size={18} />
              Tous les thèmes
            </Button>
          </Link>
          <Button
            variant="ghost"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
          >
            <Upload size={18} />
            {importing ? "Import..." : "Importer"}
          </Button>

          {stories.length > 0 && (
            <>
              {/* Export all with format menu */}
              <div className="relative">
                <Button
                  variant="ghost"
                  onClick={() => setShowExportAllMenu((v) => !v)}
                >
                  <Download size={18} />
                  Tout exporter
                </Button>
                {showExportAllMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setShowExportAllMenu(false)}
                    />
                    <div className="absolute right-0 z-50 mt-1 w-52 overflow-hidden rounded-xl bg-white shadow-xl shadow-primary/15 ring-1 ring-primary/10">
                      {(
                        [
                          { fmt: "epub" as const, label: "EPUB (liseuse / iPad)" },
                          { fmt: "zip" as const, label: "ZIP (réimportable)" },
                        ] as const
                      ).map(({ fmt, label }) => (
                        <a
                          key={fmt}
                          href={exportAllStoriesUrl(fmt)}
                          download
                          className="block px-4 py-2.5 text-sm font-medium text-primary-dark transition hover:bg-primary/5"
                          onClick={() => setShowExportAllMenu(false)}
                        >
                          {label}
                        </a>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Selection mode toggle */}
              {!selectMode ? (
                <Button variant="ghost" onClick={() => setSelectMode(true)}>
                  <CheckSquare size={18} />
                  Sélectionner
                </Button>
              ) : (
                <Button variant="ghost" onClick={exitSelectMode}>
                  <X size={18} />
                  Annuler
                </Button>
              )}
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".zip"
            onChange={handleImport}
            className="hidden"
          />
        </div>
      </div>

      {/* Selection toolbar */}
      {selectMode && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-primary/5 px-4 py-3">
          <span className="text-sm font-semibold text-primary-dark">
            {selected.size} sélectionnée{selected.size > 1 ? "s" : ""}
          </span>
          <Button variant="ghost" size="sm" onClick={selectAll}>
            Tout sélectionner
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelected(new Set())}
            disabled={selected.size === 0}
          >
            Tout désélectionner
          </Button>

          {/* Export selection with format menu */}
          <div className="relative ml-auto">
            <Button
              variant="secondary"
              size="sm"
              disabled={selected.size === 0 || exporting}
              onClick={() => setShowSelExportMenu((v) => !v)}
            >
              <Download size={16} />
              {exporting
                ? "Export..."
                : `Exporter ${selected.size > 0 ? `(${selected.size})` : ""}`}
            </Button>
            {showSelExportMenu && selected.size > 0 && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowSelExportMenu(false)}
                />
                <div className="absolute right-0 z-50 mt-1 w-52 overflow-hidden rounded-xl bg-white shadow-xl shadow-primary/15 ring-1 ring-primary/10">
                  {(
                    [
                      { fmt: "epub" as const, label: "EPUB (liseuse / iPad)" },
                      { fmt: "zip" as const, label: "ZIP (réimportable)" },
                    ] as const
                  ).map(({ fmt, label }) => (
                    <button
                      key={fmt}
                      className="block w-full px-4 py-2.5 text-left text-sm font-medium text-primary-dark transition hover:bg-primary/5"
                      onClick={() => handleExportSelection(fmt)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Import error */}
      {importError && (
        <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">
          {importError}
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-10 w-10 text-primary" />
        </div>
      ) : stories.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-4 py-20"
        >
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/5">
            <BookOpen size={48} className="text-primary/30" />
          </div>
          <h3 className="font-display text-xl font-bold text-primary-dark/50">
            Aucune histoire pour le moment
          </h3>
          <p className="text-sm text-primary-dark/30">
            Crée ta première histoire magique !
          </p>
          <Link to="/create">
            <Button size="lg">
              <PlusCircle size={20} />
              Créer une histoire
            </Button>
          </Link>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {stories.map((story, i) => (
            <div key={story.id} className="relative">
              {selectMode && (
                <button
                  onClick={() => toggleSelect(story.id)}
                  className="absolute left-2 top-2 z-10 rounded-lg bg-white/90 p-1.5 shadow backdrop-blur transition hover:bg-white"
                >
                  {selected.has(story.id) ? (
                    <CheckSquare size={22} className="text-primary" />
                  ) : (
                    <Square size={22} className="text-primary-dark/30" />
                  )}
                </button>
              )}
              <div
                className={
                  selectMode && selected.has(story.id)
                    ? "rounded-2xl ring-3 ring-primary/40 ring-offset-2"
                    : ""
                }
              >
                <StoryCard
                  story={story}
                  index={i}
                  onDelete={handleDelete}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
