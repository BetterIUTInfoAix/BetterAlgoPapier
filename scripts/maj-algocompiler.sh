#!/bin/sh
# Met a jour le module AlgoCompiler embarque (vendor/algocompiler) depuis une
# Release officielle de BetterIUTInfoAix/AlgoCompiler.
#
# Usage : scripts/maj-algocompiler.sh v0.2.0
#
# - telecharge algocompiler-wasm-node-<tag>.tgz et son .sha256 (gh CLI) ;
# - verifie l'empreinte SHA-256 avant d'extraire quoi que ce soit ;
# - copie la licence d'AlgoCompiler a ce tag (refuse s'il n'y en a pas :
#   on n'embarque pas un code sans licence dans l'extension) ;
# - met a jour vendor/algocompiler/SOURCE.md puis lance les tests.
set -eu

TAG="${1:?usage : $0 <tag AlgoCompiler, ex. v0.2.0>}"
DEPOT="BetterIUTInfoAix/AlgoCompiler"
ARCHIVE="algocompiler-wasm-node-$TAG.tgz"
RACINE="$(cd "$(dirname "$0")/.." && pwd)"
CIBLE="$RACINE/vendor/algocompiler"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

gh release download "$TAG" -R "$DEPOT" -p "$ARCHIVE" -p "$ARCHIVE.sha256" -D "$TMP"
(cd "$TMP" && shasum -a 256 -c "$ARCHIVE.sha256")

if ! gh api "repos/$DEPOT/contents/LICENSE?ref=$TAG" --jq .content | base64 -d > "$TMP/LICENSE"; then
    echo "AlgoCompiler n'a pas de fichier LICENSE au tag $TAG : mise a jour refusee." >&2
    exit 1
fi

# L'archive est un tarball npm (fichiers sous `package/`) depuis AlgoCompiler
# v0.1.0 ; les fichiers a la racine restent acceptes.
mkdir -p "$TMP/extrait" "$CIBLE"
tar -xzf "$TMP/$ARCHIVE" -C "$TMP/extrait"
SOURCE="$TMP/extrait"
[ -d "$SOURCE/package" ] && SOURCE="$SOURCE/package"
for f in algo_playground.js algo_playground_bg.wasm algo_playground.d.ts; do
    [ -f "$SOURCE/$f" ] || { echo "Fichier $f absent de $ARCHIVE." >&2; exit 1; }
    cp "$SOURCE/$f" "$CIBLE/$f"
done
cp "$TMP/LICENSE" "$CIBLE/LICENSE"

COMMIT="$(gh api "repos/$DEPOT/commits/$TAG" --jq .sha)"
EMPREINTE="$(cut -d ' ' -f 1 "$TMP/$ARCHIVE.sha256")"
cat > "$CIBLE/SOURCE.md" <<EOF
# AlgoCompiler embarqué

Module WASM (Node.js) du compilateur [AlgoCompiler](https://github.com/$DEPOT),
utilisé par \`src/algocompiler.js\` pour afficher les erreurs dans l'éditeur.

- Release : [$TAG](https://github.com/$DEPOT/releases/tag/$TAG)
- Commit : \`$COMMIT\`
- Archive : \`$ARCHIVE\`, SHA-256 \`$EMPREINTE\` (vérifié au téléchargement)
- Licence : \`LICENSE\` (copiée depuis le dépôt au même tag)

Ne pas modifier ces fichiers à la main : relancer
\`scripts/maj-algocompiler.sh <tag>\`.
EOF

cd "$RACINE" && npm test
echo "AlgoCompiler $TAG embarqué."
