import { describe, expect, it } from "vitest";
import { alegaAcao, emFrases, ePromessa, falhou, filtroDePromessas, semPromessaVazia } from "../src/services/promessa";

describe("promessa sem prova", () => {
  it("acha quem diz que fez ou que vai fazer", () => {
    for (const t of [
      "Pronto, abri o Spotify.", "Já abro o Chrome.", "Vou te lembrar às 15h.", "Diminuí o volume.", "Lembrete criado para amanhã.",
      "Abrindo o Discord agora.", "Beleza, mandando pro seu celular.", "Vou criar um lembrete pra você.", "Te aviso amanhã cedo.",
      "Já marquei na sua agenda!", "Vou pesquisar e te conto.", "Volume ajustado.", "Anotei na lista.", "Prontinho, tudo fechado.",
    ]) expect(ePromessa(t), t).toBe(true);
  });

  it("não confunde com conversa, oferta, negação, texto citado e conteúdo entregue ali", () => {
    for (const t of [
      "Eu não abri nada ainda.", "Quer que eu abra o Chrome?", "Posso abrir, se quiser.", "Me diz o nome que eu já abro.",
      "Abri um sorriso com essa.", "Você mandou bem!", "Vou te explicar com calma.", "Vou montar um plano simples:", "O mercado está aberto até as 22h.",
      "Ele disse \"abri a porta\" e saiu.", "Vou abrir o jogo com você.", "Poxa, que dia puxado.", "O Palmeiras foi criado em 1914.",
      "Assim que você disser eu já toco.", "Fechado, combinado então!", "Eu tocaria a segunda.", "A loja já fechou.",
    ]) expect(ePromessa(t), t).toBe(false);
  });

  it("dica numerada não é promessa: a lista sai inteira", () => {
    const lista = "O que eu faria:\n\n1. **Limite de volume ativado**. Desative se estiver.\n2. Som abafado? Limpe a grade.\n- Modo foco com volume ajustado: confira.";
    expect(semPromessaVazia(lista, "meu celular está com o som baixo")).toBe(lista);
    let visto = ""; const f = filtroDePromessas((t) => { visto += t; }, "meu celular está com o som baixo");
    for (const p of lista.match(/.{1,7}/gs)!) f.empurrar(p);
    f.fim(lista); expect(visto).toBe(lista);
    expect(semPromessaVazia("1. Abri o Spotify.\n2. Criei o lembrete.", "abre o spotify")).not.toContain("Abri");
  });

  it("a conversa sem ferramenta perde a promessa e diz a verdade", () => {
    expect(semPromessaVazia("Boa escolha! Abri o Spotify pra você.", "abre o spotify")).toBe("Boa escolha! Mas isso eu não cheguei a fazer de verdade. Me pede de novo, dizendo só a ação.");
    expect(semPromessaVazia("Pronto, abri o Spotify.", "abre o spotify")).toMatch(/^Isso eu não cheguei a fazer/);
  });

  it("com a prova de que a ferramenta rodou, a resposta fica inteira", () => {
    expect(semPromessaVazia("Criei o lembrete, te aviso amanhã às 8h.", "me lembra do pão", true)).toBe("Criei o lembrete, te aviso amanhã às 8h.");
  });

  it("pergunta do que ela fez antes, e texto que ele pediu, ficam como estão", () => {
    expect(semPromessaVazia("Criei sim, para as 15h.", "você criou o lembrete?")).toBe("Criei sim, para as 15h.");
    const carta = "Oi, chefe. Enviei o relatório ontem.";
    expect(semPromessaVazia(carta, "escreve uma mensagem pro meu chefe")).toBe(carta);
  });

  it("código e resposta comum saem idênticos", () => {
    const t = "Olha:\n```js\n// Abri o arquivo.\nabrir();\n```\n\n- um\n- dois 3.5\n\nÉ isso.";
    expect(emFrases(t).join("")).toBe(t);
    expect(semPromessaVazia(t, "como abro um arquivo?")).toBe(t);
  });

  it("no streaming a promessa nunca aparece, e o texto comum sai na hora", () => {
    const pedacos = (t: string) => t.match(/.{1,4}/gs)!;
    const roda = (t: string, pedido: string) => {
      const saiu: string[] = [];
      const f = filtroDePromessas((x) => saiu.push(x), pedido);
      pedacos(t).forEach((x) => f.empurrar(x));
      const antes = saiu.join("");
      f.fim(semPromessaVazia(t, pedido));
      return { antes, tudo: saiu.join(""), vezes: saiu.length };
    };
    const ruim = roda("Boa pedida. Pronto, abri o Spotify. Aproveita!", "abre o spotify");
    expect(ruim.antes.trim()).toBe("Boa pedida.");
    expect(ruim.tudo).toBe(semPromessaVazia("Boa pedida. Pronto, abri o Spotify. Aproveita!", "abre o spotify"));
    const bom = "Poxa, prova difícil derruba qualquer um. Já passei perto disso, e amanhã é outro dia.";
    const r = roda(bom, "fui mal na prova");
    expect(r.tudo).toBe(bom);
    expect(r.vezes).toBeGreaterThan(6);
  });

  it("alegaAcao pega o que o \\b com acento deixava passar", () => {
    expect(alegaAcao("Eu diminuí o brilho.")).toBe(true);
    expect(alegaAcao("Os programas foram fechados.")).toBe(true);
    expect(alegaAcao("Está nublado em Recife.")).toBe(false);
  });

  it("falhou: a fala da ferramenta que não deu certo", () => {
    for (const t of ["Não encontrei nenhuma janela aberta do Word.", "Não consegui (volume): x", "Nada tocando agora.", "chrome não está aberto — nada para fechar.", "Esse horário já passou. Pode repetir dizendo quando?", "Preset \"x\" não encontrado."]) expect(falhou(t), t).toBe(true);
    for (const t of ["chrome fechado.", "Volume em 40%.", "Pausado.", "Combinado, te aviso amanhã às 8h: não esquecer o pão."]) expect(falhou(t), t).toBe(false);
  });
});
