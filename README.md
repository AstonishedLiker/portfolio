# Portfolio

My personal portfolio, built with [Hugo](https://gohugo.io/). Self-hosted on my own
infrastructure via Docker (Coolify), with a self-hosted, privacy-friendly view counter.

## Stack

- **Frontend:** Hugo static site, custom theme (no external theme dependency), served by nginx.
- **View counter:** a small C# ASP.NET Core API (`counter/`) backed by SQLite. It deliberately
  does **not** log IP addresses and stores only referrer hostnames. It exposes a public
  statistics page at `/stats`.
- **Deployment:** Docker / Docker Compose (see `Dockerfile`, `counter/Dockerfile`,
  `nginx.conf`, `docker-compose.yml`).

## Local development

```bash
hugo server          # frontend at http://localhost:1313
```

The view counter is disabled by default locally (`enableCounter = false` in `hugo.toml`).

## Deploying (Docker / Coolify)

Build and run both services:

```bash
docker compose up --build -d
```

- `web` builds the Hugo site and serves it with nginx, proxying `/api/*` and `/stats`
  to the `counter` service over the internal Docker network (so the counter is not
  exposed publicly and no CORS is needed).
- `counter` runs the ASP.NET Core API with a persistent SQLite volume at `/data`.

In Coolify, create a **Docker Compose** resource pointing at this repository. Set the
`BASE_URL` build arg / environment to your domain (default `https://hexaliker.fr/`).
Mount a persistent volume for `counter-data` so view counts survive redeploys.

### Using a separately-hosted counter (optional)

If you host the counter on its own domain (e.g. `counter.hexaliker.fr`) instead of
proxying through nginx:

1. Set the counter's `ALLOWED_ORIGIN` to your site's origin (for CORS).
2. Set `counterEndpoint = "https://counter.hexaliker.fr"` in `hugo.toml` (and
   `enableCounter = true`).
3. Point nginx's `proxy_pass` (or skip the proxy) accordingly.

## Configuration

Key `hugo.toml` params:

- `enableCounter` (bool): show the view counter. Enabled automatically in the Docker build.
- `counterEndpoint` (string): counter base URL. Empty = same-origin (nginx proxy).
- `params.skills`: the skills grid (Simple Icons slug via `icon`, or a self-hosted SVG
  via `local` in `static/icons/`).
- `params.social`, `params.footerLinks`: dock and footer links.

## License

This repository contains materials subject to different licenses depending on their
location, origin, and nature.

### Source Code and General Content

All files and directories in this repository, **except**:
- the `content/` directory and its contents
- third-party components explicitly listed below

are licensed under the **MIT License**, unless otherwise indicated in the file itself.

See [LICENSE](./LICENSE) for the complete MIT License terms.

### Posts and Creative Content

All files and directories within the `content/` directory and all of its subdirectories
are licensed under the **Creative Commons Attribution-NonCommercial-NoDerivatives 4.0
International License (CC BY-NC-ND 4.0)**.

`Copyright (c) 2026 Alexis Lecam <alexis.lecam@hexaliker.fr>`

See [LICENSE.posts](./LICENSE.posts) or visit
https://creativecommons.org/licenses/by-nc-nd/4.0/ for the complete license terms.

### Third-Party Content and Licenses

- **Hugo** (Apache License 2.0): see [LICENSE.hugo](./LICENSE.hugo) and https://gohugo.io/.
- Skill icons are served from [Simple Icons](https://simpleicons.org/) (CC0), except the
  UEFI logo (`static/icons/uefi.svg`), which is the UEFI Forum logo.
