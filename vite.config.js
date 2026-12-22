import { defineConfig } from "vite";
import { createReadStream } from "node:fs";

// Use the single-thread WASM runtime on static hosts without cross-origin isolation.
export default defineConfig({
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

