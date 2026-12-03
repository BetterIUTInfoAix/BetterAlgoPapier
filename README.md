# Better Algo Papier

Extension pour Visual Studio Code et VSCodium dédiée à l'algorithmique sur papier du BUT Info à amU (site d'Aix-en-Provence).

## Fonctionnalités

- **Coloration syntaxique** : mots-clés, types, opérateurs, chaînes, nombres et appels de fonction,
- **Snippets** pour toutes les structures : `algorithme`, `si` / `si_sinon` / `sinon_si`, boucles `pour` / `tant_que` / `jusqua` / `boucle` / `repeter`, `choix_sur`, déclarations…
- **Auto-complétion** des mots-clés et des types (par exemple `ent` → `entier`),
- **Erreurs dans l'éditeur**, signalées par le compilateur [AlgoCompiler](https://github.com/BetterIUTInfoAix/AlgoCompiler) pendant la frappe : erreurs de syntaxe (une par fonction, procédure ou algorithme), caractères ou chaînes invalides, et appels qui n'ont pas le bon nombre d'arguments (par exemple `mafonction()` alors qu'un paramètre est attendu),
- **Aide sur les fonctions et procédures** déclarées dans le fichier : signature au survol du nom, et rappel des paramètres pendant la saisie de `mafonction(`,
- **Indentation automatique** des blocs, y compris le `jusqua (…)` qui ferme un `repeter`,
- **Pliage de code** (folding) sur les blocs `debut`/`fin`, `si`/`fsi`, `boucle`/`fboucle` et `choix_sur`/`fchoix`,

## Installation

### Visual Studio Code

Depuis le [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=betteriutinfoaix.better-algo-papier) : ouvrez le panneau des extensions (`Ctrl+Maj+X`), cherchez **Better Algo Papier** puis cliquez sur **Installer**.

Ou faites `Ctrl+P`, collez la commande suivante et appuyez sur `Entrée` :

```
ext install betteriutinfoaix.better-algo-papier
```

### VSCodium

Depuis [Open VSX](https://open-vsx.org/extension/betteriutinfoaix/better-algo-papier) : ouvrez le panneau des extensions (`Ctrl+Maj+X`), cherchez **Better Algo Papier** puis cliquez sur **Installer**.

### Depuis le fichier `.vsix`

1. Téléchargez le fichier `.vsix` de la dernière version sur la page [Releases](https://github.com/BetterIUTInfoAix/BetterAlgoPapier/releases/latest).
2. Dans le panneau des extensions, cliquez sur `...` en haut, puis sur **Installer à partir d'un VSIX…** et sélectionnez le fichier.

Ou en ligne de commande :

```bash
code --install-extension better-algo-papier-X.Y.Z.vsix     # VS Code
codium --install-extension better-algo-papier-X.Y.Z.vsix   # VSCodium
```

## Utilisation

Les fonctionnalités s'activent automatiquement sur tous les fichiers avec l'extension `.algo`.

Pour un fichier avec une autre extension, cliquez sur le nom du langage en bas à droite de la fenêtre (souvent `Plain Text`), puis choisissez `algo-papier` dans la liste.

## Contribuer

1. Clonez le repository et créez une branche :

   ```bash
   git clone https://github.com/BetterIUTInfoAix/BetterAlgoPapier.git
   cd BetterAlgoPapier
   git switch -c feature/ma-fonctionnalite
   ```

2. Ouvrez le dossier dans VS Code ou VSCodium et appuyez sur `F5` pour tester l'extension dans une nouvelle fenêtre.
3. Lancez les tests (coloration, indentation, pliage, snippets) ; ils tournent aussi automatiquement sur chaque Pull Request :

   ```bash
   npm ci
   npm test
   ```

4. Commitez, poussez votre branche et ouvrez une [Pull Request](https://github.com/BetterIUTInfoAix/BetterAlgoPapier/pulls).

Les erreurs affichées viennent du compilateur AlgoCompiler, embarqué sous forme de module WebAssembly dans `vendor/algocompiler/`. Pour passer à une nouvelle version d'AlgoCompiler (Release `vX.Y.Z` de son dépôt), lancez `scripts/maj-algocompiler.sh vX.Y.Z` : le script vérifie l'empreinte du module et la licence, puis relance les tests.

Les bugs et suggestions sont les bienvenus dans les [Issues](https://github.com/BetterIUTInfoAix/BetterAlgoPapier/issues).

## Publier une nouvelle version

Le workflow GitHub Actions construit le `.vsix` et crée la Release :

```bash
gh workflow run build-and-release.yml -f tag_name=vX.Y.Z
```

Puis le workflow de publication envoie ce même code sur le Marketplace VS Code et Open VSX :

```bash
gh workflow run publish.yml -f version=X.Y.Z
```

Le détail (droits, tokens, publication manuelle de secours) est dans [CONTRIBUTING.md](CONTRIBUTING.md).

## Auteurs

Développé par [BetterIUTInfoAix](https://github.com/BetterIUTInfoAix).
