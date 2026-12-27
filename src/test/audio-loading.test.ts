import { describe, expect, test } from "vitest";
import { audioMimeType, isAudioPath } from "../lib/audio-loading";

function bytes(magic: string): ArrayBuffer {
  return new TextEncoder().encode(magic).buffer as ArrayBuffer;
}

describe("audio playback eligibility", () => {
  test("audio names and sound folders qualify, but meshes and textures do not", () => {
    expect(isAudioPath("/Game/Audio/SW_Test.uasset")).toBe(true);
    expect(isAudioPath("/Game/Sounds/Footstep.uasset")).toBe(true);
    expect(isAudioPath("/Game/Sound/Waves/Train_Proto_Bells_Close.uasset")).toBe(true);
    expect(isAudioPath("/Game/Test/A_Test.uasset")).toBe(true);
    expect(isAudioPath("/Game/Audio/SM_Speaker.uasset")).toBe(false);
    expect(isAudioPath("/Game/Sounds/T_Icon.uasset")).toBe(false);
    expect(isAudioPath("/Game/Meshes/SM_Rock.uasset")).toBe(false);
    expect(isAudioPath("/Game/Animation/A_Run.uasset")).toBe(false);
  });
  test("PCM and ADPCM require a WAV container; raw Opus is not playable", () => {
    expect(audioMimeType("WAV", bytes("RIFF"))).toBe("audio/wav");
    expect(audioMimeType("PCM", bytes("RIFF"))).toBe("audio/wav");
    expect(audioMimeType("ADPCM", bytes("raw!"))).toBeNull();
    expect(audioMimeType("PCM", bytes("raw!"))).toBeNull();
    expect(audioMimeType("OPUS", bytes("OggS"))).toBe("audio/ogg; codecs=opus");
    expect(audioMimeType("OPUS", bytes("raw!"))).toBeNull();
    expect(audioMimeType("OGG", bytes("OggS"))).toBe("audio/ogg");
    expect(audioMimeType("BINK", bytes("BIK!"))).toBeNull();
  });
});