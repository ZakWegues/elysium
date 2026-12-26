/**
 * 25/12: a assinatura prova QUEM fez o instalador, não QUANDO. Um instalador antigo (com uma falha já
 * consertada) continua bem assinado: publicado com uma etiqueta nova, ele rebaixava o app calado. A
 * versão escrita dentro do arquivo (`ProductVersion`) tem que ser a da etiqueta. "2.116.0.0" é a
 * mesma coisa que "2.116.0". Pura.
 */
export function instaladorEhDaEtiqueta(productVersion: string, etiqueta: string): boolean {
  const numeros = (v: string) => /^v?(\d+(?:\.\d+)*)/i.exec(v.trim())?.[1].replace(/(?:\.0)+$/, "");
  const dentro = numeros(productVersion);
  return !!dentro && dentro === numeros(etiqueta);
}
