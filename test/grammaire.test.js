'use strict';

// Tests de coloration : la grammaire est chargee avec le meme moteur que
// VS Code (vscode-textmate + vscode-oniguruma), puis on verifie le scope
// attribue a chaque mot.

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const textmate = require('vscode-textmate');
const oniguruma = require('vscode-oniguruma');

const GRAMMAIRE = path.join(__dirname, '..', 'syntaxes', 'algo-papier.tmLanguage.json');
const SUFFIXE = '.algo-papier';

let grammaire;

before(async () => {
    const wasm = fs.readFileSync(require.resolve('vscode-oniguruma/release/onig.wasm'));
    await oniguruma.loadWASM(wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength));
    const registre = new textmate.Registry({
        onigLib: Promise.resolve({
            createOnigScanner: (motifs) => new oniguruma.OnigScanner(motifs),
            createOnigString: (s) => new oniguruma.OnigString(s),
        }),
        loadGrammar: async () => textmate.parseRawGrammar(fs.readFileSync(GRAMMAIRE, 'utf8'), GRAMMAIRE),
    });
    grammaire = await registre.loadGrammar('source.algo');
});

// Tokenise des lignes et renvoie, pour chaque ligne, la liste [texte, scope le plus precis].
function tokeniser(...lignes) {
    let pile = textmate.INITIAL;
    return lignes.map((ligne) => {
        const r = grammaire.tokenizeLine(ligne, pile);
        pile = r.ruleStack;
        return r.tokens.map((t) => [ligne.slice(t.startIndex, t.endIndex), t.scopes[t.scopes.length - 1]]);
    });
}

// Scope du jeton qui contient le `n`-ieme `mot` (en mot entier). Le texte sans
// scope particulier forme un seul jeton (ex. " sortie : "), d'ou la recherche
// a l'interieur du jeton plutot qu'une egalite stricte.
function scopeDe(jetons, mot, n = 0) {
    const echappe = mot.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    const motif = new RegExp(`(^|[^\\w])${echappe}([^\\w]|$)`, 'g');
    const trouves = jetons.flatMap((j) => Array(j[0].match(motif)?.length ?? 0).fill(j));
    assert.ok(trouves[n], `jeton "${mot}" (occurrence ${n}) introuvable dans ${JSON.stringify(jetons)}`);
    return trouves[n][1];
}

const KW = 'keyword.control' + SUFFIXE;
const SOURCE = 'source.algo';

test('mots-cles de structure', () => {
    const [l1, l2, l3, l4] = tokeniser('algorithme test', 'debut', '    si (x vaut 1)', 'fin');
    assert.equal(scopeDe(l1, 'algorithme'), KW);
    assert.equal(scopeDe(l2, 'debut'), 'storage.modifier' + SUFFIXE);
    assert.equal(scopeDe(l3, 'si'), KW);
    assert.equal(scopeDe(l4, 'fin'), 'storage.modifier' + SUFFIXE);
});

test('a est un mot-cle seulement dans pour ... variant_de ... a ...', () => {
    const [pour, decl, appel] = tokeniser(
        'pour (i variant_de 0 a 10)',
        'declarer a : entier <- 3;',
        'modulo (a, b)',
    );
    assert.equal(scopeDe(pour, 'a'), KW);
    assert.equal(scopeDe(pour, 'variant_de'), KW);
    assert.equal(scopeDe(decl, 'a'), SOURCE, 'variable a dans declarer');
    assert.equal(scopeDe(appel, 'a'), SOURCE, 'argument a de modulo');
});

test('choix_sur / entre / cas / autre contextuels', () => {
    const [choix, cas, autre, variable] = tokeniser('choix_sur x entre', 'cas 1 :', 'autre :', 'declarer autre : entier;');
    assert.equal(scopeDe(choix, 'choix_sur'), KW);
    assert.equal(scopeDe(choix, 'entre'), KW);
    assert.equal(scopeDe(cas, 'cas'), KW);
    assert.equal(scopeDe(autre, 'autre'), KW);
    assert.equal(scopeDe(variable, 'autre'), SOURCE, 'autre utilise comme variable');
});

