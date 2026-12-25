#!/bin/sh
# Joins the parts in src/ into the single playable index.html. No tools to install.
cd "$(dirname "$0")" || exit 1
{ cat src/00_head.html src/0[1-9]_*.js src/10_game.js; printf '</script>\n</body>\n</html>\n'; } > index.html
