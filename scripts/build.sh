#!/usr/bin/env bash
set -euo pipefail

project_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dist_root="$project_root/dist"

rm -rf "$dist_root"
mkdir -p "$dist_root/server"
"$project_root/node_modules/.bin/esbuild" "$project_root/worker/wallet-client.mjs" --bundle --minify --platform=browser --format=iife --outfile="$dist_root/wallet.js"
node --input-type=module - "$project_root/worker/index.js" "$dist_root/wallet.js" "$dist_root/server/index.js" <<'NODE'
import {readFileSync,writeFileSync} from 'node:fs';
const [src,bundle,out]=process.argv.slice(2);
writeFileSync(out,readFileSync(src,'utf8').replace('"__BUILD_WALLET_BUNDLE__"',()=>JSON.stringify(readFileSync(bundle,'utf8'))));
NODE
rm "$dist_root/wallet.js"


echo "Built $dist_root"
