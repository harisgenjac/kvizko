import type { Question } from "../types";
import { makeCompact } from "../makeQuestions";

// Dodatna pitanja za EJS, jQuery i Bootstrap (nastavak numeracije iz other.ts)
const { M } = makeCompact("other");

const questions: Question[] = [
  M(37, "17.1", "U kojem folderu Express po defaultu traži EJS šablone?", ["`templates/`", "`views/`", "`public/`", "`src/`"], 1,
    "Može se promijeniti s `app.set(\"views\", ...)`." ),
  M(38, "17.1", "Kako se u EJS-u piše komentar koji se ne šalje browseru?", ["`<!-- -->`", "`<%# komentar %>`", "`// komentar`", "`{{! }}`"], 1,
    "HTML komentar bi se vidio u izvornom kodu stranice." ),
  M(39, "17.1", "Kako proslijediti podatke u partial?", ["Ne može", "`<%- include(\"partials/header\", { title }) %>`", "Globalnom varijablom samo", "Preko URL-a"], 1,
    "Drugi argument je objekat s podacima." ),
  M(40, "17.2", "Šta radi `$(\"#list\").empty()`?", ["Briše element", "Ukloni sav sadržaj unutar elementa, element ostaje", "Provjerava da je prazan", "Sakrije element"], 1,
    "`.remove()` briše i sam element." ),
  M(41, "17.2", "Šta radi `$(\".card\").toggleClass(\"active\")`?", ["Uvijek dodaje", "Dodaje klasu ako je nema, uklanja ako je ima", "Briše karticu", "Mijenja tekst"], 1,
    "Moderni ekvivalent: `classList.toggle`." ),
  M(42, "17.2", "Kako se u jQueryju čita atribut `data-id=\"5\"`?", ["`$(el).id`", "`$(el).data(\"id\")` ili `.attr(\"data-id\")`", "`$(el).value`", "`$(el).dataset`"], 1,
    "Moderni JS: `el.dataset.id`." ),
  M(43, "17.3", "Koja klasa pravi tabelu s Bootstrap stilom i redovima u dvije nijanse?", ["`table-zebra`", "`table table-striped`", "`grid-table`", "`table-dark` uvijek"], 1,
    "`table-hover` dodaje efekat pod mišem." ),
  M(44, "17.3", "Šta radi klasa `d-none d-md-block`?", ["Uvijek sakriveno", "Sakriveno na mobitelu, vidljivo od md naviše", "Vidljivo samo na mobitelu", "Greška"], 1,
    "Isti princip kao u Tailwindu (hidden md:block)." ),
  M(45, "17.3", "Šta je `navbar-expand-lg`?", ["Velika navigacija", "Navigacija je raširena od lg naviše, a na manjim ekranima sklopljena u meni (hamburger)", "Navigacija na dnu", "Sakriva navigaciju"], 1,
    "Sklapanje traži Bootstrap JS." ),
];

export default questions;
