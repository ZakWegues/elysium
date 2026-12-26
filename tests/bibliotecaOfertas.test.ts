import { afterEach, describe, expect, it, vi } from "vitest";
import { lerBusca, lerGratis, lerPreco, precosNovos, textoDaQueda, type Desejo } from "../src/services/biblioteca/ofertas";
import { lerLoja } from "../src/services/jogos";

const T0 = Date.parse("2026-12-25T12:00:00Z"), H = 3_600_000;
const oferta = (paga: number, de: string, ate: string) => ({ promotionalOffers: [{ startDate: de, endDate: ate, discountSetting: { discountType: "PERCENTAGE", discountPercentage: paga } }] });
const jogo = (title: string, promotions: unknown, extra: Record<string, unknown> = {}) => ({ title, productSlug: "[]", keyImages: [{ type: "OfferImageWide", url: "https://cdn1.epicgames.com/w" }, { type: "OfferImageTall", url: "https://cdn1.epicgames.com/t" }], catalogNs: { mappings: [] }, offerMappings: [], categories: [{ path: "games" }], price: { totalPrice: { originalPrice: 0, currencyInfo: { decimals: 2 } } }, promotions, ...extra });
const epic = (elements: unknown[]) => ({ data: { Catalog: { searchStore: { elements } } } });
const RESPOSTA = epic([
  jogo("Mystery Game 10", { promotionalOffers: [], upcomingPromotionalOffers: [oferta(0, "2026-12-25T16:00:00Z", "2026-12-26T16:00:00Z")] }),
  jogo("Mar de Estrelas", { promotionalOffers: [oferta(0, "2026-12-24T16:00:00Z", "2026-12-25T16:00:00Z")], upcomingPromotionalOffers: [] }, { productSlug: "mar-de-estrelas/home", price: { totalPrice: { originalPrice: 10999, currencyCode: "BRL", currencyInfo: { decimals: 2 } } } }),
  jogo("Só Metade", { promotionalOffers: [oferta(50, "2026-12-24T16:00:00Z", "2026-12-30T16:00:00Z")], upcomingPromotionalOffers: [] }),
  jogo("Sem promoção", null),
]);
const STEAM = { specials: { items: [{ id: 7, type: 0, name: "RDR", discount_percent: 75, original_price: 29990, final_price: 7497, discount_expiration: T0 / 1000 + 3600, header_image: "https://shared.akamai.steamstatic.com/h.jpg" }, { id: 8, type: 1, name: "Pacote", discount_percent: 40, final_price: 100 }] }, top_sellers: { items: [{ id: 9, type: 0, name: "Futebol", discount_percent: 60, final_price: 11960 }, { id: 7, type: 0, name: "RDR", discount_percent: 75, final_price: 7497 }] } };

/** Responde pelo endereço; `null` = sem internet. */
function rede(r: Record<string, unknown> | null) {
  const f = vi.fn(async (u: string) => { const k = r && Object.keys(r).find((x) => String(u).includes(x)); if (!r || !k) throw new Error("sem internet"); return { ok: true, json: async () => r[k] } as Response; });
  vi.stubGlobal("fetch", f);
  return f;
}
afterEach(() => vi.unstubAllGlobals());
/** Um PC novo: nada guardado de outro teste. */
const novo = async () => { vi.resetModules(); return import("../src/services/biblioteca/ofertas"); };

