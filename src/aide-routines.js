'use strict';

// Aides sur les fonctions et procedures declarees dans le fichier (issue #2),
// branchees sur VS Code :
// - survol du nom : signature de la declaration ;
// - aide a la saisie des parametres en tapant `nom(` et `,`.
// L'analyse elle-meme est dans routines.js ; les erreurs (dont le nombre
// d'arguments) viennent d'AlgoCompiler, voir diagnostics.js.

const vscode = require('vscode');
const routines = require('./routines');

const LANGAGE = 'algo-papier';

function rangeDe(document, debut, fin) {
    return new vscode.Range(document.positionAt(debut), document.positionAt(fin));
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
    context.subscriptions.push(
        vscode.languages.registerHoverProvider(LANGAGE, survol),
        vscode.languages.registerSignatureHelpProvider(LANGAGE, aideParametres, '(', ','),
    );
}

module.exports = { activer, survol, aideParametres };
