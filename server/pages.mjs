const escape = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export function songsPage(songs, detail = false, reported = false) {
  return `<!doctype html><html lang="en"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${detail ? escape(songs[0].title) : "Public songs"} · OpenBeat Studio</title>
  <style>
  *{box-sizing:border-box}body{margin:0 auto;padding:32px 20px;max-width:760px;color:#f5f5fa;background:#111216;font:16px/1.5 system-ui}
  nav,footer{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
  nav{border-bottom:1px solid #33343a;padding-bottom:24px;margin-bottom:40px}
  a{color:#c8ff61;text-decoration:none}nav a:first-child{font-size:19px;font-weight:750}
  a:hover{text-decoration:underline}article{border-radius:18px;background:#1e2026;padding:24px;margin:16px 0}
  h2{margin:6px 0;overflow-wrap:anywhere}h2 a{color:inherit}audio{width:100%;margin:18px 0}
  small,p{color:#b4b5c2}button{cursor:pointer;color:#bec0cd;border:1px solid #494a52;padding:8px 12px;background:none;border-radius:8px}
  </style><nav><a href="/">▥ OpenBeat Studio</a><a href="/songs">Public songs</a></nav>
  ${detail ? "" : "<h1>Public songs</h1>"}${reported ? '<p role="status">Report received. The host can review this song.</p>' : ""}
  ${
    songs
      .map(
        ({ id, title, published, remix }) => `<article>
  <small>VERSION ${published} &nbsp; · &nbsp; ${remix ? "REMIX ENABLED" : "LISTEN ONLY"}</small>
  <h2><a href="/listen/${id}">${escape(title)}</a></h2>
  <audio controls preload="none" src="/audio/${id}"></audio>
  <footer>${remix ? `<a href="/#remix=${id}">Remix in OpenBeat ↗</a>` : "<small>Remixing is off</small>"}
  <form action="/report/${id}" method="post"><button>Report to host</button></form></footer>
  </article>`,
      )
      .join("") || "<p>No songs have been published yet.</p>"
  }
  <p>Only songs published on this server appear here.</p></html>`;
}
