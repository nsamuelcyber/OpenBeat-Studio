import { panel } from "./panels";
import { esc } from "./view";
import { parseAddress, request } from "./share-client";
import { render } from "./audio";
import "./sharing.css";

const button = (id, label, cls = "", data = "") =>
  `<button data-action="${id}" data-value="${esc(data)}" class="${cls}">${esc(label)}</button>`;
const input = (
  key,
  label,
  placeholder = "",
  max = 256,
  type = "text",
  value = "",
) =>
  `<label>${label}<input type="${type}" autocomplete="off" spellcheck="false" name="${key}" maxlength="${max}" placeholder="${esc(placeholder)}" value="${esc(value)}"></label>`;
const row = (title, detail, actions = "") =>
  `<div class="share-row"><div><strong>${esc(title)}</strong><small>${esc(detail)}</small></div>${actions}</div>`;
const time = (s) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const guide =
  '<a href="https://github.com/nsamuelcyber/OpenBeat-Studio/blob/main/docs/SHARING.md" target="_blank" rel="noopener noreferrer">Hosting guide ↗</a>';
const linkFor = ({ origin, token }) => origin + "/#join=" + token;
const defaultServer =
  location.pathname === "/" && location.protocol.startsWith("http")
    ? location.origin
    : "http://127.0.0.1:4317";

