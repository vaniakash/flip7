# Card Table Audio

Open **Soundboard.html** in a browser to play a music loop and trigger effects over it. The page runs offline. Keep the WAV folder beside it for browsers that need the fallback. **Preview.mp3** plays the ten main cues, followed by eight seconds of each music track.

## Files for your game

- `ogg/` contains compact Vorbis files. Use these for a small download where your engine supports them.
- `wav/` contains 48 kHz, 16-bit stereo PCM masters for editing and playback.
- `manifest.json` gives both file paths, exact sample frame counts, tempo and loop flags. Choose one format per sound.
- Play the entire file on repeat for music and timers. Use a gapless audio buffer for precise timing. Play the other effects once.

## Music

| Track | Suggested use | BPM | Length |
| --- | --- | ---: | ---: |
| Pocket Bluff | Main game, playful tension | 100 | 38.4 s |
| Confetti Club | Fast party rounds | 128 | 30 s |
| Velvet Lobby | Waiting for players | 80 | 48 s |
| After Hours | Relaxed card table | 120 | 48 s |

These are original arrangements built with synthesized instruments. The Kevin MacLeod titles were mood references only. No external recordings, samples or YouTube audio are included.

## Cue map

| Number | Trigger | Playback |
| --- | --- | --- |
| 01 | Card deal | Rotate with 11 and 12 to vary each draw |
| 02 | Stay | Soft lock click |
| 03 | Bust | Descending buzzer |
| 04 | Flip 7 | Seven-note jackpot |
| 05 | Freeze | Ice cracking |
| 06 | Flip Three | One file plays all three flicks |
| 07 | Second Chance | Rising shield |
| 08 | Turn alert | Two-note ping |
| 09 | Timer | Loop at one tick per second |
| 10 | Winner | Jingle with synthesized applause |
| 11, 12 | Alternate deals | Light and heavy flicks |
| 13 | Shuffle | Deck riffle |
| 14 | Fast timer | Replace 09 for two ticks per second |
| 15 | Applause | Claps alone |

Start with music around one-third volume and effects around three-quarters. Stop the timer when a turn ends. For a quieter finish, lower the music briefly during the winner cue.

## Rebuild or customize

The included code uses Python, NumPy, SciPy and FFmpeg with libvorbis and libmp3lame. The tested Python version was 3.13 with NumPy 2.3.3 and SciPy 1.16.2. Run these commands from the extracted folder to regenerate the audio and player. This replaces the generated files.

```sh
python3.13 source/build.py
python3.13 source/check.py
python3.13 source/player.py
```

Edit the note sequences in `sneak`, `party`, `lobby` or `jazz` in source/build.py to change the music. The function `effects` defines each cue. The peak adjustment table in `Band.finish` uses tempo as its key, so update the table when changing a tempo.
