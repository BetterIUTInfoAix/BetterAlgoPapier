/* tslint:disable */
/* eslint-disable */

/**
 * Analyse un source `.algo` et renvoie **toutes** ses erreurs en JSON
 * (pour un éditeur : extension VS Code, playground).
 *
 * Tableau, vide si le programme est valide, trié par position :
 * `[{"code":"E101","phase":"syntaxe","line":3,"column":5,"length":2,
 *    "message":"…","hint":"…"|null}, …]`
 *
 * `line` / `column` commencent à 1, `length` est en caractères. Voir
 * `betteralgo::analyse::analyser` pour ce qui est signalé.
 */
export function check_algo(source: string): string;

/**
 * Compile du source `.algo` et renvoie le résultat en JSON.
 *
 * Succès : `{"ok":true,"python":"..."}`
 * Échec : `{"ok":false,"code":"E101","phase":"syntaxe","line":3,"column":5,
 *           "message":"…","hint":"…"|null,"rendered":"…"}`
 *
 * `rendered` contient le message complet avec l'extrait de code et le
 * curseur `^^^`, prêt à afficher dans un `<pre>`.
 */
export function compile_algo(source: string): string;

/**
 * Exécute un source `.algo` et renvoie le résultat en JSON.
 *
 * `inputs_json` est un tableau JSON de chaînes (une par `saisir`) :
 * `["bonjour","14"]`. `seed` amorce le tirage de `rand` (ex : `Date.now()`).
 *
 * Succès : `{"ok":true,"output":"..."}`
 * Échec de compilation : même format que [`compile_algo`].
 * Échec d'exécution : `{"ok":false,"code":"E301","phase":"exécution",
 *   "line":null,"column":null,"message":"…","hint":null,"rendered":"…"}`
 */
export function run_algo(source: string, inputs_json: string, seed: number): string;
