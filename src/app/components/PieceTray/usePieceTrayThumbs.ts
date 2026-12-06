/**
 * usePieceTrayThumbs – batched thumbnail generation for tray pieces.
 * Effect key is stable when only board pieces change (e.g. rotate on canvas)
 * so tray thumbs don't flicker or "spin" during canvas rotation.
 */
import { useState, useEffect, useMemo, useRef } from "react";
import type { Piece } from "@/puzzle/core/types";
import { renderTrayPiece } from "@/puzzle/canvas/render/renderTrayPiece";
import { canvasToObjectUrl, revokeObjectUrls, yieldToMainThread } from "@/utils/async";

const BATCH_SIZE = 8;

/** Stable key: only changes when tray piece set or their rotations change. */
function trayVisualKey(displayed: Piece[]): string {
  return displayed
    .map((p) => `${p.id}:${p.rotation}`)
    .sort()
    .join(",");
}

export function usePieceTrayThumbs(
  displayed: Piece[],
  image: HTMLImageElement | null,
  grid: { rows: number; cols: number },
  thumbSize: number,
  compact: boolean,
) {
  const [thumbsById, setThumbsById] = useState<Map<string, string>>(new Map());
  const [imageLoadCount, setImageLoadCount] = useState(0);
  const displayedRef = useRef(displayed);
  const urlsRef = useRef<Map<string, string>>(new Map());
  displayedRef.current = displayed;

  const key = useMemo(() => trayVisualKey(displayed), [displayed]);

  useEffect(() => {
    // Revoke only after the cleared state has rendered, so no <img> points at a dead blob URL.
    const releaseStale = () => {
      const stale = [...urlsRef.current.values()];
      urlsRef.current = new Map();
      setThumbsById(new Map());
      if (stale.length > 0) {
        window.setTimeout(() => revokeObjectUrls(stale), 250);
      }
    };
    if (!image || displayed.length === 0) {
      releaseStale();
      return;
    }
    if (!image.complete || image.naturalWidth === 0) {
      // Not decoded yet: wait for load. On error the tray keeps its placeholders (no retry loop).
      const onLoad = () => setImageLoadCount((c) => c + 1);
      image.addEventListener("load", onLoad);
      return () => image.removeEventListener("load", onLoad);
    }

    // Keep only a small inset so the rendered piece remains visually large in tray slots.
    const inset = compact ? 4 : 3;
    const maxW = Math.max(24, thumbSize - inset * 2);
    const maxH = Math.max(24, thumbSize - inset * 2);
    const assembledW = grid.cols * (displayed[0]?.tileW ?? 1);
    const assembledH = grid.rows * (displayed[0]?.tileH ?? 1);

    const renderOne = async (p: Piece): Promise<string | null> => {
      try {
        if (!p.w || !p.h || p.w <= 0 || p.h <= 0) return null;
        // Use the larger dimension to ensure square canvas fits rotated piece
        const maxPieceDim = Math.max(p.w, p.h);
        const baseScale = Math.min(maxW / maxPieceDim, maxH / maxPieceDim);
        // Slightly over-scale so tray pieces are easier to see/tap on mobile.
        const boostedScale = baseScale * (compact ? 1.16 : 1.12);
        const scale = Math.min(
          boostedScale,
          (maxW + 10) / maxPieceDim,
          (maxH + 10) / maxPieceDim,
        );
        if (!Number.isFinite(scale) || scale <= 0) return null;
        const c = renderTrayPiece(p, image, assembledW, assembledH, scale);
        return await canvasToObjectUrl(c, "image/png");
      } catch {
        return null;
      }
    };

    releaseStale();
    let cancelled = false;
    let index = 0;
    const batchSize = displayed.length >= 64 ? BATCH_SIZE : 12;

    const processBatch = async () => {
      if (cancelled) return;
      const current = displayedRef.current;
      const nextEntries: Array<readonly [string, string]> = [];
      const end = Math.min(index + batchSize, current.length);
      await yieldToMainThread();
      for (let i = index; i < end; i++) {
        const p = current[i];
        const data = await renderOne(p);
        if (data) nextEntries.push([p.id, data]);
      }
      if (cancelled) {
        revokeObjectUrls(nextEntries.map(([, url]) => url));
        return;
      }
      // Update the ref eagerly (not inside a state updater) so cleanup always sees every URL.
      const merged = new Map(urlsRef.current);
      for (const [id, url] of nextEntries) merged.set(id, url);
      urlsRef.current = merged;
      setThumbsById(merged);
      index += batchSize;
      if (index < displayedRef.current.length) {
        requestAnimationFrame(() => {
          void processBatch();
        });
      }
    };

    void processBatch();
    return () => {
      cancelled = true;
    };
    // grid.rows/cols (not the grid object) so a fresh-but-equal object doesn't regenerate every thumb.
  }, [key, image, grid.rows, grid.cols, thumbSize, compact, imageLoadCount]);

  useEffect(() => {
    return () => {
      revokeObjectUrls(urlsRef.current.values());
      urlsRef.current = new Map();
    };
  }, []);

  return thumbsById;
}
