# AI Workers & Engine Adapters

## Modular Adapter Architecture
Each AI capability is isolated behind an abstract interface so models can be swapped without touching the web app or API:
- **Music Generation (`apps/workers/music/ace_step_adapter.py`)**: `ACEStepRemoteAdapter` (GPU) and `MockMusicAdapter` (CPU/M1).
- **RVC Voice Conversion (`apps/workers/rvc/rvc_adapter.py`)**: `RVCRemoteAdapter` (GPU) and `MockRVCAdapter` (FFmpeg pitch/formant DSP).
- **Vocal Separation (`apps/workers/separation/demucs_adapter.py`)**: `DemucsRemoteAdapter` (GPU) and `MockSeparationAdapter` (FFmpeg bandpass/mid-side).
- **Audio Processing (`apps/workers/audio/processor.py`)**: FFprobe metadata & duration validation, MP3 transcoding, waveform peak extraction, and `safe_temp_workspace` cleanup.

## Voice Model Licensing Policy
Only original, licensed, or contributor-consented voice models are seeded in `voice_models`. Never deploy unauthorized celebrity voice models or copyrighted datasets.
