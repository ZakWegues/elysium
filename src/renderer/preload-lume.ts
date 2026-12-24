import { contextBridge, ipcRenderer } from "electron";

/**
 * A ponte do Lume (a cápsula por cima da tela e a janela). Só ouve os canais do espelho (os mesmos
 * que o dashboard recebe) e manda os poucos pedidos dele.
 */
const CANAIS = [
  "lume:abrir", "lume:fechar", "lume:tema", "lume:cartoes", "lume:desenhando",
  "lume:cursor", "lume:status", "voice:parcial", "voice:action-label", "lume:marcas", "lume:confirmar", "lume:tarefa", "lume:tarefas", "lume:quadro", "lume:desenho", "lume:liberar",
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
  fechar: () => ipcRenderer.send("lume:fechar"),
  digitar: (texto: string) => ipcRenderer.send("lume:digitar", String(texto ?? "")),
  confirmar: (id: string, sim: boolean) => ipcRenderer.send("lume:confirmacao", String(id), sim === true),
  ouvir: () => ipcRenderer.send("lume:ouvir"),
  parar: () => ipcRenderer.send("lume:parar"),
  janela: () => ipcRenderer.send("lume:janela"),
  estado: () => ipcRenderer.invoke("lume:estado"),
  // Só a janela do Lume é atendida nestes três: os ajustes dela, os dados e as senhas.
  ajustes: (novo?: unknown) => ipcRenderer.invoke("lume:ajustes", novo),
  dados: (novo?: unknown) => ipcRenderer.invoke("lume:dados", novo),
  senhas: (op?: unknown) => ipcRenderer.invoke("lume:senhas", op),
  tarefas: (op?: unknown) => ipcRenderer.invoke("lume:tarefas", op),
  abrir: (url: string) => ipcRenderer.send("lume:abrir-link", String(url ?? "")),
  telaGrande: (programa: string) => ipcRenderer.send("lume:tela-grande", String(programa ?? "")),
  salvarTela: (programa: string) => ipcRenderer.send("lume:salvar-tela", String(programa ?? "")),
});
