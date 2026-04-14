import api from "./client";

export interface StoryPage {
  id: number;
  page_number: number;
  text_content: string;
  image_path: string;
  image_prompt: string;
}

export interface Story {
  id: number;
  title: string;
  child_name: string;
  child_age: number;
  child_gender: string;
  theme: string;
  duration_minutes: number;
  status: string;
  created_at: string;
  updated_at?: string;
  pages: StoryPage[];
}

export interface StorySummary {
  id: number;
  title: string;
  child_name: string;
  child_age: number;
  theme: string;
  duration_minutes: number;
  status: string;
  created_at: string;
  cover_image: string;
}

export async function fetchStories(
  limit = 50,
  offset = 0,
  theme?: string,
): Promise<StorySummary[]> {
  const params: Record<string, string | number> = { limit, offset };
  if (theme) params.theme = theme;
  const { data } = await api.get<StorySummary[]>("/stories/", { params });
  return data;
}

export async function fetchStory(id: number): Promise<Story> {
  const { data } = await api.get<Story>(`/stories/${id}`);
  return data;
}

export async function deleteStory(id: number): Promise<void> {
  await api.delete(`/stories/${id}`);
}

export async function updatePage(
  storyId: number,
  pageId: number,
  payload: { text_content?: string; image_prompt?: string },
): Promise<StoryPage> {
  const { data } = await api.patch<StoryPage>(
    `/stories/${storyId}/pages/${pageId}`,
    payload,
  );
  return data;
}

export async function deletePage(storyId: number, pageId: number): Promise<void> {
  await api.delete(`/stories/${storyId}/pages/${pageId}`);
}

export async function regenerateImage(
  storyId: number,
  pageId: number,
  imagePrompt?: string,
): Promise<StoryPage> {
  const { data } = await api.post<StoryPage>(
    `/stories/${storyId}/pages/${pageId}/regenerate-image`,
    { image_prompt: imagePrompt || null },
  );
  return data;
}

export function imageUrl(path: string): string {
  if (!path) return "";
  return `/images/${path}`;
}

export type ExportFormat = "zip" | "epub" | "html";

export function exportStoryUrl(storyId: number, fmt: ExportFormat = "zip"): string {
  return `/api/stories/${storyId}/export?fmt=${fmt}`;
}

export function exportAllStoriesUrl(fmt: "zip" | "epub" = "zip"): string {
  return `/api/stories/export-all/zip?fmt=${fmt}`;
}

export async function exportSelection(
  storyIds: number[],
  fmt: "zip" | "epub" = "zip",
): Promise<Blob> {
  const { data } = await api.post(
    "/stories/export-selection",
    { story_ids: storyIds, fmt },
    { responseType: "blob" },
  );
  return data;
}

export async function importStory(file: File): Promise<Story> {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post<Story>("/stories/import", form);
  return data;
}
