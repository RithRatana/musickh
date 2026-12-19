# Default Reference Masters (`matchering`)

Drop 1–5 clean, authorized reference master tracks (WAV / FLAC / MP3) into this folder to automatically guide MusicKH's `matchering` mastering pass (EQ curve, stereo width, RMS loudness, and limiting).

Supported filenames (matched automatically by song genre):
- `pop.wav` (or `.flac` / `.mp3`)
- `ballad.wav`
- `remix.wav`
- `vintage.wav`
- `default.wav` (fallback for any genre)

You can also override via environment variables on `app-worker-1`:
- `DEFAULT_REFERENCE_MASTER_PATH=/path/to/reference.wav`
- `REFERENCE_MASTERS_DIR=/path/to/references`

Do **not** commit copyrighted audio files to Git.
