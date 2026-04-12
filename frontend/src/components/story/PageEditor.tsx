import { useState } from "react";
import { Save, X } from "lucide-react";
import Button from "../ui/Button";
import type { StoryPage } from "../../api/stories";

interface PageEditorProps {
  page: StoryPage;
  onSave: (payload: { text_content?: string; image_prompt?: string }) => Promise<void>;
  onCancel: () => void;
}

export default function PageEditor({ page, onSave, onCancel }: PageEditorProps) {
  const [text, setText] = useState(page.text_content);
  const [prompt, setPrompt] = useState(page.image_prompt);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: { text_content?: string; image_prompt?: string } = {};
      if (text !== page.text_content) payload.text_content = text;
      if (prompt !== page.image_prompt) payload.image_prompt = prompt;
      await onSave(payload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-1.5 block text-sm font-semibold text-primary-dark/70">
          Texte de la page
        </label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          className="w-full rounded-xl border-2 border-primary/10 bg-cream p-3 font-body text-primary-dark outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/10"
        />
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-semibold text-primary-dark/70">
          Prompt de l'illustration
        </label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          className="w-full rounded-xl border-2 border-primary/10 bg-cream p-3 font-body text-sm text-primary-dark outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/10"
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          <X size={16} />
          Annuler
        </Button>
        <Button size="sm" onClick={handleSave} disabled={saving}>
          <Save size={16} />
          Enregistrer
        </Button>
      </div>
    </div>
  );
}
