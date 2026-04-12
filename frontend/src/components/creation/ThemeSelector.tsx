import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { THEMES } from "../../lib/themes";

export const CUSTOM_THEME_ID = "__custom__";

interface ThemeSelectorProps {
  selected: string;
  onSelect: (themeId: string) => void;
}

export default function ThemeSelector({ selected, onSelect }: ThemeSelectorProps) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
      {/* Custom theme — always first */}
      <motion.button
        type="button"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0 }}
        onClick={() => onSelect(CUSTOM_THEME_ID)}
        className={`group relative flex flex-col items-center gap-2 rounded-2xl p-4 transition-all ${
          selected === CUSTOM_THEME_ID
            ? "bg-primary text-white shadow-lg shadow-primary/30 scale-[1.05]"
            : "bg-gradient-to-br from-violet-100 to-fuchsia-50 hover:scale-[1.03] hover:shadow-md border-2 border-dashed border-primary/30"
        }`}
      >
        <Sparkles size={28} className={selected === CUSTOM_THEME_ID ? "text-white" : "text-primary"} />
        <span className="text-center text-xs font-semibold leading-tight">
          Thème personnalisé
        </span>
      </motion.button>

      {THEMES.map((theme, i) => (
        <motion.button
          key={theme.id}
          type="button"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: (i + 1) * 0.03 }}
          onClick={() => onSelect(theme.id)}
          className={`group relative flex flex-col items-center gap-2 rounded-2xl p-4 transition-all ${
            selected === theme.id
              ? "bg-primary text-white shadow-lg shadow-primary/30 scale-[1.05]"
              : `bg-gradient-to-br ${theme.bgGradient} hover:scale-[1.03] hover:shadow-md border-2 border-transparent`
          }`}
        >
          <span className="text-3xl">{theme.icon}</span>
          <span className="text-center text-xs font-semibold leading-tight">
            {theme.name}
          </span>
        </motion.button>
      ))}
    </div>
  );
}
