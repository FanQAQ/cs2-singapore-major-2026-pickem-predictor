"""Build the eight Stage 3 direct entries with the original Singapore feature pipeline."""
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from singapore_stage2.prepare import build, read


if __name__ == '__main__':
    rebuilt = build(stage_number=3)
    earlier = read('singapore_stage2/inputs.json')
    direct = {}
    for team, row in rebuilt['teams'].items():
        if team in earlier['teams']:
            assert earlier['teams'][team] == row
        else:
            direct[team] = row
    assert len(direct) == 8
    result = dict(pointsAsOf=rebuilt['pointsAsOf'], trainingSeries=rebuilt['trainingSeries'], teams=direct)
    path = HERE / 'direct.json'
    if '--check' in sys.argv:
        assert json.loads(path.read_bytes()) == result
    else:
        path.write_bytes((json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False) + '\n').encode('utf8'))
