/** Recognize audio assets without offering playback on textures or meshes. */
export function isAudioPath(path: string): boolean {
  const name = path.split("/").pop() ?? "";
  if (/\/(animation|animations)\//i.test(path)) return false;
  if (/^(sm|sk|t|mi|m)_/i.test(name)) return false;
  return /^(a|sw|sc|sfx|snd|sound|soundwave|soundcue|ms|mss|cue)_/i.test(name) || /\/(audio|sound|sounds|soundwaves|soundcues|metasounds)\//i.test(path);
}

/** Only advertise formats the GitHub parser emits in browser-playable containers. */
export function audioMimeType(format: string, bytes: ArrayBuffer): string | null {
  const codec = format.trim().toUpperCase();
  const magic = String.fromCharCode(...new Uint8Array(bytes, 0, Math.min(12, bytes.byteLength)));
  if (codec.includes("OGG")) return "audio/ogg";
  if (codec === "WAV" || (["PCM", "ADPCM"].includes(codec) && magic.startsWith("RIFF"))) return "audio/wav";
  if (codec === "OPUS" && magic.startsWith("OggS")) return "audio/ogg; codecs=opus";
  return null;
}