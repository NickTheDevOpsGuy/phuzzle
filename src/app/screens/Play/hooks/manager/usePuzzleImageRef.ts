import { useCallback, useRef, useState } from "react";

/**
 * Holds the loaded puzzle image in a ref (read by effects/handlers) and bumps state when it
 * changes so render-time consumers (tray, preview) always re-render with the image.
 */
export function usePuzzleImageRef() {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [, setTick] = useState(0);
  const setImage = useCallback((img: HTMLImageElement | null) => {
    imgRef.current = img;
    setTick((t) => t + 1);
  }, []);
  return { imgRef, setImage };
}
