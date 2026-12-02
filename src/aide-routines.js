'use strict';

// Aides sur les fonctions et procedures (issues #2 et #3), branchees sur VS Code :
// - avertissement quand un appel n'a pas le nombre d'arguments de la
//   declaration (dont `nom()` vide), mis a jour a la frappe avec un delai ;
// - survol du nom : signature de la declaration ;
// - aide a la saisie des parametres en tapant `nom(` et `,`.
// L'analyse elle-meme est dans routines.js.

const vscode = require('vscode');
const routines = require('./routines');

const LANGAGE = 'algo-papier';
const DELAI_MS = 300;

function rangeDe(document, debut, fin) {
    return new vscode.Range(document.positionAt(debut), document.positionAt(fin));
}

function diagnosticsDe(document) {
    return routines.appelsIncorrects(document.getText()).map(({ decl, debut, fin, nbArguments }) => {
        const d = new vscode.Diagnostic(
            rangeDe(document, debut, fin),
            routines.messageArite(decl, nbArguments),
            vscode.DiagnosticSeverity.Warning,
        );
        d.source = LANGAGE;
        return d;
    });
}

const survol = {
    provideHover(document, position) {
        const trouve = routines.routineA(document.getText(), document.offsetAt(position));
        if (!trouve) return null;
        const contenu = new vscode.MarkdownString().appendCodeblock(routines.signature(trouve.decl), LANGAGE);
        return new vscode.Hover(contenu, rangeDe(document, trouve.debut, trouve.fin));
    },
};

const aideParametres = {
    provideSignatureHelp(document, position) {
        const appel = routines.appelEnCours(document.getText(), document.offsetAt(position));
        if (!appel) return null;
        const { decl, parametreActif } = appel;
        const info = new vscode.SignatureInformation(routines.signature(decl));
        info.parameters = decl.parametres.map((p) => new vscode.ParameterInformation(p.texte));
        const aide = new vscode.SignatureHelp();
        aide.signatures = [info];
        aide.activeSignature = 0;
        aide.activeParameter = Math.min(parametreActif, Math.max(decl.parametres.length - 1, 0));
        return aide;
    },
};

function activer(context) {
    const collection = vscode.languages.createDiagnosticCollection(LANGAGE);
    const enAttente = new Map(); // uri -> minuteur de reanalyse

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
        vscode.languages.registerHoverProvider(LANGAGE, survol),
        vscode.languages.registerSignatureHelpProvider(LANGAGE, aideParametres, '(', ','),
    );
}

module.exports = { activer, diagnosticsDe, survol, aideParametres, DELAI_MS };
