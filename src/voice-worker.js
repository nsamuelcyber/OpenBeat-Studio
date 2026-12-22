import { analyse, processVoice } from "./voice";
let channels, rate, analysis;
self.onmessage = ({ data }) => {
  if (data.channels) {
    channels = data.channels;
    rate = data.rate;
    analysis = analyse(channels[0], rate);
    self.postMessage({ analysis });
  } else {
    const output = processVoice(channels, rate, analysis, data.opts);
    self.postMessage(
      { output },
      output.map((a) => a.buffer),
    );
  }
};
