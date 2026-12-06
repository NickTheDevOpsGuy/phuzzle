import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadImageWithRetry } from "./loadImageWithRetry";

type FakeImg = { onload?: () => void; onerror?: () => void; src: string };

describe("loadImageWithRetry", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setup() {
    const imgs: FakeImg[] = [];
    const createImage = () => {
      const i: FakeImg = { src: "" };
      imgs.push(i);
      return i as unknown as HTMLImageElement;
    };
    const refreshCache = vi.fn().mockResolvedValue(undefined);
    const onLoad = vi.fn();
    const onError = vi.fn();
    return { imgs, createImage, refreshCache, onLoad, onError };
  }

  it("retries once with the same url after refreshing cache, then loads", async () => {
    const t = setup();
    loadImageWithRetry("/assets/a.jpg", t);
    t.imgs[0].onerror?.();
    await vi.advanceTimersByTimeAsync(700);
    expect(t.refreshCache).toHaveBeenCalledWith("/assets/a.jpg");
    expect(t.imgs).toHaveLength(2);
    expect(t.imgs[1].src).toBe("/assets/a.jpg");
    t.imgs[1].onload?.();
    expect(t.onLoad).toHaveBeenCalledTimes(1);
    expect(t.onError).not.toHaveBeenCalled();
  });

  it("reports an error after retries are exhausted", async () => {
    const t = setup();
    loadImageWithRetry("/x.jpg", t);
    t.imgs[0].onerror?.();
    await vi.advanceTimersByTimeAsync(700);
    t.imgs[1].onerror?.();
    expect(t.onError).toHaveBeenCalledTimes(1);
  });

  it("cancel stops callbacks and pending retries", async () => {
    const t = setup();
    const cancel = loadImageWithRetry("/x.jpg", t);
    t.imgs[0].onerror?.();
    cancel();
    await vi.advanceTimersByTimeAsync(700);
    expect(t.imgs).toHaveLength(1);
    expect(t.onError).not.toHaveBeenCalled();
  });
});
