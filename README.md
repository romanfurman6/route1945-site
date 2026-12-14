# route1945.com

One-page site for **Route 1945**, served by GitHub Pages (static, no build step).

- `index.html`: the whole page (inline CSS and JS).
- `media/teaser.mp4`: the teaser (H.264 + AAC, faststart). To swap it, replace the file with the same name:
  `ffmpeg -i teaser-final.mp4 -c:v libx264 -preset medium -crf 28 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart media/teaser.mp4`
- `media/teaser-poster.jpg`: still shown before play. `media/hero-loop.mp4` (8 s, 720p, silent) and `media/hero-poster.jpg`: hero background.
- Steam link: set `window.STEAM_URL` near the top of `index.html`; every Wishlist button uses it.
- `CNAME`: custom domain for GitHub Pages.
