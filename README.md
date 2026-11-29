# Galaxy SMP Launcher

A launcher for one Minecraft server. Players install it, sign in with their Microsoft account and press **Play**. The launcher installs Minecraft 26.1.2, Fabric and the server's mod pack, keeps everything updated, and joins the server directly.

It's built on [Helios Launcher](https://github.com/dscalzi/HeliosLauncher) (MIT licence, by Daniel Scalzi).

## What's where

| Path | What it is |
|---|---|
| `modpack/modpack.json` | **The file you edit.** Server name and address, Minecraft/Fabric version, Java and RAM, the mod list (Modrinth slugs), and the blocked-mod list. |
| `modpack/build-distribution.mjs` | Turns `modpack.json` into `distribution.json`. It finds each mod's 26.1.2 Fabric file on Modrinth and adds required dependencies. |
| `modpack/distribution.json` | Generated, so don't edit it by hand. Every launcher downloads it on start-up from the `main` branch. |
| `launcher/` | The launcher app (Electron). |
| `launcher/app/assets/css/theme-galaxy.css` | The galaxy theme. Swap or edit this one file to change the look. |
| `launcher/app/assets/lang/_custom.toml` | Launcher name, welcome text and social links. |
| `launcher/app/assets/images/` | Logo (`SealCircle.png`), loading images and backgrounds (`backgrounds/0-7.jpg`). |
| `tools/art/make_galaxy_art.py` | Regenerates the placeholder galaxy art. |

## Changing the mod pack

1. Edit the `mods` list in `modpack/modpack.json` (use the slug from the mod's Modrinth URL).
2. Bump `distributionVersion`.
3. Commit to `main`. The **Build mod pack** action rebuilds `distribution.json`, and players get the change the next time they open the launcher.

If a mod has no Fabric build for the pinned Minecraft version, the action fails and names the mod.

## Players' own mods

Players can add their own client-side mods in **Settings → Mods → Drop-in Mods**. Those files live in the instance's `mods` folder, and pack updates never touch them.

Before launching, the launcher checks those files against `blockedMods` in `modpack.json` (by Fabric mod ID and by file name) and refuses to start if one is found. That only deters casual cheating, because a determined cheater can rename a mod. Real protection comes from a server-side anti-cheat plugin.

## Releasing the launcher

- Every push that touches `launcher/` builds Windows, macOS and Linux installers (see the **Build launcher** action's artifacts).
- To publish, bump `version` in `launcher/package.json` and push a matching tag (e.g. `v1.0.1`). The installers go to GitHub Releases, and installed launchers update themselves.
- macOS builds aren't code-signed, so Mac players have to right-click → Open the first time.

## Before going public

- **Microsoft sign-in:** `launcher/app/assets/js/ipcconstants.js` still uses Helios's Azure app ID, which is fine for testing. For the public release, register your own app and request Minecraft API access (steps in `launcher/docs/MicrosoftAuth.md`). Microsoft's review can take a while, so start early.
- **Server address:** set `server.address` in `modpack/modpack.json`.

## Running locally

```bash
cd launcher
npm ci
npm start
```
