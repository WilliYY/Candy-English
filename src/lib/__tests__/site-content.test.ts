import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeSitePageText } from "../site-content-text";

test("corrects exact legacy public and editor defaults", () => {
  assert.equal(normalizeSitePageText("Comecar conversa"), "Começar conversa");
  assert.equal(
    normalizeSitePageText("Fale ingles com aulas personalizadas e no seu estilo!"),
    "Fale inglês com aulas personalizadas e no seu estilo!",
  );
  assert.equal(
    normalizeSitePageText("Um metodo feito para transformar aula em continuidade."),
    "Um método feito para transformar aula em continuidade.",
  );
});

test("preserves custom content including unaccented text and whitespace", () => {
  for (const value of [
    "Meu curso de ingles com vocabulario proprio.",
    "Comecar conversa agora",
    " Comecar conversa ",
    "Começar conversa",
    "",
  ]) {
    assert.equal(normalizeSitePageText(value), value);
  }
});
