'use strict';

// Tests de language-configuration.json (indentation, pliage) et des snippets.
// Le pliage et l'indentation sont simules comme VS Code les applique :
// - pliage : pile de marqueurs, une fin ferme le dernier debut ouvert ;
// - indentation : une ligne qui matche decrease perd un niveau, une ligne qui
//   matche increase en ajoute un a la suivante.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { indentationsApresEntree } = require('../src/indentation');

const racine = path.join(__dirname, '..');
const lire = (f) => JSON.parse(fs.readFileSync(path.join(racine, f), 'utf8'));

const config = lire('language-configuration.json');
const snippets = lire('snippets/snippets.json');
const debutPli = new RegExp(config.folding.markers.start);
const finPli = new RegExp(config.folding.markers.end);
const augmente = new RegExp(config.indentationRules.increaseIndentPattern);
const diminue = new RegExp(config.indentationRules.decreaseIndentPattern);

function plis(lignes) {
    const pile = [];
    const zones = [];
    lignes.forEach((l, i) => {
        if (debutPli.test(l)) pile.push(i);
        else if (finPli.test(l) && pile.length) zones.push([pile.pop(), i]);
    });
    return { zones: zones.sort((a, b) => a[0] - b[0]), ouvertes: pile };
}

// Simule la frappe ligne par ligne (chaque ligne suivie d'Entree) et renvoie
// le niveau d'indentation final de chaque ligne : regles declaratives de
// language-configuration.json, puis formatage a la frappe de l'extension.
function niveaux(lignes) {
    const texte = [];
    let niveau = 0;
    for (const l of lignes) {
        const propre = diminue.test(l) ? Math.max(niveau - 1, 0) : niveau;
        texte.push('\t'.repeat(propre) + l);
        niveau = augmente.test(l) ? propre + 1 : propre;
        const avecNouvelle = [...texte, '\t'.repeat(niveau)];
        const edits = indentationsApresEntree(avecNouvelle, texte.length - 1, { tabSize: 4, insertSpaces: false });
        for (const { ligne, indentation } of edits) {
            if (ligne < texte.length) texte[ligne] = indentation + texte[ligne].trimStart();
            else niveau = indentation.length;
        }
    }
    return texte.map((l) => l.match(/^\t*/)[0].length);
}

const PROGRAMME = [
    'fonction carre (x : in entier) renvoie entier', // 0
    'debut', //                                         1
    'repeter', //                                       2
    'x <- x + 1;', //                                   3
    'jusqua (x > 3)', //                                4
    'renvoie x * x;', //                                5
    'fin', //                                           6
    'algorithme test', //                               7
    'debut', //                                         8
    'si (a vaut 1)', //                                 9
    'afficher (a);', //                                 10
    'sinon', //                                         11
    'boucle', //                                        12
    'sortie;', //                                       13
    'fboucle', //                                       14
    'fsi', //                                           15
    'choix_sur (jour)', //                              16
    'cas 1 :', //                                       17
    'afficher ("Lundi");', //                           18
    'cas 2 :', //                                       19
    'afficher ("Mardi");', //                           20
    'autre :', //                                       21
    'afficher ("Autre");', //                           22
    'fchoix', //                                        23
    'repeter', //                                       24
    'saisir (code);', //                                25
    'tant_que (code ne_vaut_pas 1234)', //              26
    'fin', //                                           27
];

test('pliage : chaque zone ouverte est fermee par son propre mot de fin', () => {
    const { zones, ouvertes } = plis(PROGRAMME);
    assert.deepEqual(ouvertes, [], 'aucun marqueur ouvert sans fermeture');
    assert.deepEqual(zones, [[1, 6], [8, 27], [9, 15], [12, 14], [16, 23]]);
});

