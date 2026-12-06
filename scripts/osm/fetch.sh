#!/usr/bin/env bash
# Rebuilds the Berlin parking cells from scratch (needs `osmium-tool`: brew install osmium-tool / apt install osmium-tool).
# Output: public/parking/cells/*.json + public/parking/zones.json. Run nightly in CI; ~2 minutes plus the 100 MB download.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p data/osm
curl -fL -o data/osm/berlin-latest.osm.pbf https://download.geofabrik.de/europe/germany/berlin-latest.osm.pbf
osmium tags-filter data/osm/berlin-latest.osm.pbf \
  w/parking:both,parking:left,parking:right,parking:lane:both,parking:lane:left,parking:lane:right \
  nwr/amenity=parking,parking_space,parking_entrance,charging_station nwr/vending=parking_tickets -o data/osm/parking.osm.pbf --overwrite
osmium export data/osm/parking.osm.pbf -f geojsonseq -u type_id -o data/osm/parking.geojsonseq --overwrite
rm -f data/osm/zones.json   # refresh the official zones as well
npx tsx scripts/osm/build.ts
# speed limits (after build.ts, which clears public/parking)
osmium tags-filter data/osm/berlin-latest.osm.pbf w/maxspeed,maxspeed:conditional,zone:maxspeed,maxspeed:forward -o data/osm/speed.osm.pbf --overwrite
osmium export data/osm/speed.osm.pbf -f geojsonseq -u type_id -o data/osm/speed.geojsonseq --overwrite
npx tsx scripts/osm/speed.ts
