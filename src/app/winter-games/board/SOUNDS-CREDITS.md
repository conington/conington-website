# Sleigh Kart host sounds — credits

Every event cue on the Sleigh Kart **host** screen (the big screen everyone watches) is an original Web Audio synthesis. There are no third-party sound files, samples, or recorded voices.

License: the synthesized cues are original to this project and are released with the repository. Treat them as original code/audio of this repo (no external CC0 or public-domain recordings were used).

The AudioContext is created only after a host gesture (Start, or the Sound on button). All twelve cues are prebuilt as buffers at that moment so playback does not hitch mid-race. Players never hear these sounds. A Sound on / Sound off toggle remains on the host screen.

| Event | What you hear | Source |
|---|---|---|
| Present | Big ta-da with sparkle and jingle | synth (original Web Audio) |
| Shortcut | Whoosh with a zip-up | synth (original Web Audio) |
| Ice | Cartoon slip and slide, wobbly down | synth (original Web Audio) |
| Snowdrift | Puff thud with a sad trombone | synth (original Web Audio) |
| Coal | Clunk with a muted-trumpet wah-wah | synth (original Web Audio) |
| Trap | Spring boing with a crash | synth (original Web Audio) |
| Snowball | Wind-up throw, then a big splat | synth (original Web Audio) |
| Boost | Rocket zoom | synth (original Web Audio) |
| Shield | Magical shimmer bonk | synth (original Web Audio) |
| Elf thief | Wordless mwa-ha-ha cackle (formant synth) | synth (original Web Audio) |
| Roll | Dice rattle | synth (original Web Audio) |
| Finish | Fanfare with sleigh bells | synth (original Web Audio) |

None of the cues contain spoken words. The elf laugh is a formant-filtered, pitch-stepped vocal-ish synth, not a recording. Loudness is matched with a compressor, a limiter, and a moderate master gain; each cue is under about two seconds.
