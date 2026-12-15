# Paladin

A personal, modified version of [AIOStreams](https://github.com/Viren070/AIOStreams) by Viren070, under the
same licence (AGPL-3.0). It is not affiliated with AIOStreams, so please don't report Paladin problems there.

Paladin brings your Stremio addons, debrid services and Usenet together into one list, filtered, sorted and
formatted your way. It is made with [Nuvio](https://github.com/NuvioMedia) in mind:

- **Nuvio Home** builds the collections and covers of Nuvio's home screen, with a preview.
- **Badges** makes badge packs, such as 4K, Remux and Atmos, for the streams in Nuvio.

It leaves out the AIOStreams app (browser, desktop, Android and TV) and the documentation site. Jellyfin apps
such as Infuse and Swiftfin still work. The [AIOStreams documentation](https://aiostreams.org) covers the rest.

## Run it

Needs Node 24 or newer and pnpm 11 or newer.

```bash
pnpm install
pnpm build
cp .env.sample .env # then set SECRET_KEY in it, a 64-character hex string
pnpm start
```

Then open `/stremio/configure`.

## Update from AIOStreams

Changes live on the `paladin` branch.

```bash
git fetch upstream --tags
git merge <newest v* tag>
```

Git reports a conflict for each file that AIOStreams changed and Paladin removed, in `packages/web`, `desktop`,
`android`, `smart-tv` and `docs`. Remove those again with `git rm -r`.
