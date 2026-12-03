'use strict';

// Test du branchement sur l'API VS Code (src/extension.js, src/aide-routines.js,
// src/diagnostics.js — avec le vrai module AlgoCompiler),
// avec un module `vscode` simule : verifie les enregistrements et la conversion
// des resultats de l'analyse en objets VS Code.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

// --- API VS Code simulee (seulement ce que l'extension utilise) -------------

class Range {
    constructor(...args) {
        this.args = args;
    }
}
class Diagnostic {
    constructor(range, message, severity) {
        Object.assign(this, { range, message, severity });
    }
}
class MarkdownString {
    constructor() {
        this.value = '';
    }
    appendCodeblock(code, langage) {
        this.value += `\`\`\`${langage}\n${code}\n\`\`\`\n`;
        return this;
    }
}
class Hover {
    constructor(contents, range) {
        Object.assign(this, { contents, range });
    }
}
class SignatureInformation {
    constructor(label) {
        this.label = label;
        this.parameters = [];
    }
}
class ParameterInformation {
    constructor(label) {
        this.label = label;
    }
}
class SignatureHelp {}

const enregistrements = {};
const ecouteurs = {};
const diagnostics = new Map();
const enregistrer = (cle) => (...args) => {
    enregistrements[cle] = args;
    return { dispose() {} };
};
const ecouter = (cle) => (f) => {
    ecouteurs[cle] = f;
    return { dispose() {} };
};

