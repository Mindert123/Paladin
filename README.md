<p align="center">
  <img src="packages/frontend/public/web-app-manifest-512x512.png" alt="Paladin logo" width="160">
</p>

<h1 align="center">Paladin</h1>

Paladin brings your Stremio addons, debrid services and Usenet together into one list, filtered, sorted and
formatted your way. It is made with Nuvio and Stremio in mind:

- **Home Layout** builds the collections and covers of Nuvio's home screen, with a preview. It has rows with
  the Top 10 of each streaming service, ready-made lists of actors, directors and countries, and covers that
  Paladin draws itself. Collections that others share can be imported.
- **Addon manager** shows the addons of all your Nuvio profiles, and changes them on one or several at once.
- **Badges** makes badge packs, such as 4K, Remux and Atmos, for the streams in Nuvio.
- **Nuvio** and **Stremio**, under Install, put it in your app.

## Run it with Docker

Each change on `main` becomes an image on GitHub, for 64-bit Intel and AMD computers:

```yaml
services:
  paladin:
    image: ghcr.io/mindert123/paladin:latest
    restart: unless-stopped
    ports:
      - 3000:3000
    environment:
      # The address your TV and phone reach it at.
      BASE_URL: https://paladin.example.com
      # 64 hex characters, from `openssl rand -hex 32`. Never change it later: saved setups become unreadable.
      SECRET_KEY: ''
      # Only people who sign in can make a setup. More users: separate them with commas.
      PALADIN_AUTH: user:password
      PALADIN_AUTH_REQUIRED: 'true'
      # Lets everyone who can open the address make an account of their own.
      # PALADIN_SIGN_UP: 'on'
    volumes:
      - ./data:/app/data
```

The branch `beta` becomes `ghcr.io/mindert123/paladin:beta`, with what is still being tried out. Run it next to the
normal one, with its own address, port, data folder, `SECRET_KEY`, `ADDON_ID` and `ADDON_NAME`.

Then open `/stremio/configure`. Every other setting is in [.env.sample](.env.sample).

## Run it from source

Needs Node 24 or newer and pnpm 11 or newer.

```bash
pnpm install
pnpm metadata
pnpm build
cp .env.sample .env # then set SECRET_KEY in it, a 64-character hex string
pnpm start
```

Then open `/stremio/configure`.

## Credit and licence

Paladin is a modified version of AIOStreams 2.39.2 by Viren070, changed since December 2026. It is a project of its
own, not affiliated with AIOStreams. Both are under the AGPL-3.0, see [LICENSE](LICENSE): if you let others use your
Paladin, offer them its source code.
