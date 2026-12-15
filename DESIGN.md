# Saafy redesign spec (2026-12-14)

Status: proposal. No UI code changed yet.

## 1. What is wrong today

Seen in the running app (1440px and 375px):

- **It is a box of boxes.** Sidebar, page, hero, each quick pick and the player are all bordered, rounded containers, so nothing has priority.
- **Two design languages.** Artists still uses the old gradient headline, wide display font and orange pills. Legacy components are still mounted elsewhere.
- **Home leads with decoration.** A large greeting, date and five pill buttons sit above one hero card. The hero repeats what the shelves below do.
- **Pill overuse.** Buttons, chips, search, badges and nav controls are all fully rounded.
- **Tinted haze.** Ambient orbs colour the background without carrying information.
- **Empty states are unfinished.** Search before typing is one grey box. Signed-out Library is the same box.
- **Lyrics view is faint.** Inactive lines are close to unreadable and the left column floats with no structure.
- **Mobile header truncates** the search placeholder ("Search son").
- **Catalogue quality.** Home shows karaoke and 8-bit covers and near-duplicate titles. No layout looks premium with this content.

## 2. What the leading apps do

| App | Worth learning | Avoid copying |
|---|---|---|
| Spotify | Resizable library sidebar, collapsible Now Playing panel, flat shelves, no hero | Density of promos and upsells |
| Apple Music | Large page titles, editorial captions above artwork, lots of room | Liquid Glass floating bar |
| YouTube Music | Dense three-column song lists, mood chips as one quiet row | Weak hierarchy |
| Qobuz | Persistent mini-player, artwork-led colour, credits and metadata | |
| Plexamp | Waveform seeking, artwork as the visual identity | Poor fit for wide desktop |
| Deezer, Amazon Music | Dislike to tune, natural-language playlists | |

Spotify, Apple Music and YouTube Music web were viewed signed out. The others are from articles only.

## 3. Direction: "Liner Notes"

Saafy reads like a well-set record sleeve: type, rules and artwork. Structure comes from alignment and hairlines, not from cards.

### Rules

1. No card backgrounds or borders around content. Artwork and rows sit directly on the page.
2. No gradients, orbs, glows, glass or gradient text.
3. Player is **docked** full width at the bottom. No floating capsule.
4. Radius: 4px for artwork and controls, 8px for dialogs. Circles only for artist images and the play button.
5. Artwork supplies the colour. The one accent marks playing and progress, nothing else.
6. One primary action per screen.
7. Motion only answers an action: 120–200ms, no hover lift, no bounce.

### Tokens

| Role | Dark | Light |
|---|---|---|
| Page | `#101113` | `#FFFFFF` |
| Rail and player | `#090A0B` | `#F3F4F5` |
| Hover | `#1A1C1F` | `#ECEEF0` |
| Rule | `#26282C` | `#E1E3E6` |
| Text | `#EDEEF0` | `#111214` |
| Muted text | `#9A9EA6` | `#5C6068` |
| Accent (amber, like a tuner lamp) | `#F0B44C` | `#8A5A00` |

Verify contrast when the tokens are built.

**Type:** Instrument Sans, with Noto Sans Devanagari for Hindi titles and lyrics. Sizes 12 / 13 / 14 / 16 / 22 / 32 / 56. 56 is only for album, artist and playlist names. Tabular figures for times.

**Space:** 4px base. 32px page gutter, 40px between sections, 16px in grids. Rows 52px (44px compact).

### Frame

```
| Rail 240 (72 collapsed) | Page                          | Panel 340 (toggle) |
| Home, Search            | Back/forward, search, account | Queue / Lyrics /   |
| Library + playlists     |                               | About the track    |
|-------------------------------------------------------------------------------|
| Art, title, like       | shuffle prev PLAY next repeat + seek | queue, volume |
```

Below 1100px the panel overlays. Below 768px: bottom tabs (Home, Search, Library) and a mini-player that expands to a sheet. Artists moves into Library; Local, Stats and Settings move into the account menu.

### Screens

