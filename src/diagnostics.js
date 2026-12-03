'use strict';

// Erreurs dans l'editeur (issue #3) : chaque fichier algo-papier est analyse
// par AlgoCompiler (src/algocompiler.js) a l'ouverture, puis DELAI_MS apres
// la derniere frappe. Erreurs signalees : lexique (toutes), syntaxe (une par
// routine), nombre d'arguments des appels.

const vscode = require('vscode');
const algocompiler = require('./algocompiler');

const LANGAGE = 'algo-papier';
const DELAI_MS = 300;

// "token inattendu ..." -> "Token inattendu ..." (+ aide sur une seconde ligne).
function message({ message: texte, aide }) {
    const phrase = texte.charAt(0).toUpperCase() + texte.slice(1);
    return aide ? `${phrase}\nAide : ${aide}` : phrase;
}

function diagnosticsDe(document) {
    const erreurs = algocompiler.verifier(document.getText());
    if (erreurs === null) return [];
    return erreurs.map((e) => {
        const d = new vscode.Diagnostic(
            new vscode.Range(e.ligne, e.debut, e.ligne, e.fin),
            message(e),
            vscode.DiagnosticSeverity.Error,
        );
        d.source = 'AlgoCompiler';
        d.code = e.code;
        return d;
    });
}

function activer(context) {
    const collection = vscode.languages.createDiagnosticCollection(LANGAGE);
    const enAttente = new Map(); // uri -> minuteur de reanalyse

    const erreurChargement = algocompiler.erreurDeChargement();
    if (erreurChargement) {
        console.error('[algo-papier] AlgoCompiler indisponible, pas de diagnostics :', erreurChargement);
    }

    const annuler = (uri) => {
        clearTimeout(enAttente.get(uri.toString()));
        enAttente.delete(uri.toString());
    };
    const analyser = (document) => {
        if (document.languageId !== LANGAGE) return;
        annuler(document.uri);
        collection.set(document.uri, diagnosticsDe(document));
    };
    // Pendant la frappe : une seule analyse, DELAI_MS apres la derniere touche.
    const analyserBientot = (document) => {
        if (document.languageId !== LANGAGE) return;
        annuler(document.uri);
        enAttente.set(document.uri.toString(), setTimeout(() => analyser(document), DELAI_MS));
    };

    vscode.workspace.textDocuments.forEach(analyser);
    context.subscriptions.push(
        collection,
        { dispose: () => [...enAttente.values()].forEach(clearTimeout) },
        vscode.workspace.onDidOpenTextDocument(analyser),
        vscode.workspace.onDidChangeTextDocument((e) => analyserBientot(e.document)),
        vscode.workspace.onDidCloseTextDocument((document) => {
            annuler(document.uri);
            collection.delete(document.uri);
        }),
    );
}

module.exports = { activer, diagnosticsDe, DELAI_MS };
