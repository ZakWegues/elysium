import { describe, expect, it } from "vitest";
import { cleanTextForSpeech } from "../src/services/tts";

/**
 * 25/12: a tabela de pronúncia. À esquerda o que a Ely escreve, à direita o que a voz recebe. Errou
 * uma leitura? Ponha o caso aqui antes de mexer no `falaParaOuvido.ts`.
 */
const TABELA: Record<string, [string, string][]> = {
  siglas: [
    ["A prova da ETEC é domingo.", "A prova da Etec é domingo."],
    ["O ENEM cai em novembro.", "O Enem cai em novembro."],
    ["O PC tem 16 GB de RAM.", "O PC tem 16 gigabytes de Ram."],
    ["A IA respondeu.", "A i-á respondeu."],
    ["As IAs erram, mas ele ia gostar.", "As i-ás erram, mas ele ia gostar."],
    ["O SSD tem 1 TB.", "O SSD tem 1 terabyte."],
    ["R&B e Tom & Jerry.", "R e B e Tom e Jerry."],
  ],
  horas: [
    ["A aula começa às 14h30.", "A aula começa às 14 e 30."],
    ["Acordo às 7h.", "Acordo às 7 horas."],
    ["Chego às 1h30 ou às 2h15.", "Chego às uma e 30 ou às duas e 15."],
    ["O filme tem 2h15.", "O filme tem 2 horas e 15."],
    ["Aberto das 8h às 12h.", "Aberto das 8 horas ao meio-dia."],
    ["Fecha às 0h.", "Fecha à meia-noite."],
    ["Durou 1h20min.", "Durou 1 hora e 20 minutos."],
    ["São 21:45.", "São vinte e uma e 45."],
  ],
  datas: [
    ["Prova em 15/10.", "Prova em 15 de outubro."],
    ["Começa em 01/12/2026.", "Começa em primeiro de dezembro de 2026."],
    ["Nasceu em 25/12/26.", "Nasceu em 25 de dezembro de 2026."],
    ["Salvo em 2026-12-25.", "Salvo em 25 de dezembro de 2026."],
    ["Você acertou 8/10 questões.", "Você acertou 8 de 10 questões."],
    ["Funciona 24/7.", "Funciona 24 por 7."],
  ],
  dinheiro: [
    ["Custa R$ 1.299,90.", "Custa 1299 reais e 90 centavos."],
    ["Sai por R$ 0,99.", "Sai por 99 centavos."],
    ["O prêmio é R$ 2,5 milhões.", "O prêmio é 2,5 milhões de reais."],
    ["Ganha R$ 5 mil.", "Ganha 5 mil reais."],
    ["Custa US$ 20 ou € 15.", "Custa 20 dólares ou 15 euros."],
    ["São R$ 49,90/mês.", "São 49 reais e 90 centavos por mês."],
    ["Em 12x de R$ 100.", "Em 12 vezes de 100 reais."],
  ],
  porcentagem: [
    ["Bateria em 45%.", "Bateria em 45 por cento."],
    ["Subiu 12,5%.", "Subiu 12,5 por cento."],
    ["Chance de 10-15%.", "Chance de 10 a 15 por cento."],
  ],
  unidades: [
    ["Pesa 1 kg e mede 1,75 m.", "Pesa 1 quilo e mede 1,75 metros."],
    ["Vai a 120 km/h.", "Vai a 120 quilômetros por hora."],
    ["Faz -5 °C, máxima de 28°.", "Faz menos 5 graus, máxima de 28 graus."],
    ["Beba 2L, ou 500 ml por vez.", "Beba 2 litros, ou 500 mililitros por vez."],
    ["Uma casa de 50 m².", "Uma casa de 50 metros quadrados."],
    ["Internet de 300 Mbps.", "Internet de 300 megabits por segundo."],
    ["Descanse 90 s entre as séries.", "Descanse 90 segundos entre as séries."],
    ["Leva ~10 min.", "Leva cerca de 10 minutos."],
  ],
  "inglês no meio": [
    ["Abri o Google Chrome e o Steam.", "Abri o Google Chrome e o Steam."],
    ["O feedback do gameplay foi bom.", "O feedback do gameplay foi bom."],
    ["Conectei no Wi-Fi do iPhone.", "Conectei no Wi-Fi do iPhone."],
  ],
  links: [
    ["Veja em https://etec.sp.gov.br/edital?x=1. Depois me conta.", "Veja no link. Depois me conta."],
    ["Está no [site da prova](https://etec.sp.gov.br).", "Está no site da prova."],
    ["Abra www.google.com/maps agora.", "Abra o link agora."],
  ],
  listas: [
    ["Comprar:\n- leite\n- ovos\n- pão", "Comprar: leite, ovos, pão"],
    ["1. Abra o app.\n2. Toque em Jogos.", "Abra o app. Toque em Jogos."],
  ],
  markdown: [
    ["# Resumo\nTudo **certo** e _calmo_.", "Resumo. Tudo certo e calmo."],
    ["Aperte `Ctrl+C` no __terminal__.", "Aperte Ctrl mais C no terminal."],
    ["| Dia | Hora |\n|---|---|\n| Seg | 7h |", "Dia, Hora, Seg, 7 horas"],
  ],
  emojis: [
    ["Boa 🎉! Feito ✅", "Boa! Feito"],
    ["Nota ⭐⭐⭐ para você ❤️.", "Nota para você."],
  ],
  "números grandes": [
    ["São 1.234.567 pessoas.", "São 1234567 pessoas."],
    ["Tem 10k seguidores.", "Tem 10 mil seguidores."],
    ["Saiu a versão 2.116.0.", "Saiu a versão 2.116.0."],
  ],
  ordinais: [
    ["Ficou em 1º lugar na 3ª fase.", "Ficou em primeiro lugar na terceira fase."],
    ["É o 2° dia, sala nº 5.", "É o segundo dia, sala número 5."],
  ],
  telefone: [
    ["Ligue (11) 98765-4321.", "Ligue 1 1, 9 8 7 6 5, 4 3 2 1."],
    ["O CEP é 01310-100.", "O CEP é 0 1 3 1 0, 1 0 0."],
  ],
  placar: [
    ["O Flamengo ganhou de 2x1.", "O Flamengo ganhou de 2 a 1."],
    ["Terminou Brasil 1 x 7 Alemanha.", "Terminou Brasil 1 a 7 Alemanha."],
    ["Hoje tem Santos x Palmeiras.", "Hoje tem Santos contra Palmeiras."],
    ["Supino 4x6 e rosca 3x8-12.", "Supino 4 séries de 6 e rosca 3 séries de 8 a 12."],
    ["A tela é 1920x1080.", "A tela é 1920 por 1080."],
  ],
};

const casos = Object.entries(TABELA).flatMap(([grupo, lista]) => lista.map(([escrito, falado]) => ({ grupo, escrito, falado })));

describe("pronúncia (25/12)", () => {
  it.each(casos)("$grupo: $escrito", ({ escrito, falado }) => {
    expect(cleanTextForSpeech(escrito, false)).toBe(falado);
  });

  it("limpar o que já está limpo não muda nada (a retomada no meio da fala limpa de novo)", () => {
    for (const { falado } of casos) expect(cleanTextForSpeech(falado, false)).toBe(falado);
  });
});
