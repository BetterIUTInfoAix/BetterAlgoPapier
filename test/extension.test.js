'use strict';

// Test du branchement sur l'API VS Code (src/extension.js), avec un module
// `vscode` simule : verifie l'enregistrement du formatage a la frappe et la
// conversion des indentations en modifications de texte.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

class Range {
    constructor(l1, c1, l2, c2) {
        Object.assign(this, { l1, c1, l2, c2 });
    }
}

const enregistrements = [];
const vscodeSimule = {
    Range,
    TextEdit: { replace: (range, texte) => ({ range, texte }) },
    languages: {
        registerOnTypeFormattingEditProvider: (langage, fournisseur, ...declencheurs) => {
            enregistrements.push({ langage, fournisseur, declencheurs });
            return { dispose() {} };
        },
    },
};

function chargerExtension() {
    const chargeur = Module._load;
    Module._load = (requete, ...reste) => (requete === 'vscode' ? vscodeSimule : chargeur(requete, ...reste));
    try {
        return require('../src/extension');
    } finally {
        Module._load = chargeur;
    }
}

const documentDe = (lignes) => ({ lineAt: (i) => ({ text: lignes[i] }) });

test('enregistre le formatage a la frappe sur Entree pour algo-papier', () => {
    const extension = chargerExtension();
    const contexte = { subscriptions: [] };
    extension.activate(contexte);
    assert.equal(contexte.subscriptions.length, 1);
    const { langage, declencheurs, fournisseur } = enregistrements.at(-1);
    assert.equal(langage, 'algo-papier');
    assert.deepEqual(declencheurs, ['\n']);

    // Entree apres `jusqua (x)` dans le corps d'un repeter (curseur ligne 3).
    const doc = documentDe(['repeter', '    x <- 1;', '    jusqua (x)', '    ']);
    const edits = fournisseur.provideOnTypeFormattingEdits(doc, { line: 3 }, '\n', { tabSize: 4, insertSpaces: true });
    assert.deepEqual(edits, [
        { range: new Range(2, 0, 2, 4), texte: '' },
        { range: new Range(3, 0, 3, 4), texte: '' },
    ]);

    // Rien a faire : aucune modification, meme vide.
    const rien = fournisseur.provideOnTypeFormattingEdits(documentDe(['x <- 1;', '']), { line: 1 }, '\n', { tabSize: 4, insertSpaces: true });
    assert.deepEqual(rien, []);
    assert.deepEqual(fournisseur.provideOnTypeFormattingEdits(documentDe(['']), { line: 0 }, '\n', { tabSize: 4, insertSpaces: true }), []);
});
