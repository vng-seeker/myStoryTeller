import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Clock, Trash2 } from "lucide-react";
import { type StorySummary, imageUrl } from "../../api/stories";

interface StoryCardProps {
  story: StorySummary;
  index: number;
  onDelete: (id: number) => void;
}

export default function StoryCard({ story, index, onDelete }: StoryCardProps) {
  const coverSrc = imageUrl(story.cover_image);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.4 }}
      className="group relative overflow-hidden rounded-2xl bg-white shadow-lg shadow-primary/5 transition-all hover:shadow-xl hover:shadow-primary/10 hover:-translate-y-1"
    >
      <Link to={`/story/${story.id}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-primary-light/20 to-secondary-light/20">
          {coverSrc ? (
            <img
              src={coverSrc}
              alt={story.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-5xl">📖</div>
          )}
          {story.status === "generating" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-sm">
              <div className="rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-primary">
                En cours...
              </div>
            </div>
          )}
          {story.status === "text_ready" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-[2px]">
              <div className="rounded-full bg-blue-500/90 px-4 py-2 text-sm font-semibold text-white">
                Texte prêt — sans images
              </div>
            </div>
          )}
          {story.status === "generating_images" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-sm">
              <div className="rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-secondary">
                Illustrations en cours...
              </div>
            </div>
          )}
        </div>

        <div className="p-4">
          <h3 className="font-display text-base font-bold leading-snug text-primary-dark line-clamp-2">
            {story.title}
          </h3>
          <div className="mt-2 flex items-center gap-3 text-xs text-primary-dark/40">
            <span className="flex items-center gap-1">
              <Clock size={12} />
              {story.duration_minutes} min
            </span>
            <span>{story.theme}</span>
          </div>
          <div className="mt-1 text-xs text-primary-dark/30">
            Pour {story.child_name}, {story.child_age} ans
          </div>
        </div>
      </Link>

      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onDelete(story.id);
        }}
        className="absolute right-2 top-2 rounded-full bg-white/80 p-2 text-red-400 opacity-0 shadow backdrop-blur transition-all hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
        title="Supprimer"
      >
        <Trash2 size={16} />
      </button>
    </motion.div>
  );
}
