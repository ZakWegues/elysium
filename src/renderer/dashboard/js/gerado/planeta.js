// GERADO por scripts/copiar-do-celular.mjs a partir de elysium-m/src/lib. Não editar aqui.
var NxPlaneta = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: !0 });
  }, __copyProps = (to, from, except, desc) => {
    if (from && typeof from == "object" || typeof from == "function")
      for (let key of __getOwnPropNames(from))
        !__hasOwnProp.call(to, key) && key !== except && __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: !0 }), mod);

  // <stdin>
  var stdin_exports = {};
  __export(stdin_exports, {
    HALO: () => HALO,
    INCLINACAO: () => INCLINACAO,
    LUZ: () => LUZ,
    MANCHAS: () => MANCHAS,
    QUADRO: () => QUADRO,
    RAIO_DO_ANEL: () => RAIO_DO_ANEL,
    RAIO_DO_CORPO: () => RAIO_DO_CORPO,
    SOMBRA: () => SOMBRA,
    VOLTA_DAS_MANCHAS: () => VOLTA_DAS_MANCHAS,
    planetaArte: () => planetaArte
  });

  // ../elysium-m/src/lib/planetaArte.ts
  var QUADRO = { x: 8, y: 8, lado: 184 }, RAIO_DO_CORPO = 49 / 184, RAIO_DO_ANEL = 88 / 184, INCLINACAO = 20, svg = (defs, corpo, vb = `${QUADRO.x} ${QUADRO.y} ${QUADRO.lado} ${QUADRO.lado}`) => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${corpo}</svg>`, linear = (id, ...p) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">${p.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`, CORPO = '<radialGradient id="plCorpo" cx="0.32" cy="0.27" r="0.8"><stop offset="0" stop-color="#FFFAE6"/><stop offset="0.22" stop-color="#F9DC9A"/><stop offset="0.5" stop-color="#D99A45"/><stop offset="0.76" stop-color="#7D4519"/><stop offset="1" stop-color="#241008"/></radialGradient><clipPath id="plRec"><circle cx="100" cy="100" r="49"/></clipPath>', FAIXAS = '<g clip-path="url(#plRec)"><g transform="rotate(20 100 100)" fill="none"><path d="M48 76Q100 92 152 76" stroke="#8A4F1E" stroke-width="6" opacity="0.35"/><path d="M48 88Q100 105 152 88" stroke="#FFF0C4" stroke-width="4" opacity="0.4"/><path d="M48 122Q100 142 152 122" stroke="#5A2C10" stroke-width="7" opacity="0.4"/></g></g>', FIO_DE_LUZ = '<path d="M62 72A48 48 0 0 1 104 52" fill="none" stroke="#FFFBE8" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>';
  function planetaArte({ miudo = !1, claro = !1 } = {}) {
    let n = `${miudo ? "m" : "g"}${claro ? "c" : "e"}`, frente = claro ? linear(`plAn${n}`, [0, "#8A5520"], [0.25, "#F4D08A"], [0.55, "#C48B3C"], [0.8, "#EBC27A"], [1, "#6B3F16"]) : linear(`plAn${n}`, [0, "#A86A28"], [0.25, "#FFF0C2"], [0.55, "#E0AA5A"], [0.8, "#FBE0A0"], [1, "#7C4A1C"]), tras = linear(`plAt${n}`, [0, "#6E431B"], [0.5, claro ? "#5A3717" : "#3B2413"], [1, "#5A3617"]), dT = miudo ? "M10 100A90 34 0 0 1 190 100L160 100A60 15 0 0 0 40 100Z" : "M12 100A88 25 0 0 1 188 100L162 100A62 15 0 0 0 38 100Z", dF = miudo ? "M10 100A90 34 0 0 0 190 100L160 100A60 15 0 0 1 40 100Z" : "M12 100A88 25 0 0 0 188 100L162 100A62 15 0 0 1 38 100Z";
    return {
      tras: svg(tras, `<path d="${dT}" fill="url(#plAt${n})"/>`),
      corpo: svg(CORPO, `<circle cx="100" cy="100" r="49" fill="url(#plCorpo)"/>${miudo ? "" : FAIXAS + FIO_DE_LUZ}`),
      frente: svg(frente, `<path d="${dF}" fill="url(#plAn${n})"/>${miudo ? "" : `<path d="M22 100A78 21 0 0 0 178 100" fill="none" stroke="#5A3212" stroke-width="2" opacity="0.7"/><path d="M12 100A88 25 0 0 0 188 100" fill="none" stroke="${claro ? "#FFE9B8" : "#FFF6D8"}" stroke-width="1.2"/>`}`),
      sombraDoAnel: svg("", '<path d="M40 98A62 15 0 0 0 160 98" fill="none" stroke="#2A1206" stroke-width="9" opacity="0.55"/>')
    };
  }
  var VOLTA_DAS_MANCHAS = 196, mancha = (x, y, rx, ry, cor, o) => [0, VOLTA_DAS_MANCHAS].map((d) => `<ellipse cx="${x + d}" cy="${y}" rx="${rx}" ry="${ry}" fill="${cor}" opacity="${o}"/>`).join(""), MANCHAS = svg("", [
    mancha(38, 64, 15, 6.5, "#B4481E", 0.5),
    mancha(36, 62.5, 8, 3, "#FFD9A0", 0.35),
    mancha(92, 30, 10, 3, "#FFF6DC", 0.5),
    mancha(120, 44, 7, 2.4, "#8A4F1E", 0.4),
    mancha(150, 72, 12, 3.4, "#FFE9BC", 0.35),
    mancha(176, 26, 6, 2, "#8A4F1E", 0.35),
    mancha(12, 36, 8, 2.4, "#FFF6DC", 0.4)
  ].join(""), `0 0 ${VOLTA_DAS_MANCHAS * 1.5} 98`), SOMBRA = '<svg viewBox="0 0 98 98" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="plSombra" cx="0.32" cy="0.27" r="0.86"><stop offset="0.45" stop-color="#241008" stop-opacity="0"/><stop offset="1" stop-color="#140803" stop-opacity="0.75"/></radialGradient></defs><circle cx="49" cy="49" r="49" fill="url(#plSombra)"/></svg>', HALO = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="plHalo" cx="0.5" cy="0.5" r="0.5"><stop offset="0.45" stop-color="#FFB45A" stop-opacity="0.42"/><stop offset="0.7" stop-color="#FFB45A" stop-opacity="0.12"/><stop offset="1" stop-color="#FFB45A" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="50" fill="url(#plHalo)"/></svg>', LUZ = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="plLuz" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFF9E2" stop-opacity="0.75"/><stop offset="0.4" stop-color="#FFF0C4" stop-opacity="0.3"/><stop offset="1" stop-color="#FFE0A0" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="50" fill="url(#plLuz)"/></svg>';
  return __toCommonJS(stdin_exports);
})();
