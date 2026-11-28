J='-H Content-Type:application/json'; B=localhost:3100
ck(){ curl -s $J -d "$1" $B/api/checkout; echo; }
echo "== state launch"; curl -s "$B/api/state?floor=0" | grep -o '"launch":{[^}]*}'
echo "== trial bg (slot2)"; ck '{"slot":2,"gift":"bg_sunset","by":"甲","dev":"devA"}'
echo "== trial album + frame"; ck '{"slot":2,"gift":"album","by":"甲","dev":"devA"}'; ck '{"slot":2,"gift":"fr_gold","by":"甲","dev":"devA"}'
echo "== pet trials"; curl -s "$B/api/pet?slot=2" | grep -o '"trials":\[[^]]*\]'
echo "== excluded: lamp(temple)/skylantern(roof) not trial"; ck '{"slot":2,"gift":"lamp","by":"甲","dev":"devA","wish":"x"}'; ck '{"slot":2,"gift":"skylantern","by":"甲","dev":"devA","wish":"x"}'
echo "== daily limit (devB)"; for i in $(seq 1 11); do printf "$i:"; curl -s -o /dev/null -w "%{http_code} " $J -d '{"slot":2,"gift":"fr_wood","by":"乙","dev":"devB"}' $B/api/checkout; done; echo
curl -s $J -d '{"slot":2,"gift":"fr_wood","by":"乙","dev":"devB"}' $B/api/checkout; echo
echo "== keep fr_gold (paid)"; ck '{"slot":2,"gift":"fr_gold","by":"甲","dev":"devA","keep":true}'
curl -s "$B/api/pet?slot=2" | grep -o '"trials":\[[^]]*\]'
echo "== FAKE NOW 2027-01-01"
curl -s -H 'x-promo-now: 2027-01-01T00:00:00+08:00' "$B/api/pet?slot=2" > ../p2027.json; python3 - <<'PY'
import json; d=json.load(open('/tmp/claude-0/-home-claude/77d2e620-dc72-59db-882c-914f03363ae0/scratchpad/p2027.json'))
g=[x['gift'] for x in d['gifts']]
print('pet kept:', d['pet']['name'], '| trials:', d['trials'], '| trialEnded:', d['trialEnded'], '| launch:', d['launch'])
print('gifts@2027 has bg_sunset/album/fr_wood?', [x for x in ('bg_sunset','album','fr_wood') if x in g], '| fr_gold(paid kept):', 'fr_gold' in g)
PY
curl -s -H 'x-promo-now: 2027-01-01T00:00:00+08:00' "$B/api/extras?slot=2" | head -c 160; echo
curl -s -H 'x-promo-now: 2027-01-01T00:00:00+08:00' "$B/api/state?floor=0" | python3 -c "import sys,json; d=json.load(sys.stdin); print('state@2027 launch', d['launch'], 'slot2 gifts', sorted({x['gift'] for x in d['gifts'] if x['slot']==2}))"
echo "== after end: checkout not trial (demo=paid direct)"; curl -s -H 'x-promo-now: 2027-01-01T00:00:00+08:00' $J -d '{"slot":3,"gift":"bg_cabin","by":"丙","dev":"devC"}' $B/api/checkout; echo
echo "== before start 2026-11-19"; curl -s -H 'x-promo-now: 2026-11-19T12:00:00+08:00' $J -d '{"slot":3,"gift":"bg_cafe","by":"丙","dev":"devC"}' $B/api/checkout; echo
echo "== invite status"; curl -s "$B/api/invite?status=1"; echo