describe("ofertas", () => {
  it("Epic: preço em outra moeda não vira real, e a imagem só vem da loja", () => {
    const gratis = { promotionalOffers: [oferta(0, "2026-12-24T16:00:00Z", "2026-12-30T16:00:00Z")] }, preco = (currencyCode: string) => ({ price: { totalPrice: { originalPrice: 1999, currencyCode, currencyInfo: { decimals: 2 } } } });
    const um = (x: Record<string, unknown>) => lerGratis(epic([jogo("A", gratis, x)]))[0];
    expect([um(preco("BRL")).de, um(preco("USD")).de]).toEqual([19.99, null]);
    for (const url of ["https://192.168.0.1/admin", "https://epicgames.com.mau.com/x", "http://cdn1.epicgames.com/x"]) expect(um({ keyImages: [{ type: "OfferImageTall", url }] }).imagem, url).toBe(null);
  });
  it("Epic: só o que é de graça mesmo, com preço, página e surpresa", () => {
    const l = lerGratis(RESPOSTA);
    expect(l.map((x) => x.nome)).toEqual(["Mar de Estrelas", "Mystery Game 10"]);
    expect(l[0]).toMatchObject({ de: 109.99, url: "https://store.epicgames.com/pt-BR/p/mar-de-estrelas", imagem: "https://cdn1.epicgames.com/t", surpresa: false });
    expect(l[1]).toMatchObject({ de: null, url: "https://store.epicgames.com/pt-BR/free-games", surpresa: true });
    for (const ruim of [null, {}, { data: null }, epic([{}])]) expect(lerGratis(ruim)).toEqual([]);
  });
  it("Steam: número, preço antigo e até quando; pacote fica sem número", () => {
    const l = lerLoja(STEAM).promocoes;
    expect(l[0]).toEqual({ nome: "RDR", desconto: 75, preco: 74.97, appid: 7, de: 299.9, ate: T0 + H, imagem: "https://shared.akamai.steamstatic.com/h.jpg" });
    expect(l[1].appid).toBeUndefined();
  });
  it("Steam: preço em outra moeda não vira real", () => {
    const i = { id: 7, type: 0, name: "RDR", discount_percent: 75, final_price: 7497 };
    expect(lerLoja({ specials: { items: [{ ...i, currency: "USD" }, { ...i, name: "B", currency: "BRL" }] } }).promocoes.map((x) => x.nome)).toEqual(["B"]);
  });
  it("Steam respondeu vazio: as promoções de antes ficam", async () => {
    const { ofertas } = await novo();
    rede({ freeGamesPromotions: RESPOSTA, featuredcategories: STEAM });
    await ofertas(false, T0);
    rede({ freeGamesPromotions: RESPOSTA, featuredcategories: {} });
    const o = await ofertas(true, T0 + 1);
    expect(o.promocoes.map((x) => x.nome)).toContain("RDR");
    expect(o.velha).toBe(true);
  });
  it("preço e busca: sem preço é null, nunca zero", () => {
    expect(lerPreco({ "7": { success: true, data: { price_overview: { currency: "BRL", initial: 27450, final: 17842, discount_percent: 35 } } } }, 7)).toEqual({ preco: 178.42, de: 274.5, desconto: 35 });
    expect(lerPreco({ "7": { success: true, data: [] } }, 7)).toBe(null);
    expect(lerPreco({ "7": { success: false } }, 7)).toBe(null);
    expect(lerBusca({ items: [{ type: "app", id: 7, name: "A", tiny_image: "javascript:1" }, { type: "sub", id: 8, name: "B" }] })).toEqual([{ appid: 7, nome: "A", imagem: null, preco: null, de: null }]);
  });
  it("sem internet mostra o último, com a hora; o que venceu some", async () => {
    const { ofertas, ofertasGuardadas } = await novo(), sem = rede(null);
    expect(await ofertas(false, T0)).toMatchObject({ gratis: [], promocoes: [], em: null, velha: true });
    // Falhou: a tela sabe que é velha, e a próxima tentativa espera 10 minutos.
    expect(ofertasGuardadas(T0).velha).toBe(true);
    const antes = sem.mock.calls.length;
    await ofertas(false, T0 + 60_000);
    expect(sem).toHaveBeenCalledTimes(antes);
    const f = rede({ freeGamesPromotions: RESPOSTA, featuredcategories: STEAM });
    const o = await ofertas(true, T0);
    expect(o).toMatchObject({ em: T0, velha: false });
    expect(o.gratis.map((x) => x.nome)).toEqual(["Mar de Estrelas"]);
    expect(o.emBreve.map((x) => x.nome)).toEqual(["Mystery Game 10"]);
    expect(o.promocoes.map((x) => x.nome)).toEqual(["RDR", "Futebol", "Pacote"]);
    await ofertas(false, T0 + H);
    expect(f).toHaveBeenCalledTimes(2);
    rede(null);
    const depois = await ofertas(false, T0 + 5 * H);
    expect(depois).toMatchObject({ em: T0, velha: true, emBreve: [] });
    expect(depois.gratis.map((x) => x.nome)).toEqual(["Mystery Game 10"]);
    expect(depois.promocoes.map((x) => x.nome)).toEqual(["Futebol", "Pacote"]);
  });
});

