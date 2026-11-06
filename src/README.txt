assets/shape3d.bundle.js is built from src/shape3d.src.js with three.js r187 (MIT, https://threejs.org), tree-shaken and minified:
  npm i three@0.187.0 esbuild
  npx esbuild src/shape3d.src.js --bundle --minify --format=esm --target=es2020 --legal-comments=none --outfile=assets/shape3d.bundle.js
three.js is Copyright 2010-2025 three.js authors, MIT License.
