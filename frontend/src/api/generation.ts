export interface GenerateRequest {
  child_name: string;
  child_age: number;
  child_gender: string;
  theme: string;
  custom_theme_details?: string;
  duration_minutes: number;
}

export type SSEEvent = {
  event: string;
  data: string;
};

const STALL_TIMEOUT_MS = 120_000;

function streamSSE(
  url: string,
  options: RequestInit,
  onEvent: (evt: SSEEvent) => void,
  onDone: () => void,
  onError: (err: string) => void,
): AbortController {
  const controller = new AbortController();

  fetch(url, { ...options, signal: controller.signal })
    .then(async (response) => {
      if (!response.ok || !response.body) {
        onError("Erreur de connexion au serveur.");
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      let stallTimer: ReturnType<typeof setTimeout> | null = null;
      const resetStallTimer = () => {
        if (stallTimer) clearTimeout(stallTimer);
        stallTimer = setTimeout(() => {
          controller.abort();
          onError("La connexion au serveur a expiré (aucune donnée reçue depuis 2 min).");
        }, STALL_TIMEOUT_MS);
      };
      resetStallTimer();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          resetStallTimer();

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          let currentEvent = "message";
          for (const line of lines) {
            if (line.startsWith("event: ")) {
              currentEvent = line.slice(7).trim();
            } else if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));
                onEvent({ event: currentEvent, data });
                if (currentEvent === "error") {
                  onError(data);
                }
              } catch {
                // skip malformed data
              }
              currentEvent = "message";
            }
          }
        }
      } finally {
        if (stallTimer) clearTimeout(stallTimer);
      }
      onDone();
    })
    .catch((err) => {
      if (err.name !== "AbortError") {
        onError(err.message || "Erreur réseau.");
      }
    });

  return controller;
}

/** Generate text + images in one shot (legacy) */
export function generateStory(
  payload: GenerateRequest,
  onEvent: (evt: SSEEvent) => void,
  onDone: () => void,
  onError: (err: string) => void,
): AbortController {
  return streamSSE(
    "/api/generate/story",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    onEvent,
    onDone,
    onError,
  );
}

/** Generate story text only — no images */
export function generateStoryText(
  payload: GenerateRequest,
  onEvent: (evt: SSEEvent) => void,
  onDone: () => void,
  onError: (err: string) => void,
): AbortController {
  return streamSSE(
    "/api/generate/story-text",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    onEvent,
    onDone,
    onError,
  );
}

/** Generate images for an existing story */
export function generateImages(
  storyId: number,
  onEvent: (evt: SSEEvent) => void,
  onDone: () => void,
  onError: (err: string) => void,
): AbortController {
  return streamSSE(
    `/api/generate/story/${storyId}/images`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    },
    onEvent,
    onDone,
    onError,
  );
}
