# AlgoCompiler embarqué

Module WASM (Node.js) du compilateur [AlgoCompiler](https://github.com/BetterIUTInfoAix/AlgoCompiler),
utilisé par `src/algocompiler.js` pour afficher les erreurs dans l'éditeur.

> ⚠️ **Version provisoire, à remplacer avant le merge.** Ce module a été
> construit localement depuis la PR
> [BetterIUTInfoAix/AlgoCompiler#27](https://github.com/BetterIUTInfoAix/AlgoCompiler/pull/27),
> pas depuis une Release officielle. Une fois les PR AlgoCompiler #26, #27
> et #28 (licence) mergées et un tag publié, lancer :
>
> ```bash
> scripts/maj-algocompiler.sh <tag>
> ```

- Source : commit `0019ccd357a1f45edf386828f1a7520d382c7b28` (branche
  `feat/diagnostics-multiples` du fork AcnoLite/AlgoCompiler)
- Construction : `npx wasm-pack build --target nodejs --out-dir pkg-node --release`
  (wasm-pack 0.15.0, wasm-bindgen 0.2.129)
- SHA-256 :
  - `algo_playground.js` : `5ad01da0131edb9746be4cfe532cfeae39daf2176ea1d1392b90976ff704a77f`
  - `algo_playground_bg.wasm` : `08099a58114761c3e20b33a2e6707f44e1d6684f788ed80d317746c650254e57`
  - `algo_playground.d.ts` : `938ccbf79f76e552c9dafdbec7a541eec298186879b3dd6a315a52f99d9e8e29`
- Licence : **aucune pour l'instant** (PR AlgoCompiler #28) — bloquant pour
  publier l'extension.
