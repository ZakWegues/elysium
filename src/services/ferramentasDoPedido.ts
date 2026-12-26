import type { DefinicaoDeFerramenta } from "./llm";

/**
 * Só as ferramentas que o pedido pode precisar (10/12).
 *
 * Medido na bancada: as 83 ferramentas somam ~9 mil tokens POR CHAMADA do agente. O plano grátis
 * do gpt-oss-120b na Groq aceita 8 mil tokens por minuto — um pedido já estourava o limite, e o
 * Gemini Flash-Lite levava 8–15 s lendo tudo aquilo. Aqui vão as de sempre (~14) mais os grupos
 * que o texto (ou a fala anterior, para "e no celular?") menciona. Pura.
 *
 * Errar para MAIS é barato (algumas centenas de tokens); errar para menos faz a Ely dizer que não
 * consegue — por isso os grupos são largos e a conversa anterior também conta.
 */

/**
 * Vão em todo pedido: o que ela mais faz. 15/12: menos (eram 15, ~2 mil tokens só elas); clima, hora,
 * estado do PC, programas abertos e ler site entram pelo assunto.
 */
export const SEMPRE = [
  "buscar_na_web", "abrir_programa", "fechar_programa", "abrir_site", "tocar_musica", "midia",
  "criar_lembrete", "lembrar_fato", "memoria", "calcular",
];

const GRUPOS: { re: RegExp; nomes: string[] }[] = [
  { re: /documento|word|docx|pdf|planilha|excel|apresentacao|slide|power ?point|\bsite\b|script|codigo|projeto|relatorio|curriculo|a fundo|completa/, nomes: ["criar_documento"] },
  { re: /janela|maximiz|minimiz|organiz|lado a lado|dividid|quadrante|cascata|foca (n|o|a)|traz (o|a)|fecha tudo|deixa so/, nomes: ["janela", "organizar_janelas", "fechar_tudo_menos", "janela_em_foco"] },
  { re: /instal|desinstal|baix(a|ar|e) (o|um|a)|winget|loja|store|atualiz\w* (os |meus )?(app|programa)|tem (versao|atualiza)/, nomes: ["buscar_app", "instalar_app", "atualizar_apps", "versao_do_elysium"] },
  { re: /music|toca|tocando|spotify|playlist|pausa|continua|proxima|anterior|volume|som\b|mudo|album|artista|faixa|banda|cancao/, nomes: ["gerar_playlist", "volume", "tocando_agora"] },
  { re: /deslig|reinici|bloque|suspend|hibern|dormir o pc/, nomes: ["energia"] },
  { re: /etec|escola|classroom|atividades?|licao|entregar|\bnsa\b|boletim|mencao|mencoes|\bnotas?\b|faltas?|faltar|frequencia|material d|mural/, nomes: ["escola_atividades", "escola_notas", "escola_material", "entrar_no_nsa", "plano_de_estudo"] },
  { re: /fuvest|enem|provao|vestibular|simulado|questo(es|ao)|estud|acertei|acerto|ponto fraco|redacao|usp|largo/, nomes: ["estudo_desempenho", "estudo_questoes", "plano_de_estudo"] },
  { re: /\bfoc(o|a|ar|ando)\b|concentr|pomodoro|estud|prova|revis|cartao|flashcard|nota|media escolar|materia|vestibular|enem/, nomes: ["modo_foco", "pomodoro", "plano_de_estudo", "guardar_cartao", "nota_necessaria"] },
  { re: /lista|compr|tarefa|anota|anote|feito|fiz|marca|adia|pendente|to-?do|afazer|concluí|conclui|termin/, nomes: ["adicionar_na_lista", "ver_lista", "ver_tarefas", "concluir_tarefa", "adiar_tarefa", "editar_tarefa", "anotar_varias", "marcar_item", "limpar_feitos"] },
  { re: /habito|meta|sequencia|streak/, nomes: ["ver_habitos", "marcar_habito", "avancar_meta"] },
  { re: /treino|academia|corri|corrida|esteira|peso|\bkg\b|quilo|calori|proteina|dieta|macro|malh|supino|\d\s*x\s*\d|series? de|recorde|carga|rosca|agachamento|leg press|ficha|peguei|exercicio|descanso|bora treinar/, nomes: ["treino_de_hoje", "ver_meta_calorias", "marcar_treino", "registrar_corrida", "registrar_peso", "registrar_series", "historico_academia", "comecar_treino", "editar_ficha", "voltar_ficha_anterior"] },
  { re: /clima|(como (esta|ta|vai) |o )tempo\b|tempo (la fora|hoje|amanha|agora)|chov|chuv|calor|frio|temperatura|graus|previsao|guarda-?chuva|sol\b/, nomes: ["clima"] },
  { re: /que horas|hora (em|no|na|de)|horario|fuso/, nomes: ["hora_em"] },
  { re: /abert|rodando|janela|fech|programa|\bapp\b|aplicativo/, nomes: ["programas_abertos"] },
  { re: /https?:|www\.|\.com|\.br|link|site|pagina|segundo o|entra no|status|progresso|placar|cotacao/, nomes: ["ler_site"] },
  // 15/12: "aba Hoje"/"no Hoje" é plano, não o resumo do dia (o pedido do Xbox levava agenda e revisão da semana).
  { re: /(?<!aba |no |na |pro |para o |pra )\bhoje\b|meu dia|o dia|briefing|resumo|agenda|compromisso|semana|reuniao|amanha/, nomes: ["resumo_do_dia", "painel_do_dia", "agenda", "revisao_da_semana", "lembretes"] },
  { re: /lembr|alarme|avisa|aviso|me chama|desperta|acorda/, nomes: ["cancelar_lembrete", "lembretes", "lembrete_do_plano"] },
  { re: /timer|cronometro|contagem|\bminutos?\b|\bsegundos?\b/, nomes: ["criar_timer", "ver_timers", "cancelar_timer"] },
  { re: /lembra que|lembre que|esquec|sobre mim|minha memoria|conversamos|falamos|eu (te )?(disse|falei|contei)|(tinha|te) (te )?(dito|falado|contado)|te (falei|disse|contei)|da outra vez/, nomes: ["esquecer_fato", "lembrar_conversa"] },
  { re: /rotina|automat|todo dia|toda (segunda|terca|quarta|quinta|sexta|manha|noite)|preset|modo (trabalho|jogo|estudo)/, nomes: ["rotinas", "criar_rotina", "apagar_rotina", "pausar_rotina", "rodar_rotina", "presets", "rodar_preset"] },
  // 14/12: "como meta, na aba Hoje" e "adiciona os meus planos isso" ficavam sem o criar_plano.
  { re: /plano|planos|planej|filme|serie|assistir|livro|ler |compr|wishlist|quero ver|quero fazer|\bmetas?\b|objetivo|aba hoje|\bno hoje\b|\bna hoje\b|lista de (tarefas|coisas|compras)|checklist|to-?do|(coloca|bota|poe|adiciona|salva|guarda) (isso|tudo|essas?|esses?)|comprei|baixei|secao|secoes|sessao|sessoes|etapas?|passo a passo|tira (o|a|os|as) .{0,30}(do|da) (plano|lista)/, nomes: ["criar_plano", "ver_planos", "marcar_no_plano", "adicionar_ao_plano", "remover_do_plano", "ajustar_item_do_plano", "mudar_modelo_do_plano"] },
  { re: /tela|print|screenshot|captura|olha (isso|aqui|a)|ve (isso|aqui)|que erro|essa imagem|na minha frente|estou vendo/, nomes: ["olhar_a_tela", "tirar_print", "janela_em_foco"] },
  { re: /escrev|digit|redig|traduz|corrig|resum|e-?mail|mensagem|copiei|copiado|clipboard|area de transferencia|texto|arquivo de texto|(salv|cri|faz|ger)\w* (um|o|esse) arquivo|\.(txt|md|csv)\b/, nomes: ["escrever_texto", "digitar_no_pc", "comando_de_ia", "area_de_transferencia", "criar_arquivo", "resumir_link"] },
  { re: /clic|aperta|preench|formulario|cadastro|\bpasta\b|renomei|\bmov[ea]|arrast|configura|ajuste|seleciona|marca a opcao|\brola|faz(er)? login|\blog(a|ar)\b|entra (na|no) (minha|meu)|\bjog(a|ar|ue)\b|xadrez|poker|\blume\b|mexe no (pc|computador)|dentro d[oa]|na (tela|pagina|janela)/, nomes: ["usar_o_pc"] },
  { re: /celular|telefone|smartphone|manda (pra|para) mim|manda (o|a|esse|essa) (arquivo|foto|video|pdf)|caixa do app/, nomes: ["mandar_para_o_celular", "mandar_arquivo_para_o_celular"] },
  { re: /\bpc\b|computador|disco|espaco|ram|cpu|processo|pesad|lento|travad|temperatura do|bateria|ligado ha|versao/, nomes: ["estado_do_pc", "programas_abertos", "espaco_em_disco", "processos_pesados", "versao_do_elysium"] },
  { re: /https?:|www\.|\.com|\.br|link|site|pagina/, nomes: ["resumir_link"] },
  { re: /\bjog(o|os|uei|ando|amos|ei)\b|\bgames?\b|\bepic\b|\bsteam\b|de graca/, nomes: ["meus_jogos"] },
  { re: /me avisa quando|fica de olho|acompanh|monitor|vigia|quando (baixar|cair|subir|chegar|voltar|sair)|manda (um )?resumo|me manda amanha/, nomes: ["acompanhar", "ver_acompanhamentos", "cancelar_acompanhamento"] },
];

