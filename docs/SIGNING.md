# Code signing policy

**The [v0.7.0 installer](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/tag/v0.7.0) is unsigned.** See the [download guide](INSTALL.md) for the SHA-256 check. OpenBeat Studio has applied to the SignPath Foundation for future releases. No signed release is available yet.

The following credit applies only to installers released under the proposed sponsorship.

> Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/)

## Who can approve a release?

- Author and committer — [@nsamuelcyber](https://github.com/nsamuelcyber)
- Reviewer of contributions from other authors — [@nsamuelcyber](https://github.com/nsamuelcyber)
- Signing approver — [@nsamuelcyber](https://github.com/nsamuelcyber)

All members with repository write or signing access must use multi-factor authentication on GitHub and SignPath. The maintainer reviews external changes before merging and must manually approve every signing request after checking its source commit, build log and version.

## What gets signed?

The [Windows workflow](../.github/workflows/windows-release.yml) builds the installer from the public main branch on a GitHub-hosted runner. The [artifact configuration](../desktop/signpath.xml) selects only `OpenBeat-Studio-Setup.exe` with the OpenBeat Studio product name and matching release version. Bundled third-party binaries, including Electron, are excluded from signing.

For each signed release, the maintainer must verify the timestamped Authenticode signature, publisher and final SHA-256 before publishing. The release notes must identify the source version, signature status and checksum. A valid signature confirms the publisher and file integrity. Windows can still display reputation warnings.

[Privacy policy](PRIVACY.md) · [Maintainer instructions](../CONTRIBUTING.md#signpath-for-windows) · [SignPath Foundation terms](https://signpath.org/terms)
