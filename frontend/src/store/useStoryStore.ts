import { create } from "zustand";
import {
  fetchStories,
  fetchStory,
  deleteStory as apiDeleteStory,
  updatePage as apiUpdatePage,
  deletePage as apiDeletePage,
  regenerateImage as apiRegenerateImage,
  type Story,
  type StorySummary,
} from "../api/stories";

interface StoryState {
  stories: StorySummary[];
  currentStory: Story | null;
  loading: boolean;

  loadStories: (theme?: string) => Promise<void>;
  loadStory: (id: number) => Promise<void>;
  deleteStory: (id: number) => Promise<void>;
  updatePage: (
    storyId: number,
    pageId: number,
    payload: { text_content?: string; image_prompt?: string },
  ) => Promise<void>;
  deletePage: (storyId: number, pageId: number) => Promise<void>;
  regenerateImage: (
    storyId: number,
    pageId: number,
    prompt?: string,
  ) => Promise<void>;
  clearCurrent: () => void;
}

export const useStoryStore = create<StoryState>((set, get) => ({
  stories: [],
  currentStory: null,
  loading: false,

  loadStories: async (theme?: string) => {
    set({ loading: true });
    try {
      const stories = await fetchStories(50, 0, theme);
      set({ stories });
    } finally {
      set({ loading: false });
    }
  },

  loadStory: async (id: number) => {
    set({ loading: true });
    try {
      const story = await fetchStory(id);
      set({ currentStory: story });
    } finally {
      set({ loading: false });
    }
  },

  deleteStory: async (id: number) => {
    await apiDeleteStory(id);
    set((state) => ({
      stories: state.stories.filter((s) => s.id !== id),
      currentStory:
        state.currentStory?.id === id ? null : state.currentStory,
    }));
  },

  updatePage: async (storyId, pageId, payload) => {
    const updated = await apiUpdatePage(storyId, pageId, payload);
    const current = get().currentStory;
    if (current && current.id === storyId) {
      set({
        currentStory: {
          ...current,
          pages: current.pages.map((p) => (p.id === pageId ? updated : p)),
        },
      });
    }
  },

  deletePage: async (storyId, pageId) => {
    await apiDeletePage(storyId, pageId);
    const current = get().currentStory;
    if (current && current.id === storyId) {
      const pages = current.pages
        .filter((p) => p.id !== pageId)
        .map((p, i) => ({ ...p, page_number: i + 1 }));
      set({ currentStory: { ...current, pages } });
    }
  },

  regenerateImage: async (storyId, pageId, prompt) => {
    const updated = await apiRegenerateImage(storyId, pageId, prompt);
    const current = get().currentStory;
    if (current && current.id === storyId) {
      set({
        currentStory: {
          ...current,
          pages: current.pages.map((p) => (p.id === pageId ? updated : p)),
        },
      });
    }
  },

  clearCurrent: () => set({ currentStory: null }),
}));
