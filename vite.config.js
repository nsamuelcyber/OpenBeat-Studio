import { defineConfig } from "vite";
import { createReadStream } from "node:fs";

// Use the single-thread WASM runtime on static hosts without cross-origin isolation.
export default defineConfig({
  // Discover inline worker dependencies before opening a project. A late
  // Vite re-optimization reloads the page during the first separation.
  optimizeDeps: {
    include: [
      "@audio/neural-runtime",
      "@audio/neural-separate",
      "onnxruntime-web/wasm",
    ],
  },
  resolve: {
    alias: [
      {
        find: /^onnxruntime-web\/(webgl|webgpu)$/,
        replacement: "onnxruntime-web/wasm",
      },
    ],
  },
  worker: {
    format: "iife",
    rolldownOptions: { output: { codeSplitting: false } },
  },
  plugins: [
    {
      name: "local-ort",
      configureServer(server) {
        server.middlewares.use("/inference.wasm", (_req, res) => {
          res.setHeader("Content-Type", "application/wasm");
          createReadStream(
            "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
          ).pipe(res);
        });
      },
    },
  ],
});