describe("lista de desejos", () => {
  const d = (x: Partial<Desejo>): Desejo => ({ appid: 1, nome: "A", imagem: null, alvo: null, preco: 100, de: 100, desconto: 0, em: 0, sabe: null, ...x });
  const p = (preco: number, desconto: number) => new Map([[1, { preco, de: 100, desconto }]]);
  it("avisa quando cai, não repete o mesmo preço e volta a avisar na próxima promoção", () => {
    expect(precosNovos([d({})], p(50, 50), 1).cairam).toHaveLength(1);
    expect(precosNovos([d({ sabe: 50 })], p(50, 50), 1).cairam).toHaveLength(0);
    expect(precosNovos([d({ sabe: 50 })], p(40, 60), 1).cairam).toHaveLength(1);
    expect(precosNovos([d({ sabe: 50 })], p(100, 0), 1).lista[0].sabe).toBe(null);
    expect(precosNovos([d({ preco: 50, desconto: 50 })], new Map(), 1)).toMatchObject({ cairam: [], lista: [{ preco: 50 }] });
  });
  it("com preço-alvo, desconto pequeno não avisa", () => {
    expect(precosNovos([d({ alvo: 60 })], p(80, 20), 1).cairam).toHaveLength(0);
    expect(precosNovos([d({ alvo: 60 })], p(60, 40), 1).cairam).toHaveLength(1);
  });
  it("o texto do aviso", () => {
    expect(textoDaQueda([d({ preco: 74.97, desconto: 75 })])).toEqual({ titulo: "Baixou de preço", corpo: "A por R$ 74,97, 75% mais barato na Steam." });
    expect(textoDaQueda([1, 2, 3, 4].map((i) => d({ nome: `J${i}`, preco: i }))).corpo).toBe("J1 por R$ 1,00; J2 por R$ 2,00; J3 por R$ 3,00 e mais 1.");
  });
  it("saiu de venda: some o preço velho, e a volta avisa de novo", async () => {
    const { conferirDesejos, desejar, desejos } = await novo(), preco = { price_overview: { currency: "BRL", initial: 10000, final: 5000, discount_percent: 50 } };
    rede({ appdetails: { "5": { success: true, data: { name: "Cinco", ...preco } } } });
    await desejar(5, null);
    rede({ appdetails: { "5": { success: false } } });
    await conferirDesejos(new Date(2027, 1, 1));
    expect(desejos()[0]).toMatchObject({ preco: 50, desconto: 50 });
    rede({ appdetails: { "5": { success: true, data: [] } } });
    expect(await conferirDesejos(new Date(2027, 1, 2))).toBe(null);
    expect(desejos()[0]).toMatchObject({ preco: null, de: null, desconto: 0, sabe: null });
    rede({ appdetails: { "5": { success: true, data: preco } } });
    expect((await conferirDesejos(new Date(2027, 1, 3)))?.corpo).toContain("Cinco por R$ 50,00");
  });
  it("de ponta a ponta: um aviso por dia, e o que sobrou fica para amanhã", async () => {
    const { conferirDesejos, desejar, desejos, tirarDesejo } = await novo();
    const loja = (a: number, b: number) => ({ "1": { success: true, data: { name: "Um", price_overview: { currency: "BRL", initial: 10000, final: a, discount_percent: a < 10000 ? 50 : 0 } } }, "2": { success: true, data: { name: "Dois", price_overview: { currency: "BRL", initial: 10000, final: b, discount_percent: b < 10000 ? 50 : 0 } } } });
    rede({ appdetails: loja(10000, 10000) });
    await desejar(1, null); await desejar(2, 60);
    expect(desejos().map((x) => x.nome)).toEqual(["Dois", "Um"]);
    const dia = (n: number, h = 12) => new Date(2027, 0, n, h);
    expect(await conferirDesejos(dia(1))).toBe(null);
    rede({ appdetails: loja(5000, 10000) });
    expect((await conferirDesejos(dia(1)))?.corpo).toContain("Um por R$ 50,00");
    rede({ appdetails: loja(5000, 5000) });
    expect(await conferirDesejos(dia(1, 18))).toBe(null);
    expect((await conferirDesejos(dia(2)))?.corpo).toContain("Dois por R$ 50,00");
    expect(await conferirDesejos(dia(3))).toBe(null);
    rede(null);
    expect(await conferirDesejos(dia(4))).toBe(null);
    await expect(desejar(3, null)).rejects.toThrow("Steam");
    await expect(desejar(1, -5)).rejects.toThrow("Preço");
    expect(tirarDesejo(1).map((x) => x.appid)).toEqual([2]);
  });
  it("quem já está em promoção ao entrar na lista não vira aviso", async () => {
    const { conferirDesejos, desejar } = await novo();
    rede({ appdetails: { "5": { success: true, data: { name: "Cinco", price_overview: { currency: "BRL", initial: 10000, final: 5000, discount_percent: 50 } } } } });
    expect((await desejar(5, null))[0]).toMatchObject({ preco: 50, sabe: 50 });
    expect(await conferirDesejos(new Date(2027, 1, 1))).toBe(null);
  });
});

it("de graça: avisa uma vez só, junto, e nunca o surpresa nem o que ainda não abriu", async () => {
  const { avisoDeGratis } = await import("../src/services/biblioteca/ofertas"), g = (nome: string, x = {}) => ({ nome, de: null, inicio: T0 - H, fim: T0 + 48 * H, imagem: null, url: "https://store.epicgames.com", surpresa: false, ...x }) as never;
  const l = [g("A"), g("B"), g("Surpresa", { surpresa: true }), g("Amanhã", { inicio: T0 + H }), g("Venceu", { fim: T0 - 1 })];
  expect(avisoDeGratis(l, [], T0)).toMatchObject({ titulo: "Jogos de graça na Epic", nomes: ["A", "B"] });
  expect(avisoDeGratis(l, ["A"], T0)?.nomes).toEqual(["B"]); expect(avisoDeGratis(l, ["A", "B"], T0)).toBeNull();
});
