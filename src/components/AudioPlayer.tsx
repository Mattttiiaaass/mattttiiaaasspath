import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { audioMimeType } from "@/lib/audio-loading";

type AudioWindow = Window & {
  FNAA_CONFIG?: { apiEndpoint: string };
  NovaSparxTextureRuntime?: { resolveAudio(path: string, options: { signal: AbortSignal }): Promise<{ format: string; bytes: ArrayBuffer }> };
};

export default function AudioPlayer({ path, onClose }: { path: string; onClose(): void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [status, setStatus] = useState("Loading audio engine…");
  const [error, setError] = useState("");
  const [src, setSrc] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let closed = false;
    let objectUrl = "";
    let script: HTMLScriptElement | undefined;
    let element: HTMLAudioElement | null = null;
    setError("");
    setSrc("");
    setStatus("Loading audio engine…");
    const timer = window.setTimeout(() => {
      setError("This audio took too long to load. Retry or choose another sound.");
      controller.abort();
    }, 150_000);

    async function run() {
      try {
        const engine = window as AudioWindow;
        engine.FNAA_CONFIG = { apiEndpoint: new URL("/api/public/model-data", window.location.origin).href };
        if (!engine.NovaSparxTextureRuntime) {
          await new Promise<void>((resolve, reject) => {
            script = document.createElement("script");
            script.src = "/vendor/e8uc/novasparx-texture-runtime.js";
            script.onload = () => { script?.remove(); resolve(); };
            script.onerror = () => { script?.remove(); reject(new Error("Audio engine unavailable")); };
            document.head.append(script);
          });
        }
        if (closed || controller.signal.aborted) return;
        setStatus("Reading Fortnite audio… First load can take up to two minutes.");
        const result = await engine.NovaSparxTextureRuntime!.resolveAudio(path, { signal: controller.signal });
        if (closed || controller.signal.aborted) return;
        element = audio.current;
        const mime = audioMimeType(result.format, result.bytes);
        if (!mime || !element?.canPlayType(mime)) {
          setError("This sound was extracted, but its audio format cannot be played in this browser.");
          return;
        }
        objectUrl = URL.createObjectURL(new Blob([result.bytes], { type: mime }));
        setSrc(objectUrl);
        setStatus("Preparing playback…");
      } catch (cause) {
        if (closed || controller.signal.aborted) return;
        console.error("Audio preview failed", cause);
        setError("This audio could not be loaded. Retry or try another sound. Some assets only link to other sounds.");
      } finally {
        window.clearTimeout(timer);
      }
    }
    void run();
    return () => {
      closed = true;
      window.clearTimeout(timer);
      controller.abort("audio-player-closed");
      script?.remove();
      const current = element ?? audio.current;
      current?.pause();
      current?.removeAttribute("src");
      current?.load();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, attempt]);

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-w-xl p-4 sm:p-6">
      <DialogTitle>Audio Player</DialogTitle>
      <DialogDescription className="break-all pr-5 font-mono text-xs">{path}</DialogDescription>
      <div className="flex gap-2">
        <button onClick={onClose} className="rounded-lg border border-border px-3 py-2 text-sm">Back</button>
        <button onClick={() => setAttempt(value => value + 1)} className="rounded-lg border border-border px-3 py-2 text-sm">{error ? "Retry audio" : "Reload audio"}</button>
      </div>
      <audio ref={audio} aria-label="Fortnite audio playback" controls preload="metadata" src={src || undefined}
        className={`w-full ${!src || error ? "hidden" : ""}`}
        onCanPlay={() => setStatus("Audio ready · Press play to listen")}
        onError={() => { if (src) setError("This browser could not play the extracted audio. Try another sound."); }} />
      {error ? <p role="alert" className="text-sm">{error}</p> : <p role="status" className="text-sm text-muted-foreground">{status}</p>}
      <p className="text-xs text-muted-foreground">Sounds load directly in your browser. Playback starts only when you press play.</p>
    </DialogContent>
  </Dialog>;
}