#!/bin/sh
# Downloads the data.gov.sg files the pipeline uses (Singapore Open Data Licence, no key) into data/raw/island/.
cd "$(dirname "$0")/../../data/raw/island" || exit 1
get() { # id file
  [ -s "$2" ] && return
  for n in 1 2 3 4 5 6; do
    u=$(curl -s -m 40 "https://api-open.data.gov.sg/v1/public/api/datasets/$1/poll-download" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("data",{}).get("url") or "")' 2>/dev/null)
    [ -n "$u" ] && curl -sL -m 300 -o "$2" "$u" && [ -s "$2" ] && { ls -la "$2"; return; }
    sleep 8
  done; echo "failed $1 $2"
}
get d_17f5382f26140b1fdae0ba2ef6239d2f hdb.csv & sleep 2
get d_16b157c52ed637edd6ba1232e026258d hdb-buildings.geojson & sleep 2
get d_2771fb949ceea676dd3eecade3830c5b lta-arrow-names.geojson & sleep 2
get d_fa71cc0c433275f4d2b0133358cc4fbf lta-lane-names.geojson &
sleep 2
get d_ee3bd86e1334fbc58b520cd987090e54 ura-buildings.geojson &   # only for the position check, never used to build
wait
