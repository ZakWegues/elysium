import { shell } from "electron";
import Store from "electron-store";
import * as crypto from "node:crypto";
import * as http from "node:http";
import { cifrarTexto, decifrarTexto, getGoogleCliente } from "../main/config";

/**
 * Login do Google (fase 13, bloco 120; separado da Agenda em 20/12 para o Classroom usar igual).
 *
 * OAuth de "app para computador" com redirecionamento em loopback: um servidor HTTP
 * temporário em 127.0.0.1 numa porta livre recebe o código, com PKCE (S256) e `state`
 * aleatório. Não passa pelo servidor da porta 4200 — aquele atende o celular pela rede e
 * não precisa de mais uma rota sem token.
 *
 * O cliente OAuth (ID + segredo) é do dono, criado no Google Cloud dele, e é um só para tudo.
 * Cada recurso (agenda, classroom) tem o seu refresh token, cifrado, no seu arquivo — os
 * escopos de um não vazam para o outro, e desconectar um não derruba o outro.
 */

export interface ContaGoogle {
  estado(): { configurado: boolean; conectado: boolean; conta: string };
  desconectar(): void;
  /** Abre o navegador para o dono autorizar; resolve quando o Google devolver o código (ou em 5 min). */
  conectar(): Promise<{ ok: boolean; mensagem: string }>;
  /** Token de acesso válido, ou null sem cliente/sem conta. */
  token(): Promise<string | null>;
}

function base64url(b: Buffer): string {
  return b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A página que a pessoa vê ao voltar do Google. A mensagem pode trazer texto da internet: vai escapada. Pura. */
export function paginaDoFim(ok: boolean, mensagem: string): string {
  const texto = mensagem.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<!doctype html><meta charset="utf-8"><title>ELYSIUM</title><body style="font-family:system-ui;padding:40px"><h2>${ok ? "Pronto" : "Não deu certo"}</h2><p>${texto}</p><p>Pode fechar esta aba.</p>`;
}

export function contaGoogle(nome: string, escopos: string[], o: { secao: string; ligado: string }): ContaGoogle {
  const store = new Store<{ refreshToken: string; conta: string }>({ name: nome, defaults: { refreshToken: "", conta: "" } });
  let acesso: { token: string; ate: number } | null = null;

  const estado = () => {
    const c = getGoogleCliente();
    return { configurado: Boolean(c.id && c.segredo), conectado: Boolean(store.get("refreshToken")), conta: store.get("conta") };
  };
  const desconectar = () => { store.set("refreshToken", ""); store.set("conta", ""); acesso = null; };

  const conectar = async (): Promise<{ ok: boolean; mensagem: string }> => {
    const { id, segredo } = getGoogleCliente();
    if (!id || !segredo) return { ok: false, mensagem: `Falta o cliente OAuth do Google (${o.secao}).` };
    const verificador = base64url(crypto.randomBytes(32));
    const desafio = base64url(crypto.createHash("sha256").update(verificador).digest());
    const estadoOauth = base64url(crypto.randomBytes(16));

    return new Promise((resolve) => {
      let redirect = "";
      const servidor = http.createServer(async (req, res) => {
        const url = new URL(req.url ?? "/", redirect);
        if (url.pathname !== "/") { res.writeHead(404).end(); return; }
        const fim = (ok: boolean, mensagem: string) => {
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(paginaDoFim(ok, mensagem));
          clearTimeout(prazo);
          servidor.close();
          resolve({ ok, mensagem });
        };
        if (url.searchParams.get("state") !== estadoOauth) { fim(false, "Resposta inesperada do Google (state não confere)."); return; }
        const codigo = url.searchParams.get("code");
        if (!codigo) { fim(false, `O Google recusou: ${url.searchParams.get("error") ?? "sem código"}.`); return; }
        try {
          const r = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ code: codigo, client_id: id, client_secret: segredo, redirect_uri: redirect, grant_type: "authorization_code", code_verifier: verificador }),
            signal: AbortSignal.timeout(15000),
          });
          const j = await r.json() as { refresh_token?: string; access_token?: string; expires_in?: number; id_token?: string; error?: string };
          if (!r.ok || !j.refresh_token || !j.access_token) { fim(false, `Troca do código falhou (${j.error ?? r.status}).`); return; }
          store.set("refreshToken", cifrarTexto(j.refresh_token));
          acesso = { token: j.access_token, ate: Date.now() + (j.expires_in ?? 3000) * 1000 - 60_000 };
          // O e-mail da conta só para a tela dizer "conectado como…"; vem no id_token (JWT).
          try { store.set("conta", String(JSON.parse(Buffer.from((j.id_token ?? "").split(".")[1] ?? "", "base64").toString()).email ?? "")); } catch { /* sem e-mail */ }
          fim(true, o.ligado);
        } catch (e) { fim(false, `Erro ao falar com o Google: ${e instanceof Error ? e.message : String(e)}`); }
      });
      const prazo = setTimeout(() => { servidor.close(); resolve({ ok: false, mensagem: "Passaram 5 minutos sem autorizar." }); }, 5 * 60_000);
      servidor.listen(0, "127.0.0.1", () => {
        const porta = (servidor.address() as { port: number }).port;
        redirect = `http://127.0.0.1:${porta}`;
        const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        auth.search = new URLSearchParams({
          client_id: id, redirect_uri: redirect, response_type: "code", scope: `${escopos.join(" ")} openid email`,
          code_challenge: desafio, code_challenge_method: "S256", state: estadoOauth, access_type: "offline", prompt: "consent",
        }).toString();
        void shell.openExternal(auth.toString());
      });
    });
  };

  const token = async (): Promise<string | null> => {
    if (acesso && acesso.ate > Date.now()) return acesso.token;
    const { id, segredo } = getGoogleCliente();
    const refreshGravado = store.get("refreshToken");
    const refresh = decifrarTexto(refreshGravado);
    // Fase 23.2: token antigo em texto puro vira cifrado na primeira leitura.
    if (refresh && !refreshGravado.startsWith("enc:")) store.set("refreshToken", cifrarTexto(refresh));
    if (!id || !segredo || !refresh) return null;
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: id, client_secret: segredo, refresh_token: refresh, grant_type: "refresh_token" }),
      signal: AbortSignal.timeout(15000),
    });
    const j = await r.json() as { access_token?: string; expires_in?: number; error?: string };
    if (j.error === "invalid_grant") { desconectar(); throw new Error(`a autorização do Google venceu — conecte de novo em ${o.secao}`); }
    if (!r.ok || !j.access_token) throw new Error(`Google respondeu ${r.status}`);
    acesso = { token: j.access_token, ate: Date.now() + (j.expires_in ?? 3000) * 1000 - 60_000 };
    return acesso.token;
  };

  return { estado, desconectar, conectar, token };
}
