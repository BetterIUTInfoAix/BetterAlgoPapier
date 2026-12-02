'use strict';

// Tests de l'indentation a la frappe de repeter ... jusqua (src/indentation.js).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { indentationsApresEntree } = require('../src/indentation');

const ESPACES = { tabSize: 4, insertSpaces: true };
const TABS = { tabSize: 4, insertSpaces: false };

// Simule Entree a la fin de la derniere ligne : la nouvelle ligne recoit
// l'indentation de la ligne terminee (comportement par defaut de VS Code).
function entree(lignes, options = ESPACES) {
    const derniere = lignes[lignes.length - 1];
    const texte = [...lignes, derniere.match(/^\s*/)[0]];
    return indentationsApresEntree(texte, lignes.length - 1, options);
}

test('jusqua apres le corps d\'un repeter : remonte au niveau du repeter', () => {
    const edits = entree(['debut', '    repeter', '        x <- x + 1;', '        jusqua (x > 3)']);
    assert.deepEqual(edits, [
        { ligne: 3, indentation: '    ' },
        { ligne: 4, indentation: '    ' },
    ]);
});

test('jusqua avec point-virgule ou commentaire final', () => {
    for (const fin of ['jusqua (x > 3);', 'jusqua (x > 3) // fin de boucle']) {
        const edits = entree(['repeter', '    x <- 1;', '    ' + fin]);
        assert.deepEqual(edits[0], { ligne: 2, indentation: '' }, fin);
    }
});

test('corps avec bloc imbrique', () => {
    const edits = entree(['repeter', '    si (x)', '        y <- 1;', '    fsi', '    jusqua (x)']);
    assert.deepEqual(edits[0], { ligne: 4, indentation: '' });
});

test('jusqua pre-teste hors repeter : rien ne change', () => {
    assert.deepEqual(entree(['debut', '    x <- 0;', '    jusqua (x > 3)']), []);
});

test('jusqua juste apres repeter (corps vide) : pre-teste, rien ne change', () => {
    assert.deepEqual(entree(['repeter', '    jusqua (x > 3)']), []);
});

test('jusqua deja au niveau du repeter : rien ne change', () => {
    assert.deepEqual(entree(['debut', '    repeter', '        x <- 1;', '    jusqua (x)']), []);
});

test('faire apres un jusqua remonte : c\'etait une boucle pre-testee dans le corps', () => {
    // L'utilisateur a tape jusqua dans le corps, le cas 1 l'a remonte,
    // puis il tape faire : on remet jusqua et faire dans le corps.
    const edits = entree(['repeter', '    x <- 1;', 'jusqua (x > 3)', 'faire']);
    assert.deepEqual(edits, [
        { ligne: 2, indentation: '    ' },
        { ligne: 3, indentation: '    ' },
        { ligne: 4, indentation: '        ' },
    ]);
});

test('faire apres un jusqua pre-teste ordinaire : rien ne change', () => {
    assert.deepEqual(entree(['debut', '    x <- 0;', '    jusqua (x > 3)', '    faire']), []);
});

test('indentation par tabulations', () => {
    assert.deepEqual(entree(['\trepeter', '\t\tx <- 1;', '\t\tjusqua (x)'], TABS)[0], { ligne: 2, indentation: '\t' });
    assert.deepEqual(entree(['repeter', '\tx <- 1;', 'jusqua (x)', 'faire'], TABS)[2], { ligne: 4, indentation: '\t\t' });
});

test('autres lignes : aucune modification', () => {
    for (const l of ['x <- 1;', 'repeter', 'si (x)', '']) {
        assert.deepEqual(entree(['debut', '    ' + l]), [], l);
    }
});

test('repeter ... tant_que (c) : tant_que remonte au niveau du repeter', () => {
    const edits = entree(['repeter', '    saisir (code);', '    tant_que (code ne_vaut_pas 1234)']);
    assert.deepEqual(edits, [
        { ligne: 2, indentation: '' },
        { ligne: 3, indentation: '' },
    ]);
    // `tant_que (c) faire` sur une ligne : boucle pre-testee, rien ne change.
    assert.deepEqual(entree(['repeter', '    x <- 1;', '    tant_que (x < 3) faire']), []);
    // `tant_que (c)` puis `faire` : on annule comme pour jusqua.
    assert.deepEqual(entree(['repeter', '    x <- 1;', 'tant_que (x < 3)', 'faire'])[0], { ligne: 2, indentation: '    ' });
});

test('choix_sur : chaque cas au niveau choix_sur + 1, corps a + 2', () => {
    // Premier cas, tape juste apres choix_sur (deja au bon niveau).
    assert.deepEqual(entree(['choix_sur (jour)', '    cas 1 :']), [
        { ligne: 1, indentation: '    ' },
        { ligne: 2, indentation: '        ' },
    ]);
    // Cas suivant, tape au niveau du corps du cas precedent : ressort d'un niveau.
    assert.deepEqual(entree(['    choix_sur (jour)', '        cas 1 :', '            afficher ("Lundi");', '            autre :'])[0], {
        ligne: 3,
        indentation: '        ',
    });
});

test('fchoix revient au niveau de son choix_sur, meme imbrique', () => {
    const lignes = ['choix_sur (a)', '    cas 1 :', '        choix_sur (b)', '            cas 2 :', '                x <- 1;', '        fchoix', '    autre :', '        y <- 2;', '    fchoix'];
    assert.deepEqual(entree(lignes.slice(0, 6))[0], { ligne: 5, indentation: '        ' }, 'fchoix interne');
    assert.deepEqual(entree(lignes)[0], { ligne: 8, indentation: '' }, 'fchoix externe');
    assert.deepEqual(entree(['    fchoix']), [], 'fchoix sans choix_sur');
});
