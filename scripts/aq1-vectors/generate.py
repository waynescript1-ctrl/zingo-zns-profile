"""Writes the AQ1 memo test vectors by running the reference parser core/memo.py of the Ashyq Qor checkout at argv[1], to the JSON file at argv[2]."""

import json
import re
import sys

fund = sys.argv[1]
sys.path.insert(0, fund)
from core import memo  # noqa: E402

draft = open(fund + '/docs/ZIP_DRAFT_PUBLIC_FUND_MEMOS.md', encoding='utf-8').read()
memos = []
for block, body in re.findall(r'^```json (aq1-[a-z-]+)\n(.*?)^```', draft, re.S | re.M):
    if block != 'aq1-parse':
        continue
    for line in body.splitlines():
        if not line.strip():
            continue
        case = json.loads(line)
        if 'memo' not in case:
            continue
        memos.append(case['memo'] + ('x' * case['repeat_x'] if case.get('repeat_x') else ''))

edge = [
    'AQ1|fund\n|7KQ2M9XD|', 'AQ1|fund|7KQ2M9XD|note\nReply to: \nu1abc',
    'AQ1|fund|VOTE|P1|05VA0QHP|yes|0.7NS9NANXQWWV3HWA\nReply to: \nu1abc',
    'AQ1|fund|PROP|P1|' + 'a' * 64 + '\nReply to: \nu1abc',
    '\u00a0AQ1|fund|7KQ2M9XD|\u3000', '\ufeffAQ1|fund|7KQ2M9XD|',
    'AQ1|fund|7kq2-m9xd', 'AQ1|fund|7KQ2 M9XD|x', 'AQ1|fund|7KQ2M9X', 'AQ1|fund|ILOO1100|',
    'AQ1|-fund|7KQ2M9XD|', 'AQ1|fund-|7KQ2M9XD|', 'AQ1|' + 'a' * 48 + '|7KQ2M9XD|', 'AQ1|' + 'a' * 49 + '|7KQ2M9XD|',
    'AQ1|fund|', 'AQ1|fund', 'AQ1|', 'AQ1', '\tAQ1\t|\tfund\t|\tOUT\t|\tP3\t|\tpaid\t',
    'AQ1|fund|OUT|P0|x', 'AQ1|fund|OUT|P1234567890|x', 'AQ1|fund|out|p2|x|y',
    'AQ1|fund|VOTE|P1|05VA0QHP|yes', 'AQ1|fund|VOTE|P1|05VA-0QHP|No|12.7ns9-nanx-qwwv-3hwa',
    'AQ1|fund|VOTE|P1|05VA0QHP|yes|0.7NS9NANXQWWV3HW\u0410', 'AQ1|fund|VOTE|P1|05VA0QHP|yes|0.7NS9NANXQWWV3HWA ',
    'AQ1|fund|VOTE|P999999999|05VA0QHP|no|999.7NS9NANXQWWV3HWA', 'AQ1|fund|vote|P1|05VA0QHP|yes|0.7NS9NANXQWWV3HWU',
    'AQ1|fund|PROP|1|' + 'f' * 64, 'AQ1|fund|PROP|P1|' + 'f' * 64 + '|x', 'AQ1|fund|PROP|P1| ' + 'f' * 64 + ' ',
    'AQ1|f\u00fcnd|7KQ2M9XD|', 'AQ1|fund|7KQ2M9XD|\u0000', 'AQ1|fund|7KQ2M9XD|x\u0000\u0000',
    'AQ1|fund|7KQ2M9XD|' + '\u0436' * 246, 'AQ1|fund|7KQ2M9XD|' + '\u0436' * 247,
    'AQ1|fund|7KQ2M9XD|' + '\U0001F600' * 123, 'AQ1|fund|7KQ2M9XD|' + '\U0001F600' * 124,
    'AQ1||7KQ2M9XD|', '|AQ1|fund|7KQ2M9XD|', 'AQ1 |fund|7KQ2M9XD9|', 'AQ1|fund|7KQ2M9XD*|',
]

FIELDS = (
    ('code', 'donor_code'),
    ('proposal', 'proposal_id'),
    ('choice', 'choice'),
    ('level', 'vote_level'),
    ('key', 'vote_key'),
)

vectors = []
for text in memos + edge:
    parsed = memo.parse_memo(text)
    vector = {'memo': text, 'kind': parsed.kind}
    if parsed.kind not in ('foreign', 'empty'):
        vector['slug'] = parsed.campaign_slug
        for key, attr in FIELDS:
            if getattr(parsed, attr) is not None:
                vector[key] = getattr(parsed, attr)
        if parsed.kind in ('donation', 'spend', 'anchor'):
            vector['text'] = parsed.text
    vectors.append(vector)

with open(sys.argv[2], 'w', encoding='utf-8') as out:
    json.dump(vectors, out, ensure_ascii=False, indent=1)
print(len(vectors))
