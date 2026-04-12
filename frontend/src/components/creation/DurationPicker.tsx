import { Clock } from "lucide-react";
import { DURATIONS } from "../../lib/themes";

interface DurationPickerProps {
  value: number;
  onChange: (v: number) => void;
}

export default function DurationPicker({ value, onChange }: DurationPickerProps) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {DURATIONS.map((d) => (
        <button
          key={d.value}
          type="button"
          onClick={() => onChange(d.value)}
          className={`flex flex-col items-center gap-2 rounded-2xl p-5 transition-all ${
            value === d.value
              ? "bg-primary text-white shadow-lg shadow-primary/30 scale-[1.05]"
              : "bg-white border-2 border-primary/10 text-primary-dark/70 hover:border-primary/30 hover:scale-[1.02]"
          }`}
        >
          <Clock size={24} />
          <span className="text-lg font-bold">{d.label}</span>
          <span className={`text-xs ${value === d.value ? "text-white/80" : "text-primary-dark/40"}`}>
            {d.description}
          </span>
        </button>
      ))}
    </div>
  );
}
