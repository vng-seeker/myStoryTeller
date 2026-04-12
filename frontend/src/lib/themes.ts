export interface Theme {
  id: string;
  name: string;
  icon: string;
  color: string;
  bgGradient: string;
}

export const THEMES: Theme[] = [
  { id: "aventure-foret", name: "Aventure en forêt", icon: "🌲", color: "#34D399", bgGradient: "from-green-100 to-green-50" },
  { id: "animaux-ferme", name: "Animaux de la ferme", icon: "🐄", color: "#FB923C", bgGradient: "from-orange-100 to-orange-50" },
  { id: "espace", name: "Voyage dans l'espace", icon: "🚀", color: "#818CF8", bgGradient: "from-indigo-100 to-indigo-50" },
  { id: "ocean", name: "Sous l'océan", icon: "🐠", color: "#60A5FA", bgGradient: "from-blue-100 to-blue-50" },
  { id: "contes-fees", name: "Contes de fées", icon: "🧚", color: "#F472B6", bgGradient: "from-pink-100 to-pink-50" },
  { id: "dinosaures", name: "Dinosaures", icon: "🦕", color: "#A78BFA", bgGradient: "from-violet-100 to-violet-50" },
  { id: "pirates", name: "Pirates et trésors", icon: "🏴‍☠️", color: "#FBBF24", bgGradient: "from-amber-100 to-amber-50" },
  { id: "robots", name: "Robots et inventions", icon: "🤖", color: "#94A3B8", bgGradient: "from-slate-100 to-slate-50" },
  { id: "foret-enchantee", name: "Forêt enchantée", icon: "✨", color: "#A78BFA", bgGradient: "from-purple-100 to-purple-50" },
  { id: "super-heros", name: "Super-héros du quotidien", icon: "🦸", color: "#EF4444", bgGradient: "from-red-100 to-red-50" },
  { id: "saisons", name: "Les saisons", icon: "🍂", color: "#F59E0B", bgGradient: "from-yellow-100 to-yellow-50" },
  { id: "dragons", name: "Dragons amicaux", icon: "🐉", color: "#10B981", bgGradient: "from-emerald-100 to-emerald-50" },
  { id: "amitie", name: "L'amitié", icon: "🤝", color: "#F472B6", bgGradient: "from-rose-100 to-rose-50" },
  { id: "musique", name: "La musique magique", icon: "🎵", color: "#8B5CF6", bgGradient: "from-violet-100 to-violet-50" },
  { id: "cuisine", name: "Petits cuisiniers", icon: "👨‍🍳", color: "#FB923C", bgGradient: "from-orange-100 to-orange-50" },
  { id: "cirque", name: "Le cirque merveilleux", icon: "🎪", color: "#EC4899", bgGradient: "from-fuchsia-100 to-fuchsia-50" },
  { id: "tour-monde", name: "Tour du monde", icon: "🌍", color: "#14B8A6", bgGradient: "from-teal-100 to-teal-50" },
  { id: "sport", name: "Petits sportifs", icon: "⚽", color: "#22C55E", bgGradient: "from-green-100 to-green-50" },
  { id: "jardin", name: "Jardin secret", icon: "🌸", color: "#F9A8D4", bgGradient: "from-pink-100 to-pink-50" },
  { id: "reves", name: "Pays des rêves", icon: "🌙", color: "#818CF8", bgGradient: "from-indigo-100 to-indigo-50" },
];

export const DURATIONS = [
  { value: 5, label: "5 min", description: "Histoire courte — 5 pages" },
  { value: 10, label: "10 min", description: "Histoire moyenne — 8 pages" },
  { value: 15, label: "15 min", description: "Histoire longue — 12 pages" },
  { value: 20, label: "20 min", description: "Grande aventure — 16 pages" },
];
