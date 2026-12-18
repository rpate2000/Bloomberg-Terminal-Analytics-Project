"""Generate one-minute OHLC changes from the same seeded event ticks as macro_tape."""
import json, random
from pathlib import Path
import macro_tape as m

def candles():
    rng = random.Random(m.SEED)
    output = {}
    for i in range(m.RELEASES):
        event = m.allocation(rng, i)
        tracks = output[event['id']] = {}
        for key, asset in m.ASSETS.items():
            for session in range(m.PER_RELEASE):
                ticks = m.tick_path(rng, event, asset, session)
                if session:
                    continue
                values = [m.round4(m.move(v, ticks[359], key)) for v in ticks]
                # Right-closed windows (t-60s, t], labeled by the close.
                bars = tracks[key] = []
                for end in range(12, 721, 12):
                    group = values[end-11:end+1]
                    bars.append([group[0], max(group), min(group), group[-1]])
    return output

if __name__ == '__main__':
    Path('bars.js').write_text('window.BARS='+json.dumps(candles(), separators=(',', ':'))+';\n')
