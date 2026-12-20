import { describe, expect, test } from "bun:test";
import { isMeshPath, modelRange, publicModelUrl, validRuntimePath } from "../lib/model-source";

describe("Fortnite model sources", () => {
  test("only SM and SK filenames qualify as meshes", () => {
    expect(isMeshPath("/Game/Meshes/SM_Rock.uasset")).toBe(true);
    expect(isMeshPath("/Game/Characters/SK_Player.uasset")).toBe(true);
    expect(isMeshPath("/Game/Meshes/T_Rock.uasset")).toBe(false);
  });
  test("runtime files cannot traverse folders", () => {
    expect(validRuntimePath("_framework/dotnet.js")).toBe(true);
    expect(validRuntimePath("../config.json")).toBe(false);
    expect(validRuntimePath("https://example.com/a.js")).toBe(false);
  });
  test("only public Fortnite manifest and chunk URLs are allowed", () => {
    expect(publicModelUrl("https://fortnite-direct.dillycdn.com/manifests/test.manifest").hostname).toBe("fortnite-direct.dillycdn.com");
    expect(() => publicModelUrl("https://localhost/private.manifest")).toThrow();
    expect(() => publicModelUrl("https://fortnite-direct.dillycdn.com/secret")).toThrow();
    expect(() => publicModelUrl("https://fortnite-direct.dillycdn.com/manifests/test.manifest?token=x")).toThrow();
  });
  test("byte reads are bounded to four MiB", () => {
    expect(modelRange("0", "4194303")).toBe("bytes=0-4194303");
    expect(() => modelRange("0", "4194304")).toThrow();
    expect(() => modelRange("10", "0")).toThrow();
    expect(() => modelRange(null, "1")).toThrow();
  });
});