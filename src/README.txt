assets/shape3d.bundle.js is built from src/shape3d.src.js with three.js r187 (MIT, https://threejs.org), tree-shaken and minified:
  npm i three@0.187.0 esbuild
  npx esbuild src/shape3d.src.js --bundle --minify --format=esm --target=es2020 --legal-comments=none --outfile=assets/shape3d.bundle.js
three.js is Copyright 2010-2025 three.js authors, MIT License.

videos/rec-press.mp4 and videos/rec-merge.mp4 (Home, recommendations) are rendered from src/recs-3d/scene.js by src/recs-3d/film.js in Chrome.
It needs mp4-muxer.js (npm i mp4-muxer) and an index.html beside it that loads mp4-muxer.js, then scene.js. The posters are the first frames.
