/**
 * 08/12: o que a Ely está fazendo NO PC ("Escrevendo…", "Abrindo o Chrome…") também vai para a
 * Hyper Island do celular (frame `pc.trabalhando`). Some quando o turno acaba ou depois de 15 s sem
 * estado novo. Puro, com o envio e o relógio injetados, para teste.
 */
export function criarPcTrabalhando(enviar: (texto: string | null) => void, prazoMs = 15_000): { estado(texto: string): void; fim(): void } {
  let ativo = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const fim = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!ativo) return;
    ativo = false;
    enviar(null);
  };
  return {
    estado(texto) {
      const t = texto.trim().slice(0, 60);
      if (!t) return;
      ativo = true;
      enviar(t);
      if (timer) clearTimeout(timer);
      timer = setTimeout(fim, prazoMs);
    },
    fim,
  };
}
