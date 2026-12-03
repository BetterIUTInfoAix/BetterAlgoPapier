'use strict';

// Tests du pont vers AlgoCompiler (src/algocompiler.js), avec le vrai module
// WASM embarque : pas de fausse alerte sur les formes du cours, plusieurs
// erreurs d'un coup, positions converties pour l'editeur.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { verifier, erreurDeChargement } = require('../src/algocompiler');

test('le module AlgoCompiler se charge', () => {
    assert.equal(erreurDeChargement(), null);
});

test('aucune erreur sur les formes du cours', () => {
    const exemples = {
        constante: 'declarer KtauxTva : constante reel <- 0.2;',
        tableau: 'declarer notes : tableau_de [30] entier;',
        'choix_sur (jour)': 'declarer jour : entier <- 2;\nchoix_sur (jour)\n    cas 1 :\n        afficher ("Lundi");\n    autre :\n        afficher ("Autre");\nfchoix',
        'repeter tant_que': 'declarer code : entier;\nrepeter\n    saisir (code);\ntant_que (code ne_vaut_pas 1234)',
        'repeter jusqua sans ;': 'declarer code : entier;\nrepeter\n    saisir (code);\njusqua (code vaut 1234)',
        'procedure sans parentheses': 'procedure direBonjour\ndebut\n    afficher ("Bonjour");\nfin',
        'saisir (t[i])': 'algorithme a\ndebut\n    declarer noms : tableau_de [5] string;\n    pour (i variant_de 0 a 4) faire\n        saisir (noms[i]);\n    ffaire\nfin',
        'guillemet echappe': 'afficher ("AEIOUY\\"");',
        'operateurs du cours': 'declarer age : entier <- 19;\nsi (age vaut 18 OU age vaut 19 ET_ALORS NON (age < 0))\n    afficher ("ok");\nfsi',
        fonction: 'fonction double(x : in entier) renvoie entier\ndebut\n    renvoie 2 * x;\nfin\nalgorithme a\ndebut\n    afficher (double (3));\nfin',
        // Depuis AlgoCompiler v0.2.0 :
        'operateur %': 'declarer reste : entier <- 17 % 5;',
        'redimensionner / allonger': 'declarer t : tableau_de [2] entier;\nredimensionner (t, 4);\nallonger (t, 1);',
    };
    for (const [nom, source] of Object.entries(exemples)) {
        assert.deepEqual(verifier(source), [], nom);
    }
});

test('fonctions sur les caracteres : nombre d\'arguments verifie (AlgoCompiler v0.3.0)', () => {
    const source = 'declarer c : caractere <- \'a\';\nafficher (isdigit (c));\nafficher (pred (succ (c)));';
    assert.deepEqual(verifier(source), []);
    const [e] = verifier('afficher (isdigit (\'a\', \'b\'));');
    assert.equal(e.code, 'E401');
    assert.match(e.message, /la fonction intégrée `isdigit` attend 1 argument/);
});

test('plusieurs erreurs, une par routine, triees', () => {
    const source = 'procedure a\ndebut\n    si (x <- 1)\n    fsi\nfin\nprocedure b\ndebut\n    afficher (1)\nfin';
    const erreurs = verifier(source);
    assert.deepEqual(erreurs.map((e) => [e.code, e.ligne]), [['E101', 2], ['E101', 8]]);
    assert.equal(erreurs[0].phase, 'syntaxe');
    assert.match(erreurs[0].message, /attendu `\)` pour fermer la condition/);
});

test('nombre d\'arguments, avec le message de l\'issue #3', () => {
    const source = 'fonction mafonction(tabInt : in tableau_de entier) renvoie entier\ndebut\n    renvoie 0;\nfin\nafficher (mafonction ());';
    const [e] = verifier(source);
    assert.equal(e.code, 'E401');
    assert.equal(e.message, 'la fonction `mafonction` attend 1 argument : `tabInt : in tableau_de entier`');
    assert.deepEqual([e.ligne, e.debut, e.fin], [4, 10, 20]);
});

test('positions en unites UTF-16 (emoji avant l\'erreur)', () => {
    // AlgoCompiler compte "😀" comme 1 caractere, VS Code comme 2 unites.
    const [e] = verifier('afficher ("😀") @;');
    assert.equal(e.code, 'E001');
    assert.equal('afficher ("😀") @;'.slice(e.debut, e.fin), '@');
});

test('erreurs lexicales : toutes signalees', () => {
    const codes = verifier('afficher (1 @ 2);\nafficher ("non fermee);').map((e) => e.code);
    assert.deepEqual(codes, ['E001', 'E003']);
});

test('nombre d\'arguments des integrees du cours (redimensionner, allonger)', () => {
    const [e] = verifier('declarer t : tableau_de [2] entier;\nallonger (t);');
    assert.equal(e.code, 'E401');
    assert.equal(e.message, 'la fonction intégrée `allonger` attend 2 arguments (1 fourni)');
});
