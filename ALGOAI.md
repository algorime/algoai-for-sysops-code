# AlgoAI for SysOps/DevOps: changes to T3 Code

This repo is Algorime's fork of [pingdotgg/t3code](https://github.com/pingdotgg/t3code), used as **AlgoAI for SysOps/DevOps** (named AlgoAI for SysOps up to `algoai-v0.1.15-1`). This file lists every change the fork makes to upstream, with the reason for each, so the changes can be reviewed and re-applied when upstream moves. Decisions and open work live in the project's vault, [algorime/algoai-for-sysops](https://github.com/algorime/algoai-for-sysops).

T3 Code is © T3 Tools Inc. and MIT-licensed (see [LICENSE](LICENSE)); this fork keeps that notice. Nothing from this fork is ever pushed to upstream: `upstream` is fetch-only.

## How the fork is organised

The rules are in the vault's ADR [Customisations are a patch series on upstream tags](https://github.com/algorime/algoai-for-sysops/blob/main/docs/adr/0001-customisations-are-a-patch-series-on-upstream-tags.md). In short:

- `algoai/v<version>` is upstream tag `v<version>` plus our commits, one branch per T3 server version. The branch matching the server is the one built and served.
- `main` is upstream `main` plus the same commits, kept as an early warning of conflicts.
- Each customisation is one small commit titled `algoai: <what>`, which also updates this file.
- Each deployed build is tagged `algoai-v<version>-<n>`.

List our commits and the full difference from upstream (commit hashes differ on each branch, so this is where to find a change's commit):

```bash
git log --oneline v0.1.9..algoai/v0.1.9
git diff v0.1.9 algoai/v0.1.9
```

## Updating to a new server version

The T3 server updates itself; the client must follow, because its build must match the server's version. `scripts/algoai-update.sh` (change 8) does it:

1. It reads the server's version from `~/.t3/runtime/service-state.json` and the client's from the `algoai-for-sysops-code-current` symlink next to the clone, which points at the served worktree `algoai-for-sysops-code-v<version>`.
2. It fetches upstream's tags, removes the worktrees older than the served one (only when they hold nothing uncommitted or unpushed; their branches and tags stay), makes `algoai/v<new>` from tag `v<new>` in a new worktree and cherry-picks our commits from `algoai/v<old>`. Where upstream changed the same lines, git reuses a resolution recorded earlier (`rerere`, often recorded on `main`); otherwise the script stops, and the old client keeps running.
3. After a stop, resolve the conflict in the new worktree (keep upstream's change, re-apply ours) and run the script again: it resumes on the existing branch.
4. It installs, builds, points the symlink at the new worktree, restarts `algoai-web.service`, checks that the new build is served (or switches back) and tags it `algoai-v<new>-1`.

Then, by hand:

- Run `npm run -s check:changed -- v<new>` in the new worktree, and review the commits where a resolution was reused: the script names them.
- Look for new upstream text in which the app calls itself "T3 Code", and classify it as change 5 does.
- Check the installed web app's title bar in Edge and Chrome, as change 12 says.
- Check the server's address (change 16): `systemctl --user show t3code algoai-web -p EnvironmentFiles` names `~/.config/algoai/server.env` for both, no unit sets the IP itself (`grep -rn 'T3CODE_HOST=' ~/.config/systemd/user` finds nothing), and `https://algoai.algorime.ai` answers with a valid certificate. The IP itself changes only with the steps of change 16.
- Build the Android app (change 10), then ask the human before publishing it with `--publish` (change 16).
- Check the certificate (change 18): `systemctl --user start algoai-tls-renew` ends without error.
- Check that times show in the server's zone in both clients (change 17): `https://algoai.algorime.ai/algoai/time-zone` answers the host's zone, and upstream's new code reads times through `Date` and `Intl`.
- Add the deploy row to this file, push the branch and tag to `origin`, cherry-pick any new commits onto `main`, and update the vault.

Every hour a systemd user timer (in `scripts/systemd/`, see change 8) runs `scripts/algoai-update.sh --notify`: when the versions differ, it opens an issue in the vault repo (once), so a server update is not missed. Users of the web client see the mismatch too, in the banner of change 9.

## Deployment

The branded web client is served on `algodev01` at `https://algoai.algorime.ai` (public DNS name of `100.100.0.12`, which still answers; change 16) (public certificate that renews itself, change 18; `http://` on the same port redirects there), by the systemd user service `algoai-web.service` (which runs from the `algoai-for-sysops-code-current` symlink), in front of the existing T3 Code server on `100.100.0.12:3773`. It works on that server's projects, threads, providers and environments. The server itself is the official T3 Code build and is not built from this repo.

| Deploy tag         | Branch           | Upstream base | Notes                                                                                                        |
| ------------------ | ---------------- | ------------- | ------------------------------------------------------------------------------------------------------------ |
| `algoai-v0.1.7-1`  | `algoai/v0.1.7`  | `v0.1.7`      | first branded client                                                                                         |
| `algoai-v0.1.7-2`  | `algoai/v0.1.7`  | `v0.1.7`      | T3 Code's MIT notice and origin row in Settings → Legal                                                      |
| `algoai-v0.1.7-3`  | `algoai/v0.1.7`  | `v0.1.7`      | Based on T3 Code description within 200 characters (upstream lint rule)                                      |
| `algoai-v0.1.7-4`  | `algoai/v0.1.7`  | `v0.1.7`      | welcome screen on every page load                                                                            |
| `algoai-v0.1.7-5`  | `algoai/v0.1.7`  | `v0.1.7`      | new Built By Algorime logo and welcome subtitle                                                              |
| `algoai-v0.1.7-6`  | `algoai/v0.1.7`  | `v0.1.7`      | logo on dark blue, border around the welcome screen                                                          |
| `algoai-v0.1.7-7`  | `algoai/v0.1.7`  | `v0.1.7`      | app's own messages say AlgoAI for SysOps; no upstream star or issue links                                    |
| `algoai-v0.1.7-8`  | `algoai/v0.1.7`  | `v0.1.7`      | web front serves HTTPS                                                                                       |
| `algoai-v0.1.7-9`  | `algoai/v0.1.7`  | `v0.1.7`      | HTTP and HTTPS on the same port                                                                              |
| `algoai-v0.1.7-10` | `algoai/v0.1.7`  | `v0.1.7`      | HTTP redirects to HTTPS                                                                                      |
| `algoai-v0.1.7-11` | `algoai/v0.1.7`  | `v0.1.7`      | welcome text mentions AlgoAI Privé                                                                           |
| `algoai-v0.1.7-12` | `algoai/v0.1.7`  | `v0.1.7`      | About heading says AlgoAI for SysOps; T3 Code notice leads the license list                                  |
| `algoai-v0.1.7-13` | `algoai/v0.1.7`  | `v0.1.7`      | Mobile app row hidden; T3 Code notice named @t3code, sorted alphabetically                                   |
| `algoai-v0.1.9-1`  | `algoai/v0.1.9`  | `v0.1.9`      | aligned to server 0.1.9; screen-reader author renamed; update script                                         |
| `algoai-v0.1.9-2`  | `algoai/v0.1.9`  | `v0.1.9`      | Algorime icons for the manifest's 192 and 512 px sizes                                                       |
| `algoai-v0.1.9-3`  | `algoai/v0.1.9`  | `v0.1.9`      | reports version 0.1.9; banner when client and server versions differ                                         |
| `algoai-v0.1.9-4`  | `algoai/v0.1.9`  | `v0.1.9`      | downloads at /downloads/; first Android app (APK version code 29909730)                                      |
| `algoai-v0.1.11-1` | `algoai/v0.1.11` | `v0.1.11`     | aligned to server 0.1.11; fork's text adapted to upstream's translations                                     |
| `algoai-v0.1.11-2` | `algoai/v0.1.11` | `v0.1.11`     | Android app starts and pairs over HTTPS (Expo project ID, proxy headers)                                     |
| `algoai-v0.1.13-1` | `algoai/v0.1.13` | `v0.1.13`     | aligned to server 0.1.13; Android APK version code 29939868                                                  |
| `algoai-v0.1.15-1` | `algoai/v0.1.15` | `v0.1.15`     | aligned to server 0.1.15; Android APK version code 29950381                                                  |
| `algoai-v0.1.15-2` | `algoai/v0.1.15` | `v0.1.15`     | named AlgoAI for SysOps/DevOps; installed web app's title bar; APK 29951549                                  |
| `algoai-v0.1.16-1` | `algoai/v0.1.16` | `v0.1.16`     | aligned to server 0.1.16; Android APK version code 29954447                                                  |
| `algoai-v0.1.16-2` | `algoai/v0.1.16` | `v0.1.16`     | Android app opens office documents in another app; APK 29955764                                              |
| `algoai-v0.1.16-3` | `algoai/v0.1.16` | `v0.1.16`     | panel buttons clickable in the web app installed from Edge                                                   |
| `algoai-v0.1.17-1` | `algoai/v0.1.17` | `v0.1.17`     | aligned to server 0.1.17; Android APK version code 29964051                                                  |
| `algoai-v0.1.17-2` | `algoai/v0.1.17` | `v0.1.17`     | web front keeps its own browser session, apart from the server's port                                        |
| `algoai-v0.1.17-3` | `algoai/v0.1.17` | `v0.1.17`     | front expires its old Secure session cookies, so `:3773` can pair again                                      |
| `algoai-v0.1.17-4` | `algoai/v0.1.17` | `v0.1.17`     | welcome screen's content also at the bottom of Settings → About                                              |
| `algoai-v0.1.17-5` | `algoai/v0.1.17` | `v0.1.17`     | Algorime's 2026-12 logos and icons (flower, no "AI"); APK rebuilt                                            |
| `algoai-v0.1.18-1` | `algoai/v0.1.18` | `v0.1.18`     | aligned to server 0.1.18; no store checks on Android; APK 29974497                                           |
| `algoai-v0.1.18-2` | `algoai/v0.1.18` | `v0.1.18`     | T3 Code Wrapped hidden                                                                                       |
| `algoai-v0.1.18-3` | `algoai/v0.1.18` | `v0.1.18`     | MCP server, provider and usage-access texts renamed                                                          |
| `algoai-v0.1.18-4` | `algoai/v0.1.18` | `v0.1.18`     | Built By and welcome text with ™, updated flower                                                             |
| `algoai-v0.1.18-5` | `algoai/v0.1.18` | `v0.1.18`     | four server messages name AlgoAI; APK rebuilt                                                                |
| `algoai-v0.1.18-6` | `algoai/v0.1.18` | `v0.1.18`     | server by name on port 443, its IP in one file; times in its zone; Android app offers new APKs; APK 29974668 |
| `algoai-v0.1.18-7` | `algoai/v0.1.18` | `v0.1.18`     | the download page lists only the latest APK                                                                  |
| `algoai-v0.1.18-8` | `algoai/v0.1.18` | `v0.1.18`     | public certificate that renews itself                                                                        |

## Changes

### 1. Algorime branding in the web app

- **What:** the app is named "AlgoAI for SysOps/DevOps", with no stage suffix: upstream calls a build with no release channel "(Beta)", the fork calls it "Latest", which the name omits. The Algorime fan mark replaces the T3 wordmark in the sidebar header and on standalone pages, with the text "AlgoAI for SysOps/DevOps". The favicons, the splash logo and the web manifest use the Algorime icon.
- **Why:** the fork is presented as Algorime's product. Upstream's names and logos are T3 Tools' trademarks, which the MIT license does not cover, so the fork does not present itself as T3 Code.
- **Files:**
  - new: `apps/web/src/components/AlgorimeMark.tsx`, `assets/algorime/algorime-mark-64.png` (64 px; from `v0.1.17` the Algorime flower of the 2026-12 Nunito series, rendered from `algorime-new-simbolo-v2.svg` kept in the vault's `sources/`)
  - changed: `apps/web/src/components/sidebar/SidebarChrome.tsx` (`SidebarBrand`, `SidebarBrandMark`), `apps/web/src/components/ui/standalone-page.tsx` (`StandalonePageHeader`), `apps/web/src/branding.ts` (`APP_BASE_NAME`), `apps/web/src/branding.logic.ts` (`resolveWebAppStageLabel`, from `v0.1.15`), `apps/web/index.html` (title, splash labels), from `v0.1.11` also `apps/web/vite.config.ts` (the base name its `bootstrap-title` plugin stamps into the page title), `apps/web/public/manifest.webmanifest` (name, short name)
  - replaced images: `apps/web/public/favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`; from `v0.1.9` (and on `main`) also `icon-192x192.png` and `icon-512x512.png`, which `v0.1.7` does not have
- **Not covered:** production and desktop builds would still swap the T3 icons back in through `scripts/apply-web-brand-assets.ts`; only the web build is branded. The remaining names are handled by change 5.

### 2. Web front for an existing T3 server

- **What:** `scripts/algoai-web.mjs`, a small Node server that serves `apps/web/dist` and proxies `/api`, `/ws`, `/oauth`, `/.well-known` and `/mcp` (the same prefixes as `packages/shared/src/devProxy.ts`) to an existing T3 server. Run: `node scripts/algoai-web.mjs --listen 100.100.0.12:443 --backend 100.100.0.12:3773`. With `--tls-cert` and `--tls-key` (PEM files) it serves HTTPS, and loads the files again when they change (change 18); with `--redirect-http` as well, plain HTTP on the same port (told apart by the first byte of each connection) is redirected to HTTPS, so browsers keep one origin and one set of client settings. The hop to the backend stays HTTP on the same host; every proxied request carries `X-Forwarded-Proto` (`https` when it arrived over TLS), and requests signed with DPoP (the Android app's) keep their `Host`, because the server checks a DPoP proof against the URL rebuilt from both. Without them the app's pairing fails with "The environment credential is invalid" and its connection with "did not accept this device".
- **Own browser session** (from `v0.1.17`): browsers send a host's cookies to every port, so a browser signed in on the server's own page (`http://100.100.0.12:3773`) was signed in here too, on the same session, and the other way round. The front renames every cookie the server sets to `algoai_<name>` (with `Secure` over HTTPS) and passes to the server only the cookies so named, with the prefix removed. A browser therefore pairs this front on its own and gets its own session, which `:3773` never sees, and a `:3773` session does not open this front. The Android app was already apart: it signs its requests with its own token (DPoP) and sends no browser cookie. A browser signed in here before the change must pair again. The old front had left `Secure` `t3_session*` cookies, which a plain-HTTP page may not overwrite, so pairing on `:3773` timed out ("Timed out waiting for authenticated session after bootstrap"). Once per browser, on its first HTTPS request without the `algoai_legacy_cookies_cleared` marker, the front expires every unprefixed `t3_session*` cookie and sets the marker; a `:3773` session open at that moment is signed out once.
- **Downloads:** with `--downloads <folder>`, the files of that folder are listed at `/downloads/` and sent as attachments (never the SPA shell; 404 when missing). The service passes `algoai-for-sysops-code-apk/` next to the clone, which holds the Android APK of change 10 and the private CA certificate. `/downloads/` is answered over plain HTTP too, not redirected, so a phone could fetch the private CA certificate before it trusted HTTPS (not needed since change 18); the traffic stays inside Nebula, which encrypts it.
- **Why:** the branded client must work on the same server, data and providers as the official clients, without running a second server or changing the official one. The Android app (change 10) needs a place to be downloaded from.
- **Files:** new: `scripts/algoai-web.mjs`; changed: `knip.jsonc` (one entry under `scripts`, so knip knows the script is run by the service).

### 3. T3 Code's MIT notice and origin in Settings → Legal

- **What:** T3 Code's own license notice (from `LICENSE`) is added to the in-app list under Settings → Legal → Open source licenses, named `@t3code` like the scoped packages around it and sorted with them. A new row "Based on T3 Code" in the same Legal section says the app is Algorime's modified version of T3 Code by T3 Tools Inc., used under the MIT License and not an official T3 Code release, and that its notice is listed as `@t3code`, with a link to the upstream repo. The row is findable in settings search.
- **Why:** MIT requires T3 Tools' copyright and permission notice in every copy, and upstream's build lists only third-party notices. The row states the origin plainly, so nobody takes the app for an official T3 product. Answers [algorime/algoai-for-sysops#3](https://github.com/algorime/algoai-for-sysops/issues/3).
- **Files:**
  - new: `apps/web/src/components/settings/BasedOnT3CodeSettingsRow.tsx`
  - changed: `third-party-licenses.config.json` (one `customNotices` entry), `apps/web/src/components/settings/settingsSearch.ts` (one search entry), `apps/web/src/components/settings/SettingsPanels.tsx` (import and one row in the Legal section)

### 4. Welcome screen on every page load

- **What:** when the app finishes loading, a welcome screen opens over it: the "Built By Algorime" logo on a dark background (`#17212B`, close to the app's dark theme; `#13294B` blue until `v0.1.17-4`), linked to https://www.algorime.it, the title "AlgoAI for SysOps/DevOps" and two lines: "The Algorime™ AI environment for SysOps and DevOps activities that will change your project and development strategy. Enjoy it!" and "This is part of AlgoAI Privé, an AI platform for inference with distributed LLMs, built to keep your data truly private.". The screen has a 2 px border in the logo's background colour. It stays until the user presses Close; Escape and clicks outside do nothing. It shows again on each page load or reload, not when moving around inside the app.
- **™, not ®** (from `v0.1.18`): the logo and the first line carry ™. Algorime uses ® only once the trademark is registered; then take the `(®)` twin of the logo from the Template Algorime library and change the text in both apps.
- **In Settings → About** (from `v0.1.17`): the same logo, title and two lines, without the border and the Close button, close the page under the Legal section, so the product's presentation stays reachable after the screen is closed. One component, `AlgoAiWelcomeContent`, renders them in both places.
- **Why:** presents the product and Algorime every time the client is opened.
- **Files:**
  - new: `apps/web/src/components/AlgoAiWelcomeSplash.tsx`, `assets/algorime/algorime-new-built-by-sfondo-t3-912x325-tm.png` (from `v0.1.17`: the 2026-12 Nunito series' "Built By Algorime" on a rounded `#17212B` background, provided by Algorime and copied unchanged from the vault's `sources/`; it replaced `built-by-algorime-dark-blue.png`)
  - changed: `apps/web/src/routes/__root.tsx` (import and one line next to `ConfirmDialogHost`)
  - changed: `apps/web/src/components/settings/SettingsPanels.tsx` (import, and `AlgoAiWelcomeContent` after the Legal section of `AboutSettingsPanel`)

### 5. The app's own messages use the new name

- **What:** UI text in which the app speaks of itself says "AlgoAI for SysOps/DevOps" instead of "T3 Code": the author name on system messages in the chat ("Sent by …") and in what screen readers announce for them, the onboarding header, the splash screen's hint while the server finishes a long update ("… opens when it's done", from `v0.1.17`), error messages ("… could not open a new thread", "… failed to start"), and settings text (opening pull requests in the app, Codex management, provider status, keybindings, notifications, licenses). The browser client's label in the server's Connections list is "AlgoAI for SysOps/DevOps Web". The T3 wordmark in chat rows and onboarding is replaced by the Algorime mark, and `T3Wordmark.tsx` is deleted. The prompt asking to star pingdotgg/t3code on GitHub is never shown, and the start-failure page files issues in [algorime/algoai-for-sysops](https://github.com/algorime/algoai-for-sysops/issues) (the fork's own repo has issues turned off).
- **Decided by the human for `v0.1.18`:** also renamed, on the web and Android, are the MCP server screens (who holds a server and its sign-in), the notes on a provider this version does not include and on a server started when a field is empty, the label of a machine mentioned in a chat, and the access to agents' usage. Kept as "T3 Code": connection errors, the server's updates and database clean-up, the ChatGPT sign-out hint (ChatGPT lists the sign-in under T3 Code) and telemetry (the data goes to T3).
- **Kept as "T3 Code":** text about T3's own products and services, which this fork uses as they are: the T3 Code server and its versions and updates (including restarting it, rebuilding its database and using it from another app over MCP), the desktop app and its desktop-only features, T3 Connect and the relay, the mobile app, the `t3` CLI, the T3 Code GitHub app, the privacy note on T3 Code's usage data, T3's triage agent (it investigates the official server and files issues upstream). Code comments and console messages are also kept.
- **Why:** the fork must not present itself as T3 Code, whose name is T3 Tools' trademark and not covered by MIT, while factual references to T3's products stay accurate. Answers [algorime/algoai-for-sysops#4](https://github.com/algorime/algoai-for-sysops/issues/4).
- **Files:** one-line text changes in about 25 files under `apps/web/src` (chat rows, onboarding, settings, prompt links, `lib/bootError.ts`, `connection/clientMetadata.ts`, `desktopAppActivation.ts`, `hooks/useStartTriage.ts`), the mark swap in `components/chat/TimelineToolActivityIcon.tsx`, `components/chat/V2LifecycleRow.tsx` and, up to `v0.1.7`, `components/onboarding/WelcomeWizard.tsx` (from `v0.1.9` upstream replaced it with `WelcomePage.tsx`, whose header is renamed instead), the removed star prompt call in `components/chat/useComposerSend.ts`, deleted `components/T3Wordmark.tsx`, the screen-reader author in `components/chat/turnDetailAnnouncement.ts` (from `v0.1.9`), the provider install, sign-in and connection messages in `packages/client-runtime/src` (from `v0.1.18`, where upstream moved them from `components/settings/providerStatus.ts`; web and Android share them), and the expected text in their tests.

### 6. Settings → About: app name, no Mobile app row

- **What:** Settings → About titles its first section "AlgoAI for SysOps/DevOps" instead of "App". The "Mobile app" row (T3 Code's phone app) is not shown: its use in `SettingsPanels.tsx` is commented out, not deleted, and its settings search entry is marked `desktopOnly`, which keeps it out of the web client's search.
- **Why:** the app must not introduce itself as a generic "App", and T3's mobile app is not part of this product.
- **Files:** `apps/web/src/components/settings/SettingsPanels.tsx`, `apps/web/src/components/settings/settingsSearch.ts`, `knip.jsonc` (`MobileAppSettingsRow.tsx` listed as an entry, so knip keeps the unused file).

### 7. This file

- **What:** `ALGOAI.md`, the list of changes.
- **Files:** new: `ALGOAI.md`.

### 8. Update script

- **What:** `scripts/algoai-update.sh`, which moves the client to the server's version (see "Updating to a new server version"), checks whether the two match (`--check`) and opens a vault issue when they do not (`--notify`).
- **Why:** the server updates itself and the client does not; the client stayed on 0.1.7 while the server moved to 0.1.8 and then 0.1.9. Answers [algorime/algoai-for-sysops#2](https://github.com/algorime/algoai-for-sysops/issues/2).
- **Version of the build:** upstream's `apps/web/package.json` lags its tags (at `v0.1.9` it says `0.1.8`) and upstream's release sets `APP_VERSION` instead, so the script builds with `APP_VERSION=<server version>`; otherwise the client reports the wrong version and change 9 warns of a mismatch.
- **Before installing the units:** create `~/.config/algoai/server.env` with `T3CODE_HOST=<IP>` (change 16) and `~/.config/algoai/tls.env`, then get the first certificate (change 18).
- **systemd units:** `scripts/systemd/` holds the user units installed on `algodev01`: `algoai-web.service` (the web front), `algoai-update-check.timer` with `algoai-update-check.service` (hourly `--notify`), and `algoai-tls-renew.timer` with `algoai-tls-renew.service` (change 18). They use `%h` for the home folder. To install or re-install them:

  ```bash
  cp scripts/systemd/* ~/.config/systemd/user/
  systemctl --user daemon-reload
  systemctl --user enable --now algoai-web.service algoai-update-check.timer algoai-tls-renew.timer
  loginctl enable-linger "$USER"
  ```

- **Files:** new: `scripts/algoai-update.sh`, `scripts/systemd/algoai-web.service`, `scripts/systemd/algoai-update-check.service`, `scripts/systemd/algoai-update-check.timer`.

### 9. Banner when the client and the server versions differ

- **What:** when the web client's build version (`APP_VERSION`) and the primary T3 server's version differ, in either direction, a warning banner shows at the top of every page: "AlgoAI for SysOps/DevOps is <client>, the T3 server is <server>", that some features may not work until the client is updated and that the administrator has been notified, with a link to the open update issues in the vault. Close hides it until the next page load; it comes back on each load while the versions differ.
- **Why:** the server updates itself and the client does not (change 8), and upstream's own mismatch banner only covers a server older than the client. Without this, users would not know their client is behind; the vault issue opened by the hourly check reaches only the repo's watchers.
- **Files:** new: `apps/web/src/components/AlgoAiVersionBanner.tsx`; changed: `apps/web/src/routes/__root.tsx` (import and one line next to `AlgoAiWelcomeSplash`).

### 10. The Android app: AlgoAI for SysOps/DevOps

- **What:** the mobile app (`apps/mobile`, Expo) is built as "AlgoAI for SysOps/DevOps" for Android only, as a signed APK installed by hand. It carries changes 1, 3, 4 and 5 over to the app:
  - **Identity:** name "AlgoAI for SysOps/DevOps" (Dev and Preview variants: "AlgoAI for SysOps/DevOps Dev", "… Preview"; Gradle drops the slash from its project name), Android package and iOS bundle `it.algorime.algoai.sysops` (`.dev`, `.preview`), link scheme `algoai-sysops`, slug `algoai-for-sysops`. It installs next to T3 Code's own app. The version is the T3 server's (the branch's upstream tag); the version code is set at each build so an APK installs over the last.
  - **Icons:** the Algorime icon as app icon, Android adaptive icon (on white), themed (monochrome) icon, notification icon (white silhouette, `#13294B` accent); the in-app brand mark on the loading screen uses it too. From `v0.1.17` they show the Algorime flower of the 2026-12 Nunito series, with no "AI" letters, rendered from `algorime-new-simbolo-v2.svg` (colour) and `algorime-new-simbolo-bianco-v2.svg` (monochrome and notification) in the vault's `sources/`; the unused `android-splash-icon.png` was removed. `v0.1.18` renders them again from the library's updated flower, the same drawing 2% larger. The web favicons come from `algorime-new-favicon.ico` (copied) and `algorime-new-favicon-v2.svg` (16 and 32 px), the larger web icons from `algorime-new-simbolo-v2.svg`.
  - **Brand title:** the T3 wordmark and "Code" in the title bar of the thread lists are replaced by the Algorime mark and "AlgoAI for SysOps/DevOps"; the T3 wordmark on server rows in the work log by the Algorime mark. `T3Wordmark.tsx` is deleted.
  - **Text:** as change 5. Says "AlgoAI for SysOps/DevOps": "Sent by …" on server messages, screen-reader labels of the title bar, permission prompts (microphone, camera, photos, local network), notification and microphone settings hints, the client label in the server's Connections list ("AlgoAI for SysOps/DevOps Mobile"), the crash log header, the clipboard label, the iOS widget and Live Activity title, and from `v0.1.17` the fallback title of queued, forked and side chats when the environment has no label. Kept as "T3 Code": the T3 server and its updates, the T3 Code GitHub app, the "T3 Code" colour theme (the name of T3's palette), code comments and the showcase demo data. From `v0.1.16` upstream's T3 Connect welcome screen (T3 mark, sign-in) says "Welcome to AlgoAI for SysOps/DevOps"; it opens only when T3 Connect is configured, so this build never shows it, and its T3 mark is kept. The Android gallery folders stay `Pictures/AlgoAI for SysOps` and `Movies/AlgoAI for SysOps`, because a slash would nest them.
  - **Settings → About:** the section is titled "AlgoAI for SysOps/DevOps"; the "Legal" row (T3's privacy policy and terms on t3.codes) is commented out, not deleted; a "Based on T3 Code" row states the app's origin as on the web (change 3) and opens the upstream repo. T3 Code's MIT notice `@t3code` is listed under Open source licenses.
  - **Welcome screen:** as change 4, over the app on every launch, until Close; the Android back gesture does nothing.
  - **No store:** from `v0.1.18` upstream checks the store for a newer release and offers "Rate T3 Code" in Settings → About. This app is in no store and those links open T3 Code's page, so the rating row is removed and the check reads the published APK instead (change 16).
  - **No T3 services:** over-the-air updates are off (T3's Expo project would serve T3 Code's own bundles), T3's Expo project ID and owner are removed (a made-up project ID, `6300c005-…`, takes the ID's place: `expo-observe`'s native module throws without one, and the app then stops at the splash screen), and the app no longer claims T3's `app.t3.codes` thread links. T3 Connect (Clerk) and crash reports stay off because their keys and relay are not configured; push notifications need Firebase, which is not set up.
- **Build:** `scripts/algoai-mobile-build.sh` in the worktree of the branch to build: Expo prebuild of the production variant, Gradle `assembleRelease` for `arm64-v8a`, then signing with Algorime's release key (`secrets/algoai-android/` in the vault: `algoai-release.jks`, alias `algoai`, and `keystore-password`; losing the key means users must uninstall to update). The APK goes to `algoai-for-sysops-code-apk/` next to the clone, with the symlink `algoai-for-sysops-latest.apk`. It needs a JDK 17 and the Android SDK, installed on `algodev01` in `~/android/` (Gradle fetches the NDK and platforms it needs).
- **Install:** on the phone, open `http://algoai.algorime.ai:443/downloads/` (plain HTTP on the same port, until the phone trusts the CA; the phone must be on Nebula), download and install the APK, allowing installs from the browser. To reach the server over HTTPS, install `algorime-algoai-ca.crt` from the same page as a CA certificate (Android Settings → Security → Encryption & credentials → Install a certificate → CA certificate); the app trusts user CAs. Then pair the app with the server as in the web client.
- **Not covered:** iOS (it needs a Mac with Xcode and an Apple Developer account); the iOS widget and share extensions keep upstream's settings, apart from the bundle ID.
- **Why:** the fork must also be usable from a phone under its own name, without presenting itself as T3 Code or using T3's update and link services.
- **Files:**
  - new: `apps/mobile/src/components/AlgoAiWelcomeSplash.tsx`, `apps/mobile/src/components/AlgorimeMark.tsx`, `assets/algorime/mobile/` (four icons), `scripts/algoai-mobile-build.sh`
  - changed: `apps/mobile/app.config.ts` and its test, `apps/mobile/src/App.tsx` (one line next to `Dialog.Host`), `components/BrandMark.tsx`, `components/CompactBrandTitle.tsx`, `components/brandAssets.ts`, `features/settings/SettingsAboutRouteScreen.tsx`, `features/settings/settings-search.ts`, `features/threads/thread-work-log.tsx`, one-line text changes in about 15 files under `apps/mobile/src` and in two Android modules (`t3-native-controls`, `t3-composer-editor`), `third-party-licenses.config.json` (`@t3code` also in the `mobile` bundle)
  - deleted: `apps/mobile/src/components/T3Wordmark.tsx`

### 11. Upstream's translations (from `v0.1.11`)

- **What:** from `v0.1.11` upstream translates the UI with `gt-react` (web) and `gt-react-native` (mobile), and its lint rule `t3code/no-untranslated-copy` rejects text not wrapped in `<T>`, `gt()` or `msg()`. The fork's own text (welcome screen, version banner, "Based on T3 Code" row and search entry, Android welcome screen and About row) is wrapped the same way, and the rule's list of proper nouns, which stay as they are in every language, also holds "AlgoAI for SysOps/DevOps", "AlgoAI for SysOps", "AlgoAI" and "Algorime". The renamed strings of change 5 keep upstream's wrapping with the new English text.
- **Catalogs are not regenerated:** upstream's catalogs (`apps/{web,mobile}/src/i18n/translations/*.json`) are keyed by a hash of the English text, so a renamed or new string has no translation and shows in English in every language. Regenerating them would add a large diff to every update; `vp run i18n:check` reports the drift and is not run for the fork. There is no Italian catalog upstream.
- **Why:** keeps the fork's code passing upstream's lint, and its text ready to translate.
- **Files:** `oxlint-plugin-t3code/rules/no-untranslated-copy.ts` (three names in `PROPER_NOUNS`), the fork's own files listed in changes 3, 4, 9 and 10.

### 12. The installed web app draws its own title bar (from `v0.1.15`)

- **What:** the web manifest asks for the window controls overlay (`display_override`), so the web app installed from Edge or Chrome can have no separate title bar: its header sits beside the window buttons, as in T3's desktop app, instead of a second bar repeating the name. The overlay class, which upstream sets only in the desktop app, is set in the web app too; the top bars (sidebar title, chat header, page headers, right panel tabs) drag the window, their buttons and links stay clickable, and the page headers keep clear of the window buttons. Edge's own app menu ("…") stays next to the window buttons. Chrome lets the user switch between its title bar and the overlay with the `^` button next to the window buttons; Edge uses the overlay. A browser tab is unchanged.
- **Why:** without it the installed app showed the browser's title bar over the app's header, with the name twice. Two faults followed and were fixed: with the overlay but no drag areas the window could not be moved (`algoai-v0.1.15-2`); with drag areas whose children inherited the drag, the panel buttons at the top right (thread details, terminal, right panel with the project files, and the panel's maximize) took no clicks in the overlay, so in Edge, while Chrome with its title bar worked (`algoai-v0.1.16-3`).
- **Rules** (`apps/web/src/index.css`, under `.wco:not(.electron)`, modelled on upstream's `.drag-region` rules for the desktop app):
  - Each top bar is `app-region: drag`.
  - Its direct children are reset to `app-region: initial`, in `@layer base`, so explicit utilities still win. Chromium makes `app-region` inherited and collects a rectangle for each element in document order: an inheriting child that comes after a fixed control, such as the chat title after the panel buttons, lays a drag rectangle over it and the click moves the window instead. `none` would act as `no-drag` and stop the dragging; `initial` emits no rectangle.
  - Buttons, inputs, links, tabs and focusable elements in the bars are `no-drag`, as are the fixed panel controls (upstream's own `[-webkit-app-region:no-drag]` utilities).
  - A new top bar from upstream needs its data attribute in both lists; a page header also needs the right padding that keeps it clear of the window buttons.
- **Check after each update** (no browser test covers it, since it depends on the OS's hit testing): in the app installed from Edge, with the overlay, open an existing thread and click the three buttons at the top right and, with the right panel open, its own buttons; drag the window from the sidebar title, the chat header and the panel tabs. Do the same in Chrome's install in both modes of its `^` button.
- **Files:** `apps/web/public/manifest.webmanifest`, `apps/web/src/appInit.tsx` (overlay class outside the desktop-only block), `apps/web/src/index.css` (drag areas, the children's reset and right padding under `.wco:not(.electron)`), `apps/web/src/components/WorkspacePageHeader.tsx` and `components/sidebar/SidebarChrome.tsx` (one data attribute each).

### 13. The Android app opens office documents in another app (from `v0.1.16`)

- **What:** upstream's Android app has no viewer for office documents: the web client draws docx, xlsx and pptx, the app does not. In the project file viewer, a `.docx`, `.xlsx`, `.pptx`, `.doc`, `.xls`, `.ppt`, `.odt`, `.ods`, `.odp` or `.rtf` file now shows its name and an "Open with another app" button, also in the file's menu, which downloads it and hands it to an app on the phone (Word, Excel, Google Docs, WPS…) through Android's viewer chooser, the way the app already opens chat attachments it cannot show. The file is no longer decoded as text.
- **Why:** office files in a project could not be read on the phone.
- **Files:** new: `apps/mobile/src/lib/algoaiExternalApp.ts` and its test; changed: `apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx` (the MIME type, the asset URL, the button in `FileContent` and the menu action).

### 14. T3 Code Wrapped is hidden (from `v0.1.18`)

- **What:** upstream's yearly summary "T3 Code Wrapped 2026" cannot be opened. Web: no sidebar button, no `/wrapped` command, no command palette entry, and the `/wrapped` address goes to the home page. Android: no card on the Usage screen, no `/wrapped` command, no command palette entry, no link. The feature's own code is kept, so upstream's changes to it still merge.
- **Why:** it presents the app as T3 Code, with T3's mark and comparisons with all T3 Code users. Hidden at the human's request.
- **Files:** `apps/web/src/components/sidebar/SidebarChrome.tsx`, `components/CommandPalette.tsx`, `components/chat/useComposerMenuItems.ts`, `routes/wrapped.tsx`, `state/wrappedNotice.ts`; `apps/mobile/src/Stack.tsx`, `features/keyboard/CommandPalette.tsx`, `features/threads/ThreadComposer.tsx`, `features/usage/UsageRouteScreen.tsx`.

### 15. Messages of the official server name AlgoAI (from `v0.1.18`)

- **What:** four new sentences written by T3's server are shown with "AlgoAI for SysOps/DevOps" in place of "T3 Code", on the web and Android: the two about Codex audio that could not be saved or delivered, the one about a provider with its own executable, and the one about a provider limiting usage checks. Only these exact sentences are rewritten, where the clients show them.
- **Not covered:** the "Return to T3 Code" page after a ChatGPT sign-in. The server serves it on a local port of its own machine (`127.0.0.1`), so it never passes through the web front or the app.
- **Why:** decided by the human for `v0.1.18`. The server is T3's official build, so its text can only be changed in the clients. If upstream rewords a sentence, it shows as upstream wrote it: check the list at each update.
- **Files:** new: `packages/shared/src/algoaiServerText.ts` and its test; changed: `packages/shared/package.json` (export), `packages/shared/src/usageLimits.ts`, `packages/client-runtime/src/errors/translatable.ts`, `packages/client-runtime/src/work-log/itemDetail.ts`.

### 16. The server's name, and updates offered by the Android app (from `v0.1.18`)

- **Name:** the web front is reached as `https://algoai.algorime.ai`, which the public DNS resolves to `100.100.0.12`; the certificate covers the name only (change 18). The Android app replaces the front's old addresses (the IP or the name, on port 3780) with this one in its saved connections when it starts, only if the front answers by the name within 2.5 seconds, so a phone that cannot resolve it keeps its connection and tries again at the next start. Pairing is kept. In a browser each address has its own sign-in and settings; with `--public-host algoai.algorime.ai`, as the service runs, the front sends pages opened by IP to the name (temporary redirect, navigations only).
- **Add Environment (Android):** the Address field starts with `https://algoai.algorime.ai`, which the user can change; upstream shows an example IP. A route added to a known or linked machine starts empty.
- **Ports:** the front listens on 443 only. Until 2026-12-28 it used 3780, a port of this fork's own (T3's is 3773); an app older than version code 29974668 looks for the server and its updates there, so it must be reinstalled by hand. `--listen` can be repeated. A user service may open 443 because `/etc/sysctl.d/60-algoai-web.conf` sets `net.ipv4.ip_unprivileged_port_start = 443` (needs root, once per host; it lets every local user open ports from 443 up). Without it the front does not start. Nebula's rules for the host must allow TCP 443 too.
- **Updates:** at startup and when it returns to the foreground, at most once an hour, the Android app asks for the headers of `/downloads/algoai-for-sysops-latest.apk`, whose file name carries the version code. When it is higher than the installed one, the app shows "Update available" with an Update button, on the thread list until swiped away for that version, and in Settings → About. Update downloads the APK with its progress and opens Android's installer, which asks the user; the first time Android also asks to allow installs from this app. The installer refuses an APK not signed with Algorime's key. Without a connection to the server nothing is shown.
- **Address in one place:** `~/.config/algoai/server.env` on `algodev01` holds `T3CODE_HOST=<IP>`. `algoai-web.service` and, through its drop-in `t3code.service.d/network.conf`, `t3code.service` both read it, and neither starts without it. To change the IP:
  1. Beforehand, have every phone start this app once and every browser use the name; lower the DNS record's lifetime (30 minutes).
  2. Give `algodev01` the new IP. In Nebula the IP is part of the host's certificate.
  3. Change the line in `server.env`, then `systemctl --user restart t3code algoai-web`, from a shell outside T3 Code: it stops the running agents.
  4. Update the DNS record of `algoai.algorime.ai`, in Azure DNS. The certificate does not change.
- **Publishing is a separate step, only after the human's confirmation:** `scripts/algoai-mobile-build.sh` leaves the signed APK in `algoai-for-sysops-code-apk-next/`, which is not served; `scripts/algoai-mobile-build.sh --publish` moves it to `algoai-for-sysops-code-apk/` and points `latest` at it, and from then on every app offers it. The fixed address to give people is `https://algoai.algorime.ai/downloads/algoai-for-sysops-latest.apk`; the download page lists that name with the version beside it, not the versioned file it points at, which the phone still sees as the downloaded file's name.
- **Why:** asked by the human ([#22](https://github.com/algorime/algoai-for-sysops/issues/22), [#23](https://github.com/algorime/algoai-for-sysops/issues/23)): the app had no way to learn of a new APK, and the IP was the only address.
- **Files:** new: `apps/mobile/src/lib/algoaiServer.ts` and its test, `apps/mobile/src/features/app-store/useInstallStoreUpdate.ts`; changed: `apps/mobile/src/features/app-store/storeUpdate.ts` and `StoreUpdateToast.tsx`, `apps/mobile/src/connection/catalog-store.ts`, `apps/mobile/src/features/settings/SettingsAboutRouteScreen.tsx`, `apps/mobile/app.config.ts` (permission to install packages), `scripts/algoai-web.mjs` (`--public-host`, repeated `--listen`), `scripts/algoai-update.sh` (address it checks).

### 17. Times in the server's time zone (from `v0.1.18`)

- **What:** the web client and the Android app show and take every time in the time zone of the server's host, not of the browser or the phone. The zone is set with `sudo timedatectl set-timezone <zone>` on `algodev01`, `Europe/Rome` since 2026-12-28; the T3 server follows the change without a restart.
- **How they learn it:** the T3 server names its zone only in the list of scheduled tasks, so the web front reads `/etc/localtime`, writes the zone in the page (`<meta name="algoai-time-zone">`) and serves it at `/algoai/time-zone`.
- **Web:** a page cannot choose its zone, so `apps/web/src/algoaiTimeZone.ts`, loaded before the rest, replaces the local-time methods of `Date` and the default zone of `Intl.DateTimeFormat`. Upstream's code stays as it is. The page asks for the zone again each time it is shown. Web workers, such as those of the document viewers, keep the browser's zone.
- **Android:** the app saves the zone when it starts and when it returns to the foreground. At the next start a content provider gives it to the whole process before anything else runs, so the native date pickers and the widgets use it too. A new zone therefore shows from the next start, and the very first start uses the phone's.
- **Why:** asked by the human ([#24](https://github.com/algorime/algoai-for-sysops/issues/24)).
- **Files:** new: `apps/web/src/algoaiTimeZone.ts` with its test, `apps/web/src/algoaiTimeZoneStart.ts`, `apps/mobile/src/lib/algoaiTimeZone.ts`, `apps/mobile/modules/t3-native-controls/android/src/main/java/expo/modules/t3nativecontrols/AlgoaiTimeZone.kt`; changed: `apps/web/src/bootstrap.ts`, `apps/mobile/src/App.tsx`, `apps/mobile/src/lib/algoaiServer.ts`, the module's `AndroidManifest.xml` and `expo-module.config.json`, `scripts/algoai-web.mjs`, `scripts/algoai-update.sh` (ignores the added tag when it compares the page).

### 18. A public certificate that renews itself (from `v0.1.18`)

- **What:** the web front serves a Let's Encrypt certificate for `*.algorime.ai`, so browsers and phones no longer need Algorime's private CA. It covers neither the IP nor `algodev01`: a page opened by either shows a certificate warning before the front sends it to the name. Android trusts its root from 7.1.1.
- **Renewal:** `algoai-tls-renew.timer` runs `scripts/algoai-tls-renew.sh --notify` twice a day. It runs [lego](https://go-acme.github.io/lego/) (`~/.local/bin/lego`, 5.10.3), which renews when about a third of the lifetime is left and proves the domain with a TXT record in Azure DNS. A single failed run is only logged. The script opens a vault issue, once, when the certificate has less than 14 days left, the Azure credential less than 30, or the front does not serve the current certificate.
- **Settings:** `~/.config/algoai/tls.env` (mode 600) holds lego's own variables: `LEGO_PATH`, `LEGO_SERVER`, `LEGO_ACCEPT_TOS`, `LEGO_DOMAINS`, `LEGO_CERT_NAME`, `LEGO_KEY_TYPE`, `LEGO_DNS=azuredns` and the `AZURE_*` ones. The account, key and certificate are under `LEGO_PATH`, the vault checkout's `secrets/algoai-public-tls/`.
- **First certificate:** run the script once with those variables set, before starting the front. Try with `LEGO_SERVER=letsencrypt-staging` and another `LEGO_PATH` first: Let's Encrypt gives at most 5 certificates a week for the same names, shared with every other server that uses this wildcard.
- **Without a restart:** `scripts/algoai-web.mjs` looks at both files every 10 seconds and uses a changed pair for new connections; open ones stay. A pair that does not load is reported and the current one stays in use.
- **Going back:** the private CA's certificate is still in `secrets/algoai-web-tls/`, valid to 2028-01-29: put its `server.crt` and `server.key` back in `algoai-web.service` and restart it. Devices without the private CA then warn again.
- **Why:** asked by the human ([#25](https://github.com/algorime/algoai-for-sysops/issues/25)): one public certificate for AlgoAI and AlgoLLM, with nothing to install on the devices.
- **Files:** new: `scripts/algoai-tls-renew.sh`, `scripts/systemd/algoai-tls-renew.service`, `scripts/systemd/algoai-tls-renew.timer`; changed: `scripts/algoai-web.mjs`, `scripts/systemd/algoai-web.service`.
