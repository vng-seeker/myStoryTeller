import { motion } from "framer-motion";
import {
  MapPin,
  User,
  Heart,
  Wand2,
  Palette,
  GraduationCap,
  MessageSquare,
} from "lucide-react";

export interface CustomThemeFields {
  title: string;
  setting: string;
  mainCharacter: string;
  companion: string;
  magicItem: string;
  mood: string;
  lesson: string;
  extraDetails: string;
}

export const EMPTY_CUSTOM_THEME: CustomThemeFields = {
  title: "",
  setting: "",
  mainCharacter: "",
  companion: "",
  magicItem: "",
  mood: "",
  lesson: "",
  extraDetails: "",
};

export function buildCustomThemeDetails(fields: CustomThemeFields): string {
  const lines: string[] = [];
  if (fields.setting) lines.push(`  - Lieu / décor : ${fields.setting}`);
  if (fields.mainCharacter) lines.push(`  - Personnage principal : ${fields.mainCharacter}`);
  if (fields.companion) lines.push(`  - Compagnon / ami : ${fields.companion}`);
  if (fields.magicItem) lines.push(`  - Objet magique ou spécial : ${fields.magicItem}`);
  if (fields.mood) lines.push(`  - Ambiance / ton : ${fields.mood}`);
  if (fields.lesson) lines.push(`  - Leçon / morale : ${fields.lesson}`);
  if (fields.extraDetails) lines.push(`  - Détails supplémentaires : ${fields.extraDetails}`);
  return lines.join("\n");
}

export function customThemeTitle(fields: CustomThemeFields): string {
  return fields.title.trim() || "Thème personnalisé";
}

interface CustomThemeFormProps {
  fields: CustomThemeFields;
  onChange: (fields: CustomThemeFields) => void;
}

const FIELDS: {
  key: keyof CustomThemeFields;
  label: string;
  placeholder: string;
  icon: React.ReactNode;
  multiline?: boolean;
  required?: boolean;
}[] = [
  {
    key: "title",
    label: "Nom du thème",
    placeholder: "Ex : L'aventure de Luna la licorne",
    icon: <Palette size={18} />,
    required: true,
  },
  {
    key: "setting",
    label: "Lieu / Décor",
    placeholder: "Ex : Une forêt magique avec des arbres lumineux",
    icon: <MapPin size={18} />,
  },
  {
    key: "mainCharacter",
    label: "Personnage principal",
    placeholder: "Ex : Un petit renard curieux nommé Rusé",
    icon: <User size={18} />,
  },
  {
    key: "companion",
    label: "Compagnon / Ami",
    placeholder: "Ex : Un oiseau bleu qui adore chanter",
    icon: <Heart size={18} />,
  },
  {
    key: "magicItem",
    label: "Objet magique ou spécial",
    placeholder: "Ex : Une clé dorée qui ouvre des portes secrètes",
    icon: <Wand2 size={18} />,
  },
  {
    key: "mood",
    label: "Ambiance / Ton",
    placeholder: "Ex : Drôle et plein de surprises",
    icon: <Palette size={18} />,
  },
  {
    key: "lesson",
    label: "Leçon / Morale",
    placeholder: "Ex : L'importance de partager avec ses amis",
    icon: <GraduationCap size={18} />,
  },
  {
    key: "extraDetails",
    label: "Détails supplémentaires",
    placeholder: "Tout ce que tu veux ajouter à l'histoire...",
    icon: <MessageSquare size={18} />,
    multiline: true,
  },
];

export default function CustomThemeForm({ fields, onChange }: CustomThemeFormProps) {
  const update = (key: keyof CustomThemeFields, value: string) => {
    onChange({ ...fields, [key]: value });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-primary-dark/50">
        Décris les éléments de ton histoire. Seul le nom est obligatoire, le reste est optionnel.
      </p>

      {FIELDS.map((field, i) => (
        <motion.div
          key={field.key}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.04 }}
        >
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-primary-dark">
            <span className="text-primary/50">{field.icon}</span>
            {field.label}
            {field.required && <span className="text-red-400">*</span>}
          </label>
          {field.multiline ? (
            <textarea
              value={fields[field.key]}
              onChange={(e) => update(field.key, e.target.value)}
              placeholder={field.placeholder}
              rows={3}
              className="w-full rounded-xl border-2 border-primary/10 bg-white px-4 py-2.5 font-body text-sm text-primary-dark outline-none transition-colors placeholder:text-primary-dark/30 focus:border-primary/40 focus:ring-2 focus:ring-primary/10 resize-none"
            />
          ) : (
            <input
              type="text"
              value={fields[field.key]}
              onChange={(e) => update(field.key, e.target.value)}
              placeholder={field.placeholder}
              className="w-full rounded-xl border-2 border-primary/10 bg-white px-4 py-2.5 font-body text-sm text-primary-dark outline-none transition-colors placeholder:text-primary-dark/30 focus:border-primary/40 focus:ring-2 focus:ring-primary/10"
            />
          )}
        </motion.div>
      ))}
    </div>
  );
}
