import { mkdirSync } from "node:fs";
import { createShareServer, newKey } from "./server.mjs";

const port = Number(process.env.PORT || 4317);
const origin = process.env.OPENBEAT_ORIGIN || "http://127.0.0.1:" + port;
if (
  process.env.OPENBEAT_ORIGIN &&
  (!origin.startsWith("https://") || new URL(origin).origin !== origin)
)
  throw Error(
    "Set OPENBEAT_ORIGIN to an HTTPS origin without a trailing slash.",
  );
const hostKey = process.env.OPENBEAT_HOST_KEY || newKey();
mkdirSync(".local", { recursive: true });
const server = createShareServer({
  database: ".local/collaboration.sqlite",
  hostKey,
  origin,
});
server.listen(port, "127.0.0.1", () => {
  console.log("OpenBeat Studio • " + origin);
  console.log("Private host key (create rooms and moderate songs)\n" + hostKey);
  console.log("Keep this window open. Press Ctrl+C to stop.");
});
