# route1945.com

One-page site for **Route 1945**, served by GitHub Pages from `main` (static, no build step).

- `index.html`: the whole page (inline CSS and JS).
- `media/bg.webp` (3840 px) and `media/bg-1920.webp`: hero background, an in-game still.
- `media/teaser.mp4`: the teaser, opened by "Watch teaser". To swap it, replace the file with the same name:
  `ffmpeg -i teaser-final.mp4 -c:v libx264 -preset medium -crf 28 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart media/teaser.mp4`
- `media/teaser-poster.webp`: still shown before the teaser plays.
- `assets/logo.webp`: logo (1600 px, from the Route 1945 logo kit). `assets/og.jpg`: link preview image.
- Steam link: set `window.STEAM_URL` near the top of `index.html`; every Wishlist button uses it.
- `CNAME`: custom domain. DNS: four `A @` records to 185.199.108-111.153, `CNAME www` to `romanfurman6.github.io`.
