# Paladin

Paladin brings your Stremio addons, debrid services and Usenet together into one list, filtered, sorted and
formatted your way. It is made with Nuvio and Stremio in mind:

- **Home Layout** builds the collections and covers of Nuvio's home screen, with a preview.
- **Badges** makes badge packs, such as 4K, Remux and Atmos, for the streams in Nuvio.
- **Nuvio** and **Stremio**, under Install, put it in your app. Jellyfin apps such as Infuse and Swiftfin work too.

## Run it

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
