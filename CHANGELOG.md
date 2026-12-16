# Changelog

## 1.1.0 (2026-12-16)

- **Ready-made home layouts**: nine home screens to start from, such as Film lover, Friday night and Kids' corner, with
  covers for genres, decades and studios. They are on the Home Layout page and in the guided setup.
- **Verify**: a button next to the keys of TMDB, TVDB, the poster services, the AI service and Real-Debrid, TorBox,
  AllDebrid, Premiumize and Debrid-Link shows whether the key works.
- **Guided setup**: also asks about posters with ratings, your home layout, and subtitles translated with AI.
- **Preview**: looks like Nuvio when you are signed in, at a size that fits the screen.
- Rows in a folder can stop at a year, for example for films from before 2000.

## 1.0.0 (2026-12-16)

The first version of Paladin as a project of its own, based on AIOStreams 2.39.2.

- **New look**: the menu runs along the top, each page has its title on the left, and the accent is brass on dark gray.
- **Home Layout**: collections and covers for Nuvio's home screen, with a preview for TV and phone.
- **Badges**: badge packs for the streams in Nuvio.
- **Subtitles**: subtitles translated into your language with your own AI account, a whole film or episode in one go if
  you like, with the next episode ready ahead of time. OpenSubtitles V3 Pro is in every new setup.
- **Services**: accounts grouped as Debrid, Usenet and Torrents, with the popular ones first and the ones you use in a
  Priority list.
- **Guided setup**: a few questions for new users about accounts, addons, subtitles and picture quality, with the
  benefits and downsides of each choice, and a warning that plain torrents show your IP address. Plain torrents stay off
  unless you pick them.
- **Nuvio**: one page to install the addon, the layout and the badges. Sign in to your Nuvio account to push the addon,
  your home layout and the order of the rows to the profiles you pick, and again after you save a change.
- **Settings**: the `AIOSTREAMS_` variables, such as `AIOSTREAMS_AUTH`, are now `PALADIN_`. The old names keep working.
- Removed: the Jellyfin and Profiles pages (the Jellyfin server is off by default), the AIOStreams app, its documentation
  site, update checks and community site, and the Seanime and Aniyomi extensions.
