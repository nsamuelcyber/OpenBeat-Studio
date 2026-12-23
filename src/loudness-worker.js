import { measure } from "./loudness.js";
self.onmessage = ({ data: { channels, rate } }) => {
  try {
    self.postMessage(measure(channels, rate));
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
