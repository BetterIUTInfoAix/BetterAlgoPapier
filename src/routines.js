'use strict';

// Analyse des fonctions et procedures d'un fichier .algo : declarations,
// appels sans arguments, appel en cours de saisie.
//
// Module pur (sans dependance a l'API VS Code) pour etre teste avec Node.
// Les positions sont des offsets dans le texte du document.

// Identifiant : lettres (accents compris), chiffres, souligne.
const IDENT = '[\\p{L}_][\\p{L}\\p{N}_]*';

// Remplace le contenu des commentaires et des chaines par des espaces (les
// retours a la ligne sont gardes) : les offsets restent valides et on ne
// reagit pas a `// mafonction()` ou a "mafonction()".
function neutraliser(texte) {
    const blanc = (s) => s.replace(/[^\n]/g, ' ');
    return texte.replace(/\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?/g, blanc);
}

// Decoupe "a : in entier, b : out string" en parametres.
function lireParametres(brut) {
    return brut
        .split(',')
        .map((p) => p.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .map((texte) => {
            const m = texte.match(new RegExp(`^(${IDENT})\\s*:\\s*(?:(in_out|in|out)\\s+)?(.*)$`, 'u'));
            return m ? { texte, nom: m[1], marqueur: m[2] || null, type: m[3] || null } : { texte, nom: null, marqueur: null, type: null };
        });
}

/**
 * Declarations `fonction nom (...) renvoie type` et `procedure nom (...)`.
 * @returns {Map<string, {genre: 'fonction'|'procedure', nom: string, parametres: object[], renvoie: string|null, offsetNom: number}>}
 */
function declarations(texte) {
    const propre = neutraliser(texte);
    const motif = new RegExp(`^[ \\t]*(fonction|procedure)[ \\t]+(${IDENT})[ \\t]*\\(([^)]*)\\)(?:[ \\t]*renvoie[ \\t]+([^\\n]*?))?[ \\t]*$`, 'gmu');
    const resultat = new Map();
    for (const m of propre.matchAll(motif)) {
        const [entier, genre, nom, params, renvoie] = m;
        if (resultat.has(nom)) continue; // la premiere declaration fait foi
        resultat.set(nom, {
            genre,
            nom,
            parametres: lireParametres(params),
            renvoie: renvoie ? renvoie.trim() : null,
            offsetNom: m.index + entier.indexOf(nom, genre.length),
        });
    }
    return resultat;
}

// Signature lisible : "fonction f (a : in entier) renvoie entier".
function signature(decl) {
    const params = decl.parametres.map((p) => p.texte).join(', ');
    return `${decl.genre} ${decl.nom} (${params})${decl.renvoie ? ` renvoie ${decl.renvoie}` : ''}`;
}

// Message de l'issue #2 : "Fonction `f` attend : `a : in entier`".
function messageArgumentsAttendus(decl) {
    const genre = decl.genre === 'fonction' ? 'Fonction' : 'Procédure';
    return `${genre} \`${decl.nom}\` attend : \`${decl.parametres.map((p) => p.texte).join(', ')}\``;
}

/**
 * Appels `nom()` sans argument d'une fonction ou procedure declaree avec des
 * parametres. L'en-tete de declaration lui-meme n'est pas un appel.
 * @returns {{decl: object, debut: number, fin: number}[]} debut/fin couvrent le nom
 */
function appelsSansArguments(texte, decls = declarations(texte)) {
    const propre = neutraliser(texte);
    const resultat = [];
    for (const m of propre.matchAll(new RegExp(`(?<![\\p{L}\\p{N}_])(${IDENT})[ \\t]*\\([ \\t]*\\)`, 'gu'))) {
        const decl = decls.get(m[1]);
        if (!decl || decl.parametres.length === 0 || m.index === decl.offsetNom) continue;
        resultat.push({ decl, debut: m.index, fin: m.index + m[1].length });
    }
    return resultat;
}

/**
 * Nom de fonction/procedure declaree sous l'offset (pour le survol).
 * @returns {{decl: object, debut: number, fin: number} | null}
 */
function routineA(texte, offset, decls = declarations(texte)) {
    const propre = neutraliser(texte);
    const motif = new RegExp(`(?<![\\p{L}\\p{N}_])${IDENT}`, 'gu');
    for (const m of propre.matchAll(motif)) {
        if (m.index > offset) break;
        if (offset <= m.index + m[0].length && decls.has(m[0])) {
            return { decl: decls.get(m[0]), debut: m.index, fin: m.index + m[0].length };
        }
    }
    return null;
}

/**
 * Appel en cours de saisie autour de l'offset (pour l'aide aux parametres) :
 * cherche la parenthese ouvrante non fermee la plus proche et le nom avant.
 * @returns {{decl: object, parametreActif: number} | null}
 */
function appelEnCours(texte, offset, decls = declarations(texte)) {
    const propre = neutraliser(texte).slice(0, offset);
    let profondeur = 0;
    let virgules = 0;
    for (let i = propre.length - 1; i >= 0; i--) {
        const c = propre[i];
        if (c === ')') profondeur++;
        else if (c === '(' && profondeur > 0) profondeur--;
        else if (c === ',' && profondeur === 0) virgules++;
        else if (c === ';' && profondeur === 0) return null;
        else if (c === '(') {
            const avant = propre.slice(0, i).match(new RegExp(`(${IDENT})[ \\t]*$`, 'u'));
            const decl = avant && decls.get(avant[1]);
            // L'en-tete de declaration n'est pas un appel.
            if (!decl || avant.index === decl.offsetNom) return null;
            return { decl, parametreActif: virgules };
        }
    }
    return null;
}

module.exports = {
    neutraliser,
    declarations,
    signature,
    messageArgumentsAttendus,
    appelsSansArguments,
    routineA,
    appelEnCours,
};
