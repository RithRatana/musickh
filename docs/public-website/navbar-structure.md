# Public Navbar Structure

Public host: `app.musickh.com`. The Navbar is implemented in `apps/web/src/components/LandingNavbar.tsx` and uses the existing i18n provider. English and Khmer labels are selected as complete language sets; labels are not mixed within one mode.

| Order | Label | Type |
|---:|---|---|
| 1 | Home | Direct link: `/` |
| 2 | Create | Mega dropdown |
| 3 | Voice & Audio | Two-group mega dropdown |
| 4 | Discover | Dropdown |
| 5 | Resources | Dropdown |
| 6 | About | Direct link: `/about` |

Create: AI Music Generator, Lyrics Generator, Instrumental Generator, Song Extension, Music Remix, Music Cover Generator.

Voice & Audio — Voice Studio: Voice Cloning (TTS), Voice Conversion (RVC), Text to Speech, Voice Library. Audio Processing: Vocal Separation, Stem Separation, Audio Enhancer, Audio Converter, Audio Trimmer.

Discover: Explore Music, Trending Creations, Featured Music, Community.

Resources: Help Center, Tutorials & Guides, FAQ, Documentation.

Account actions:

- Log In: `https://studio.musickh.com/login`
- Open Studio: `https://studio.musickh.com`

Pricing is intentionally excluded because it is not implemented.
