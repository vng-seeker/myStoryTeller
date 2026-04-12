import { useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import { useStoryStore } from "../store/useStoryStore";
import StoryViewer from "../components/story/StoryViewer";
import Spinner from "../components/ui/Spinner";
import Button from "../components/ui/Button";

export default function ReadPage() {
  const { id } = useParams<{ id: string }>();
  const { currentStory, loading, loadStory, updatePage, deletePage, regenerateImage, clearCurrent } =
    useStoryStore();

  useEffect(() => {
    if (id) loadStory(Number(id));
    return () => clearCurrent();
  }, [id, loadStory, clearCurrent]);

  if (loading || !currentStory) {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Spinner className="h-10 w-10 text-primary" />
        <p className="text-sm text-primary-dark/40">Chargement de l'histoire...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <Link to="/">
          <Button variant="ghost" size="sm">
            <ArrowLeft size={16} />
            Retour à la bibliothèque
          </Button>
        </Link>
      </div>

      <StoryViewer
        story={currentStory}
        onUpdatePage={(pageId, payload) => updatePage(currentStory.id, pageId, payload)}
        onDeletePage={(pageId) => deletePage(currentStory.id, pageId)}
        onRegenerateImage={(pageId, prompt) =>
          regenerateImage(currentStory.id, pageId, prompt)
        }
        onReload={() => loadStory(currentStory.id)}
      />
    </div>
  );
}
