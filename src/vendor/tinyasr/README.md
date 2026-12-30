# TinyASR (WebAssembly)

Writes out speech on the device (`src/core/speech/speechWorker.ts` is the only code that loads it).

- What: TinyASR, version 10 of its library: speech to text with the time of each word, and tinylid, which hears which
  language is spoken. No model is in here: they are downloaded when somebody asks for one (`src/core/speech/`).
- From: https://github.com/dkaraush/tinyasr, folder `web/` at commit `c2e03f26442a`, unchanged.
- Files: `tinyasr.wasm` (SIMD) and `tinyasr-relaxed.wasm` (relaxed SIMD: faster, only in some browsers).
- Update: `node scripts/get-tinyasr.mjs` (change its commit and SHA-256 sums first), then the unit tests and
  `npm run e2e -- speech`.
- Licence: Apache 2.0 (`tinyasr-LICENSE.txt`, shown from Settings → Voice to text, so it goes with the app), since
  29 December 2026; versions before that were GPL, so never go back to one.
- The models it reads (Apache 2.0 too) were trained with YODAS v3 (CC BY 3.0), among others; what hears where somebody
  speaks is Silero VAD (MIT).
