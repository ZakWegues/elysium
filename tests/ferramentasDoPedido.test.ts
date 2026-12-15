import { describe, expect, it } from "vitest";
import { nomesDoPedido } from "../src/services/ferramentasDoPedido";
describe("Ely enxuta (15/12)", () => {
  const xbox = "Ó, é o seguinte, preciso baixar God's Tricks pro Xbox 360, o tema Series 360. Comprar um pendrive de 64GB e um cabo HDMI. Bota tudo na minha aba hoje, como lista de tarefas.";
  it("pedido de plano não leva a lista de tarefas nem o resumo do dia", () => {
    const n = nomesDoPedido(xbox);
    expect(n.has("criar_plano")).toBe(true);
    for (const fora of ["adicionar_na_lista", "ver_tarefas", "marcar_item", "agenda", "resumo_do_dia", "revisao_da_semana"]) expect(n.has(fora)).toBe(false);
  });
  it("lista de compras de verdade continua levando a lista", () => {
    expect(nomesDoPedido("põe leite na lista de compras").has("adicionar_na_lista")).toBe(true);
  });
  it("volume não leva clima, hora nem estado do PC", () => {
    const n = nomesDoPedido("põe o volume em 40");
    expect(n.has("volume")).toBe(true);
    for (const fora of ["clima", "hora_em", "estado_do_pc", "ler_site"]) expect(n.has(fora)).toBe(false);
  });
  it("clima, hora, site e programas entram pelo assunto", () => {
    expect(nomesDoPedido("vai chover amanhã?").has("clima")).toBe(true);
    expect(nomesDoPedido("que horas são em Tóquio").has("hora_em")).toBe(true);
    expect(nomesDoPedido("segundo o site da Steam, quanto custa").has("ler_site")).toBe(true);
    expect(nomesDoPedido("o Chrome está aberto?").has("programas_abertos")).toBe(true);
    expect(nomesDoPedido("como tá o meu PC").has("estado_do_pc")).toBe(true);
  });
});
