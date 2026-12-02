'use strict';

// Tests de l'analyse des fonctions et procedures (issue #2, src/routines.js).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const r = require('../src/routines');

const PROGRAMME = `// Declarations
fonction mafonction(tabInt : in tableau_de entier) renvoie entier
debut
    renvoie 0;
fin

procedure maprocedure (x : in entier, str : out string)
debut
fin

fonction sansParam () renvoie booleen
debut
    renvoie vrai;
fin

algorithme test
debut
    mafonction()
    maprocedure ( );
    x <- mafonction() + sansParam();
    afficher ("mafonction()"); // mafonction()
    /* maprocedure() */
    inconnue();
    mafonction(t);
fin
`;

const at = (texte, motif, decalage = 0) => texte.indexOf(motif) + decalage;

test('declarations : genre, nom, parametres, type de retour', () => {
    const d = r.declarations(PROGRAMME);
    assert.deepEqual([...d.keys()], ['mafonction', 'maprocedure', 'sansParam']);

    const f = d.get('mafonction');
    assert.equal(f.genre, 'fonction');
    assert.equal(f.renvoie, 'entier');
    assert.deepEqual(f.parametres, [{ texte: 'tabInt : in tableau_de entier', nom: 'tabInt', marqueur: 'in', type: 'tableau_de entier' }]);
    assert.equal(f.offsetNom, at(PROGRAMME, 'mafonction('));

    const p = d.get('maprocedure');
    assert.equal(p.genre, 'procedure');
    assert.equal(p.renvoie, null);
    assert.deepEqual(p.parametres.map((x) => [x.nom, x.marqueur, x.type]), [['x', 'in', 'entier'], ['str', 'out', 'string']]);

    assert.deepEqual(d.get('sansParam').parametres, []);
});

test('messages et signatures au format de l\'issue', () => {
    const d = r.declarations(PROGRAMME);
    assert.equal(r.messageArgumentsAttendus(d.get('mafonction')), 'Fonction `mafonction` attend : `tabInt : in tableau_de entier`');
    assert.equal(r.messageArgumentsAttendus(d.get('maprocedure')), 'Procédure `maprocedure` attend : `x : in entier, str : out string`');
    assert.equal(r.signature(d.get('mafonction')), 'fonction mafonction (tabInt : in tableau_de entier) renvoie entier');
    assert.equal(r.signature(d.get('maprocedure')), 'procedure maprocedure (x : in entier, str : out string)');
});

test('appels sans argument : seulement les vrais appels de routines a parametres', () => {
    const appels = r.appelsSansArguments(PROGRAMME);
    const trouves = appels.map((a) => [a.decl.nom, PROGRAMME.slice(a.debut, a.fin), a.debut]);
    const corps = PROGRAMME.indexOf('algorithme test');
    assert.deepEqual(trouves, [
        ['mafonction', 'mafonction', PROGRAMME.indexOf('mafonction()', corps)],
        ['maprocedure', 'maprocedure', PROGRAMME.indexOf('maprocedure ( )', corps)],
        ['mafonction', 'mafonction', PROGRAMME.indexOf('mafonction() +', corps)],
    ]);
    // Ignores : en-tetes de declaration, sansParam() (aucun parametre), chaine,
    // commentaires, routine inconnue, appel avec argument.
});

test('un nom qui en prolonge un autre n\'est pas un appel', () => {
    const texte = 'procedure f (a : in entier)\ndebut\nfin\nmaf(); f_bis(); f();';
    assert.deepEqual(r.appelsSansArguments(texte).map((a) => a.debut), [texte.lastIndexOf('f()')]);
});

test('identifiants accentues', () => {
    const texte = 'procedure réinitialiser (tab : in_out tableau_de entier)\ndebut\nfin\nréinitialiser();';
    const [appel] = r.appelsSansArguments(texte);
    assert.equal(appel.decl.parametres[0].marqueur, 'in_out');
    assert.equal(texte.slice(appel.debut, appel.fin), 'réinitialiser');
});

test('neutraliser garde les offsets et les retours a la ligne', () => {
    const texte = 'a // f()\n"f()" \'x\' /* f()\n f() */ b';
    const propre = r.neutraliser(texte);
    assert.equal(propre.length, texte.length);
    assert.equal(propre.split('\n').length, texte.split('\n').length);
    assert.ok(!propre.includes('f()'));
    assert.ok(propre.startsWith('a ') && propre.endsWith(' b'));
});

test('survol : nom de routine declaree sous le curseur', () => {
    const appel = PROGRAMME.indexOf('mafonction()', PROGRAMME.indexOf('algorithme'));
    for (const decalage of [0, 4, 10]) {
        const t = r.routineA(PROGRAMME, appel + decalage);
        assert.equal(t && t.decl.nom, 'mafonction', `decalage ${decalage}`);
    }
    assert.equal(r.routineA(PROGRAMME, at(PROGRAMME, 'inconnue', 2)), null);
    assert.equal(r.routineA(PROGRAMME, at(PROGRAMME, 'algorithme test', 2)), null);
    const dansCommentaire = PROGRAMME.indexOf('// mafonction()') + 4;
    assert.equal(r.routineA(PROGRAMME, dansCommentaire), null);
});

test('aide aux parametres : appel en cours et parametre actif', () => {
    const base = 'procedure p (a : in entier, b : in entier)\ndebut\nfin\n';
    assert.deepEqual(r.appelEnCours(base + 'p(', (base + 'p(').length)?.parametreActif, 0);
    assert.deepEqual(r.appelEnCours(base + 'p(1, ', (base + 'p(1, ').length)?.parametreActif, 1);
    assert.deepEqual(r.appelEnCours(base + 'p(taille (t), ', (base + 'p(taille (t), ').length)?.parametreActif, 1);
    assert.equal(r.appelEnCours(base + 'p(1, 2); x <- (', (base + 'p(1, 2); x <- (').length), null);
    assert.equal(r.appelEnCours(base + 'inconnue(', (base + 'inconnue(').length), null);
    // Dans l'en-tete de declaration : pas d'aide.
    assert.equal(r.appelEnCours(base, base.indexOf('a :')), null);
    // Une virgule dans une chaine ne compte pas.
    assert.equal(r.appelEnCours(base + 'p("a, b", ', (base + 'p("a, b", ').length)?.parametreActif, 1);
});
