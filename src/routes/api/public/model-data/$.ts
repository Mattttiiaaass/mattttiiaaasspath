import { createFileRoute } from "@tanstack/react-router";
import { modelRange, publicModelUrl } from "@/lib/model-source";

export const Route = createFileRoute("/api/public/model-data/$")({
  server: { handlers: {
    GET: async ({ params, request }) => {
      const path = params._splat ?? "";
      const query = new URL(request.url).searchParams;
      let upstream: URL;
      const headers = new Headers();
      try {
        if (path === "nova-edge/aes") {
          upstream = new URL("https://fortnite-api.com/v2/aes");
        } else if (path === "nova-edge/manifest" || path === "nova-edge/range") {
          upstream = publicModelUrl(query.get("url") ?? "");
          if (path.endsWith("range")) headers.set("Range", modelRange(query.get("start"), query.get("end")));
        } else if (path.startsWith("nova-edge/chunk/")) {
          upstream = publicModelUrl(`https://egdownload.fastly-edge.com/Builds/Fortnite/CloudDir/${path.slice("nova-edge/chunk/".length)}`);
          const range = request.headers.get("range");
          if (range) {
            const match = range.match(/^bytes=(\d+)-(\d+)$/);
            headers.set("Range", modelRange(match?.[1] ?? null, match?.[2] ?? null));
          }
        } else return new Response("Unknown model resource", { status: 404 });
      } catch { return new Response("Unsupported model request", { status: 400 }); }
      try {
        const response = await fetch(upstream, { headers, signal: AbortSignal.timeout(60000), redirect: "error" });
        if (!response.ok) return new Response("The public Fortnite data source is unavailable.", { status: response.status });
        const output = new Headers({
          "content-type": response.headers.get("content-type") ?? "application/octet-stream",
          "cache-control": "public, max-age=300",
          "x-content-type-options": "nosniff",
        });
        for (const key of ["content-range", "accept-ranges"]) {
          const value = response.headers.get(key);
          if (value) output.set(key, value);
        }
        // Stream public files, never hold a whole game file in server memory.
        return new Response(response.body, { status: response.status, headers: output });
      } catch {
        return new Response("Could not reach the public Fortnite data source.", { status: 502 });
      }
    },
  } },
});