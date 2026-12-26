import { beforeEach, describe, expect, it } from "vitest";
import { assuntoUnico, encaixar, passarALimpo } from "../src/services/memoriaEncaixe";
import { addFact, editFact, listFacts, substituirFatos, sugerirFato } from "../src/services/memoryStore";
import { remember } from "../src/actions/memoryActions";
import { desfazerUltima } from "../src/services/desfazer";

const f = (text: string, createdAt = 1) => ({ id: `${text}-${createdAt}`, text, createdAt });
const tipo = (velho: string, novo: string) => encaixar([f(velho)], novo).tipo;

describe("memória: repetida não entra, contradição fica com a mais nova", () => {
  beforeEach(() => substituirFatos([]));

  it("o mesmo fato dito de outro jeito é um só", () => {
    expect(tipo("O usuário gosta de café", "eu gosto de café")).toBe("repetido");
    expect(tipo("Meu gato se chama Mingau", "O usuário tem um gato chamado Mingau.")).toBe("repetido");
    expect(tipo("gosta muito de café", "gosta de café")).toBe("repetido");
    expect(tipo("gosta de café", "gosta de café sem açúcar")).toBe("novo");
    expect(tipo("tem um gato chamado Mingau", "tem um gato chamado Mingau que é laranja")).toBe("troca");
  });

  it("o que só tem um valor troca pelo mais novo", () => {
    for (const [velho, novo] of [
      ["O usuário mora em Recife", "eu moro em Olinda"], ["mora em Recife", "se mudou para Natal"], ["trabalha na Padaria Sol", "trabalha no Mercado Lua"],
      ["tem 17 anos", "tenho 18 anos"], ["a cor favorita é azul", "minha cor favorita é verde"], ["torce para o Santos", "torce pelo Bahia"],
      ["gosta de coentro", "não gosta de coentro"], ["odeia jiló", "gosto muito de jiló"], ["Meu nome é Lia", "me chamo Lua"],
    ]) expect(tipo(velho, novo), `${velho} / ${novo}`).toBe("troca");
  });

  it("na dúvida ficam os dois", () => {
    for (const [a, b] of [
      ["tem um gato chamado Mingau", "tem um gato chamado Tom"], ["mora em Recife", "mora com a mãe"], ["mora em Recife", "o irmão mora em Natal"],
      ["trabalha na Padaria Sol", "trabalha no sábado"], ["gosta de rock", "gosta de samba"], ["prefere chá", "a Ana prefere chá"],
      ["mora em Santos", "mora em apartamento"], ["tem dois monitores", "tem 18 anos"], ["a cor favorita é azul", "o filme favorito é Matrix"],
      ["gosta de café", "a mãe gosta de café"], ["estuda inglês", "estuda à noite"],
    ]) expect(tipo(a, b), `${a} / ${b}`).toBe("novo");
    expect(assuntoUnico("O usuário tem um carro prata")).toBeNull();
  });

  it("guardar troca no lugar, conta o que mudou e volta atrás", () => {
    addFact("O usuário mora em Recife"); addFact("O usuário gosta de rock");
    expect(remember("O usuário mora em Olinda")).toBe("Atualizei: O usuário mora em Olinda. Antes eu tinha: O usuário mora em Recife.");
    expect(listFacts().map((x) => x.text)).toEqual(["O usuário mora em Olinda", "O usuário gosta de rock"]);
    desfazerUltima();
    expect(listFacts().map((x) => x.text)).toEqual(["O usuário mora em Recife", "O usuário gosta de rock"]);
  });

  it("a mudança aprendida na conversa é sugerida, e corrigir para o que já existe deixa um só", () => {
    addFact("O usuário mora em Recife");
    expect(sugerirFato("O usuário mora em Olinda")).not.toBeNull();
    expect(sugerirFato("O usuário mora em Recife")).toBeNull();
    const outro = addFact("O usuário torce para o Bahia").fact;
    editFact(outro.id, "eu moro em Recife");
    expect(listFacts().map((x) => x.text)).toEqual(["eu moro em Recife"]);
  });

  it("a lista de antes é passada a limpo pela data, não pela ordem", () => {
    const l = passarALimpo([f("mora em Olinda", 9), f("mora em Recife", 2), f("gosta de rock", 3), f("gosto de rock", 5)]);
    expect(l.map((x) => x.text)).toEqual(["mora em Olinda", "gosta de rock"]);
  });
});

describe("a arrumação da noite sem modelo", () => {
  it("junta o repetido mesmo com o modelo fora, e desfazer não duplica o que mudou depois", async () => {
    const { arrumarMemoria, desfazerArrumacao } = await import("../src/services/memoriaArrumada");
    const antes = [f("mora em Recife", 1), f("mora em Olinda", 2), f("gosta de rock", 3)];
    substituirFatos(antes);
    expect(await arrumarMemoria(substituirFatos)).toBe(1);
    expect(listFacts().map((x) => x.text)).toEqual(["mora em Olinda", "gosta de rock"]);
    await new Promise((r) => setTimeout(r, 5));
    addFact("mora em Natal");
    desfazerArrumacao(substituirFatos);
    expect(listFacts().map((x) => x.text).sort()).toEqual(["gosta de rock", "mora em Natal", "mora em Olinda"]);
    expect(new Set(listFacts().map((x) => x.id)).size).toBe(3);
  });
});
