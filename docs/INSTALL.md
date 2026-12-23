# Install OpenBeat Studio on Windows

[Code signing policy](SIGNING.md) · [Privacy policy](PRIVACY.md)

**[Download OpenBeat-Studio-Setup.exe](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio-Setup.exe)** · [Latest release and checksums](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest)

Use the installer on a Windows 10 or 11 PC with a 64-bit Intel or AMD processor. It installs the desktop app for your Windows account. The instruments, vocal processing and AI model are included. Once you have the installer, setup and music creation work offline.

## First installation

1. If you already have a song open in a browser, choose **Save** to download an editable `.openbeat` file first. The desktop app has its own autosaves.
2. Click **Download OpenBeat-Studio-Setup.exe** above or select **Get app → Download Windows installer** in the web studio. On the GitHub release page, choose that same filename under **Assets**. The ZIP and tar archives contain source code for developers.
3. In File Explorer, open **Downloads**. This community build is unsigned. Windows may show an unknown publisher warning. Check the file against the release checksum below before running it. If your PC blocks unsigned programs, use the [web studio](https://nsamuelcyber.github.io/OpenBeat-Studio/).
4. Double-click **OpenBeat-Studio-Setup.exe** and follow the setup wizard. Choose **Finish**.
5. Open **OpenBeat Studio** from the Start menu or the desktop shortcut. Press **Space** to play the demo, or click the project title and choose **Open project file** to load your saved song.

![Download Windows installer in the web studio](download.png)

## Verify the download

In Windows PowerShell, run the following command if you saved the file in the default Downloads folder. For a different folder, substitute the full path to the installer.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath "$env:USERPROFILE\Downloads\OpenBeat-Studio-Setup.exe"
```

Compare the entire hash with the installer SHA-256 published on the [matching GitHub release](https://github.com/nsamuelcyber/OpenBeat-Studio/releases). If the values differ, do not run that file.

## Save, update or remove

- **Save** writes a separate, editable project with the audio included. **Export** makes a stereo WAV. Keep your project files in a folder such as Documents.
- To check for an update, choose **Updates** in the desktop app. Compare the installed version with the latest GitHub release. Save your work, close the app and run the newer setup file using the same Windows account.
- To remove OpenBeat Studio, close it and use **Settings → Apps → Installed apps** (or **Apps & features** on Windows 10). Select **OpenBeat Studio → Uninstall**. Save your projects separately first.

## Troubleshooting and alternatives

- **No microphone input.** Check the selected microphone in **Project title → Recording settings**, Windows microphone access for desktop apps and the application's permission prompt. Use headphones before monitoring.
- **A song is missing.** Reopen the original browser or old portable file on the same device and use **Save**. Open that project in the desktop app.
- **AI Stems runs slowly.** Try a short clip in Standard mode. Long files need more memory.
- **Other computers or no installation rights.** Use the [web studio](https://nsamuelcyber.github.io/OpenBeat-Studio/) or [portable HTML edition](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio.html). Open the HTML file in Chrome or Edge.

[Report a problem](https://github.com/nsamuelcyber/OpenBeat-Studio/issues) with your Windows version, app version and steps to reproduce it. Keep private recordings and projects out of public issues.
