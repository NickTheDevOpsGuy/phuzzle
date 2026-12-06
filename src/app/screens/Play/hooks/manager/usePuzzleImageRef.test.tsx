// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { usePuzzleImageRef } from "./usePuzzleImageRef";

describe("usePuzzleImageRef", () => {
  it("re-renders consumers when the image loads (regression: blank tray thumbnails)", () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders++;
      const api = usePuzzleImageRef();
      return { api, seen: api.imgRef.current };
    });
    const before = renders;
    const img = {} as HTMLImageElement;
    act(() => result.current.api.setImage(img));
    expect(renders).toBeGreaterThan(before);
    expect(result.current.seen).toBe(img);
  });
});
