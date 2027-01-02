import { describe, expect, it } from "vitest";
import { siteConhecido } from "../src/actions/sites";
import { gestoNoCelular, queixaDoCelular, telaDaChave } from "../src/services/lume/maosDoCelular";
import { lugarDireto } from "../src/services/lume/navegador";
import { pesquisaDireta } from "../src/services/lume/rapido";

describe("Lume: mais coisas sem pensar (02/01)", () => {
  it("busca direto em mais sites", () => {
    for (const [q, url] of [["pesquisa fone bluetooth no aliexpress", "aliexpress.com/wholesale?SearchText=fone%20bluetooth"], ["pesquisa cadeira gamer na olx", "olx.com.br/brasil?q=cadeira%20gamer"], ["procura boletim no gmail", "#search/boletim"],
      ["pesquisa sodium no modrinth", "modrinth.com/mods?q=sodium"], ["pesquisa placa de vídeo na pichau", "pichau.com.br/search?q=placa"], ["pesquisa bicicleta no marketplace", "marketplace/search/?query=bicicleta"]]) expect(pesquisaDireta(q)?.url, q).toContain(url);
  });
  it("vai direto em mais lugares dos sites", () => {
    for (const [q, url] of [["abre o espaço do Google Drive", "/drive/quota"], ["abre a conta da Netflix", "/account"], ["abre as assinaturas da Play Store", "/account/subscriptions"], ["abre a segurança da conta Google", "https://myaccount.google.com/security"], ["abre os pedidos do AliExpress", "aliexpress.com/p/order"], ["abre as configurações do Gmail", "#settings/general"]]) expect(lugarDireto(q, "", siteConhecido)?.url, q).toContain(url);
  });
  it("rota já sai no mapa; carro, página e fase de jogo não", () => {
    for (const q of ["rota até o Parque Ibirapuera", "mostra a rota pro Parque Ibirapuera", "como eu chego no Parque Ibirapuera", "quanto tempo leva até o Parque Ibirapuera"]) expect(lugarDireto(q, "", siteConhecido)?.url, q).toBe("https://www.google.com/maps/dir/?api=1&destination=parque%20ibirapuera");
    for (const q of ["como chego na página de histórico", "como eu chego no chefe final", "pede um uber até o shopping", "como vou pra tela inicial"]) expect(lugarDireto(q, "", siteConhecido), q).toBeNull();
  });
  it("alarme e timer no Relógio do celular", () => {
    for (const [q, acao] of [["bota um alarme pras 7", "alarme_0700"], ["coloca um alarme para as 6 e meia", "alarme_0630"], ["alarme pras 7:15 da noite", "alarme_1915"], ["me acorda às 8 da manhã", "alarme_0800"], ["cria um alarme para 22h30", "alarme_2230"],
      ["timer de 10 minutos", "timer_600"], ["bota um timer de 1 hora e meia", "timer_5400"], ["liga um cronômetro de 30 segundos", "timer_30"], ["coloca um temporizador de meia hora", "timer_1800"]]) expect(gestoNoCelular(q)?.acao, q).toBe(acao);
    for (const q of ["bota um alarme", "alarme pras 27", "timer de 0 minutos", "me acorda"]) expect(gestoNoCelular(q), q).toBeNull();
    expect(gestoNoCelular("timer de 10 minutos")?.fala).toBe("Timer de 10 minutos ligado."); expect(gestoNoCelular("bota um alarme pras 7")?.fala).toBe("Alarme marcado para 7:00.");
  });
  it("música, tela dividida e app de antes", () => {
    for (const [q, acao] of [["pausa a música", "midia_pausar"], ["para o vídeo", "midia_pausar"], ["continua a música", "midia_tocar"], ["passa a música", "midia_proxima"], ["próxima música", "midia_proxima"], ["volta a música", "midia_anterior"], ["divide a tela", "dividir"], ["volta pro app anterior", "app_anterior"], ["abre o menu de desligar", "energia"]]) expect(gestoNoCelular(q)?.acao, q).toBe(acao);
    for (const q of ["toca música do Djavan", "pausa o download", "volta pra música que eu salvei ontem"]) expect(gestoNoCelular(q), q).toBeNull();
  });
  it("mais telas de ajuste do Android", () => {
    for (const [q, tela] of [["abre as configurações de dados móveis", "DATA_USAGE"], ["abre as configurações de NFC", "NFC"], ["abre as configurações de acessibilidade", "ACCESSIBILITY"], ["abre as configurações de VPN", "VPN"], ["abre as configurações de bateria", "BATTERY_SAVER"], ["abre as configurações de Wi-Fi", "WIFI"]]) expect(gestoNoCelular(q)?.acao, q).toBe(`ajustes_${tela}`);
  });
  it("queixa do celular leva à tela certa, com o que olhar", () => {
    for (const [q, tela] of [["meu celular tá cheio", "INTERNAL_STORAGE"], ["a bateria do celular tá acabando muito rápido", "BATTERY_SAVER"], ["a tela do celular fica girando sozinha", "AUTO_ROTATE"], ["mano, o celular tá muito lento", "INTERNAL_STORAGE"], ["os dados móveis tão acabando rápido", "DATA_USAGE"], ["o gps tá errado", "LOCATION_SOURCE"]]) {
      expect(queixaDoCelular(q)?.tela, q).toBe(tela); expect(telaDaChave(q), q).toBe(`ajustes_${tela}`);
    }
    for (const q of ["quanto de bateria eu tenho", "abre o mapa", "o carrinho tá cheio"]) expect(queixaDoCelular(q), q).toBeNull();
  });
});