- **Home:** no hero, no giant greeting. A compact "Jump back in" grid, then shelves. Mood filter is one row of text tabs.
- **Search:** before typing, recent searches and browse by mood and language. After, a top result beside a song list, then artists and albums.
- **Album / Playlist:** artwork left, 56px title, metadata line, play and shuffle, ruled tracklist with sticky header.
- **Artist:** wide photo or large round image, top songs, discography grid, About.
- **Library:** one filterable, sortable list (Playlists, Albums, Artists, Liked, History, Local) with list and grid views.
- **Track row:** number/play, art, title and artist, album, like, duration, overflow menu (play next, add to queue, add to playlist, go to artist/album, share). Same menu on right-click.
- **Full-screen Now Playing:** large artwork and readable lyrics (inactive lines at least 4.5:1). Flat background sampled from the artwork.
- **Settings:** left section list, single column, plain rows separated by rules.
- **States:** every list has loading, empty, error and offline versions.

### Quality bar (each screen)

Keyboard reachable with visible focus, AA contrast in both themes, checked at 375 / 768 / 1280 / 1920, no layout shift as images load, long and Devanagari titles truncate cleanly.

## 4. Features (highlight only, not being built yet)

### Gaps found in the new interface
Checked by searching `src/shell`, not by clicking through every flow.

| Feature | State |
|---|---|
| Add to playlist from a song | No call found in the new UI |
| Play next / add to queue | Add to queue only in Local files; no play next anywhere |
| Like from a track row | Only in player bar and Now Playing |
| Equalizer, reverb, vocal reducer | Engine and `DSPPanel` exist; not reachable |
| AI playlist, Spotify import | Components exist; not reachable |
| Mini-player, keyboard shortcuts, visualizer | Components exist; not reachable |

### Features others have that fit Saafy

| Feature | Seen in | Effort | Note |
|---|---|---|---|
| Song / artist radio | Most | Low | Recommender endpoint already exists |
| Dislike / "don't play this" | Deezer | Low–medium | Also filters junk results |
| Hide karaoke and covers, merge duplicates | — | Medium | Do this early |
| Command palette, recent searches | Common desktop pattern | Low | |
| Share link to song or playlist | All | Low–medium | Web routes; needs public playlists |
| Credits and "About this track" | Qobuz, Spotify | Medium | Limited by source metadata |
| Speed dial / pinned items | YouTube Music, Apple | Low | |
| Monthly and yearly recap | Spotify, Deezer, Amazon | Medium | Stats page is the base |
| Prompt-to-playlist with a real model | Spotify, Amazon | Medium | Today's version is keyword matching; costs per request |
| Collaborative playlists, listen together | YouTube Music, Spotify | High | Needs realtime backend |
| Beat-matched transitions | Apple AutoMix | High | Crossfade setting already exists |
| Waveform seek bar | Plexamp | Medium | Needs audio analysis; CORS may block it |

Lossless is not realistic with the current source (320 kbps maximum in the app).

## 5. Build order

1. Tokens, type, primitives (Button, Row, Shelf, Menu, Slider, Tabs).
2. Frame: rail, top bar, docked player, right panel, mobile tabs.
3. Track row and overflow menu.
4. Home, then Search.
5. Album, Playlist, Artist.
6. Library, Now Playing.
7. Settings, Stats, Local, dialogs; remove legacy UI.

Each step ships into the default route so it can be seen immediately.

## Sources

- Spotify desktop panels: https://www.androidpolice.com/spotify-redesigned-library-now-playing-desktop/
- Spotify tablet redesign: https://finance.biggo.com/news/202604192352_spotify-tablet-app-redesign-foldables
- Spotify Prompted Playlist: https://newsroom.spotify.com/2026-01-22/prompted-playlists-expansion/
- Apple Music iOS 26: https://www.macrumors.com/guide/ios-26-music/
- Amazon Music Alexa+: https://www.aboutamazon.com/news/entertainment/amazon-music-alexa-plus-gen-ai
- Deezer redesign: https://www.techradar.com/audio/audio-streaming/deezers-big-redesign-has-a-feature-to-make-playlists-with-friends-on-spotify-and-apple-music-and-i-love-it
- YouTube Music features: https://soundiiz.com/blog/what-are-youtube-musics-new-features/
- Qobuz redesign: https://www.alpha-audio.net/streaming-audio/2026/08/qobuz-introduces-redesigned-mobile-app/