function normalizar(t: string): string {
  return t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** Os nomes que este pedido leva. `anterior` = as falas anteriores dele (14/12: as 3 últimas — "isso" pode ser de duas falas atrás). Pura. */
export function nomesDoPedido(texto: string, anterior = ""): Set<string> {
  const t = normalizar(`${texto}\n${anterior}`);
  const nomes = new Set(SEMPRE);
  for (const g of GRUPOS) if (g.re.test(t)) for (const n of g.nomes) nomes.add(n);
  // 15/12: pedido de plano ("bota no Hoje", "como meta", "seções") não leva as 9 da lista de
  // compras/tarefas junto — a não ser que fale da lista de verdade ("na lista de compras").
  if (PLANO_FORTE.test(t) && !/\bna (minha )?lista\b|lista de compras|\btarefas? (de|do) (hoje|trabalho)/.test(t)) for (const n of LISTA) nomes.delete(n);
  return nomes;
}
const PLANO_FORTE = /\bplanos?\b|aba hoje|\bno hoje\b|\bna hoje\b|\bmetas?\b|checklist|secao|secoes|sessao|sessoes|etapas/;
const LISTA = ["adicionar_na_lista", "ver_lista", "ver_tarefas", "concluir_tarefa", "adiar_tarefa", "editar_tarefa", "anotar_varias", "marcar_item", "limpar_feitos"];

/** Filtra as definições (na ordem original). Ferramenta que não existe no catálogo é ignorada. */
export function ferramentasDoPedido(todas: DefinicaoDeFerramenta[], texto: string, anterior = ""): DefinicaoDeFerramenta[] {
  const nomes = nomesDoPedido(texto, anterior);
  return todas.filter((f) => nomes.has(f.name));
}
