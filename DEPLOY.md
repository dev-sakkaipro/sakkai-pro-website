# Going live on a VPS

`deploy/install.sh` turns a fresh Ubuntu 22.04 or 24.04 server into the live shop in about 10 minutes.

| What | Where |
|---|---|
| Code (a git clone of this repository, owned by root) | `/opt/sakkai-pro` |
| Shop data: database, `integrations.key`, uploaded photos | `/var/lib/sakkai-pro` (user `sakkai`, mode 700) |
| Server settings (environment variables) | `/etc/sakkai-pro/env` (root, mode 600) |
| Nightly backups, newest 14 kept | `/var/backups/sakkai-pro` |
| Service, backup job and timer | `sakkai-pro.service`, `sakkai-backup.service`, `sakkai-backup.timer` |
| HTTPS reverse proxy | Caddy, `/etc/caddy/Caddyfile` |
| Everyday commands | `sudo sakkai help` |

## Before installing

- A VPS with at least 1 vCPU, 1 GB RAM and 20 GB disk, Ubuntu 22.04 or 24.04, preferably in Jakarta or Singapore.
- DNS: an `A` record for the domain and for `www` pointing at the VPS address. Caddy obtains the certificate as soon as these resolve.

## Install

```sh
sudo git clone https://github.com/dev-sakkaipro/sakkai-pro-website.git /opt/sakkai-pro
sudo bash /opt/sakkai-pro/deploy/install.sh sakkaipro.com
```

The script installs Node.js 24 from nodejs.org (checksum verified) and Caddy from its official repository. It creates the `sakkai` system user and the settings file, then starts the shop on `127.0.0.1:3000`, the nightly backup at 02.30 WIB, HTTPS for the domain and `www` (which redirects to the domain), and a firewall that opens only SSH, 80 and 443. On the first run it prints a random admin password once.

Run it again after changing the domain or after an update that changes files in `deploy/`. It keeps the data and the settings file, and only rewrites `STORE_URL`.

If this repository is private, give the server read access with a [deploy key](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys) and clone with the `git@github.com:` address instead.

## Settings

`/etc/sakkai-pro/env` holds `HOST`, `PORT`, `DATA_DIR`, `STORE_URL`, `SECURE_COOKIE=1`, `TRUST_PROXY=1`, `INDEXING=0`, `SAKKAI_SKIP_ENV=1` (the app's own `.env` is ignored), `BACKUP_DIR` and `BACKUP_KEEP`. `TRUST_PROXY=1` makes the rate limits count visitors by the address Caddy forwards, instead of counting every visitor as 127.0.0.1. Midtrans, Biteship and Gmail credentials are not kept here: enter them in **Admin → Integrasi**.

## Commands

| Command | Does |
|---|---|
| `sudo sakkai status` | Service state, code version, `INDEXING`, latest backups |
| `sudo sakkai logs [-f]` | Last 100 log lines |
| `sudo sakkai restart` | Restart the shop and wait until it answers |
| `sudo sakkai backup` | Take a backup now |
| `sudo sakkai update` | Back up, `git pull --ff-only`, restart; if the new code does not start, return to the previous commit |
| `sudo sakkai restore <file>` | Replace the data with a backup. The current data folder is kept beside it. |
| `sudo sakkai password` | Print a new random admin password and sign the admin out |
| `sudo sakkai 2fa` / `2fa-off` | Turn admin two-step sign-in on or off |
| `sudo sakkai google on` / `off` | Set `INDEXING` and restart |

## Backups

`deploy/backup.js` copies the database with `VACUUM INTO`, so it runs while the shop is open, and adds every other file of the data folder (`integrations.key`, `uploads/`). Each run writes one `sakkai-<UTC time>.tar.gz` (mode 600). An archive contains customer details and the key to the saved credentials, so keep copies private. To keep a copy off the server, download one regularly, for example from Windows PowerShell:

```sh
scp root@<server address>:/var/backups/sakkai-pro/sakkai-<time>.tar.gz .
```

A paid snapshot or backup option from the VPS provider covers the whole server as well.
