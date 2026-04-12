import { Baby } from "lucide-react";

interface ChildFormProps {
  name: string;
  age: number;
  gender: string;
  onChange: (field: string, value: string | number) => void;
}

export default function ChildForm({ name, age, gender, onChange }: ChildFormProps) {
  return (
    <div className="space-y-6">
      <div>
        <label className="mb-2 block font-display text-sm font-semibold text-primary-dark">
          Prénom de l'enfant
        </label>
        <div className="relative">
          <Baby className="absolute left-3 top-1/2 -translate-y-1/2 text-primary/40" size={20} />
          <input
            type="text"
            value={name}
            onChange={(e) => onChange("name", e.target.value)}
            placeholder="Prénom..."
            className="w-full rounded-xl border-2 border-primary/10 bg-white py-3 pl-10 pr-4 font-body text-primary-dark outline-none transition-colors placeholder:text-primary-dark/30 focus:border-primary/40 focus:ring-2 focus:ring-primary/10"
          />
        </div>
      </div>

      <div>
        <label className="mb-2 block font-display text-sm font-semibold text-primary-dark">
          Âge
        </label>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => onChange("age", a)}
              className={`flex h-11 w-11 items-center justify-center rounded-xl font-bold transition-all ${
                age === a
                  ? "bg-primary text-white shadow-md shadow-primary/25 scale-110"
                  : "bg-white text-primary-dark/70 border-2 border-primary/10 hover:border-primary/30"
              }`}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-2 block font-display text-sm font-semibold text-primary-dark">
          Sexe
        </label>
        <div className="flex gap-3">
          {[
            { value: "garçon", label: "Garçon", icon: "👦" },
            { value: "fille", label: "Fille", icon: "👧" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange("gender", opt.value)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3.5 font-semibold transition-all ${
                gender === opt.value
                  ? "bg-primary text-white shadow-md shadow-primary/25 scale-[1.02]"
                  : "bg-white text-primary-dark/70 border-2 border-primary/10 hover:border-primary/30"
              }`}
            >
              <span className="text-xl">{opt.icon}</span>
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
