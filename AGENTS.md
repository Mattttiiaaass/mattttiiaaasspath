<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- The in-site Fortnite mesh viewer uses E8uc's permitted NovaSparx browser parser and WebGL renderer, loaded only after opening the viewer; use the `3d-game` skill for rendering or performance changes. Why: game geometry is decoded in the browser rather than redirected to an external website.
- Audio playback uses the same permitted browser parser on demand, with local blob URLs revoked on close and neutral user-facing errors. Why: audio stays in the site without retaining playback resources or exposing parser branding.
- Copy checkmarks use browser localStorage keyed by raw asset path, read after hydration and written only after clipboard success. Why: the user explicitly wants device-local history that survives source and formatting changes.
