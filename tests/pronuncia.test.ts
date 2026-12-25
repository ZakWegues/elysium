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
    ["Custa R$ 3,5 mi por ano.", "Custa 3,5 milhões de reais por ano."],
    ["A gasolina está R$ 6,19/L.", "A gasolina está 6 reais e 19 centavos por litro."],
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
    ["Ligue (00) 90000-0000.", "Ligue 0 0, 9 0 0 0 0, 0 0 0 0."],
    ["O CEP é 01310-100.", "O CEP é 0 1 3 1 0, 1 0 0."],
  ],
  placar: [
    ["O Flamengo ganhou de 2x1.", "O Flamengo ganhou de 2 a 1."],
    ["Terminou Brasil 1 x 7 Alemanha.", "Terminou Brasil 1 a 7 Alemanha."],
    ["Hoje tem Santos x Palmeiras.", "Hoje tem Santos contra Palmeiras."],
    ["Supino 4x6 e rosca 3x8-12.", "Supino 4 séries de 6 e rosca 3 séries de 8 a 12."],
    ["A tela é 1920x1080.", "A tela é 1920 por 1080."],
    ["Ganhei de 21x19.", "Ganhei de 21 a 19."],
    ["O Lakers venceu por 110x98.", "O Lakers venceu por 110 a 98."],
    ["O jogo roda em 1920x1080.", "O jogo roda em 1920 por 1080."],
  ],
  "x que não é jogo": [
    ["Leve uma foto 3x4.", "Leve uma foto 3 por 4."],
    ["Ele tem um carro 4x4.", "Ele tem um carro 4 por 4."],
    ["A escala 6x1 cansa.", "A escala 6 por 1 cansa."],
    ["2x3 = 6.", "2 vezes 3 igual a 6."],
    ["Quanto é 2x3?", "Quanto é 2 vezes 3?"],
    ["Faça 4x4 de corrida.", "Faça 4 séries de 4 de corrida."],
    ["Um cubo 3x3x3.", "Um cubo 3 por 3 por 3."],
  ],
  "números com ponto": [
    ["O CPF é 000.000.000-00.", "O CPF é 0 0 0, 0 0 0, 0 0 0, 0 0."],
    ["O CNPJ é 00.000.000/0000-00.", "O CNPJ é 0 0, 0 0 0, 0 0 0, 0 0 0 0, 0 0."],
    ["O IP é 192.168.100.200.", "O IP é 192.168.100.200."],
    ["São 1.234.567.890 de contas.", "São 1234567890 de contas."],
    ["Lei 14.133/2021.", "Lei 14.133/2021."],
    ["São 1.500-2.000 pessoas.", "São 1500 a 2000 pessoas."],
  ],
  "tempo e duração": [
    ["O voo sai às 00h15.", "O voo sai à meia-noite e 15."],
    ["O voo sai às 0h15min.", "O voo sai à meia-noite e 15."],
    ["Começa às 0:30.", "Começa à meia-noite e 30."],
    ["Durou 0h45.", "Durou 45 minutos."],
    ["Volta em 1:32.450.", "Volta em 1 minuto, 32 segundos e 450 milésimos."],
    ["O tempo foi 1:23:45.", "O tempo foi 1 hora, 23 minutos e 45 segundos."],
    ["Corri em 25min30s.", "Corri em 25 minutos e 30 segundos."],
    ["Descanso de 1min30s.", "Descanso de 1 minuto e 30 segundos."],
  ],
  frações: [
    ["Se x = 3/4, então y vale mais.", "Se x igual a 3 quartos, então y vale mais."],
    ["Ponha 1/2 xícara de leite.", "Ponha meia xícara de leite."],
    ["Use 3/4 de xícara de açúcar.", "Use 3 quartos de xícara de açúcar."],
    ["Junte 2/3 xícara de óleo.", "Junte 2 terços de xícara de óleo."],
    ["Ele comeu 2/3 do bolo.", "Ele comeu 2 terços do bolo."],
    ["Coma 1/4 da pizza.", "Coma 1 quarto da pizza."],
    ["Coma 1/2 da pizza.", "Coma metade da pizza."],
    ["São 2/3 dos votos.", "São 2 terços dos votos."],
    ["Comprei 1/2 kg de carne.", "Comprei meio quilo de carne."],
  ],
  "x de y": [
    ["Tirei 7,5/10.", "Tirei 7,5 de 10."],
    ["Avaliação 4,8/5 na loja.", "Avaliação 4,8 de 5 na loja."],
    ["Prova dia 10/12, vale 10/10.", "Prova dia 10 de dezembro, vale 10 de 10."],
    ["Parcela 10/12 paga.", "Parcela 10 de 12 paga."],
    ["Sua nota foi 8/10.", "Sua nota foi 8 de 10."],
  ],
  "continua data": [
    ["Marquei para 10/12.", "Marquei para 10 de dezembro."],
    ["A prova 10/12 mudou de sala.", "A prova 10 de dezembro mudou de sala."],
    ["Aula 10/12, às 8h.", "Aula 10 de dezembro, às 8 horas."],
    ["A parcela 10/5 venceu.", "A parcela 10 de maio venceu."],
    ["Aula 3/4 das 8h às 10h.", "Aula 3 de abril das 8 horas às 10 horas."],
    ["Consulta 2/3 do ano que vem.", "Consulta 2 de março do ano que vem."],
    ["A prova 2/3 da ETEC.", "A prova 2 de março da Etec."],
    ["De 3/4 a 5/4.", "De 3 de abril a 5 de abril."],
  ],
  contas: [
    ["5 - 3 = 2.", "5 menos 3 igual a 2."],
    ["10 / 2 = 5.", "10 dividido por 2 igual a 5."],
    ["1/2 + 1/4 = 3/4.", "1 meio mais 1 quarto igual a 3 quartos."],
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