const vscodeSimule = {
    Range,
    Diagnostic,
    DiagnosticSeverity: { Error: 0, Warning: 1 },
    MarkdownString,
    Hover,
    SignatureInformation,
    ParameterInformation,
    SignatureHelp,
    TextEdit: { replace: (range, texte) => ({ range, texte }) },
    languages: {
        registerOnTypeFormattingEditProvider: enregistrer('formatage'),
        registerHoverProvider: enregistrer('survol'),
        registerSignatureHelpProvider: enregistrer('parametres'),
        createDiagnosticCollection: () => ({
            set: (uri, d) => diagnostics.set(uri, d),
            delete: (uri) => diagnostics.delete(uri),
            dispose() {},
        }),
    },
    workspace: {
        textDocuments: [],
        onDidOpenTextDocument: ecouter('ouverture'),
        onDidChangeTextDocument: ecouter('modification'),
        onDidCloseTextDocument: ecouter('fermeture'),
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

// Document simule : positions = {line, character}.
function documentDe(texte, { languageId = 'algo-papier', uri = 'file:///test.algo' } = {}) {
    const lignes = texte.split('\n');
    const debuts = lignes.reduce((acc, l, i) => (acc.push(i === 0 ? 0 : acc[i - 1] + lignes[i - 1].length + 1), acc), []);
    return {
        languageId,
        uri,
        getText: () => texte,
        lineAt: (i) => ({ text: lignes[i] }),
        offsetAt: ({ line, character }) => debuts[line] + character,
        positionAt: (offset) => {
            let line = debuts.length - 1;
            while (debuts[line] > offset) line--;
            return { line, character: offset - debuts[line] };
        },
    };
}

const extension = chargerExtension();
const contexte = { subscriptions: [] };
extension.activate(contexte);

// --- Tests ------------------------------------------------------------------

test('activation : tous les fournisseurs sont enregistres pour algo-papier', () => {
    assert.deepEqual(enregistrements.formatage.slice(0, 1).concat(enregistrements.formatage.slice(2)), ['algo-papier', '\n']);
    assert.equal(enregistrements.survol[0], 'algo-papier');
    assert.deepEqual([enregistrements.parametres[0], ...enregistrements.parametres.slice(2)], ['algo-papier', '(', ',']);
    assert.ok(contexte.subscriptions.length >= 7, 'tout est libere a la desactivation');
});

test('formatage a la frappe : jusqua remonte au niveau du repeter', () => {
    const fournisseur = enregistrements.formatage[1];
    const doc = documentDe('repeter\n    x <- 1;\n    jusqua (x)\n    ');
    const edits = fournisseur.provideOnTypeFormattingEdits(doc, { line: 3 }, '\n', { tabSize: 4, insertSpaces: true });
    assert.deepEqual(edits, [
        { range: new Range(2, 0, 2, 4), texte: '' },
        { range: new Range(3, 0, 3, 4), texte: '' },
    ]);
    const options = { tabSize: 4, insertSpaces: true };
    assert.deepEqual(fournisseur.provideOnTypeFormattingEdits(documentDe('x <- 1;\n'), { line: 1 }, '\n', options), []);
    assert.deepEqual(fournisseur.provideOnTypeFormattingEdits(documentDe(''), { line: 0 }, '\n', options), []);
});

const SOURCE = 'fonction mafonction(tabInt : in tableau_de entier) renvoie entier\ndebut\nrenvoie 0;\nfin\nafficher(mafonction());';

test('erreurs AlgoCompiler dans l\'editeur, mises a jour apres un delai de frappe (#3)', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const { DELAI_MS } = require('../src/diagnostics');

    // Ouverture : analyse immediate, nombre d'arguments (message de l'issue).
    const doc = documentDe(SOURCE);
    ecouteurs.ouverture(doc);
    const [d] = diagnostics.get(doc.uri);
    assert.equal(d.message, 'La fonction `mafonction` attend 1 argument : `tabInt : in tableau_de entier`');
    assert.equal(d.severity, vscodeSimule.DiagnosticSeverity.Error);
    assert.equal(d.source, 'AlgoCompiler');
    assert.equal(d.code, 'E401');
    assert.deepEqual(d.range.args, [4, 9, 4, 19]);

    // Frappe : rien avant le delai, puis une seule analyse avec le dernier etat.
    ecouteurs.modification({ document: documentDe(SOURCE.replace('mafonction()', 'mafonction(t, u)')) });
    ecouteurs.modification({ document: documentDe(SOURCE.replace('mafonction()', 'mafonction(t, u, v)')) });
    assert.equal(diagnostics.get(doc.uri)[0].message, d.message, 'pas encore reanalyse');
    t.mock.timers.tick(DELAI_MS - 1);
    assert.equal(diagnostics.get(doc.uri)[0].message, d.message, 'toujours pas');
    t.mock.timers.tick(1);
    assert.equal(diagnostics.get(doc.uri)[0].message, 'La fonction `mafonction` attend 1 argument (3 fournis) : `tabInt : in tableau_de entier`');

    // Erreur de syntaxe, avec l'aide d'AlgoCompiler sur une seconde ligne.
    ecouteurs.modification({ document: documentDe('affichr ("x");') });
    t.mock.timers.tick(DELAI_MS);
    const [syntaxe] = diagnostics.get(doc.uri);
    assert.equal(syntaxe.code, 'E101');
    assert.match(syntaxe.message, /^Token inattendu .*\nAide : vouliez-vous dire `afficher` \?$/);

    // L'utilisateur corrige : plus d'erreur.
    ecouteurs.modification({ document: documentDe(SOURCE.replace('mafonction()', 'mafonction(t)')) });
    t.mock.timers.tick(DELAI_MS);
    assert.deepEqual(diagnostics.get(doc.uri), []);

    // Une analyse en attente est annulee a la fermeture.
    ecouteurs.modification({ document: documentDe(SOURCE) });
    // Fermeture : plus rien pour ce document, meme apres le delai.
    ecouteurs.fermeture(doc);
    assert.equal(diagnostics.has(doc.uri), false);
    t.mock.timers.tick(DELAI_MS);
    assert.equal(diagnostics.has(doc.uri), false);

    // Autre langage : ignore.
    ecouteurs.ouverture(documentDe(SOURCE, { languageId: 'plaintext', uri: 'file:///x.txt' }));
    assert.equal(diagnostics.has('file:///x.txt'), false);
});

test('survol : signature de la declaration', () => {
    const doc = documentDe(SOURCE);
    const survol = enregistrements.survol[1].provideHover(doc, { line: 4, character: 12 });
    assert.equal(survol.contents.value, '```algo-papier\nfonction mafonction (tabInt : in tableau_de entier) renvoie entier\n```\n');
    assert.deepEqual(survol.range.args, [{ line: 4, character: 9 }, { line: 4, character: 19 }]);
    assert.equal(enregistrements.survol[1].provideHover(doc, { line: 1, character: 2 }), null);
});

test('aide aux parametres pendant la saisie', () => {
    const texte = 'procedure p (a : in entier, b : out string)\ndebut\nfin\np(1, ';
    const doc = documentDe(texte);
    const aide = enregistrements.parametres[1].provideSignatureHelp(doc, { line: 3, character: 5 });
    assert.equal(aide.signatures[0].label, 'procedure p (a : in entier, b : out string)');
    assert.deepEqual(aide.signatures[0].parameters.map((p) => p.label), ['a : in entier', 'b : out string']);
    assert.equal(aide.activeParameter, 1);
    // Plus d'arguments que de parametres : on reste sur le dernier.
    const trop = documentDe('procedure p (a : in entier)\ndebut\nfin\np(1, 2, ');
    assert.equal(enregistrements.parametres[1].provideSignatureHelp(trop, { line: 3, character: 8 }).activeParameter, 0);
    assert.equal(enregistrements.parametres[1].provideSignatureHelp(documentDe('x <- ('), { line: 0, character: 6 }), null);
});
