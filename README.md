# PetHealth Tracker 🐾

[![CI](https://github.com/chmedinap/pethealth/actions/workflows/ci.yml/badge.svg)](https://github.com/chmedinap/pethealth/actions/workflows/ci.yml)
[![Docker Pulls](https://img.shields.io/docker/pulls/martitoci/pethealth)](https://hub.docker.com/r/martitoci/pethealth)
[![Docker Image Size](https://img.shields.io/docker/image-size/martitoci/pethealth/latest)](https://hub.docker.com/r/martitoci/pethealth)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

**A self-hosted medical record for your pets.** Keep vet visits, prescriptions, lab results, vaccines, parasite treatments, weight and expenses in one place, and get reminded before anything is due — by email or right in your calendar.

One Docker container, one SQLite file, no cloud account. Spanish and English interface, light and dark mode, works on your phone. Free and open source under the [MIT license](LICENSE).

**📖 Documentation: [pethealth.dev](https://pethealth.dev)**<br>
**🧪 Demo: [demo.pethealth.dev](https://demo.pethealth.dev)** (example data, deleted after 12 hours)

> [!WARNING]
> **Not meant to be exposed to the internet.** PetHealth hasn't been through a security audit or penetration testing. Run it on your home or local network, and if you need it away from home, reach it through a VPN such as [WireGuard](https://www.wireguard.com/) or [Tailscale](https://tailscale.com/) instead of publishing it. It's provided "as is", without warranty. See the [license](LICENSE).

![Dashboard](docs/screenshots/dashboard.jpg)

## Quick start

You only need [Docker](https://docs.docker.com/get-docker/). In an empty folder:

```bash
mkdir -p data && sudo chown 1000:1000 data   # Linux: the app runs as uid 1000
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
docker run -d --name pethealth --restart unless-stopped \
  -p 3000:3001 --env-file .env -v "$(pwd)/data:/app/data" \
  martitoci/pethealth:latest
```

Open **http://localhost:3000** and sign in with **admin / admin123**. You'll be asked to choose a new password first.

Docker Compose, configuration, email reminders, the calendar feed, backups and upgrades are covered in the [documentation](https://pethealth.dev/docs/getting-started/installation/).

## Documentation

| | |
|---|---|
| Install and configure | [Installation](https://pethealth.dev/docs/getting-started/installation/) · [Environment variables](https://pethealth.dev/docs/configuration/environment-variables/) · [Backups and upgrades](https://pethealth.dev/docs/configuration/backups-and-upgrades/) · [Remote access](https://pethealth.dev/docs/configuration/remote-access/) |
| Use it | [Guide](https://pethealth.dev/docs/) · [Release notes](https://pethealth.dev/docs/release-notes/) |
| Security | [Security](https://pethealth.dev/docs/security/) · [Reporting a vulnerability](SECURITY.md) |
| Develop | [Local setup](https://pethealth.dev/docs/development/local-setup/) · [Tests and CI](https://pethealth.dev/docs/development/testing-and-ci/) · [Project structure](https://pethealth.dev/docs/development/project-structure/) · [API](docs/API.md) |

## Development

Requires Node.js 22+.

```bash
cd backend && npm install && JWT_SECRET=dev ALLOW_REGISTRATION=true npm run dev   # API on :3001
cd frontend && npm install && npm run dev                                         # UI on :5173
cd backend && npm test        # API tests
cd frontend && npm test       # utils and routing tests
```

## License

[MIT](LICENSE) © 2026 Carlos Medina. Made with 🐶🐱🐰 for the ones who can't tell us where it hurts.
