# Public Website Page Inventory

The public inventory contains 25 pages: one Home page, six Create pages, nine Voice & Audio pages, four Discover pages, four Resources pages, and one About page. Public pages describe capabilities only. Protected processing remains in Studio.

| # | Page | Route | Parent | Classification | CTA |
|---:|---|---|---|---|---|
| 1 | Home | `/` | Home | STATIC PAGE SHELL | `https://studio.musickh.com` |
| 2 | AI Music Generator | `/ai-music-generator` | Create | STATIC | Studio `/create` |
| 3 | Lyrics Generator | `/lyrics-generator` | Create | STATIC | Studio `/dashboard/lyrics-studio` |
| 4 | Instrumental Generator | `/instrumental-generator` | Create | STATIC | Studio `/create` |
| 5 | Song Extension | `/song-extension` | Create | STATIC | Studio `/create` |
| 6 | Music Remix | `/music-remix` | Create | STATIC | Studio `/create` |
| 7 | Music Cover Generator | `/music-cover-generator` | Create | STATIC | Studio `/voice-conversion` |
| 8 | Voice Cloning (TTS) | `/voice-cloning` | Voice & Audio / Voice Studio | STATIC | Studio `/voice-studio` |
| 9 | Voice Conversion (RVC) | `/voice-conversion` | Voice & Audio / Voice Studio | STATIC | Studio `/voice-conversion` |
| 10 | Text to Speech | `/text-to-speech` | Voice & Audio / Voice Studio | STATIC | Studio `/voice-studio` |
| 11 | Voice Library | `/voice-library` | Voice & Audio / Voice Studio | STATIC | Studio `/voice-studio/models` |
| 12 | Vocal Separation | `/vocal-separation` | Voice & Audio / Audio Processing | STATIC | Studio `/separation` |
| 13 | Stem Separation | `/stem-separation` | Voice & Audio / Audio Processing | STATIC | Studio `/separation` |
| 14 | Audio Enhancer | `/audio-enhancer` | Voice & Audio / Audio Processing | STATIC | Studio `/dashboard/audio-enhancement` |
| 15 | Audio Converter | `/audio-converter` | Voice & Audio / Audio Processing | STATIC | Studio `/convert-audio` |
| 16 | Audio Trimmer | `/audio-trimmer` | Voice & Audio / Audio Processing | STATIC | Studio `/dashboard/music-editor` |
| 17 | Explore Music | `/discover` | Discover | STATIC | None until public feed exists |
| 18 | Trending Creations | `/discover/trending` | Discover | STATIC | None until public feed exists |
| 19 | Featured Music | `/discover/featured` | Discover | STATIC | None until public feed exists |
| 20 | Community | `/community` | Discover | STATIC | None until public community exists |
| 21 | Help Center | `/help` | Resources | STATIC | `/documentation` |
| 22 | Tutorials & Guides | `/tutorials` | Resources | STATIC | Studio `/` |
| 23 | FAQ | `/faq` | Resources | STATIC | None |
| 24 | Documentation | `/documentation` | Resources | STATIC | None |
| 25 | About MusicKH AI | `/about` | About | STATIC | Studio `/` |

Every new inventory page has a Hero, capability overview, how-it-works guidance, authorization/safety guidance, and a Studio CTA. Existing public pages such as `/explore`, `/features`, `/audio-tools`, `/voice-studio`, and `/help/*` remain available for legacy compatibility but are not additional Navbar destinations.

`/voice-conversion` is host-aware: App host requests are rewritten to the public informational view, while Studio host requests retain the existing authenticated RVC workspace.
