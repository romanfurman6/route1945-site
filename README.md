# route1945.com

One-page site for **Route 1945**: React, [motion](https://motion.dev) for the scroll animations, three.js for the garage. Built to static files with Vite.

- `npm install`, `npm run dev` (http://localhost:8771), `npm run build` (writes `dist/`, the folder to serve).
- `src/App.jsx`: every section. `src/Garage.jsx`: the 3D convoy. `src/useSequence.js`: plays filmed frames by scroll.
- `src/config.js`: the Steam link (empty: the Wishlist buttons stay hidden) and the social links.
- `public/seq/`: filmed frames, packed coarse to fine. To replace them put numbered `.webp` files in `<folder>/street_l`, `street_p`, `city_l`, `city_p` (`_l` landscape, `_p` phone) and run `node tools/pack-frames.mjs <folder>`.
- `public/img/`: seasons, screenshots and country maps, all from the game. `public/models/`: the game's vehicles (meshopt).
- `public/media/teaser.mp4`: the teaser. `train_l.mp4`, `train_p.mp4`: the train ride, plays by itself when on screen.
- `public/CNAME`: custom domain.

## Publishing

GitHub Pages serves the root of `main` as it is, so `main` holds only the built files (`npm run build`, then the content of `dist/`). This source lives on the `react-redesign` branch.
