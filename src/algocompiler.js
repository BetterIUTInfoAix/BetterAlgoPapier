'use strict';

// Pont vers le compilateur AlgoCompiler (module WASM embarque dans
// vendor/algocompiler, voir vendor/algocompiler/SOURCE.md) : toutes les
// erreurs d'un source `.algo` (lexique, syntaxe, nombre d'arguments).
//
// Module sans dependance a l'API VS Code, pour etre teste avec Node.

const path = require('path');

const MODULE = path.join(__dirname, '..', 'vendor', 'algocompiler', 'algo_playground.js');

let compilateur; // charge au premier usage ; null si le chargement a echoue
let erreurChargement = null;

function charger() {
    if (compilateur === undefined) {
        try {
            compilateur = require(MODULE);
        } catch (err) {
            compilateur = null;
            erreurChargement = err;
        }
    }
    return compilateur;
}

/**
 * Erreurs de `texte` selon AlgoCompiler, en positions de l'editeur.
 *
 * AlgoCompiler compte lignes et colonnes a partir de 1, en caractères
 * (points de code) ; VS Code compte a partir de 0 en unites UTF-16. La
 * conversion utilise le texte de la ligne (un emoji compte pour 2 en UTF-16).
 *
 * @param {string} texte source complet
 * @returns {{code: string, phase: string, message: string, aide: string|null,
 *            ligne: number, debut: number, fin: number}[] | null}
 *          null si le compilateur n'a pas pu etre charge
 */
function verifier(texte) {
    const module = charger();
    if (!module) return null;
    const lignes = texte.split('\n');
    return JSON.parse(module.check_algo(texte)).map((d) => {
        const ligne = d.line === null ? 0 : Math.min(d.line - 1, lignes.length - 1);
        const points = Array.from(lignes[ligne] || '');
        const colonne = d.column === null ? 0 : Math.min(d.column - 1, points.length);
        const longueur = d.length === null ? 1 : d.length;
        const debut = points.slice(0, colonne).join('').length;
        const fin = debut + points.slice(colonne, colonne + longueur).join('').length;
        return {
            code: d.code,
            phase: d.phase,
            message: d.message,
            aide: d.hint,
            ligne,
            debut,
            fin: Math.max(fin, debut + 1),
        };
    });
}

/** Erreur de chargement du module, ou null (pour le journal de l'extension). */
function erreurDeChargement() {
    charger();
    return erreurChargement;
}

module.exports = { verifier, erreurDeChargement };
