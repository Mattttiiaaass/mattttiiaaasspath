import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import assetIndexAll from "@/assets/fortnite_assets_all.gz.asset.json";
import assetIndexNew from "@/assets/fortnite_assets_new.gz.asset.json";
import ModelViewer from "@/components/ModelViewer";
import AudioPlayer from "@/components/AudioPlayer";
import { isAudioPath } from "@/lib/audio-loading";
import { Check } from "lucide-react";
import { COPIED_ASSETS_KEY, matchesAsset, readCopiedAssets, searchWords } from "@/lib/asset-search";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { exclude?: string } =>
    typeof search["exclude"] === "string" && search["exclude"] ? { exclude: search["exclude"] } : {},
  head: () => ({
    meta: [
      { title: "FN Asset Path Finder — Search Fortnite Asset Paths" },
      {
        name: "description",
        content:
          "Search millions of Fortnite game asset paths by keyword, format them for UEFN, and copy or inspect the JSON export instantly.",
      },
      { property: "og:title", content: "FN Asset Path Finder" },
      {
        property: "og:description",
        content:
          "Search Fortnite asset paths by keyword, format them for UEFN, copy or view raw JSON.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const SOURCES = {
  all: assetIndexAll.url,
  new: assetIndexNew.url,
} as const;
type SourceKey = keyof typeof SOURCES;
const PAGE_SIZE = 200;
const FILE_TYPES = ["all", "sm", "sk", "s", "mi", "m", "t", "bp", "wid"];

function formatAssetPath(assetPath: string, addC: boolean) {
  let p = assetPath;
  if (p.startsWith("FortniteGame/Content")) {
    p = p.replace("FortniteGame/Content", "/Game").replace(".uasset", "");
  } else {
    const match = p.match(/\/([^/]+)\/Content\/(.+)/);
    if (match) p = `/${match[1]}/${(match[2] ?? "").replace(".uasset", "")}`;
  }
  const last = p.substring(p.lastIndexOf("/") + 1);
  p += `.${last}`;
  if (addC) p += "_C";
  return p;
}

type Status = "idle" | "loading" | "ready" | "error";

function previewUrl(apiPath: string) {
  return `/json?path=${encodeURIComponent(apiPath)}`;
}


function AssetThumb({ apiPath, saved }: { apiPath: string; saved: boolean }) {
  const src = `/api/public/asset-thumbnail?path=${encodeURIComponent(apiPath)}`;
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [apiPath]);

  return (
    <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted/40">
      {saved && <span role="img" aria-label="Copied asset" title="Copied · remembered on this device" className="absolute inset-0 z-10 grid place-items-center bg-primary/10 text-accent"><Check aria-hidden className="size-7" strokeWidth={3} /></span>}
      {!loaded && (
        <span className="absolute grid size-full place-items-center bg-primary/10 text-lg text-primary" aria-hidden>
          {failed ? "◇" : "·"}
        </span>
      )}
      {!failed && (
        <img
          key={src}
          src={src}
          alt="Asset thumbnail"
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`size-full object-contain transition-opacity ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
      )}
    </span>
  );
}


function Index() {
  const { exclude = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [modelPath, setModelPath] = useState<string | null>(null);
  const [audioPath, setAudioPath] = useState<string | null>(null);
  const [source, setSource] = useState<SourceKey>("all");
  const [fileType, setFileType] = useState<string>("all");
  const [status, setStatus] = useState<Status>("idle");
  const [count, setCount] = useState(0);
  const cacheRef = useRef<Partial<Record<SourceKey, string[]>>>({});
  const assetsRef = useRef<string[]>([]);

  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [formatted, setFormatted] = useState(false);
  const [addC, setAddC] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [copied, setCopied] = useState<string | null>(null);
  const [savedAssets, setSavedAssets] = useState<Set<string>>(new Set());
  const savedAssetsRef = useRef(new Set<string>());
  const [copyNotice, setCopyNotice] = useState("");

  useEffect(() => {
    try {
      const saved = readCopiedAssets(window.localStorage.getItem(COPIED_ASSETS_KEY));
      savedAssetsRef.current = saved;
      setSavedAssets(saved);
    } catch {
      // Private browsing may deny device storage; copying remains available.
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const cached = cacheRef.current[source];
      if (cached) {
        assetsRef.current = cached;
        setCount(cached.length);
        setStatus("ready");
        return;
      }
      setStatus("loading");
      try {
        const res = await fetch(SOURCES[source]);
        if (!res.ok) throw new Error(String(res.status));
        const buffer = await res.arrayBuffer();
        const stream = new Blob([buffer])
          .stream()
          .pipeThrough(new DecompressionStream("gzip"));
        const text = await new Response(stream).text();
        if (cancelled) return;
        const list = text.split("\n").filter(Boolean);
        cacheRef.current[source] = list;
        assetsRef.current = list;
        setCount(list.length);
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [source]);

  const results = useMemo(() => {
    const kws = searchWords(submitted);
    if (!kws.length || status !== "ready") return [];
    const excluded = searchWords(exclude);
    const prefix = fileType === "all" ? null : fileType.toLowerCase() + "_";
    return assetsRef.current.filter(p => matchesAsset(p, kws, excluded, prefix));
  }, [submitted, status, source, fileType, exclude]);

  const shown = results.slice(0, limit);

  function search() {
    setLimit(PAGE_SIZE);
    setSubmitted(query.trim());
  }

  async function copy(text: string, raw: string) {
    setCopyNotice("");
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setCopyNotice("Could not copy. Please allow clipboard access and try again.");
      return;
    }
    setCopied(text);
    const saved = new Set(savedAssetsRef.current).add(raw);
    savedAssetsRef.current = saved;
    setSavedAssets(saved);
    try {
      window.localStorage.setItem(COPIED_ASSETS_KEY, JSON.stringify([...saved]));
    } catch {
      setCopyNotice("Copied, but this browser could not remember the checkmark. Allow device storage to keep it after returning.");
    }
    setTimeout(() => setCopied((c) => (c === text ? null : c)), 1500);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b border-border/60 bg-card/80 backdrop-blur">
        <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:flex sm:justify-between sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/icon-192.png"
              alt="FN Asset Path Finder logo"
              className="size-9 shrink-0 rounded-lg object-cover"
            />
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight">
                Asset Path Finder
              </h1>
              <p className="truncate text-xs text-muted-foreground">
                {status === "ready"
                  ? `${count.toLocaleString()} paths indexed`
                  : status === "loading"
                    ? "Loading asset index…"
                    : status === "error"
                      ? "Index failed to load"
                      : "Starting…"}
              </p>
            </div>
          </div>
          <span
            className={`size-2.5 shrink-0 rounded-full ${
              status === "ready"
                ? "bg-accent"
                : status === "error"
                  ? "bg-destructive"
                  : "animate-pulse bg-muted-foreground"
            }`}
            aria-hidden
          />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-5 sm:py-8">
        <section className="rounded-2xl border border-border bg-card p-4 shadow-lg shadow-black/20 sm:p-5">
          <label
            htmlFor="keywords"
            className="text-xs font-semibold uppercase tracking-widest text-muted-foreground"
          >
            Assets
          </label>
          <div className="mt-2 inline-flex rounded-xl border border-border bg-background p-1">
            {(["all", "new"] as SourceKey[]).map((key) => (
              <button
                key={key}
                onClick={() => {
                  if (key === source) return;
                  setSource(key);
                  setLimit(PAGE_SIZE);
                }}
                className={`rounded-lg px-5 py-2 text-sm font-semibold capitalize transition ${
                  source === key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {key}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {FILE_TYPES.map((t) => (
              <button
                key={t}
                onClick={() => {
                  if (t === fileType) return;
                  setFileType(t);
                  setLimit(PAGE_SIZE);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold uppercase transition ${
                  fileType === t
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              id="keywords"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && search()}
              placeholder="Keywords separated by spaces or commas"
              autoComplete="off"
              className="flex-1 rounded-xl border border-input bg-background px-4 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30"
            />
            <button
              onClick={search}
              disabled={status !== "ready"}
              className="rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-50"
            >
              {status === "loading" ? "Loading…" : "Search"}
            </button>
          </div>

          <div className="mt-3">
            <label htmlFor="excluded-words" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Exclude words</label>
            <input id="excluded-words" value={exclude}
              onChange={e => {
                const value = e.target.value;
                setLimit(PAGE_SIZE);
                void navigate({ to: ".", search: prev => {
                  const next = { ...prev };
                  if (value) next.exclude = value;
                  else delete next.exclude;
                  return next;
                }, replace: true });
              }}
              placeholder="Words to hide, separated by spaces or commas"
              aria-describedby="exclude-help" autoComplete="off"
              className="mt-2 w-full rounded-xl border border-input bg-background px-4 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30" />
            <p id="exclude-help" className="mt-2 text-xs text-muted-foreground">Hide paths containing any of these words. Applies to All and New.</p>
          </div>

          <div className="mt-4 flex flex-wrap gap-5 text-sm">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={formatted}
                onChange={(e) => setFormatted(e.target.checked)}
                className="size-4 accent-primary"
              />
              Formatted
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={addC}
                onChange={(e) => setAddC(e.target.checked)}
                className="size-4 accent-primary"
              />
              Add _C
            </label>
          </div>
        </section>
        {copyNotice && <p role="status" className="mt-4 text-sm text-muted-foreground">{copyNotice}</p>}

        {!submitted && status === "ready" && (
          <a
            href="https://discord.gg/zEY9sAUEvA"
            target="_blank"
            rel="noreferrer"
            className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-[#5865F2]/30 bg-[#5865F2]/10 px-4 py-3 text-sm font-medium text-[#5865F2] transition hover:bg-[#5865F2]/20"
          >
            <span aria-hidden>💬</span>
            Join my Discord server
          </a>
        )}

        {status === "error" && (
          <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            Could not load the asset index. Try refreshing the page.
          </p>
        )}

        {submitted && status === "ready" && (
          <p className="mt-6 text-sm text-muted-foreground">
            <span className="font-bold text-primary">
              {results.length.toLocaleString()}
            </span>{" "}
            result{results.length === 1 ? "" : "s"} found
          </p>
        )}

        {shown.length > 0 && (
          <ul className="mt-3 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {shown.map((raw, i) => {
              const display = formatted ? formatAssetPath(raw, addC) : raw;
              const apiPath = formatAssetPath(raw, false);
              return (
                <li
                  key={`${raw}-${i}`}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-3 py-3 transition hover:bg-muted/50 sm:flex sm:px-4"
                >
                  <AssetThumb apiPath={apiPath} saved={savedAssets.has(raw)} />
                  <div className="min-w-0 sm:flex sm:min-w-0 sm:flex-1 sm:items-center sm:gap-3">
                    <span className="hidden w-8 shrink-0 text-xs tabular-nums text-muted-foreground sm:block">
                      {i + 1}
                    </span>
                    <span
                      className="block break-all font-mono text-[11px] leading-snug sm:flex-1 sm:truncate sm:break-normal sm:text-sm"
                      title={display}
                    >
                      {display}
                    </span>
                  </div>
                  <div className="col-span-2 flex gap-2 sm:col-span-1 sm:shrink-0">
                    {isAudioPath(raw) && <button
                      onClick={() => setAudioPath(raw)}
                      className="flex-1 rounded-lg border border-primary/60 px-3 py-1.5 text-xs text-primary transition hover:bg-primary/10 sm:flex-none"
                    >Listen</button>}
                    <button
                      onClick={() => setModelPath(raw)}
                      className="flex-1 rounded-lg border border-primary/60 px-3 py-1.5 text-xs text-primary transition hover:bg-primary/10 sm:flex-none"
                    >
                      3D View
                    </button>
                    <a
                      href={previewUrl(apiPath)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 rounded-lg border border-border px-3 py-1.5 text-center text-xs text-muted-foreground transition hover:border-primary hover:text-primary sm:flex-none sm:px-2 sm:py-1"
                    >
                      JSON
                    </a>
                    <button
                      onClick={() => void copy(display, raw)}
                      className="flex-1 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground transition hover:border-primary hover:text-primary sm:flex-none sm:px-2 sm:py-1"
                    >
                      {copied === display ? "Copied" : "Copy"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {results.length > shown.length && (
          <button
            onClick={() => setLimit((l) => l + PAGE_SIZE)}
            className="mx-auto mt-5 block rounded-xl border border-border px-5 py-2.5 text-sm font-medium transition hover:border-primary hover:text-primary"
          >
            Load more ({(results.length - shown.length).toLocaleString()} left)
          </button>
        )}

        {submitted && status === "ready" && results.length === 0 && (
          <p className="mt-6 text-sm text-muted-foreground">
            No asset paths match those keywords.
          </p>
        )}
      </main>
      {modelPath && <ModelViewer path={modelPath} onClose={() => setModelPath(null)} />}
      {audioPath && <AudioPlayer path={audioPath} onClose={() => setAudioPath(null)} />}
    </div>
  );
}