test('sortie / continue seulement comme instruction', () => {
    const [instr, apresSi, variable] = tokeniser('    sortie;', 'si (x) continue;', 'declarer sortie : entier;');
    assert.equal(scopeDe(instr, 'sortie'), KW);
    assert.equal(scopeDe(apresSi, 'continue'), KW);
    assert.equal(scopeDe(variable, 'sortie'), SOURCE);
});

test('faire seulement en fin de ligne (sinon c\'est une variable)', () => {
    const [seul, finDeLigne, variable] = tokeniser('faire', 'tant_que (x) faire', 'faire <- 3;');
    assert.equal(scopeDe(seul, 'faire'), 'storage.modifier' + SUFFIXE);
    assert.equal(scopeDe(finDeLigne, 'faire'), 'storage.modifier' + SUFFIXE);
    assert.equal(scopeDe(variable, 'faire'), SOURCE);
});

test('types, constantes, nombres, operateurs, fonctions, marqueurs', () => {
    const [decl, appel, param] = tokeniser(
        'declarer ok : booleen <- vrai;',
        'afficher (taille (t) + 2.5);',
        'procedure p (x : in_out entier)',
    );
    assert.equal(scopeDe(decl, 'booleen'), 'storage.type' + SUFFIXE);
    assert.equal(scopeDe(decl, 'vrai'), 'constant.language' + SUFFIXE);
    assert.equal(scopeDe(decl, '<-'), 'keyword.operator' + SUFFIXE);
    assert.equal(scopeDe(appel, 'afficher'), 'support.function' + SUFFIXE);
    assert.equal(scopeDe(appel, 'taille'), 'support.function' + SUFFIXE);
    assert.equal(scopeDe(appel, '2.5'), 'constant.numeric' + SUFFIXE);
    assert.equal(scopeDe(param, 'in_out'), 'variable.parameter' + SUFFIXE);
});

test('fonctions sur les caracteres : pred (reference du cours), pas prec', () => {
    const [ligne] = tokeniser('c <- succ (pred (prec (c)));');
    assert.equal(scopeDe(ligne, 'succ'), 'support.function' + SUFFIXE);
    assert.equal(scopeDe(ligne, 'pred'), 'support.function' + SUFFIXE);
    assert.notEqual(scopeDe(ligne, 'prec'), 'support.function' + SUFFIXE);
});

test('commentaires et chaines masquent les mots-cles', () => {
    const [ligne, bloc1, bloc2, chaine] = tokeniser('x <- 1; // si fin', '/* debut', 'fin */', 'afficher ("si fin");');
    assert.equal(scopeDe(ligne, '// si fin'), 'comment.line.double-slash' + SUFFIXE);
    assert.ok(bloc1.every(([, s]) => s === 'comment.block' + SUFFIXE));
    assert.ok(bloc2.every(([, s]) => s === 'comment.block' + SUFFIXE));
    assert.equal(scopeDe(chaine, 'si fin'), 'string.quoted.double' + SUFFIXE);
});

test('chaque scope de la grammaire porte le suffixe du langage', () => {
    const brut = fs.readFileSync(GRAMMAIRE, 'utf8');
    const noms = [...brut.matchAll(/"name":\s*"([^"]+)"/g)].map((m) => m[1]).filter((n) => n !== 'algo-papier');
    assert.ok(noms.length > 0);
    for (const nom of noms) assert.ok(nom.endsWith(SUFFIXE), `scope sans suffixe : ${nom}`);
});

test('constante : mot-cle seulement dans le type d\'une declaration (#23)', () => {
    const [decl, variable] = tokeniser('declarer KtauxTva : constante reel <- 0.2;', 'constante <- 3;');
    assert.equal(scopeDe(decl, 'constante'), 'storage.modifier' + SUFFIXE);
    assert.equal(scopeDe(decl, 'reel'), 'storage.type' + SUFFIXE);
    assert.equal(scopeDe(variable, 'constante'), SOURCE);
});
