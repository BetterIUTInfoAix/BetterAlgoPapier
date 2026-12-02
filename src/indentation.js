'use strict';

// Indentation à la frappe, la ou les regles declaratives de
// language-configuration.json (qui ne voient qu'une ligne) ne suffisent pas :
//
// - `repeter ... jusqua (c)` / `repeter ... tant_que (c)` : le `jusqua (c)` ou
//   `tant_que (c)` qui FERME un `repeter` (boucle post-testee) ressemble a
//   celui qui OUVRE une boucle pre-testee `jusqua (c) / faire / ffaire` ;
// - `choix_sur (x)` : chaque `cas` / `autre` est au niveau `choix_sur + 1`
//   (le premier comme les suivants) et `fchoix` revient au niveau de
//   `choix_sur`, deux niveaux plus haut que le corps du dernier cas.
//
// Ce module regarde le contexte au-dessus.
//
// Module pur (sans dependance a l'API VS Code) pour etre teste avec Node.

// `jusqua (c)` ou `tant_que (c)` seul sur sa ligne (forme qui peut fermer un repeter).
const JUSQUA = /^\s*(jusqua|tant_que)\s*\(.*\)\s*;?\s*(\/\/.*)?$/;
const CHOIX_SUR = /^\s*choix_sur\b/;
const FCHOIX = /^\s*fchoix\b/;
const CAS = /^\s*(cas\b[^:]*:|autre\s*:)\s*(\/\/.*)?$/;
const REPETER = /^\s*repeter\s*(\/\/.*)?$/;
const FAIRE = /^\s*faire\s*(\/\/.*)?$/;
const VIDE = /^\s*(\/\/.*)?$/;

function indentationDe(ligne) {
    return ligne.match(/^\s*/)[0];
}

// Largeur visuelle d'une indentation (les tabulations vont au taquet suivant).
function largeur(indentation, tabSize) {
    let w = 0;
    for (const c of indentation) {
        w += c === '\t' ? tabSize - (w % tabSize) : 1;
    }
    return w;
}

// Index du `choix_sur` non ferme le plus proche au-dessus de `i`, ou -1.
function choixSurEnglobant(lignes, i) {
    let fermes = 0;
    for (let j = i - 1; j >= 0; j--) {
        if (FCHOIX.test(lignes[j])) fermes++;
        else if (CHOIX_SUR.test(lignes[j])) {
            if (fermes === 0) return j;
            fermes--;
        }
    }
    return -1;
}

function largeurLigne(ligne, tabSize) {
    return largeur(indentationDe(ligne), tabSize);
}

// Index de la derniere ligne non vide (hors commentaire seul) avant `i`, ou -1.
function precedenteNonVide(lignes, i) {
    for (let j = i - 1; j >= 0; j--) {
        if (!VIDE.test(lignes[j])) return j;
    }
    return -1;
}

// Index de la ligne ouvrante qui englobe `i` : la premiere ligne non vide
// au-dessus qui est moins indentee. -1 si aucune.
function englobante(lignes, i, tabSize) {
    const w = largeurLigne(lignes[i], tabSize);
    for (let j = i - 1; j >= 0; j--) {
        if (!VIDE.test(lignes[j]) && largeurLigne(lignes[j], tabSize) < w) return j;
    }
    return -1;
}

/**
 * Appelee quand l'utilisateur vient d'appuyer sur Entree a la fin de la ligne
 * `ligne` (le curseur est sur `ligne + 1`).
 *
 * @param {string[]} lignes texte du document, au moins jusqu'a `ligne + 1`
 * @param {number} ligne index de la ligne qui vient d'etre terminee
 * @param {{tabSize: number, insertSpaces: boolean}} options
 * @returns {{ligne: number, indentation: string}[]} indentations a appliquer
 */
function indentationsApresEntree(lignes, ligne, { tabSize, insertSpaces }) {
    const texte = lignes[ligne];
    if (texte === undefined) return [];

    // `cas v :` / `autre :` -> niveau choix_sur + 1, corps a + 2.
    // `fchoix` -> niveau du choix_sur.
    if (CAS.test(texte) || FCHOIX.test(texte)) {
        const iChoix = choixSurEnglobant(lignes, ligne);
        if (iChoix === -1) return [];
        const base = indentationDe(lignes[iChoix]);
        const unite = insertSpaces ? ' '.repeat(tabSize) : '\t';
        if (FCHOIX.test(texte)) {
            return [
                { ligne, indentation: base },
                { ligne: ligne + 1, indentation: base },
            ];
        }
        return [
            { ligne, indentation: base + unite },
            { ligne: ligne + 1, indentation: base + unite + unite },
        ];
    }

    // Cas 1 : `jusqua (c)` / `tant_que (c)` dans le corps d'un `repeter` -> il ferme la boucle.
    // On exige un corps non vide : `repeter` suivi directement de `jusqua (c)`
    // ne peut pas etre une boucle post-testee, c'est un `jusqua` pre-teste.
    if (JUSQUA.test(texte)) {
        const ouvrant = englobante(lignes, ligne, tabSize);
        if (ouvrant === -1 || !REPETER.test(lignes[ouvrant])) return [];
        if (precedenteNonVide(lignes, ligne) === ouvrant) return [];
        const indentation = indentationDe(lignes[ouvrant]);
        return [
            { ligne, indentation },
            { ligne: ligne + 1, indentation },
        ];
    }

    // Cas 2 : `faire` juste apres un `jusqua (c)` aligne sur un `repeter` dont
    // le corps est au-dessus : c'etait en fait une boucle pre-testee DANS le
    // corps. On annule la desindentation du cas 1.
    if (FAIRE.test(texte)) {
        const iJusqua = precedenteNonVide(lignes, ligne);
        if (iJusqua === -1 || !JUSQUA.test(lignes[iJusqua])) return [];
        const iCorps = precedenteNonVide(lignes, iJusqua);
        if (iCorps === -1) return [];
        const wJusqua = largeurLigne(lignes[iJusqua], tabSize);
        if (largeurLigne(lignes[iCorps], tabSize) <= wJusqua) return [];
        const ouvrant = englobante(lignes, iCorps, tabSize);
        if (ouvrant === -1 || !REPETER.test(lignes[ouvrant])) return [];
        if (largeurLigne(lignes[ouvrant], tabSize) !== wJusqua) return [];
        const corps = indentationDe(lignes[iCorps]);
        const unite = insertSpaces ? ' '.repeat(tabSize) : '\t';
        return [
            { ligne: iJusqua, indentation: corps },
            { ligne, indentation: corps },
            { ligne: ligne + 1, indentation: corps + unite },
        ];
    }

    return [];
}

module.exports = { indentationsApresEntree };
