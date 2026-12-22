import separate from "@audio/neural-separate";
import { load } from "@audio/neural-runtime";
import { env } from "onnxruntime-web/wasm";

self.onmessage = async ({ data }) => {
  try {
    const { channels, rate, model, wasm, mode, quality } = data;
    env.wasm.wasmBinary = wasm;
    env.wasm.numThreads = 1;
    const { stems } = await separate(channels, {
      model: "scnet",
      sampleRate: rate,
      device: "wasm",
      step: quality === "Fine" ? 0.25 : 0.5,
      targets: mode === "pair" ? ["vocals"] : undefined,
      session: () =>
        load(new Uint8Array(model), {
          backend: "wasm",
          threads: 1,
          sessionOptions: { enableCpuMemArena: false, enableMemPattern: false },
        }),
      progress: ({ chunk, totalChunks }) =>
        self.postMessage({ chunk, totalChunks }),
    });
    if (mode === "pair") {
      stems.instrumental = channels.map((a, i) =>
        a.map((v, k) => v - stems.vocals[i][k]),
      );
    }
    self.postMessage(
      { stems },
      Object.values(stems)
        .flat()
        .map((data) => data.buffer),
    );
  } catch (error) {
    self.postMessage({ error: error.message || String(error) });
  }
};
