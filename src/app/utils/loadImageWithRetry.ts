/**
 * Load an image URL, retrying once if the first attempt fails.
 * The retry first refreshes the HTTP cache entry (cache: "reload") so a bad cached
 * response can't fail the retry too, then loads the SAME url (callers key saves on it).
 */
export type LoadImageOptions = {
  onLoad: (img: HTMLImageElement) => void;
  onError: () => void;
  retries?: number;
  retryDelayMs?: number;
  createImage?: () => HTMLImageElement;
  refreshCache?: (url: string) => Promise<unknown>;
};

export function loadImageWithRetry(url: string, opts: LoadImageOptions): () => void {
  const {
    onLoad,
    onError,
    retries = 1,
    retryDelayMs = 600,
    createImage = () => new Image(),
    refreshCache = (u) => fetch(u, { cache: "reload" }),
  } = opts;
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const attempt = (left: number) => {
    const img = createImage();
    img.onload = () => {
      if (!cancelled) onLoad(img);
    };
    img.onerror = () => {
      if (cancelled) return;
      if (left <= 0) {
        onError();
        return;
      }
      timer = setTimeout(() => {
        void Promise.resolve()
          .then(() => refreshCache(url))
          .catch(() => undefined)
          .then(() => {
            if (!cancelled) attempt(left - 1);
          });
      }, retryDelayMs);
    };
    img.src = url;
  };

  attempt(retries);
  return () => {
    cancelled = true;
    if (timer) clearTimeout(timer);
  };
}
