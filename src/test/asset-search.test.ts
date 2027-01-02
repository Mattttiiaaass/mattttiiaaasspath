import { describe, expect, test } from "vitest";
import { matchesAsset, readCopiedAssets, searchWords } from "../lib/asset-search";

describe("asset exclusions", () => {
  test("exclude any word, case-insensitively, separated by spaces or commas", () => {
    const excluded = searchWords("  SK_, office  ");
    expect(matchesAsset("/Game/Meshes/SM_BoarOffice.uasset", ["meshes"], excluded, "sm_")).toBe(false);
    expect(matchesAsset("/Game/Meshes/SK_Tree.uasset", ["meshes"], excluded, null)).toBe(false);
    expect(matchesAsset("/Game/Meshes/SM_Tree.uasset", ["meshes"], excluded, "sm_")).toBe(true);
    expect(matchesAsset("/Game/Meshes/SM_Tree.uasset", ["meshes"], [], "sk_")).toBe(false);
    expect(matchesAsset("/Game/Meshes/SM_Tree.uasset", ["office"], [], null)).toBe(false);
  });
  test("clearing exclusions restores matches", () => {
    expect(matchesAsset("/Game/Meshes/SM_Office.uasset", ["meshes"], searchWords(""), null)).toBe(true);
  });
});

describe("device copy history", () => {
  test("multiple raw asset paths survive serialization without depending on display formatting or source", () => {
    const paths = new Set(["FortniteGame/Content/Meshes/SM_Tree.uasset", "FortniteGame/Content/Meshes/SM_Rock.uasset"]);
    expect(readCopiedAssets(JSON.stringify([...paths]))).toEqual(paths);
  });
  test("missing, corrupt or invalid storage is safe", () => {
    expect(readCopiedAssets(null).size).toBe(0);
    expect(readCopiedAssets("broken").size).toBe(0);
    expect(readCopiedAssets('{"path":"test"}').size).toBe(0);
    expect([...readCopiedAssets('["test",null,1,"test"]')]).toEqual(["test"]);
  });
});