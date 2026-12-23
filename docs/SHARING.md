# Share music with OpenBeat Studio

OpenBeat 0.8.0 supports private rooms on a server you run or trust. Each collaborator edits on their own device and shares a version when ready. You can keep using the editor, recording and exporting offline without a server or account.

## If you received an invite

1. Save your current work as an `.openbeat` file. Opening a room replaces the current workspace and its local autosave.
2. Open the private link in a browser, or choose **Share → Join** in the installed app and paste the entire link, including the part after `#`. On narrow screens, open **Share & collaborate** from the project menu.
3. Select **Open project**. Keep your link somewhere private for next time. A link acts as a password. It grants the same permissions to anyone who receives it.
4. Move the playhead to the spot you want to discuss. Choose **Share → Comments**, write a note and select **Post comment**. Select a timestamp to jump to that time in your current arrangement. The note lists its original version.
5. Editors can choose **Versions**, describe the change and select **Share version**. Reviewers can listen, edit a local copy and comment. Both can download all project versions and underlying recordings.

**Save** and **Ctrl+S** write a local file. Autosaves stay on the current device. Your private link is kept in memory for the session and is excluded from project files and recovery snapshots. Before closing the app or switching projects, share any changes you want on the server and save a local backup. Rejoining opens the newest shared version.

## Start a server on your Windows PC

Only the host needs to do this. The regular [Windows installer](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio-Setup.exe) includes the collaboration controls. The optional server is a separate download.

1. Install [Node.js 24](https://nodejs.org/en/download) and download [OpenBeat-Share-Server.zip](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Share-Server.zip). Use the SHA-256 checksums on the [release page](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest) to verify your downloads.
2. Right-click the ZIP and choose **Extract All**. Pick a writable, private folder outside synced or publicly served directories. Keep the folder for future sessions.
3. Run **Start OpenBeat Server.cmd** in the extracted folder. Leave the terminal open. It displays the address and a private host key. The key grants room creation and moderation privileges. Never include it in screenshots, issues or invitations.
4. Open **http://127.0.0.1:4317/** in a browser or use the installed editor. Follow the steps below. Try the demo project and an invite in a private browser window first.
5. Press **Ctrl+C** in the terminal when finished. Start the server again from the same folder to get your rooms back. The host key changes on restart by default. Existing private links continue working.

The default address works **only on this computer**. A friend opening a 127.0.0.1 link on another PC would connect to their own PC. For remote collaboration, set up HTTPS first or use a trusted host that has done so. GitHub Pages provides the editor only. There is no central OpenBeat storage service.

### Other platforms and source builds

With Node.js 24, run `node server/start.mjs` from the extracted directory. The ZIP includes the built editor and uses only Node built-ins for the server. From the [source repository](https://github.com/nsamuelcyber/OpenBeat-Studio), run the following instead.

```sh
npm ci
npm run build
npm run share
```

### Remote access for a small trusted group

Use a dedicated HTTPS origin such as `https://music.example.org`. Run one server process, keep it bound to 127.0.0.1, and have your HTTPS reverse proxy forward the entire origin to `127.0.0.1:4317`. Forward the original Host and Authorization headers. Disable caching, request body logging and authorization header logging. Do not serve the project directory as static files. Set request limits and rate limits, allow up to 64 MiB for project requests and up to 202 MiB for a 20-minute stereo WAV. Use a private network or restricted access if you want only a group to reach the listening pages.

For example, with DNS and an HTTPS proxy already in place, start the extracted server from PowerShell.

```powershell
$env:OPENBEAT_ORIGIN = "https://music.example.org"
node server/start.mjs
```

Use the HTTPS address in **Share → Create** so generated links work remotely. The server accepts its own origin, the official GitHub Pages origin, local development origins and file-based clients. Requests to private room data also require the corresponding link credential. If a browser restricts local network access, use the editor served directly from the server address.

`PORT` changes the listening port. To keep a stable host key, provide `OPENBEAT_HOST_KEY` through your private environment using a random 32–128 character value containing only letters, digits, underscores and hyphens. Keep it out of source control. The terminal displays it at startup. For a local test, let the server generate the key for you.

## Create a room and invite collaborators

1. Open a project. Choose **Share → Create**. Check the server address carefully before entering the private host key. Enter your display name and select **Create private room**. The initial version includes the full project, including muted tracks and original recordings behind trimmed clips.
2. **Copy your private owner link immediately** and save it in a password manager. You can see it again under **Access** while connected. The host key cannot recover a lost owner link through the app.
3. Choose **Invites**, enter a label for one person and select **Reviewer** or **Editor**. Create and privately send the generated link. Copy it before switching tabs. Each invite is displayed once. Labels identify links and do not verify identity.
4. Revoke an invite to stop future access. You can remove comments in **Comments**. **Access → Leave room** keeps your local copy. **Delete room** permanently removes the room, versions, comments, invites and published mix from the active server database. Copies saved elsewhere may remain.

## Avoid overwriting each other

Choose **Refresh** to check for changes. If another person shared first, the server refuses your stale save. **Save local copy** preserves your edits. Open the latest version, reapply the edits you want, then share a new version. There is no automatic merge or simultaneous live editing. To restore an older version, open it, check the arrangement and share it as a new version. Existing history stays available.

## Let people listen or remix

Only owners can publish. Share your changes as a version, then open **Publish**. Check the version and the remix checkbox before confirming. Only publish music and recordings you have permission to share.

- By default the title and rendered stereo WAV appear on the server’s `/songs` page. Copy the listening link to send it to someone. Anyone who can reach the page can save the audio.
- **Allow remixes** also makes the entire selected project available, including original recordings, muted tracks and unused portions of clips. A listener can choose **Remix in OpenBeat** for an independent local copy. Discuss credit and reuse permissions with the creator before redistributing it.
- Comments, private links and history stay out of the listening page. Newer private edits stay private until the owner publishes again. To disable remixes, clear the checkbox and republish, or choose **Unpublish** to take down both the mix and project. Previously downloaded copies cannot be recalled.
- Listeners can select **Report to host**. In a disconnected editor, the host can open **Share → Moderate**, enter the server address and host key, then select **Review songs**. Dismiss a report, or block a room to withdraw its mix and prevent republication. Unblocking allows the owner to publish again.

## Storage and limits

The operator can access the database and its contents. This is a small-group server without end-to-end encryption. Choose a trusted host and agree on retention and backups. Stop the server before backing up `.local/collaboration.sqlite` or moving it to an updated server folder. Protect backups and never include the database in a public download. Keep the server and Node.js patched and monitor memory and disk space.

Each room allows 500 versions, 512 MiB of project history, 50 active invitations and 1,000 comments. Versions are full copies. Each project upload must fit in 64 MiB including JSON and embedded audio. Large projects or long WAV renders may exceed available memory. Save a local copy and start a fresh room if you reach a limit. A published WAV is stored separately.

See the [privacy policy](PRIVACY.md) and [source code](https://github.com/nsamuelcyber/OpenBeat-Studio).
