import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { waitForMaterials } from "@/lib/model-loading";

type MeshManifest = { geometry: { positions: Float32Array; indices: Uint32Array }; [key: string]: unknown };
type MeshResult = { manifest: MeshManifest; materialPromise?: Promise<MeshResult>; missingMaterials?: number[] };
type Viewer = { dispose(): void; reset(): void; zoomBy(factor: number): void; toggleWireframe(): boolean; triangleCount: number };
type EngineWindow = Window & {
  FNAA_CONFIG?: { apiEndpoint: string };
  NovaSparxTextureRuntime?: { resolveMeshImage(path: string, options: { signal: AbortSignal; interactive: boolean; maxMaterialSize: number }): Promise<MeshResult> };
  NovaSparxRenderer?: { mount(manifest: MeshManifest, host: HTMLElement, options: { signal: AbortSignal }): Promise<Viewer> };
};

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => { script.remove(); resolve(); };
    script.onerror = () => { script.remove(); reject(new Error("The 3D viewer could not be loaded. Please retry.")); };
    document.head.append(script);
  });
}

export default function ModelViewer({ path, onClose }: { path: string; onClose(): void }) {
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const [status, setStatus] = useState("Loading 3D engine…");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let closed = false;
    let currentViewer: Viewer | null = null;
    setReady(false);
    setError("");
    setWireframe(false);
    const timeout = window.setTimeout(() => {
      setError("This model took too long to load. Retry or choose another mesh.");
      controller.abort();
    }, 150000);
    async function run() {
      try {
        const engine = window as EngineWindow;
        engine.FNAA_CONFIG = { apiEndpoint: new URL("/api/public/model-data", window.location.origin).href };
        setStatus("Loading 3D engine…");
        if (!engine.NovaSparxRenderer) await loadScript("/vendor/e8uc/novasparx-renderer.js");
        if (closed) return;
        if (!engine.NovaSparxTextureRuntime) await loadScript("/vendor/e8uc/novasparx-texture-runtime.js");
        if (closed) return;
        setStatus("Reading Fortnite mesh… First load can take up to two minutes.");
        const result = await engine.NovaSparxTextureRuntime!.resolveMeshImage(path, {
          signal: controller.signal, interactive: true, maxMaterialSize: 512,
        });
        // Attach a rejection handler immediately, even if rendering fails or the dialog closes.
        const materials = result.materialPromise?.catch(() => null);
        if (closed || !host.current) return;
        setStatus("Drawing model…");
        currentViewer = await engine.NovaSparxRenderer!.mount(result.manifest, host.current, { signal: controller.signal });
        if (closed) { currentViewer.dispose(); return; }
        viewer.current = currentViewer;
        window.clearTimeout(timeout);
        setReady(true);
        setStatus(`${viewer.current.triangleCount.toLocaleString()} triangles · Loading materials…`);
        const upgraded = await waitForMaterials(materials, controller.signal);
        if (closed) return;
        if (upgraded && host.current) {
          try {
            // Keep the first model visible until its textured replacement is ready.
            const replacement = await engine.NovaSparxRenderer!.mount(upgraded.manifest, host.current, { signal: controller.signal });
            if (closed) { replacement.dispose(); return; }
            currentViewer?.dispose();
            currentViewer = replacement;
            viewer.current = replacement;
            setWireframe(false);
          } catch (cause) {
            if (closed) return;
            console.warn("Model materials could not be drawn", cause);
            setStatus(`${currentViewer?.triangleCount.toLocaleString()} triangles · Geometry loaded; materials could not be displayed`);
            return;
          }
        }
        const finalResult = upgraded ?? result;
        const hasMaterials = upgraded ? !upgraded.missingMaterials?.length : !result.materialPromise && !result.missingMaterials?.length;
        setStatus(`${viewer.current.triangleCount.toLocaleString()} triangles · ${hasMaterials ? "Model loaded" : `Geometry loaded; ${finalResult.missingMaterials?.length ? `${finalResult.missingMaterials.length} material(s) unavailable` : "some materials may be unavailable"}`}`);
        window.clearTimeout(timeout);
      } catch (cause) {
        if (closed || controller.signal.aborted) return;
        window.clearTimeout(timeout);
        console.error("Mesh preview failed", cause);
        setError(cause instanceof Error ? cause.message : "This mesh could not be loaded. Try another model.");
      }
    }
    void run();
    return () => {
      closed = true;
      window.clearTimeout(timeout);
      controller.abort("viewer-closed");
      currentViewer?.dispose();
      if (viewer.current === currentViewer) viewer.current = null;
    };
  }, [path, attempt]);

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="flex h-[90dvh] max-w-5xl flex-col gap-3 p-4 sm:p-6">
      <DialogTitle>3D Mesh Viewer</DialogTitle>
      <DialogDescription className="break-all pr-5 font-mono text-xs">{path}</DialogDescription>
      <div className="flex flex-wrap gap-2">
        <button onClick={onClose} className="rounded-lg border border-border px-3 py-2 text-sm">Back</button>
        <button disabled={!ready} onClick={() => viewer.current?.reset()} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-40">Reset view</button>
        <button disabled={!ready} onClick={() => setWireframe(viewer.current?.toggleWireframe() ?? false)} aria-pressed={wireframe} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-40">Wireframe</button>
        <button disabled={!ready} onClick={() => viewer.current?.zoomBy(1.2)} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-40">Zoom in</button>
        <button disabled={!ready} onClick={() => viewer.current?.zoomBy(1 / 1.2)} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-40">Zoom out</button>
        <button disabled={!ready} onClick={() => setAttempt((value) => value + 1)} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-40">Reload model</button>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-background">
        <div ref={host} data-testid="mesh-canvas" data-scene-ready={ready || undefined} className="h-full w-full touch-none" />
        {!ready && !error && <p role="status" className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-muted-foreground">{status}</p>}
        {error && <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/95 px-6 text-center">
          <p role="alert" className="max-w-xl break-words text-sm">{error}</p>
          <button onClick={() => setAttempt((value) => value + 1)} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">Retry model</button>
        </div>}
      </div>
      <p role="status" className="text-xs text-muted-foreground">{ready ? status : "Models load directly in your browser."}</p>
      <p className="text-xs text-muted-foreground">Drag to rotate · Scroll or pinch to zoom · Right-drag to pan</p>
    </DialogContent>
  </Dialog>;
}