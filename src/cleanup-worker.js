import { cleanVoice } from "./cleanup.js";
self.onmessage = ({ data: { channels, rate, settings } }) => {
  try {
    const result = channels.map((ch, i) =>
      cleanVoice(ch, rate, settings, (x) =>
        self.postMessage({ progress: (i + x) / channels.length }),
      ),
    );
    self.postMessage(
      { result },
      result.map((a) => a.buffer),
    );
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
