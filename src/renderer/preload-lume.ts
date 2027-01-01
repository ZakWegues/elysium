import { contextBridge, ipcRenderer } from "electron";

/**
 * A ponte do Lume (a cápsula por cima da tela e a janela). Só ouve os canais do espelho (os mesmos
 * que o dashboard recebe) e manda os poucos pedidos dele.
 */
const CANAIS = [
  "lume:abrir", "lume:fechar", "lume:tema", "lume:cartoes", "lume:desenhando",
  "lume:cursor", "lume:status", "voice:parcial", "voice:action-label", "lume:marcas", "lume:confirmar", "lume:tarefa", "lume:tarefas", "lume:quadro", "lume:desenho", "lume:liberar", "lume:afastar", "lume:sossego",
  "lume:sugestoes", "lume:aovivo-ligar", "lume:aovivo-estado", "lume:aovivo-aviso", "lume:olho-ligar", "lume:olho-estado",
  "voice:state", "voice:transcript", "voice:reply", "voice:error", "voice:audio-level",
  "chat:chunk", "chat:reply", "chat:error", "chat:busy", "chat:tela", "tts:falando",
] as const;

contextBridge.exposeInMainWorld("ely", {
  ao: (canal: string, cb: (...args: unknown[]) => void) => {
    if (!(CANAIS as readonly string[]).includes(canal)) return;
    ipcRenderer.on(canal, (_e, ...args) => cb(...args));
  },
  mouse: (dentro: boolean) => ipcRenderer.send("lume:mouse", dentro === true),
  focar: () => ipcRenderer.send("lume:focar"),
  soltar: () => ipcRenderer.send("lume:soltar"),
  apontar: (x: number, y: number) => ipcRenderer.send("lume:apontar", Number(x), Number(y)),
  fechar: () => ipcRenderer.send("lume:fechar"),
  digitar: (texto: string) => ipcRenderer.send("lume:digitar", String(texto ?? "")),
  confirmar: (id: string, sim: boolean) => ipcRenderer.send("lume:confirmacao", String(id), sim === true),
  ouvir: () => ipcRenderer.send("lume:ouvir"),
  parar: () => ipcRenderer.send("lume:parar"),
  janela: () => ipcRenderer.send("lume:janela"),
  aoVivo: () => ipcRenderer.send("lume:aovivo"),
  olho: () => ipcRenderer.send("lume:olho"),
  // Só a cápsula é atendida nestes: é nela que a conversa ao vivo roda.
  vivo: {
    config: () => ipcRenderer.invoke("lume:aovivo-config"),
    esquecer: (modelo?: string) => ipcRenderer.invoke("aoVivo:esquecer-modelo", modelo),
    ferramenta: (nome: string, args: unknown, ouvido: string) => ipcRenderer.invoke("aoVivo:ferramenta", nome, args, ouvido),
    resposta: (ouvido: string) => ipcRenderer.invoke("aoVivo:resposta", ouvido),
    estado: (ligado: boolean, falhou: boolean) => ipcRenderer.send("lume:aovivo-estado", ligado === true, falhou === true),
    olho: (ligado: boolean) => ipcRenderer.send("lume:olho-estado", ligado === true),
    olhar: () => ipcRenderer.invoke("lume:olhar"),
    fala: (dele: boolean, texto: string) => ipcRenderer.send("lume:aovivo-fala", dele === true, String(texto ?? "")),
  },
  estado: () => ipcRenderer.invoke("lume:estado"),
  pararVigia: (id: string) => ipcRenderer.invoke("lume:vigia", String(id)),
  // Só a janela do Lume é atendida nestes três: os ajustes dela, os dados e as senhas.
  ajustes: (novo?: unknown) => ipcRenderer.invoke("lume:ajustes", novo),
  dados: (novo?: unknown) => ipcRenderer.invoke("lume:dados", novo),
  senhas: (op?: unknown) => ipcRenderer.invoke("lume:senhas", op),
  tarefas: (op?: unknown) => ipcRenderer.invoke("lume:tarefas", op),
  caminhos: (op?: unknown) => ipcRenderer.invoke("lume:caminhos", op),
  historico: (op?: unknown) => ipcRenderer.invoke("lume:historico", op),
  abrir: (url: string) => ipcRenderer.send("lume:abrir-link", String(url ?? "")),
  telaGrande: (programa: string) => ipcRenderer.send("lume:tela-grande", String(programa ?? "")),
  salvarTela: (programa: string) => ipcRenderer.send("lume:salvar-tela", String(programa ?? "")),
});
