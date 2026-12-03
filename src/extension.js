'use strict';

const vscode = require('vscode');
const { indentationsApresEntree } = require('./indentation');
const aideRoutines = require('./aide-routines');
const diagnostics = require('./diagnostics');

// Formatage a la frappe : apres Entree, corrige l'indentation de
// `repeter ... jusqua (c)` (voir indentation.js).
const fournisseur = {
    provideOnTypeFormattingEdits(document, position, _caractere, options) {
        const ligne = position.line - 1;
        if (ligne < 0) return [];

        const lignes = [];
        for (let i = 0; i <= position.line; i++) {
            lignes.push(document.lineAt(i).text);
        }

        return indentationsApresEntree(lignes, ligne, options)
            .map(({ ligne: l, indentation }) => {
                const actuelle = document.lineAt(l).text.match(/^\s*/)[0];
                if (actuelle === indentation) return null;
                return vscode.TextEdit.replace(new vscode.Range(l, 0, l, actuelle.length), indentation);
            })
            .filter(Boolean);
    },
};

function activate(context) {
    context.subscriptions.push(
        vscode.languages.registerOnTypeFormattingEditProvider('algo-papier', fournisseur, '\n'),
    );
    aideRoutines.activer(context);
    diagnostics.activer(context);
}

function deactivate() {}

module.exports = { activate, deactivate };
