#!/bin/sh
# מפרסם מהדורה חדשה: sh tools/publish.sh /path/to/news.json  (מתוך עותק נקי ומעודכן של המאגר)
set -eu
SRC="$1"
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || { echo "יש שינויים פתוחים בעותק, עוצרים"; exit 1; }
git pull -q --ff-only origin main
# הגנה: לא מחליפים את המאגר בקובץ קטן בהרבה
node -e 'const f=require("fs"),n=p=>JSON.parse(f.readFileSync(p,"utf8")).length,a=n("news/news.json"),b=n(process.argv[1]);if(b<a*0.8){console.error(`במהדורה החדשה ${b} רשומות במקום ${a}, עוצרים`);process.exit(1)}' "$SRC"
cp "$SRC" news/news.json
node tools/build-news.mjs
git add -A index.html sitemap.xml news
if git diff --cached --quiet; then echo "אין שינוי"; exit 0; fi
git commit -q -m "News update $(date +%Y-%m-%d)"
git push -q origin HEAD:main
echo "פורסם: $(git rev-parse --short HEAD)"
