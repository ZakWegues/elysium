import { describe, expect, it } from "vitest";
import { resumoParaEly, type RetratoJogos } from "../src/services/biblioteca/estado";

const H = 3_600_000, AGORA = Date.now();
const j = (nome: string, semana: number, x = {}) => ({ id: nome, nome, loja: "steam", bytes: null, ultimaVez: AGORA - H, total: semana, semana, maior: semana, favorito: false, escondido: false, aberto: false, ...x });
const vazio = { jogando: null, destaque: null, jogos: [], achados: [], desejos: [], contaDesde: null, ofertas: { gratis: [], emBreve: [], promocoes: [], em: null, velha: false } } as unknown as RetratoJogos;
describe("o que a Ely sabe dos jogos", () => {
  it("soma a semana, diz o que está aberto e esconde o escondido", () => {
    const t = resumoParaEly({ ...vazio, contaDesde: AGORA - 9 * 24 * H, jogando: { id: "A", nome: "A", desde: AGORA - H, ms: 1.5 * H }, jogos: [j("A", 2 * H), j("B", 30 * 60_000), j("Segredo", 5 * H, { escondido: true })] } as unknown as RetratoJogos);
    expect(t).toContain("Jogando agora: A, há 1 h 30 min."); expect(t).toContain("2 h 30 min no total (A 2 h, B 30 min)"); expect(t).not.toContain("Segredo");
  });
  it("sem nada, diz que não há, em vez de inventar", () => {
    const t = resumoParaEly(vazio);
    expect(t).toContain("Nenhum jogo aberto agora."); expect(t).toContain("Nenhum jogo encontrado"); expect(t).toContain("Nenhum jogo de graça conhecido");
  });
});
