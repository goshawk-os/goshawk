# Lyrebird — Music Library & Player for Goshawk OS

A modern, native-feeling desktop music manager inspired by MusicBee, built for large local music collections with rich album artwork.

## Features
- **Album-Art-First Views**: Adjustable Album Wall (Compact to Showcase XL), Classic MusicBee 3-Pane Column Browser (Genre -> Album Artist -> Album) with inline album art, Artists Showcase with 2x2 cover mosaics, and full-screen Album Art Theater Mode.
- **Built for Large Collections**: Local SQLite WAL library database (`~/.local/share/lyrebird/library.db`) with incremental folder scanning and deduplicated SHA-1 cover art cache (`~/.cache/lyrebird/art/`).
- **Audio & DSP**: Real HTTP byte-range streaming for instant FLAC/MP3/M4A/Opus/WAV scrubbing, 10-band Web Audio API Graphic Equalizer + Preamp + Presets, optional Crossfade, live frequency visualizer, and native KDE Plasma media key & lockscreen artwork integration via Media Session API.
- **Organization**: 5-star ratings, Loved/Favorites, custom playlists, smart views (Recently Added, Most Played, Top Rated, Lossless FLAC), Auto-DJ, synced `.lrc` & embedded lyrics, and built-in Tag & Album Cover Art editor.

## Install
```bash
./install.sh
```
Optional (for writing edited tags/artwork back into audio files on disk):
```bash
sudo pacman -S --needed python-mutagen
```
