import { afterEach, describe, expect, test, vi } from "vitest";
import { waitForMaterials } from "../lib/model-loading";

afterEach(() => vi.useRealTimers());

describe("model material loading", () => {
  test("returns loaded materials", async () => {
    expect(await waitForMaterials(Promise.resolve("texture"), new AbortController().signal)).toBe("texture");
  });
  test("failed or absent materials leave geometry usable", async () => {
    const signal = new AbortController().signal;
    expect(await waitForMaterials(Promise.reject(new Error("missing texture")), signal)).toBeNull();
    expect(await waitForMaterials(undefined, signal)).toBeNull();
  });
  test("unfinished textures stop delaying the viewer after 45 seconds", async () => {
    vi.useFakeTimers();
    const result = waitForMaterials(new Promise<string>(() => {}), new AbortController().signal);
    await vi.advanceTimersByTimeAsync(45_000);
    expect(await result).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
  test("closing the viewer cancels its wait immediately", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const result = waitForMaterials(new Promise<string>(() => {}), controller.signal);
    controller.abort();
    expect(await result).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});