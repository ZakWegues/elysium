// dashboard/js/planeta-tela.js — o planeta da Ely num <canvas> (23/12).
//
// O MESMO do ícone e do celular (os desenhos vêm de `gerado/planeta.js`): anel de trás, corpo,
// nuvens que correm por ele, sombra e anel da frente. Em volta, uma poeira que dá a volta no plano
// do anel e é ela que conta o estado: muda de cor, foge do mouse, espalha no clique e volta pela
// mola (as contas de `esfera-logica.js`). Serve o fundo do Chat (esfera.js) e a bolota (flutuante.js).

(() => {
  const A = window.NxPlaneta, L = window.EsferaLogica;
  const RAD = Math.PI / 180, ACHATA = 0.284;

  /** O SVG vira imagem pronta uma vez só: desenhá-lo a cada quadro refaz os degradês e pesa. */
  function imagem(svg, larg, alt) {
    const c = document.createElement("canvas"), i = new Image();
    c.width = larg; c.height = alt;
    // Sem tamanho próprio o navegador desenha o SVG em 300 × 150.
    i.onload = () => { c.getContext("2d").drawImage(i, 0, 0, larg, alt); c.pronta = true; };
    i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg ", `<svg width="${larg}" height="${alt}" `));
    return c;
  }
  const fontes = {};
  /** As camadas do tema, em `lado` px. */
  function camadas(claro, lado) {
    const k = `${lado}${claro}`;
    if (!fontes[k]) {
      const p = A.planetaArte({ claro }), meio = Math.round(lado * 0.54);
      fontes[k] = {
        tras: imagem(p.tras, lado, lado), corpo: imagem(p.corpo, lado, lado), frente: imagem(p.frente, lado, lado), sombraDoAnel: imagem(p.sombraDoAnel, lado, lado),
        manchas: imagem(A.MANCHAS, meio * 3, meio), sombra: imagem(A.SOMBRA, meio, meio), luz: imagem(A.LUZ, meio, meio),
      };
    }
    return fontes[k];
  }

  /** `n`: quantos grãos de poeira; `px`: o tamanho das camadas. Cada tela tem o seu (a física é dela). */
  function criar({ n = 220, px = 768 } = {}) {
    camadas(document.body.classList.contains("theme-claro"), px); // prontas para o primeiro quadro
    const ouro = Math.PI * (3 - Math.sqrt(5));
    const graos = [], espalhado = [];
    for (let i = 0; i < n; i++) {
      // Entre o corpo e um pouco além do anel, por igual na área; uma casca fina, não uma régua.
      const r = Math.sqrt(1.5 * 1.5 + (2.35 * 2.35 - 1.5 * 1.5) * ((i + 0.5) / n));
      graos.push({ a: ouro * i, r, y: Math.sin(i * 12.9898) * 0.11, v: 1 / (r * Math.sqrt(r)), s: 0.5 + ((i * 7919) % 100) / 100 });
      espalhado.push({ x: (Math.random() * 2 - 1) * 3, y: (Math.random() * 2 - 1) * 3 });
    }
    const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), b = new Float32Array(n);
    const fx = new Float32Array(n), fy = new Float32Array(n), vx = new Float32Array(n), vy = new Float32Array(n);
    let ang = 0, nuvens = 0, viva = false;

    const camada = (ctx, img, cx, cy, lado, giro, k) => {
      if (!img.pronta) return;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(giro); ctx.scale(1, k);
      ctx.drawImage(img, -lado / 2, -lado / 2, lado, lado); ctx.restore();
    };

    /**
     * Um quadro. `R` = raio do corpo em px do canvas. `mouse` = { x, y, rapido, vx, vy } ou nada;
     * `nascer` 0→1 (poeira solta → em volta); `estouro` 0→1 (a saída da bolota).
     */
    function desenhar(ctx, { cx, cy, R, dpr, t, dt, nivel = 0, cor, mouse = null, explodir = false, fluido = false, arrasto = null, tecla = 0, nascer = 1, estouro = 0, lento = false, claro = false, giro = 1 }) {
      const c = camadas(claro, px), [cr, cg, cb] = cor;
      const lado = R / A.RAIO_DO_CORPO, passo = (A.VOLTA_DAS_MANCHAS / 49) * R;
      const inc = (A.INCLINACAO + Math.sin(t * 0.45) * 5) * RAD;
      const k = 1 + 0.2 * Math.sin(t * 0.7) + nivel * 0.25; // o anel abre e fecha, como no celular
      ang += dt * (lento ? 0.06 : 0.34 + nivel * 1.9) * giro;
      nuvens = (nuvens + dt * (lento ? 0.01 : 0.045 + nivel * 0.12) * giro) % 1;
      const ci = Math.cos(inc), si = Math.sin(inc);

      const g = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2.3);
      g.addColorStop(0, `rgba(${cr},${cg},${cb},${Math.min(0.8, 0.3 + nivel * 0.45)})`);
      g.addColorStop(0.45, `rgba(${cr},${cg},${cb},${0.09 + nivel * 0.16})`);
      g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 2.3, 0, Math.PI * 2); ctx.fill();

      const mola = fluido ? 14 : 55, freio = fluido ? 3.2 : 11, dtF = Math.min(dt, 1 / 30);
      const fisica = !lento && (mouse || fluido || explodir || viva);
      let energia = 0;
      for (let i = 0; i < n; i++) {
        const p = graos[i], a = p.a + ang * p.v * 2.2;
        const r = p.r * R * (1 + nivel * 0.12 * Math.sin(5 * a + t * 6) + estouro * (0.12 + 0.24 * (((i * 7919) % 97) / 97)));
        const px = Math.cos(a) * r, prof = Math.sin(a), py = prof * r * ACHATA * k + (p.y + tecla * 0.05 * Math.sin(9 * a + t * 12)) * R;
        x[i] = cx + px * ci - py * si; y[i] = cy + px * si + py * ci; z[i] = prof; b[i] = 0;
        if (nascer < 1) { const e = espalhado[i]; x[i] += e.x * R * (1 - nascer); y[i] += e.y * R * (1 - nascer); }
        if (fisica) {
          let ax = 0, ay = 0;
          if (explodir) {
            const dx = x[i] - cx, dy = y[i] - cy, d = Math.hypot(dx, dy) || 1;
            const forca = R * (3.4 + (((i * 7919) % 100) / 100) * 3.6), roda = R * 2.2 * Math.sin(i * 2.399);
            vx[i] += (dx / d) * forca - (dy / d) * roda; vy[i] += (dy / d) * forca + (dx / d) * roda;
          }
          if (mouse) {
            const dx = x[i] + fx[i] - mouse.x, dy = y[i] + fy[i] - mouse.y, d = Math.hypot(dx, dy) || 0.001;
            if (mouse.rapido) { const q = L.quedaSuave(d, R * 0.7); vx[i] += mouse.vx * 0.55 * q; vy[i] += mouse.vy * 0.55 * q; }
            else { const f = L.aceleracaoRepulsao(d, R, mola, 0.5, 0.8); ax = (dx / d) * f; ay = (dy / d) * f; }
          }
          const [ox, ux] = L.passoMola(fx[i], vx[i], mola, freio, ax, dtF), [oy, uy] = L.passoMola(fy[i], vy[i], mola, freio, ay, dtF);
          const m = Math.hypot(ox, oy), e = m > R * 2 ? (R * 2) / m : 1;
          fx[i] = ox * e; fy[i] = oy * e; vx[i] = ux; vy[i] = uy;
          x[i] += fx[i]; y[i] += fy[i]; b[i] = Math.min(1, m / R) * 0.5;
          energia += Math.abs(fx[i]) + Math.abs(fy[i]) + Math.abs(vx[i]) * 0.02;
        }
        // Arquivo por cima: os grãos perto dele se inclinam na direção dele.
        if (arrasto) {
          const dx = arrasto.x - x[i], dy = arrasto.y - y[i], q = L.quedaSuave(Math.hypot(dx, dy), R * 2);
          x[i] += dx * q * 0.12; y[i] += dy * q * 0.12; b[i] = Math.max(b[i], q * 0.3);
        }
      }
      if (fisica) viva = energia > 0.5;
      else if (lento && viva) { fx.fill(0); fy.fill(0); vx.fill(0); vy.fill(0); viva = false; }

      const poeira = (frente) => {
        for (let i = 0; i < n; i++) {
          if ((z[i] >= 0) !== frente) continue;
          const p = (z[i] + 1) / 2, tam = Math.max(0.35, (0.5 + p * 0.9) * graos[i].s) * dpr * (1 + nivel * 0.5 + b[i]);
          ctx.fillStyle = `rgba(${Math.min(255, cr + p * 45)},${Math.min(255, cg + p * 38)},${Math.min(255, cb + p * 30)},${Math.min(1, (0.22 + p * 0.6) * (1 + b[i]))})`;
          ctx.beginPath(); ctx.arc(x[i], y[i], tam, 0, Math.PI * 2); ctx.fill();
        }
      };
      poeira(false);
      const s = 1 + 0.014 * Math.sin(t * 1.2) + nivel * 0.05, Rs = R * s;
      camada(ctx, c.tras, cx, cy, lado, inc, k);
      camada(ctx, c.corpo, cx, cy, lado * s, 0, 1);
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, Rs * 0.995, 0, Math.PI * 2); ctx.clip();
      if (c.manchas.pronta) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(A.INCLINACAO * RAD);
        ctx.drawImage(c.manchas, -Rs - (1 - nuvens) * passo * s, -Rs, passo * 1.5 * s, 2 * Rs); ctx.restore();
      }
      if (c.luz.pronta) ctx.drawImage(c.luz, cx - Rs + Rs * (-0.3 + 0.32 * Math.sin(t * 0.26)), cy - Rs + Rs * (-0.42 + 0.14 * Math.cos(t * 0.26)), 2 * Rs, 2 * Rs);
      camada(ctx, c.sombraDoAnel, cx, cy, lado, inc, k);
      if (c.sombra.pronta) ctx.drawImage(c.sombra, cx - Rs, cy - Rs, 2 * Rs, 2 * Rs);
      ctx.restore();
      camada(ctx, c.frente, cx, cy, lado, inc, k);
      poeira(true);
    }
    const zerar = () => { fx.fill(0); fy.fill(0); vx.fill(0); vy.fill(0); viva = false; };
    return { desenhar, zerar };
  }

  window.PlanetaTela = { criar };
})();