test('indentation : en-tete et debut au meme niveau, pas de derive entre fonctions', () => {
    const n = niveaux(PROGRAMME);
    assert.equal(n[0], 0, 'fonction');
    assert.equal(n[1], 0, 'debut au niveau de l\'en-tete');
    assert.equal(n[3], 2, 'corps du repeter');
    assert.equal(n[4], 1, 'jusqua remonte au niveau du repeter');
    assert.equal(n[5], 1, 'instruction apres la boucle');
    assert.equal(n[6], 0, 'fin');
    assert.equal(n[7], 0, 'algorithme suivant au niveau 0');
    assert.equal(n[10], 2, 'corps du si');
    assert.equal(n[11], 1, 'sinon au niveau du si');
    assert.equal(n[13], 3, 'corps de la boucle');
    assert.equal(n[14], 2, 'fboucle');
    assert.equal(n[15], 1, 'fsi');
    assert.deepEqual(n.slice(16, 24), [1, 2, 3, 2, 3, 2, 3, 1], 'choix_sur (jour) / cas / autre / fchoix (forme du cours)');
    assert.deepEqual(n.slice(24, 27), [1, 2, 1], 'repeter ... tant_que');
    assert.equal(n[27], 0, 'fin');
});

test('tous les snippets sont bien formes', () => {
    for (const [nom, s] of Object.entries(snippets)) {
        assert.ok(s.prefix && s.body && s.description, `${nom} : prefix, body et description requis`);
        const corps = Array.isArray(s.body) ? s.body : [s.body];
        for (const ligne of corps) {
            assert.ok(!/^\s+$/.test(ligne) || /^\t+$/.test(ligne), `${nom} : ligne faite d'espaces`);
        }
    }
});

test('le corps de chaque snippet de bloc suit l\'auto-indentation', () => {
    for (const nom of ['algorithme', 'fonction', 'procedure', 'si', 'si_sinon', 'pour', 'tant_que', 'jusqua', 'repeter', 'boucle', 'choix_sur']) {
        const corps = snippets[nom].body.map((l) => l.replace(/\$\{\d+(:|\|)([^}]*)\}/g, 'x').replace(/\$0/, 'x <- 1;'));
        const attendus = corps.map((l) => l.match(/^\t*/)[0].length);
        const obtenus = niveaux(corps.map((l) => l.replace(/^\t+/, '')));
        corps.forEach((l, i) => {
            if (l.trim()) assert.equal(obtenus[i], attendus[i], `${nom}, ligne ${JSON.stringify(l)}`);
        });
    }
});

test('snippets des fonctions sur les caracteres : noms de la reference (pred, pas prec)', () => {
    const prefixes = new Set(Object.values(snippets).flatMap((s) => [].concat(s.prefix)));
    for (const nom of ['succ', 'pred', 'toupper', 'tolower']) assert.ok(prefixes.has(nom), `snippet ${nom} absent`);
    assert.ok(!prefixes.has('prec'), 'snippet prec : la reference dit pred');
    assert.deepEqual(snippets.pred.body, ['pred (${1:caractere})']);
});

test('les snippets annonces dans le README existent', () => {
    const readme = fs.readFileSync(path.join(racine, 'README.md'), 'utf8');
    const ligne = readme.split('\n').find((l) => l.includes('**Snippets**'));
    const annonces = [...ligne.matchAll(/`([a-z_]+)`/g)].map((m) => m[1]);
    const prefixes = new Set(Object.values(snippets).flatMap((s) => [].concat(s.prefix)));
    assert.ok(annonces.length > 0);
    for (const nom of annonces) assert.ok(prefixes.has(nom), `snippet ${nom} annonce mais absent`);
});

test('les menus de types des snippets ne proposent que des types de la grammaire', () => {
    const grammaire = fs.readFileSync(path.join(racine, 'syntaxes', 'algo-papier.tmLanguage.json'), 'utf8');
    const types = new Set(grammaire.match(/\\\\b\((caractere[^)]*)\)/)[1].split('|'));
    for (const [nom, s] of Object.entries(snippets)) {
        for (const ligne of [].concat(s.body)) {
            for (const m of ligne.matchAll(/\$\{\d+\|([^|]+)\|\}/g)) {
                for (const t of m[1].split(',')) assert.ok(types.has(t), `${nom} : type inconnu ${t}`);
            }
        }
    }
});
