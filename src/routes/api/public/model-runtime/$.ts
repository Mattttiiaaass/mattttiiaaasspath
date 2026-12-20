import { createFileRoute } from "@tanstack/react-router";
import { validRuntimePath } from "@/lib/model-source";

export const Route = createFileRoute("/api/public/model-runtime/$")({
  server: { handlers: {
    GET: async ({ params, request }) => {
      const path = params._splat ?? "";
      if (!validRuntimePath(path)) return new Response("Invalid runtime file", { status: 400 });
      try {
        const response = await fetch(`https://e8uc.github.io/Fortnite-agent/novasparx-runtime/${path}`, {
          signal: AbortSignal.timeout(60000), redirect: "error",
        });
        if (!response.ok) return new Response("The model runtime file is unavailable.", { status: response.status });
        const headers = new Headers({
          "content-type": response.headers.get("content-type") ?? "application/octet-stream",
          "cache-control": path.endsWith(".json") ? "public, max-age=300" : "public, max-age=3600",
          "x-content-type-options": "nosniff",
        });
        if (path === "worker.js") {
          const source = (await response.text()).replace('"/nova-edge/manifest"', '"/api/public/model-data/nova-edge/manifest"');
          headers.set("content-type", "application/javascript");
          return new Response(source, { headers });
        }
        return new Response(response.body, { headers });
      } catch {
        return new Response("Could not load the model runtime. Try again later.", { status: 502 });
      }
    },
  } },
});