export function sharingPanel({
  project,
  position,
  session,
  attach,
  open,
  save,
  seek,
  incoming,
}) {
  let room = session,
    info,
    admin,
    tab = incoming ? "Join" : "Create",
    busy = false;
  const box = panel(
    "Share & collaborate",
    project.title,
    '<div class="share-tabs"></div><div class="share-body"></div><div class="share-link"></div><div class="share-status" role="status"></div>',
  );
  box.classList.add("sharing");
  const find = (s) => box.querySelector(s);
  const body = find(".share-body");
  const value = (key) => find('[name="' + key + '"]').value.trim();
  const status = (msg = "", error = false) => {
    const area = find(".share-status");
    area.textContent = msg;
    area.classList.toggle("problem", error);
  };
  function link(url, caption) {
    find(".share-link").innerHTML =
      `<label>${esc(caption)}<input type="text" readonly value="${esc(url)}"></label>${button("copy", "Copy link", "raised")}`;
  }
  const showOwnerLink = () =>
    link(
      linkFor(room),
      "Save your private link now. You’ll need it to reconnect.",
    );
  function connect(next) {
    room = next;
    attach(next);
  }
  function show(next) {
    tab = next;
    status();
    find(".share-link").replaceChildren();
    const tabs = room
      ? [
          "Versions",
          "Comments",
          ...(info?.role === "owner" ? ["Invites", "Publish"] : []),
          "Access",
        ]
      : ["Create", "Join", "Moderate"];
    find(".share-tabs").innerHTML = tabs
      .map((t) => button("tab", t, t === tab ? "current" : "", t))
      .join("");
    if (!room) {
      const host =
        input("server", "Server address", "", 512, "text", defaultServer) +
        input(
          "key",
          "Private host key",
          "From your server terminal",
          128,
          "password",
        );
      if (tab === "Join") {
        body.innerHTML = `<h3>Open a shared project</h3>
 ${input("link", "Private invite or public remix link", "https://…/#join=…", 1024, "password", incoming || "")}
 <p>Use a server you trust. Opening replaces this workspace and its local autosave. Save a copy first. You can also undo after opening.</p>
 <div class="share-actions">${button("join", "Open project", "primary")}${button("save", "Save local copy", "raised")}</div>`;
        incoming = null;
      } else if (tab === "Moderate") {
        body.innerHTML = `<h3>Review public songs</h3><p>Host only. Blocking removes a song and disables publishing for that room.</p><div class="fields">${host}</div>${button("admin", "Review songs", "primary")}<div class="moderation"></div>`;
      } else {
        body.innerHTML = `<h3>Start a private room</h3>
 <p>Use your own OpenBeat server. Only share with a host you trust. ${guide}</p>
 <div class="fields">${host}</div>
 ${input("name", "Your display name", "Artist name", 48)}
 <p>Creating a room uploads this project and all embedded recordings, including muted tracks and trimmed audio. Future edits stay local until you share a version.</p>
 ${button("create", "Create private room", "primary")}`;
      }
      return;
    }
    if (tab === "Access") {
      body.innerHTML = `<h3>Private access</h3><p>${esc(room.origin)}</p>
 <p>Save your link somewhere safe before leaving or closing OpenBeat. Anyone with this link has your permissions. Leaving keeps this project on your device.</p>
 <div class="share-actions">${button("personal", "Show my private link", "raised")}${button("leave", "Leave room", "raised")}${button("save", "Save local copy", "raised")}</div>
 ${info?.role === "owner" ? "<hr>" + button("delete", "Delete room…", "danger") : ""}`;
      return;
    }
    if (!info) {
      body.innerHTML = button("refresh", "Refresh", "raised");
      return;
    }
    const owner = info.role === "owner",
      editor = info.role !== "reviewer",
      behind = room.base !== info.head;
    const header = `<div class="share-heading"><span>${esc(info.name)} · ${esc(info.role)} · v${esc(room.version)}</span>${button("refresh", "Refresh", "raised")}</div>`;
    if (tab === "Versions") {
      const newer = behind
        ? `<p class="problem">Version ${esc(info.head)} is available. Save a local copy before opening it. Your changes haven’t been uploaded.</p>`
        : "";
      body.innerHTML =
        header +
        newer +
        (!editor
          ? "<p>Reviewers can open versions and comment. Edits stay on your device.</p>"
          : behind
            ? ""
            : `<div class="share-actions">${input("summary", "Version note", "What changed?", 100)}${button("push", "Share version", "primary")}</div>`) +
        `<div class="share-heading"><h3>Version history</h3>${button("save", "Save local copy", "raised")}</div>
 <div class="share-list">${info.versions.map((v) => row("v" + v.version + " · " + v.summary, v.author + " · " + new Date(v.created).toLocaleString(), button("load", "Open", "raised", v.version))).join("")}</div>
 <p>Open an older version to restore it locally. Sharing it again creates a new version and preserves history.</p>`;
    } else if (tab === "Comments") {
      body.innerHTML =
        header +
        `<div class="share-actions">${input("comment", "At " + time(position) + " · v" + room.version, "Leave feedback…", 500)}${button("post", "Post comment", "primary")}</div>
 <p>Select a time to move the current playhead. Version numbers show where each note was made.</p>
 <div class="share-list">${info.comments.map((c) => row(c.body, c.author + " · v" + c.version, button("seek", time(c.position), "raised", c.position) + (owner || info.member === c.member ? button("remove", "Delete", "danger", c.id) : ""))).join("") || "<p>No comments yet.</p>"}</div>`;
    } else if (tab === "Invites" && owner) {
      body.innerHTML =
        header +
        `<div class="fields">${input("guest", "Invite label", "Collaborator’s name", 48)}
 <label>Access<select name="role"><option value="reviewer">Reviewer</option><option value="editor">Editor</option></select></label></div>
 <p>Both roles can download all versions and recordings and comment. Editors can also upload versions. Send each link privately.</p>
 ${button("invite", "Create invite", "primary")}<div class="share-list">${info.invites.map((i) => row(i.name, i.role, button("revoke", "Revoke", "danger", i.id))).join("")}</div>`;
    } else if (tab === "Publish" && owner) {
      body.innerHTML =
        header +
        (info.blocked
          ? "<p>Publishing was disabled by the host.</p>"
          : `<h3>${info.published ? "Public · v" + esc(info.published) + (info.remix ? " · Remix enabled" : " · Listen only") : "Private project"}</h3>
 <p>Publishing lists the latest shared version’s title and stereo WAV on this server. Anyone with access to the server can save the audio. Only publish music you have permission to share.</p>
 <label class="check"><input type="checkbox" name="remix" ${info.remix ? "checked" : ""}> Allow remixes</label>
 <p>Remixes also expose the entire version, including muted tracks, source recordings and trimmed sections. Later versions stay private until published.</p>
 <div class="share-actions">${button("publish", "Publish v" + info.head, "primary")}${info.published ? button("withdraw", "Unpublish", "danger") : ""}</div>`);
      if (info.published)
        link(room.origin + "/listen/" + info.id, "Public listening link");
    }
  }
  async function refresh(next = tab) {
    info = await request(room, "room");
    show(next);
  }
  async function load(next, v, head) {
    const song = await request(next, "version/" + Number(v));
    const connection = { ...next, version: v, base: head, workspace: Symbol() };
    await open(song, connection);
    box.close();
  }
  const hostAccess = () => ({
    ...parseAddress(value("server")),
    token: value("key"),
  });
  async function moderate() {
    const songs = await request(admin, "admin");
    find(".moderation").innerHTML =
      songs
        .map((s) =>
          row(
            s.title,
            s.blocked
              ? "Blocked"
              : (s.reported ? "Reported · " : "") +
                  admin.origin +
                  "/listen/" +
                  s.id,
            (s.reported ? button("dismiss", "Dismiss", "raised", s.id) : "") +
              button(
                s.blocked ? "unblock" : "block",
                s.blocked ? "Unblock" : "Block",
                "danger",
                s.id,
              ),
          ),
        )
        .join("") || "<p>No public songs or blocked rooms.</p>";
  }

  async function act(action, data) {
    switch (action) {
      case "tab":
        return show(data);
      case "save":
        return save();
      case "refresh":
        return refresh();
      case "copy": {
        const el = find(".share-link input");
        el.select();
        try {
          await navigator.clipboard.writeText(el.value);
          status("Link copied.");
        } catch {
          status("Press Ctrl+C to copy the selected link.");
        }
        return;
      }
      case "create": {
        const host = hostAccess(),
          name = value("name");
        if (!name || !host.token)
          throw Error("Enter your name and private host key.");
        const { token } = await request(host, "create", {
          project,
          name,
          summary: "First version",
        });
        connect({
          origin: host.origin,
          token,
          version: 1,
          base: 1,
          workspace: Symbol(),
        });
        show("Access");
        try {
          await refresh("Versions");
        } finally {
          showOwnerLink();
        }
        return;
      }
      case "join": {
        const next = parseAddress(value("link"), true);
        if (next.remix) {
          const copy = await request(next, "remix/" + next.remix);
          copy.title = ("Remix of " + copy.title).slice(0, 256);
          await open(copy, null);
          box.close();
          return;
        }
        const { head } = await request(next, "room");
        return load(next, head, head);
      }
      case "personal":
        return showOwnerLink();
      case "leave":
        connect(null);
        box.close();
        return;
      case "delete":
        if (
          confirm(
            "Permanently delete this room, every version, comment, public mix and invite from the server?",
          )
        ) {
          await request(room, "room", null);
          connect(null);
          box.close();
        }
        return;
      case "load":
        if (
          confirm(
            "Open v" +
              data +
              " in this workspace? Save a local copy first to keep any unshared edits.",
          )
        )
          await load(room, Number(data), info.head);
        return;
      case "push": {
        const { version } = await request(room, "version", {
          project,
          summary: value("summary"),
          base: room.base,
        });
        connect({ ...room, version, base: version });
        await refresh();
        status("Shared version " + version + ".");
        return;
      }
      case "post":
        if (!value("comment")) throw Error("Enter a comment.");
        await request(room, "comments", {
          text: value("comment"),
          position,
          version: room.version,
        });
        return refresh();
      case "seek":
        box.close();
        seek(Number(data));
        return;
      case "remove":
        await request(room, "comments/" + data, null);
        return refresh();
      case "invite": {
        if (!value("guest")) throw Error("Give this invite a label.");
        const invite = await request(room, "invite", {
          name: value("guest"),
          role: value("role"),
        });
        try {
          await refresh();
        } finally {
          link(
            linkFor({ origin: room.origin, token: invite.token }),
            "Private invite · copy it now, shown only once",
          );
        }
        return;
      }
      case "revoke":
        await request(room, "invite/" + data, null);
        return refresh();
      case "publish": {
        const version = info.head;
        const remix = find('[name="remix"]').checked;
        if (
          room.version !== version ||
          JSON.stringify(await request(room, "version/" + version)) !==
            JSON.stringify(project)
        )
          throw Error(
            "Share your edits as a version or open the latest version before publishing.",
          );
        if (
          !confirm(
            remix
              ? "Publish the WAV and editable project with all original recordings?"
              : "Publish the stereo WAV for anyone on this server?",
          )
        )
          return;
        status("Rendering v" + version + "…");
        const wave = await render(project);
        await request(
          room,
          "publish?version=" + version + "&remix=" + Number(remix),
          wave,
        );
        return refresh();
      }
      case "withdraw":
        await request(room, "publish", null);
        return refresh();
      case "admin":
        admin = hostAccess();
        return moderate();
      case "block":
      case "unblock":
      case "dismiss":
        if (
          admin.origin !== hostAccess().origin ||
          admin.token !== value("key")
        )
          throw Error("Refresh the review list first.");
        await request(admin, action + "/" + data, {});
        return moderate();
    }
  }
  async function run(action, data) {
    if (busy) return;
    busy = true;
    box.setAttribute("aria-busy", "true");
    status("Working…");
    try {
      await act(action, data);
      if (find(".share-status").textContent === "Working…") status();
    } catch (e) {
      if (e.status === 409 && room)
        try {
          await refresh("Versions");
        } catch {}
      status(e.message, true);
    } finally {
      busy = false;
      box.removeAttribute("aria-busy");
    }
  }
  box.oncancel = (e) => {
    if (busy) e.preventDefault();
  };
  const close = find(".dialoghead button");
  close.onclick = () => {
    if (!busy) box.close();
  };
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-action]");
    if (b) run(b.dataset.action, b.dataset.value);
  });
  if (room) {
    show("Versions");
    run("refresh");
  } else show(tab);
}
