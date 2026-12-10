/* ==========================================================================
   Banco de Questões — Vestibular UFSM
    Lógica completa em JavaScript puro (sem frameworks; Supabase opcional)
   Módulos:
     1. Estudo por Prova e por Conteúdo
     2. Simulado Cronometrado com resultado detalhado
     3. Caderno de Erros com Revisão Espaçada (1, 7 e 30 dias)
     4. Tela de Perfil (avatar, nome, metas por prova, conteúdos a corrigir,
        gráfico semanal em HTML/CSS, histórico de simulados e backup JSON)
   ========================================================================== */

(() => {
  "use strict";

  // Chaves no localStorage
  const CHAVE_PROGRESSO = "banco_ufsm_progresso_v1";
  const CHAVE_FILTROS = "banco_ufsm_filtros_v1";
  const CHAVE_PERFIL = "banco_ufsm_perfil_v1";
  const CHAVE_CADERNO_ERROS = "banco_ufsm_caderno_erros_v1";
  const CHAVE_HISTORICO_DIARIO = "banco_ufsm_historico_diario_v1";
  const CHAVE_SIMULADOS = "banco_ufsm_simulados_v1";
  const CHAVE_TEMA = "ufsm_tema_v1";
  const CHAVE_ONBOARDING = "ufsm_onboarding_concluido_v1";

  // Curva do esquecimento (em dias)
  const INTERVALOS_REVISAO = [1, 7, 30];
  const LETRAS_ALTERNATIVAS = ["a", "b", "c", "d", "e"];
  const META_PADRAO_PROVA = 30;

  // Estado global da aplicação
  const estado = {
    bancoQuestoes: [],
    mapaPorId: new Map(),
    questoesFiltradas: [],
    indiceAtual: 0,
    alternativaSelecionada: null,
    modo: "prova", // "prova" | "conteudo" | "caderno" | "perfil"
    mostrarRecorte: false,
    textoBaseAberto: true,
    textoBaseComoTexto: false,

    // Dados persistidos
    progresso: {},
    perfil: {
      nome: "Estudante",
      foto: null,
      metas: {},
    },
    cadernoErros: {},
    historicoDiario: {},
    simulados: [],

    // Subaba do Caderno de Erros
    subabaCaderno: "hoje", // "hoje" | "ativos" | "dominadas"

    // Sessão ativa de revisão vinda do Caderno de Erros
    revisaoCaderno: {
      ativa: false,
      filaIds: [],
      indiceFila: 0,
      aguardandoResposta: false,
    },

    // Sessão ativa de Desafio de Domínio ou Caderno Temático (Gamificação Pedagógica)
    desafio: {
      ativo: false,
      modoDominio: false,
      finalizado: false,
      titulo: "",
      subtitulo: "",
      questoes: [],
      respostas: {},
      metaAcertos: 4,
      chaveDesafio: "",
      materiaAlvo: null,
      resumoFinal: null,
    },

    // Último relatório de simulado aberto na tela (para atualização ao vivo de cota/redação)
    relatorioSimuladoAtivo: null,

    // Sessão ativa de Simulado Cronometrado
    simulado: {
      ativo: false,
      pausado: false,
      ano: "",
      prova: "",
      idioma: "todos",
      questoes: [],
      respostas: {}, // { [id]: "a".."e" }
      segundos: 0,
      timerId: null,
    },

    filtros: {
      ano: "2026",
      prova: "1",
      idioma: "todos",
      statusProva: "todas",
      materia: "",
      assunto: "todos",
      anoConteudo: "todos",
      statusConteudo: "todas",
    },
  };

  // Referências aos elementos do DOM
  const el = {
    painelEstado: document.getElementById("painel-estado"),
    mensagemEstado: document.getElementById("mensagem-estado"),
    aplicacao: document.getElementById("aplicacao"),

    // Cabeçalho
    globalRespondidas: document.getElementById("global-respondidas"),
    globalAcertos: document.getElementById("global-acertos"),
    globalErros: document.getElementById("global-erros"),
    globalAproveitamento: document.getElementById("global-aproveitamento"),
    btnAtalhoPerfil: document.getElementById("btn-atalho-perfil"),
    btnAlternarTema: document.getElementById("btn-alternar-tema"),
    iconeTema: document.getElementById("icone-tema"),
    rotuloTema: document.getElementById("rotulo-tema"),
    headerAvatar: document.getElementById("header-avatar"),
    headerNome: document.getElementById("header-nome"),

    // Abas principais
    abaProva: document.getElementById("aba-prova"),
    abaConteudo: document.getElementById("aba-conteudo"),
    abaSimulados: document.getElementById("aba-simulados"),
    abaCaderno: document.getElementById("aba-caderno"),
    abaPerfil: document.getElementById("aba-perfil"),
    badgeRevisaoHoje: document.getElementById("badge-revisao-hoje"),

    // Seções principais
    secaoEstudo: document.getElementById("secao-estudo"),
    secaoSimulados: document.getElementById("secao-simulados"),
    secaoCaderno: document.getElementById("secao-caderno"),
    secaoPerfil: document.getElementById("secao-perfil"),
    catalogoSimuladosAnos: document.getElementById("catalogo-simulados-anos"),
    simuladosIdiomaSelect: document.getElementById("simulados-idioma-select"),

    // Simulado cronometrado
    barraSimulado: document.getElementById("barra-simulado"),
    simuladoTitulo: document.getElementById("simulado-titulo"),
    simuladoProgressoTexto: document.getElementById("simulado-progresso-texto"),
    simuladoCronometro: document.getElementById("simulado-cronometro"),
    btnIniciarSimulado: document.getElementById("btn-iniciar-simulado"),
    btnRedacaoSimulado: document.getElementById("btn-redacao-simulado"),
    btnPausarSimulado: document.getElementById("btn-pausar-simulado"),
    btnFinalizarSimulado: document.getElementById("btn-finalizar-simulado"),
    btnCancelarSimulado: document.getElementById("btn-cancelar-simulado"),

    // Resultado do simulado
    painelResultadoSimulado: document.getElementById("painel-resultado-simulado"),
    resultadoTitulo: document.getElementById("resultado-titulo"),
    resultadoSubtitulo: document.getElementById("resultado-subtitulo"),
    resAcertos: document.getElementById("res-acertos"),
    resErros: document.getElementById("res-erros"),
    resBranco: document.getElementById("res-branco"),
    resAproveitamento: document.getElementById("res-aproveitamento"),
    resTempo: document.getElementById("res-tempo"),
    resPorMateria: document.getElementById("res-por-materia"),
    resGabaritoLista: document.getElementById("res-gabarito-lista"),
    resAnaliseAprovacaoContainer: document.getElementById("res-analise-aprovacao-container"),
    resDiagnosticoConteudosContainer: document.getElementById("res-diagnostico-conteudos-container"),
    btnVoltarEstudo: document.getElementById("btn-voltar-estudo"),
    btnAbrirCadernoPosSimulado: document.getElementById("btn-abrir-caderno-pos-simulado"),

    // Desafios ativos e análises de blocos/perfil
    barraDesafioAtivo: document.getElementById("barra-desafio-ativo"),
    btnAnalisarBloco: document.getElementById("btn-analisar-bloco"),
    painelAnaliseBloco: document.getElementById("painel-analise-bloco"),
    resumoAprovacaoSimuladosTopo: document.getElementById("resumo-aprovacao-simulados-topo"),
    painelPerfilAnaliseAprovacao: document.getElementById("painel-perfil-analise-aprovacao"),

    // Filtros
    painelFiltros: document.getElementById("painel-filtros"),
    filtrosProva: document.getElementById("filtros-prova"),
    filtrosConteudo: document.getElementById("filtros-conteudo"),
    filtroAno: document.getElementById("filtro-ano"),
    filtroProva: document.getElementById("filtro-prova"),
    filtroIdioma: document.getElementById("filtro-idioma"),
    filtroStatusProva: document.getElementById("filtro-status-prova"),
    filtroMateria: document.getElementById("filtro-materia"),
    filtroAssunto: document.getElementById("filtro-assunto"),
    filtroAnoConteudo: document.getElementById("filtro-ano-conteudo"),
    filtroStatusConteudo: document.getElementById("filtro-status-conteudo"),

    contadorFiltradas: document.getElementById("contador-filtradas"),
    detalheProgressoFiltro: document.getElementById("detalhe-progresso-filtro"),
    btnLimparFiltro: document.getElementById("btn-limpar-filtro"),
    btnZerarTudo: document.getElementById("btn-zerar-tudo"),

    // Revisão ativa do caderno
    barraRevisaoCaderno: document.getElementById("barra-revisao-caderno"),
    revisaoCadernoInfo: document.getElementById("revisao-caderno-info"),
    btnVoltarCaderno: document.getElementById("btn-voltar-caderno"),

    // Mapa e estado vazio
    painelMapa: document.getElementById("painel-mapa"),
    mapaTitulo: document.getElementById("mapa-titulo"),
    legendaMapa: document.getElementById("legenda-mapa"),
    gradeMapa: document.getElementById("grade-mapa"),
    estadoVazio: document.getElementById("estado-vazio"),
    btnResetarStatus: document.getElementById("btn-resetar-status"),

    // Cartão da questão
    cartaoQuestao: document.getElementById("cartao-questao"),
    qIdentificacao: document.getElementById("q-identificacao"),
    qMateria: document.getElementById("q-materia"),
    qAssunto: document.getElementById("q-assunto"),
    qSubassunto: document.getElementById("q-subassunto"),
    qBadgeAnulada: document.getElementById("q-badge-anulada"),
    qBadgeRevisaoClassificacao: document.getElementById("q-badge-revisao-classificacao"),
    qPosicao: document.getElementById("q-posicao"),
    btnAlternarRecorte: document.getElementById("btn-alternar-recorte"),
    avisoAnulada: document.getElementById("aviso-anulada"),
    avisoRecortePrioritario: document.getElementById("aviso-recorte-prioritario"),

    blocoTabelaPeriodica: document.getElementById("bloco-tabela-periodica"),
    btnToggleTabelaPeriodica: document.getElementById("btn-toggle-tabela-periodica"),
    conteudoTabelaPeriodica: document.getElementById("conteudo-tabela-periodica"),
    imgTabelaPeriodica: document.getElementById("img-tabela-periodica"),

    blocoTextoBase: document.getElementById("bloco-texto-base"),
    btnToggleTextoBase: document.getElementById("btn-toggle-texto-base"),
    rotuloTextoBase: document.getElementById("rotulo-texto-base"),
    btnAlternarBaseModo: document.getElementById("btn-alternar-base-modo"),
    conteudoTextoBase: document.getElementById("conteudo-texto-base"),

    blocoRecorteCompleto: document.getElementById("bloco-recorte-completo"),
    imgRecorteCompleto: document.getElementById("img-recorte-completo"),
    blocoEnunciadoTexto: document.getElementById("bloco-enunciado-texto"),
    qEnunciado: document.getElementById("q-enunciado"),
    qImagens: document.getElementById("q-imagens"),

    tituloAlternativas: document.getElementById("titulo-alternativas"),
    listaAlternativas: document.getElementById("lista-alternativas"),
    btnResponder: document.getElementById("btn-responder"),
    btnRefazer: document.getElementById("btn-refazer"),
    feedbackResposta: document.getElementById("feedback-resposta"),
    btnAnterior: document.getElementById("btn-anterior"),
    btnEnviarRevisao: document.getElementById("btn-enviar-revisao"),
    blocoEnviarRevisao: document.getElementById("bloco-enviar-revisao"),
    btnProxima: document.getElementById("btn-proxima"),

    // Caderno de Erros
    cadContHoje: document.getElementById("cad-cont-hoje"),
    cadContAtivos: document.getElementById("cad-cont-ativos"),
    cadContDominadas: document.getElementById("cad-cont-dominadas"),
    btnRevisarFilaHoje: document.getElementById("btn-revisar-fila-hoje"),
    listaCaderno: document.getElementById("lista-caderno"),
    subabasCaderno: document.querySelectorAll(".subaba-caderno"),

    // Perfil
    perfilAvatar: document.getElementById("perfil-avatar"),
    inputFotoPerfil: document.getElementById("input-foto-perfil"),
    btnRemoverFoto: document.getElementById("btn-remover-foto"),
    inputNomeUsuario: document.getElementById("input-nome-usuario"),
    btnSalvarNome: document.getElementById("btn-salvar-nome"),
    statusPerfilSalvo: document.getElementById("status-perfil-salvo"),
    graficoEvolucao: document.getElementById("grafico-evolucao"),
    listaConteudosCorrigir: document.getElementById("lista-conteudos-corrigir"),
    gradeMetas: document.getElementById("grade-metas"),
    listaSimuladosPerfil: document.getElementById("lista-simulados-perfil"),
    btnExportarBackup: document.getElementById("btn-exportar-backup"),
    inputImportarBackup: document.getElementById("input-importar-backup"),

    // Onboarding e guia de funcionalidades no perfil
    painelOnboardingPerfil: document.getElementById("painel-onboarding-perfil"),
    btnFecharOnboarding: document.getElementById("btn-fechar-onboarding"),
    btnReabrirOnboarding: document.getElementById("btn-reabrir-onboarding"),
    onbNome: document.getElementById("onb-nome"),
    onbIdioma: document.getElementById("onb-idioma"),
    onbCurso: document.getElementById("onb-curso"),
    onbModalidade: document.getElementById("onb-modalidade"),
    onbMetaPreview: document.getElementById("onb-meta-preview"),
    btnSalvarOnboarding: document.getElementById("btn-salvar-onboarding"),
    onbStatusSalvo: document.getElementById("onb-status-salvo"),
    onboardingBlocoGuia: document.getElementById("onboarding-bloco-guia"),

    // Modal de imagem e Modal de Redação
    modalImagem: document.getElementById("modal-imagem"),
    modalImgAlvo: document.getElementById("modal-img-alvo"),
    btnFecharModal: document.getElementById("btn-fechar-modal"),
    modalRedacao: document.getElementById("modal-redacao"),
    modalRedacaoTitulo: document.getElementById("modal-redacao-titulo"),
    modalRedacaoCorpo: document.getElementById("modal-redacao-corpo"),
    btnFecharModalRedacao: document.getElementById("btn-fechar-modal-redacao"),
  };

  /* ------------------------------------------------------------------------
     Utilitários de data, texto e formatação
     ------------------------------------------------------------------------ */

  function dataHojeISO() {
    const agora = new Date();
    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
  }

  function somarDiasISO(dataIso, dias) {
    const [ano, mes, dia] = dataIso.split("-").map(Number);
    const data = new Date(ano, mes - 1, dia);
    data.setDate(data.getDate() + dias);
    const a = data.getFullYear();
    const m = String(data.getMonth() + 1).padStart(2, "0");
    const d = String(data.getDate()).padStart(2, "0");
    return `${a}-${m}-${d}`;
  }

  function formatarDataBR(dataIso) {
    if (!dataIso) return "—";
    const partes = dataIso.split("-");
    if (partes.length !== 3) return dataIso;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  function formatarDiaCurto(dataIso) {
    const [ano, mes, dia] = dataIso.split("-").map(Number);
    const data = new Date(ano, mes - 1, dia);
    const diasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    return `${diasSemana[data.getDay()]} ${String(dia).padStart(2, "0")}`;
  }

  function formatarTempo(totalSegundos) {
    const horas = Math.floor(totalSegundos / 3600);
    const minutos = Math.floor((totalSegundos % 3600) / 60);
    const segundos = totalSegundos % 60;
    return [horas, minutos, segundos].map((v) => String(v).padStart(2, "0")).join(":");
  }

  function obterIniciais(nome) {
    const limpo = (nome || "Estudante").trim();
    if (!limpo) return "ES";
    const partes = limpo.split(/\s+/);
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }

  function ehAnulada(questao) {
    return String(questao.gabarito || "").trim().toUpperCase() === "ANULADA";
  }

  function devePriorizarRecorte(questao) {
    return Boolean(questao.alternativas_em_imagem || questao.precisa_revisao);
  }

  function formatarNumeroQuestao(questao) {
    const numeroFormatado = String(questao.numero).padStart(2, "0");
    if (questao.idioma === "espanhol") return `Q${numeroFormatado} (ESP)`;
    if (questao.idioma === "inglês") return `Q${numeroFormatado} (ING)`;
    return `Q${numeroFormatado}`;
  }

  function formatarEtiquetaMapa(questao, indice) {
    const numeroFormatado = String(questao.numero).padStart(2, "0");
    if (estado.simulado.ativo || (estado.modo === "prova" && !estado.revisaoCaderno.ativa)) {
      if (questao.idioma === "espanhol") return `${numeroFormatado}E`;
      if (questao.idioma === "inglês") return `${numeroFormatado}I`;
      return numeroFormatado;
    }
    return String(indice + 1);
  }

  function renderizarParagrafos(container, texto) {
    container.innerHTML = "";
    if (!texto) return;

    const linhas = texto
      .split(/\r?\n/)
      .map((linha) => linha.trim())
      .filter((linha) => linha.length > 0);

    linhas.forEach((linha) => {
      const paragrafo = document.createElement("p");
      paragrafo.textContent = linha;
      container.appendChild(paragrafo);
    });
  }

  function chaveProva(ano, prova) {
    return `${ano}_p${prova}`;
  }

  /* ------------------------------------------------------------------------
     Tema Claro e Escuro (segue o aparelho no 1º acesso e salva preferência)
     ------------------------------------------------------------------------ */

  function obterTemaAtual() {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark" || attr === "light") return attr;
    try {
      const salvo = localStorage.getItem(CHAVE_TEMA);
      if (salvo === "dark" || salvo === "light") return salvo;
    } catch {}
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function atualizarBotaoTemaUI(tema) {
    const escuro = tema === "dark";
    if (el.iconeTema) el.iconeTema.textContent = escuro ? "☀" : "☾";
    if (el.rotuloTema) el.rotuloTema.textContent = escuro ? "Claro" : "Escuro";
    if (el.btnAlternarTema) {
      const rotuloAcao = escuro ? "Mudar para tema claro" : "Mudar para tema escuro";
      el.btnAlternarTema.setAttribute("aria-label", rotuloAcao);
      el.btnAlternarTema.setAttribute("title", rotuloAcao);
    }
  }

  function aplicarTema(tema, salvarPreferencia = false) {
    const novoTema = tema === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", novoTema);
    document.documentElement.style.colorScheme = novoTema;
    if (salvarPreferencia) {
      try {
        localStorage.setItem(CHAVE_TEMA, novoTema);
      } catch {}
    }
    atualizarBotaoTemaUI(novoTema);
  }

  function alternarTema() {
    const proximo = obterTemaAtual() === "dark" ? "light" : "dark";
    aplicarTema(proximo, true);
  }

  function ehNovoUsuario() {
    try {
      if (localStorage.getItem(CHAVE_ONBOARDING) === "1") return false;
      const temProgresso = Object.keys(estado.progresso || {}).length > 0;
      const perfilCustomizado =
        estado.perfil &&
        typeof estado.perfil.nome === "string" &&
        estado.perfil.nome.trim() !== "" &&
        estado.perfil.nome.trim() !== "Estudante";
      return !temProgresso && !perfilCustomizado;
    } catch {
      return false;
    }
  }

  /* ------------------------------------------------------------------------
     Persistência no localStorage
     ------------------------------------------------------------------------ */

  function lerJSONStorage(chave, padrao) {
    try {
      const bruto = localStorage.getItem(chave);
      if (!bruto) return padrao;
      const parsed = JSON.parse(bruto);
      return parsed !== null && typeof parsed === "object" ? parsed : padrao;
    } catch {
      return padrao;
    }
  }

  function gravarJSONStorage(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
      if (chave !== CHAVE_FILTROS && chave !== CHAVE_TEMA && chave !== CHAVE_ONBOARDING) {
        window.UFSMAuthSync?.scheduleSync();
      }
      return true;
    } catch {
      return false;
    }
  }

  function carregarDadosSalvos() {
    estado.progresso = lerJSONStorage(CHAVE_PROGRESSO, {});
    const perfilSalvo = lerJSONStorage(CHAVE_PERFIL, {});
    estado.perfil = {
      nome: typeof perfilSalvo.nome === "string" && perfilSalvo.nome.trim()
        ? perfilSalvo.nome.trim()
        : "Estudante",
      foto: typeof perfilSalvo.foto === "string" ? perfilSalvo.foto : null,
      metas: perfilSalvo.metas && typeof perfilSalvo.metas === "object" ? perfilSalvo.metas : {},
    };
    estado.cadernoErros = lerJSONStorage(CHAVE_CADERNO_ERROS, {});
    estado.historicoDiario = lerJSONStorage(CHAVE_HISTORICO_DIARIO, {});

    const sims = lerJSONStorage(CHAVE_SIMULADOS, []);
    estado.simulados = Array.isArray(sims) ? sims : [];

    const filtrosSalvos = lerJSONStorage(CHAVE_FILTROS, null);
    if (filtrosSalvos) {
      if (["prova", "conteudo", "simulados", "caderno", "perfil"].includes(filtrosSalvos.modo)) {
        estado.modo = filtrosSalvos.modo;
      }
      if (filtrosSalvos.filtros && typeof filtrosSalvos.filtros === "object") {
        Object.assign(estado.filtros, filtrosSalvos.filtros);
      }
    }

    // Para novos usuários, iniciar diretamente na personalização do perfil e guia do site
    if (ehNovoUsuario()) {
      estado.modo = "perfil";
    }
  }

  function salvarProgresso() {
    gravarJSONStorage(CHAVE_PROGRESSO, estado.progresso);
  }

  function salvarPerfil() {
    return gravarJSONStorage(CHAVE_PERFIL, estado.perfil);
  }

  function salvarCadernoErros() {
    gravarJSONStorage(CHAVE_CADERNO_ERROS, estado.cadernoErros);
  }

  function salvarHistoricoDiario() {
    gravarJSONStorage(CHAVE_HISTORICO_DIARIO, estado.historicoDiario);
  }

  function salvarSimulados() {
    gravarJSONStorage(CHAVE_SIMULADOS, estado.simulados);
  }

  function salvarFiltros() {
    gravarJSONStorage(CHAVE_FILTROS, {
      modo: estado.modo,
      filtros: estado.filtros,
    });
  }

  function registrarEventoHistorico(correta, dataIso = dataHojeISO()) {
    if (!estado.historicoDiario[dataIso]) {
      estado.historicoDiario[dataIso] = { acertos: 0, erros: 0 };
    }
    if (correta) {
      estado.historicoDiario[dataIso].acertos += 1;
    } else {
      estado.historicoDiario[dataIso].erros += 1;
    }
    salvarHistoricoDiario();
  }

  /* ------------------------------------------------------------------------
     Lógica da Revisão Espaçada (Curva do Esquecimento: 1, 7 e 30 dias)
     ------------------------------------------------------------------------ */

  function registrarErroNoCaderno(idQuestao, dataIso = dataHojeISO()) {
    const atual = estado.cadernoErros[idQuestao];
    const totalErros = atual ? (atual.totalErros || 0) + 1 : 1;
    const totalRevisoes = atual ? atual.totalRevisoes || 0 : 0;

    estado.cadernoErros[idQuestao] = {
      dataUltimoErro: dataIso,
      proximaRevisao: somarDiasISO(dataIso, INTERVALOS_REVISAO[0]), // +1 dia
      estagio: 0,
      totalErros,
      totalRevisoes,
      ultimaRevisao: atual ? atual.ultimaRevisao : null,
      dominada: false,
    };
    salvarCadernoErros();
  }

  // Envia manualmente a questão atual para o Caderno de Erros (revisão posterior)
  function enviarQuestaoParaRevisao(idQuestao) {
    const atual = estado.cadernoErros[idQuestao];
    if (atual && !atual.dominada) return false;
    const hoje = dataHojeISO();
    estado.cadernoErros[idQuestao] = {
      dataUltimoErro: hoje,
      proximaRevisao: hoje,
      estagio: 0,
      totalErros: atual ? atual.totalErros || 0 : 0,
      totalRevisoes: atual ? atual.totalRevisoes || 0 : 0,
      ultimaRevisao: atual ? atual.ultimaRevisao : null,
      dominada: false,
      manual: true,
    };
    salvarCadernoErros();
    atualizarBadgeCaderno();
    if (typeof renderizarCadernoDeErros === "function") renderizarCadernoDeErros();
    return true;
  }

  function atualizarBotaoEnviarRevisao(questao) {
    if (!el.btnEnviarRevisao) return;
    const oculto =
      !questao ||
      estado.simulado.ativo ||
      emProvaDominioFechada() ||
      estado.revisaoCaderno.ativa ||
      ehAnulada(questao);
    el.blocoEnviarRevisao.classList.toggle("oculto", oculto);
    if (oculto) return;
    const item = estado.cadernoErros[questao.id];
    const jaNaFila = Boolean(item && !item.dominada);
    el.btnEnviarRevisao.classList.toggle("na-revisao", jaNaFila);
    el.btnEnviarRevisao.setAttribute("aria-disabled", String(jaNaFila));
    el.btnEnviarRevisao.innerHTML = jaNaFila
      ? "✓ Na revisão (Caderno de Erros)"
      : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:6px"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>Enviar para revisão';
  }

  function registrarAcertoEmRevisao(idQuestao) {
    const item = estado.cadernoErros[idQuestao];
    if (!item) return null;

    const hoje = dataHojeISO();
    const proximoEstagio = (item.estagio || 0) + 1;
    item.totalRevisoes = (item.totalRevisoes || 0) + 1;
    item.ultimaRevisao = hoje;

    if (proximoEstagio >= INTERVALOS_REVISAO.length) {
      item.estagio = INTERVALOS_REVISAO.length;
      item.dominada = true;
      item.proximaRevisao = null;
    } else {
      item.estagio = proximoEstagio;
      item.dominada = false;
      item.proximaRevisao = somarDiasISO(hoje, INTERVALOS_REVISAO[proximoEstagio]);
    }

    salvarCadernoErros();
    return item;
  }

  function sincronizarDadosLegados() {
    // Garante que erros antigos já salvos no progresso existam no caderno de erros
    let mudouCaderno = false;
    let mudouHistorico = false;
    const historicoVazio = Object.keys(estado.historicoDiario).length === 0;

    Object.entries(estado.progresso).forEach(([id, reg]) => {
      const q = estado.mapaPorId.get(id);
      if (!q || ehAnulada(q)) return;

      const diaReg = reg.respondidaEm ? String(reg.respondidaEm).slice(0, 10) : dataHojeISO();

      if (!reg.correta && !estado.cadernoErros[id]) {
        estado.cadernoErros[id] = {
          dataUltimoErro: diaReg,
          proximaRevisao: somarDiasISO(diaReg, INTERVALOS_REVISAO[0]),
          estagio: 0,
          totalErros: 1,
          totalRevisoes: 0,
          ultimaRevisao: null,
          dominada: false,
        };
        mudouCaderno = true;
      }

      if (historicoVazio && diaReg) {
        if (!estado.historicoDiario[diaReg]) {
          estado.historicoDiario[diaReg] = { acertos: 0, erros: 0 };
        }
        if (reg.correta) estado.historicoDiario[diaReg].acertos += 1;
        else estado.historicoDiario[diaReg].erros += 1;
        mudouHistorico = true;
      }
    });

    if (mudouCaderno) salvarCadernoErros();
    if (mudouHistorico) salvarHistoricoDiario();
  }

  function obterListasCaderno() {
    const hoje = dataHojeISO();
    const paraHoje = [];
    const ativos = [];
    const dominadas = [];

    Object.entries(estado.cadernoErros).forEach(([id, item]) => {
      const questao = estado.mapaPorId.get(id);
      if (!questao || ehAnulada(questao)) return;

      const entrada = { questao, item };
      if (item.dominada) {
        dominadas.push(entrada);
      } else {
        ativos.push(entrada);
        if (item.proximaRevisao && item.proximaRevisao <= hoje) {
          paraHoje.push(entrada);
        }
      }
    });

    const ordenarPorData = (a, b) =>
      String(a.item.proximaRevisao || "").localeCompare(String(b.item.proximaRevisao || ""));

    paraHoje.sort(ordenarPorData);
    ativos.sort(ordenarPorData);
    dominadas.sort((a, b) =>
      String(b.item.ultimaRevisao || "").localeCompare(String(a.item.ultimaRevisao || ""))
    );

    return { paraHoje, ativos, dominadas };
  }

  function atualizarBadgeCaderno() {
    const { paraHoje } = obterListasCaderno();
    const qtd = paraHoje.length;
    el.badgeRevisaoHoje.textContent = String(qtd);
    el.badgeRevisaoHoje.classList.toggle("oculto", qtd === 0);
  }

  /* ------------------------------------------------------------------------
     Carregamento dos JSONs
     ------------------------------------------------------------------------ */

  async function carregarDados() {
    try {
      let questoes, classificacoes;
      // Carregamento direto sem servidor (file://) via espelhos JS estáticos
      if (Array.isArray(window.UFSM_QUESTOES_DATA) && Array.isArray(window.UFSM_CLASSIFICACAO_DATA)) {
        questoes = window.UFSM_QUESTOES_DATA;
        classificacoes = window.UFSM_CLASSIFICACAO_DATA;
      } else {
        const [respQuestoes, respClassificacao] = await Promise.all([
          fetch("questoes.json"),
          fetch("classificacao.json"),
        ]);

        if (!respQuestoes.ok) {
          throw new Error(`Não foi possível carregar questoes.json (HTTP ${respQuestoes.status}).`);
        }
        if (!respClassificacao.ok) {
          throw new Error(`Não foi possível carregar classificacao.json (HTTP ${respClassificacao.status}).`);
        }

        [questoes, classificacoes] = await Promise.all([
          respQuestoes.json(),
          respClassificacao.json(),
        ]);
      }

      const mapaClassificacao = new Map();
      classificacoes.forEach((item) => mapaClassificacao.set(item.id, item));

      estado.bancoQuestoes = questoes.map((q) => {
        const cls = mapaClassificacao.get(q.id);
        return {
          ...q,
          materia: cls ? cls.materia : q.materia,
          assunto: cls ? cls.assunto : "Geral",
          subassunto: cls ? cls.subassunto : "",
          confianca_classificacao: cls ? cls.confianca : "baixa",
          precisa_revisao: Boolean(q.precisa_revisao),
          revisar_classificacao: cls ? Boolean(cls.revisar_classificacao) : true,
        };
      });

      estado.mapaPorId = new Map(estado.bancoQuestoes.map((q) => [q.id, q]));

      // Limpar eventuais registros inválidos ou de anuladas
      const idsValidos = new Set(
        estado.bancoQuestoes.filter((q) => !ehAnulada(q)).map((q) => q.id)
      );
      let limpou = false;
      Object.keys(estado.progresso).forEach((id) => {
        if (!idsValidos.has(id)) {
          delete estado.progresso[id];
          limpou = true;
        }
      });
      if (limpou) salvarProgresso();

      sincronizarDadosLegados();
      inicializarInterface();
    } catch (erro) {
      el.painelEstado.classList.add("erro");
      el.mensagemEstado.innerHTML = `
        <strong>Não foi possível carregar os arquivos JSON.</strong><br>
        ${erro.message}<br><br>
        Execute o arquivo <code>abrir_site.bat</code> ou inicie um servidor local na pasta do projeto:
        <code>py -m http.server 8000</code> e acesse <code>http://localhost:8000</code>.
      `;
    }
  }

  /* ------------------------------------------------------------------------
     Preenchimento de filtros
     ------------------------------------------------------------------------ */

  function atualizarOpcoesProvaDoAno() {
    const anoSel = estado.filtros.ano;
    const provasDoAno = [
      ...new Set(
        estado.bancoQuestoes
          .filter((q) => String(q.ano) === String(anoSel))
          .map((q) => String(q.prova))
      ),
    ].sort((a, b) => Number(a) - Number(b));

    el.filtroProva.innerHTML = "";
    provasDoAno.forEach((prova) => {
      const opt = document.createElement("option");
      opt.value = prova;
      if (String(anoSel) === "2023") {
        opt.textContent = prova === "1" ? "Prova 1 (Manhã · 56q)" : "Prova 2 (Tarde · 30q + Redação)";
      } else {
        opt.textContent = `Prova ${prova} (P${prova})`;
      }
      el.filtroProva.appendChild(opt);
    });

    if (!provasDoAno.includes(estado.filtros.prova)) {
      estado.filtros.prova = provasDoAno[0] || "";
    }
    el.filtroProva.value = estado.filtros.prova;
  }

  function popularFiltrosIniciais() {
    const anos = [...new Set(estado.bancoQuestoes.map((q) => String(q.ano)))].sort(
      (a, b) => Number(b) - Number(a)
    );

    el.filtroAno.innerHTML = "";
    anos.forEach((ano) => {
      const opt = document.createElement("option");
      opt.value = ano;
      opt.textContent = ano === "2023" ? "2023 (Extraordinário)" : ano;
      el.filtroAno.appendChild(opt);
    });
    if (!anos.includes(estado.filtros.ano)) estado.filtros.ano = anos[0] || "";
    el.filtroAno.value = estado.filtros.ano;

    el.filtroAnoConteudo.innerHTML = `<option value="todos">Todos os anos (2023–2026)</option>`;
    anos.forEach((ano) => {
      const opt = document.createElement("option");
      opt.value = ano;
      opt.textContent = ano === "2023" ? "2023 (Extraordinário)" : ano;
      el.filtroAnoConteudo.appendChild(opt);
    });
    el.filtroAnoConteudo.value = anos.includes(estado.filtros.anoConteudo)
      ? estado.filtros.anoConteudo
      : "todos";

    atualizarOpcoesProvaDoAno();

    el.filtroIdioma.value = estado.filtros.idioma;
    el.filtroStatusProva.value = estado.filtros.statusProva;
    el.filtroStatusConteudo.value = estado.filtros.statusConteudo;

    const contagemMaterias = new Map();
    estado.bancoQuestoes.forEach((q) => {
      contagemMaterias.set(q.materia, (contagemMaterias.get(q.materia) || 0) + 1);
    });
    const materias = [...contagemMaterias.keys()].sort((a, b) => a.localeCompare(b, "pt-BR"));

    el.filtroMateria.innerHTML = "";
    materias.forEach((materia) => {
      const opt = document.createElement("option");
      opt.value = materia;
      opt.textContent = `${materia} (${contagemMaterias.get(materia)})`;
      el.filtroMateria.appendChild(opt);
    });
    if (!materias.includes(estado.filtros.materia)) estado.filtros.materia = materias[0] || "";
    el.filtroMateria.value = estado.filtros.materia;

    popularFiltroAssuntos();
  }

  function popularFiltroAssuntos() {
    const materiaSelecionada = estado.filtros.materia;
    const questoesDaMateria = estado.bancoQuestoes.filter((q) => q.materia === materiaSelecionada);

    const contagemAssuntos = new Map();
    questoesDaMateria.forEach((q) => {
      contagemAssuntos.set(q.assunto, (contagemAssuntos.get(q.assunto) || 0) + 1);
    });

    const assuntos = [...contagemAssuntos.keys()].sort((a, b) => a.localeCompare(b, "pt-BR"));
    el.filtroAssunto.innerHTML = "";

    const optTodos = document.createElement("option");
    optTodos.value = "todos";
    optTodos.textContent = `Todos os assuntos (${questoesDaMateria.length})`;
    el.filtroAssunto.appendChild(optTodos);

    assuntos.forEach((assunto) => {
      const opt = document.createElement("option");
      opt.value = assunto;
      opt.textContent = `${assunto} (${contagemAssuntos.get(assunto)})`;
      el.filtroAssunto.appendChild(opt);
    });

    if (estado.filtros.assunto !== "todos" && !assuntos.includes(estado.filtros.assunto)) {
      estado.filtros.assunto = "todos";
    }
    el.filtroAssunto.value = estado.filtros.assunto;
  }

  /* ------------------------------------------------------------------------
     Estatísticas e cabeçalho
     ------------------------------------------------------------------------ */

  function calcularEstatisticas(lista) {
    let totalValidas = 0;
    let totalAnuladas = 0;
    let respondidas = 0;
    let acertos = 0;
    let erros = 0;

    lista.forEach((q) => {
      if (ehAnulada(q)) {
        totalAnuladas += 1;
        return;
      }
      totalValidas += 1;
      const registro = estado.progresso[q.id];
      if (registro) {
        respondidas += 1;
        if (registro.correta) acertos += 1;
        else erros += 1;
      }
    });

    const aproveitamento = respondidas > 0 ? Math.round((acertos / respondidas) * 100) : 0;
    return { totalValidas, totalAnuladas, respondidas, acertos, erros, aproveitamento };
  }

  function atualizarResumoGlobal() {
    const stats = calcularEstatisticas(estado.bancoQuestoes);
    const comb = window.UFSMCore ? window.UFSMCore.getCombinedStats() : null;
    const medResp = comb ? (comb.medtrack.respondidas || 0) : 0;
    const totalResp = stats.respondidas + medResp;
    const totalAcertos = stats.acertos + (comb ? (comb.medtrack.acertos || 0) : 0);
    const totalErros = stats.erros + (comb ? (comb.medtrack.erros || 0) : 0);
    const aprov = totalResp > 0 ? Math.round((totalAcertos / totalResp) * 100) : 0;
    if (el.globalRespondidas) el.globalRespondidas.textContent = medResp > 0 ? `${totalResp} (${stats.respondidas}/${stats.totalValidas} banco)` : `${stats.respondidas} / ${stats.totalValidas}`;
    if (el.globalAcertos) el.globalAcertos.textContent = String(totalAcertos);
    if (el.globalErros) el.globalErros.textContent = String(totalErros);
    if (el.globalAproveitamento) el.globalAproveitamento.textContent = `${aprov}%`;
    atualizarBadgeCaderno();
  }

  function atualizarAvatarCabecalhoEPerfil() {
    const iniciais = obterIniciais(estado.perfil.nome);
    if (el.headerNome) el.headerNome.textContent = estado.perfil.nome;

    const preencherAvatar = (alvo) => {
      if (!alvo) return;
      alvo.innerHTML = "";
      if (estado.perfil.foto) {
        const img = document.createElement("img");
        img.src = estado.perfil.foto;
        img.alt = `Foto de ${estado.perfil.nome}`;
        alvo.appendChild(img);
      } else {
        alvo.textContent = iniciais;
      }
    };

    preencherAvatar(el.headerAvatar);
    preencherAvatar(el.perfilAvatar);
    if (el.btnRemoverFoto) el.btnRemoverFoto.classList.toggle("oculto", !estado.perfil.foto);
  }

  function emProvaDominioFechada() {
    return Boolean(estado.desafio.ativo && estado.desafio.modoDominio && !estado.desafio.finalizado);
  }

  /* ------------------------------------------------------------------------
     Navegação entre as 5 abas principais + Desafios de Domínio/Temáticos
     ------------------------------------------------------------------------ */

  function alternarModo(novoModo, opcoes = {}) {
    if (!["prova", "conteudo", "simulados", "caderno", "perfil"].includes(novoModo)) return;

    // Se houver simulado ativo, pedir confirmação antes de sair
    if (estado.simulado.ativo && !opcoes.forcar) {
      const sair = confirm(
        "Há um simulado cronometrado em andamento. Deseja cancelar o simulado e trocar de aba?"
      );
      if (!sair) return;
      encerrarTimerSimulado();
      estado.simulado.ativo = false;
    }

    // Se houver Prova de Domínio fechada em andamento, pedir confirmação antes de sair
    if (emProvaDominioFechada() && !opcoes.forcar && !opcoes.manterDesafio) {
      const sairDes = confirm(
        "Há uma Prova de Domínio em andamento. Deseja sair e descartar esta tentativa?"
      );
      if (!sairDes) return;
    }

    // Encerrar modo de revisão do caderno ou desafio se o usuário clicou em outra aba
    if (!opcoes.manterRevisaoCaderno) {
      estado.revisaoCaderno.ativa = false;
    }
    if (!opcoes.manterDesafio) {
      estado.desafio.ativo = false;
      if (el.barraDesafioAtivo) el.barraDesafioAtivo.classList.add("oculto");
    }

    // Esconder resultado anterior de simulado ao trocar de aba
    el.painelResultadoSimulado.classList.add("oculto");
    el.barraSimulado.classList.add("oculto");
    estado.relatorioSimuladoAtivo = null;
    // Saiu da tela de questão (ou vai recomeçá-la): remove as ferramentas de estudo
    if (window.FerramentasQuestao) window.FerramentasQuestao.desmontar();
    if (el.painelAnaliseBloco) el.painelAnaliseBloco.classList.add("oculto");

    estado.modo = novoModo;
    salvarFiltros();

    // Atualizar estado visual das 5 abas
    const mapaAbas = {
      prova: el.abaProva,
      conteudo: el.abaConteudo,
      simulados: el.abaSimulados,
      caderno: el.abaCaderno,
      perfil: el.abaPerfil,
    };
    Object.entries(mapaAbas).forEach(([chave, botao]) => {
      if (!botao) return;
      const ativa = chave === novoModo;
      botao.classList.toggle("ativa", ativa);
      botao.setAttribute("aria-selected", String(ativa));
    });

    const emEstudo =
      novoModo === "prova" ||
      novoModo === "conteudo" ||
      estado.revisaoCaderno.ativa ||
      estado.desafio.ativo;
    el.secaoEstudo.classList.toggle("oculto", !emEstudo);
    if (el.secaoSimulados) {
      el.secaoSimulados.classList.toggle(
        "oculto",
        novoModo !== "simulados" || estado.revisaoCaderno.ativa || estado.desafio.ativo
      );
    }
    el.secaoCaderno.classList.toggle(
      "oculto",
      novoModo !== "caderno" || estado.revisaoCaderno.ativa || estado.desafio.ativo
    );
    el.secaoPerfil.classList.toggle("oculto", novoModo !== "perfil" || estado.desafio.ativo);

    if (estado.desafio.ativo) {
      el.painelFiltros.classList.add("oculto");
      el.barraRevisaoCaderno.classList.add("oculto");
      renderizarBarraDesafioAtivo();
      renderizarMapa();
      renderizarQuestaoAtual();
      return;
    }

    if (estado.revisaoCaderno.ativa) {
      el.painelFiltros.classList.add("oculto");
      el.barraRevisaoCaderno.classList.remove("oculto");
      renderizarMapa();
      renderizarQuestaoAtual();
      return;
    }

    el.barraRevisaoCaderno.classList.add("oculto");
    el.painelFiltros.classList.remove("oculto");

    if (novoModo === "prova") {
      el.filtrosProva.classList.remove("oculto");
      el.filtrosConteudo.classList.add("oculto");
      el.btnIniciarSimulado.classList.remove("oculto");
      aplicarFiltros(opcoes.manterIdAtual || null);
    } else if (novoModo === "conteudo") {
      el.filtrosProva.classList.add("oculto");
      el.filtrosConteudo.classList.remove("oculto");
      el.btnIniciarSimulado.classList.add("oculto");
      aplicarFiltros(opcoes.manterIdAtual || null);
    } else if (novoModo === "simulados") {
      renderizarCatalogoSimulados();
    } else if (novoModo === "caderno") {
      renderizarCadernoDeErros();
    } else if (novoModo === "perfil") {
      renderizarTelaPerfil();
    }
  }

  function iniciarDesafioQuestoes({
    titulo = "Desafio de Questões",
    subtitulo = "",
    idsQuestoes = [],
    modoDominio = false,
    metaAcertos = 4,
    chaveDesafio = "",
    materiaAlvo = null,
  } = {}) {
    const questoes = idsQuestoes
      .map((id) => estado.mapaPorId.get(id))
      .filter((q) => Boolean(q) && !ehAnulada(q));
    if (questoes.length === 0) return;

    if (estado.simulado.ativo) {
      const sair = confirm("Há um simulado em andamento. Deseja cancelá-lo para iniciar o desafio?");
      if (!sair) return;
      encerrarTimerSimulado();
      estado.simulado.ativo = false;
    }

    estado.revisaoCaderno.ativa = false;
    estado.desafio = {
      ativo: true,
      modoDominio: Boolean(modoDominio),
      finalizado: false,
      titulo,
      subtitulo,
      questoes,
      respostas: {},
      metaAcertos: metaAcertos || Math.ceil(questoes.length * 0.8),
      chaveDesafio: chaveDesafio || "",
      materiaAlvo: materiaAlvo || null,
      resumoFinal: null,
    };
    estado.questoesFiltradas = questoes;
    estado.indiceAtual = 0;

    alternarModo("conteudo", { forcar: true, manterDesafio: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function encerrarDesafioAtivo() {
    if (emProvaDominioFechada()) {
      const ok = confirm("Deseja sair antes de finalizar a Prova de Domínio?");
      if (!ok) return;
    }
    const eraDominio = estado.desafio.modoDominio;
    estado.desafio.ativo = false;
    if (el.barraDesafioAtivo) el.barraDesafioAtivo.classList.add("oculto");
    if (eraDominio && window.UFSMGamificacao) {
      window.UFSMGamificacao.abrirCentralDesafiosNoPerfil();
    } else {
      alternarModo("conteudo", { forcar: true });
    }
  }

  function finalizarProvaDominioAtiva() {
    if (!emProvaDominioFechada()) return;
    const qs = estado.desafio.questoes;
    const faltam = qs.filter((q) => !estado.desafio.respostas[q.id]).length;
    if (faltam > 0) {
      const confirmar = confirm(
        `Você deixou ${faltam} questão(ões) sem marcação na Prova de Domínio. Deseja finalizar mesmo assim?`
      );
      if (!confirmar) return;
    }

    const hoje = dataHojeISO();
    let acertos = 0;
    qs.forEach((q) => {
      const marcada = estado.desafio.respostas[q.id] || null;
      const gab = String(q.gabarito || "").toLowerCase();
      const correta = Boolean(marcada && marcada === gab);
      if (marcada) {
        estado.progresso[q.id] = {
          alternativa: marcada,
          correta,
          respondidaEm: new Date().toISOString(),
        };
        registrarEventoHistorico(correta, hoje);
      }
      if (correta) {
        acertos += 1;
        if (estado.cadernoErros[q.id] && !estado.cadernoErros[q.id].dominada) {
          registrarAcertoEmRevisao(q.id);
        }
      } else {
        registrarErroNoCaderno(q.id, hoje);
      }
    });

    salvarProgresso();
    const total = qs.length;
    const pct = total > 0 ? Math.round((acertos / total) * 100) : 0;
    const aprovado = acertos >= estado.desafio.metaAcertos;

    estado.desafio.finalizado = true;
    estado.desafio.resumoFinal = { acertos, total, pct, aprovado };

    document.dispatchEvent(
      new CustomEvent("ufsm:desafio-dominio-concluido", {
        detail: {
          materia: estado.desafio.materiaAlvo,
          acertos,
          total,
          aprovado,
        },
      })
    );

    atualizarResumoGlobal();
    renderizarBarraDesafioAtivo();
    renderizarMapa();
    renderizarQuestaoAtual();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderizarBarraDesafioAtivo() {
    if (!el.barraDesafioAtivo) return;
    if (!estado.desafio.ativo) {
      el.barraDesafioAtivo.classList.add("oculto");
      return;
    }
    el.barraDesafioAtivo.classList.remove("oculto");
    const d = estado.desafio;

    if (d.modoDominio && !d.finalizado) {
      const marcadas = d.questoes.filter((q) => Boolean(d.respostas[q.id])).length;
      const todasMarcadas = marcadas === d.questoes.length;
      el.barraDesafioAtivo.innerHTML = `
        <div class="desafio-ativo-topo">
          <div>
            <div class="flex-linha" style="gap:8px;margin-bottom:4px">
              <span class="pill amber">Prova de Domínio · Sem gabarito imediato</span>
              <span class="pill">${marcadas} de ${d.questoes.length} marcadas</span>
            </div>
            <strong>${d.titulo}</strong>
            <p class="texto-suave texto-pequeno">${d.subtitulo}</p>
          </div>
          <div class="flex-linha" style="gap:8px">
            <button type="button" class="${todasMarcadas ? "botao-primario" : "botao-secundario"} botao-pequeno" id="btn-concluir-dominio-barra">
              Concluir e verificar (${marcadas}/${d.questoes.length})
            </button>
            <button type="button" class="botao-texto botao-perigo" id="btn-sair-desafio-barra">
              Cancelar
            </button>
          </div>
        </div>
      `;
    } else if (d.modoDominio && d.finalizado && d.resumoFinal) {
      const r = d.resumoFinal;
      el.barraDesafioAtivo.innerHTML = `
        <div class="desafio-ativo-topo ${r.aprovado ? "dominio-aprovado" : "dominio-reprovado"}">
          <div>
            <div class="flex-linha" style="gap:8px;margin-bottom:4px">
              <span class="pill ${r.aprovado ? "green" : "rose"}">
                ${r.aprovado ? "✓ Selo de Domínio Verificado Conquistado!" : "Meta de 80% não atingida nesta tentativa"}
              </span>
              <span class="pill">${r.acertos}/${r.total} acertos (${r.pct}%)</span>
            </div>
            <strong>${d.titulo} — Correção liberada</strong>
            <p class="texto-suave texto-pequeno">
              ${
                r.aprovado
                  ? `Excelente! Você demonstrou domínio consistente em ${d.materiaAlvo}. Navegue pelas questões abaixo para conferir o gabarito oficial.`
                  : `Você acertou ${r.acertos} de ${r.total} (mínimo exigido: ${d.metaAcertos}). As questões erradas entraram no Caderno de Erros — revise-as abaixo e tente uma nova bateria.`
              }
            </p>
          </div>
          <div class="flex-linha" style="gap:8px">
            ${
              !r.aprovado && d.materiaAlvo
                ? `<button type="button" class="botao-primario botao-pequeno" id="btn-repetir-dominio-barra">Nova tentativa (5q)</button>`
                : ""
            }
            <button type="button" class="botao-secundario botao-pequeno" id="btn-sair-desafio-barra">
              Voltar à Central de Desafios
            </button>
          </div>
        </div>
      `;
    } else {
      // Caderno Temático do Edital
      const stats = calcularEstatisticas(d.questoes);
      el.barraDesafioAtivo.innerHTML = `
        <div class="desafio-ativo-topo">
          <div>
            <div class="flex-linha" style="gap:8px;margin-bottom:4px">
              <span class="pill accent">Desafio Temático do Edital</span>
              <span class="pill green">${stats.acertos} acertos · ${stats.respondidas}/${stats.totalValidas} feitas</span>
            </div>
            <strong>${d.titulo}</strong>
            <p class="texto-suave texto-pequeno">${d.subtitulo}</p>
          </div>
          <div class="flex-linha" style="gap:8px">
            <button type="button" class="botao-secundario botao-pequeno" id="btn-sair-desafio-barra">
              ← Encerrar caderno temático
            </button>
          </div>
        </div>
      `;
    }

    const btnConc = document.getElementById("btn-concluir-dominio-barra");
    if (btnConc) btnConc.addEventListener("click", finalizarProvaDominioAtiva);
    const btnRep = document.getElementById("btn-repetir-dominio-barra");
    if (btnRep && window.UFSMGamificacao && d.materiaAlvo) {
      btnRep.addEventListener("click", () => window.UFSMGamificacao.iniciarProvaDominioMateria(d.materiaAlvo));
    }
    const btnSair = document.getElementById("btn-sair-desafio-barra");
    if (btnSair) btnSair.addEventListener("click", encerrarDesafioAtivo);
  }

  /* ------------------------------------------------------------------------
     Filtragem nos modos de estudo (Por prova / Por conteúdo)
     ------------------------------------------------------------------------ */

  function atendeFiltroStatus(questao, statusSelecionado) {
    if (statusSelecionado === "todas") return true;
    if (ehAnulada(questao)) return statusSelecionado === "nao_respondidas";
    const registro = estado.progresso[questao.id];
    if (statusSelecionado === "nao_respondidas") return !registro;
    if (statusSelecionado === "acertos") return Boolean(registro && registro.correta);
    if (statusSelecionado === "erros") return Boolean(registro && !registro.correta);
    return true;
  }

  function obterQuestoesDaProvaAtual(ignorarStatus = false) {
    return estado.bancoQuestoes.filter((q) => {
      if (String(q.ano) !== estado.filtros.ano) return false;
      if (String(q.prova) !== estado.filtros.prova) return false;
      if (estado.filtros.idioma !== "todos" && q.idioma && q.idioma !== estado.filtros.idioma) {
        return false;
      }
      if (ignorarStatus) return true;
      return atendeFiltroStatus(q, estado.filtros.statusProva);
    });
  }

  function aplicarFiltros(manterIdAtual = null) {
    let lista = [];
    if (estado.modo === "prova") {
      lista = obterQuestoesDaProvaAtual(false);
    } else {
      lista = estado.bancoQuestoes.filter((q) => {
        if (q.materia !== estado.filtros.materia) return false;
        if (estado.filtros.assunto !== "todos" && q.assunto !== estado.filtros.assunto) {
          return false;
        }
        if (
          estado.filtros.anoConteudo !== "todos" &&
          String(q.ano) !== estado.filtros.anoConteudo
        ) {
          return false;
        }
        return atendeFiltroStatus(q, estado.filtros.statusConteudo);
      });
    }

    estado.questoesFiltradas = lista;

    if (manterIdAtual) {
      const novoIndice = lista.findIndex((q) => q.id === manterIdAtual);
      estado.indiceAtual = novoIndice >= 0 ? novoIndice : 0;
    } else {
      estado.indiceAtual = 0;
    }

    atualizarResumoGlobal();
    atualizarResumoFiltro();
    renderizarMapa();
    renderizarQuestaoAtual();
    salvarFiltros();
  }

  function atualizarResumoFiltro() {
    const total = estado.questoesFiltradas.length;
    const stats = calcularEstatisticas(estado.questoesFiltradas);

    el.contadorFiltradas.textContent =
      total === 1 ? "1 questão encontrada" : `${total} questões encontradas`;

    const partes = [`${stats.respondidas} de ${stats.totalValidas} respondidas`];
    if (stats.respondidas > 0) {
      partes.push(`${stats.acertos} acerto(s)`);
      partes.push(`${stats.erros} erro(s)`);
      partes.push(`${stats.aproveitamento}% de aproveitamento`);
    }
    if (stats.totalAnuladas > 0) {
      partes.push(stats.totalAnuladas === 1 ? "1 anulada" : `${stats.totalAnuladas} anuladas`);
    }

    el.detalheProgressoFiltro.textContent = `• ${partes.join(" · ")}`;
  }

  /* ------------------------------------------------------------------------
     Mapa de navegação e renderização de questão
     ------------------------------------------------------------------------ */

  function renderizarMapa() {
    el.gradeMapa.innerHTML = "";
    const lista = estado.simulado.ativo ? estado.simulado.questoes : estado.questoesFiltradas;

    if (lista.length === 0) {
      el.painelMapa.classList.add("oculto");
      return;
    }

    el.painelMapa.classList.remove("oculto");

    const modoFechado = estado.simulado.ativo || emProvaDominioFechada();

    if (modoFechado) {
      el.mapaTitulo.textContent = estado.simulado.ativo
        ? "Mapa do simulado"
        : "Mapa da Prova de Domínio (correção ao concluir)";
      el.legendaMapa.innerHTML = `
        <span><i class="ponto ponto-atual"></i>Atual</span>
        <span><i class="ponto ponto-marcada"></i>● Marcada</span>
        <span><i class="ponto ponto-anulada"></i>Anulada</span>
      `;
    } else {
      el.mapaTitulo.textContent = estado.revisaoCaderno.ativa
        ? "Fila de revisão espaçada"
        : estado.desafio.ativo
          ? "Mapa do desafio"
          : "Caderno de prova — navegação";
      el.legendaMapa.innerHTML = `
        <span><i class="ponto ponto-atual"></i>Atual</span>
        <span><i class="ponto ponto-acerto"></i>✓ Acerto</span>
        <span><i class="ponto ponto-erro"></i>✗ Erro</span>
        <span><i class="ponto ponto-anulada"></i>Anulada</span>
      `;
    }

    const fragmento = document.createDocumentFragment();
    lista.forEach((questao, indice) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "item-mapa";
      const rotuloBase = formatarEtiquetaMapa(questao, indice);
      btn.textContent = rotuloBase;
      btn.title = `${questao.ano} P${questao.prova} ${formatarNumeroQuestao(questao)} — ${questao.materia}`;

      if (ehAnulada(questao)) {
        btn.classList.add("anulada");
      } else if (estado.simulado.ativo) {
        if (estado.simulado.respostas[questao.id]) {
          btn.classList.add("marcada");
          btn.textContent = `${rotuloBase}•`;
        }
      } else if (emProvaDominioFechada()) {
        if (estado.desafio.respostas[questao.id]) {
          btn.classList.add("marcada");
          btn.textContent = `${rotuloBase}•`;
        }
      } else {
        const registro = estado.progresso[questao.id];
        if (registro) {
          btn.classList.add(registro.correta ? "acerto" : "erro");
          btn.textContent = `${rotuloBase}${registro.correta ? "✓" : "✗"}`;
          btn.title += registro.correta ? " (✓ Acerto)" : " (✗ Erro)";
        }
      }

      if (indice === estado.indiceAtual) {
        btn.classList.add("atual");
        btn.setAttribute("aria-current", "step");
      }

      btn.addEventListener("click", () => {
        estado.indiceAtual = indice;
        if (estado.revisaoCaderno.ativa) {
          estado.revisaoCaderno.aguardandoResposta = true;
        }
        renderizarMapa();
        renderizarQuestaoAtual();
      });

      fragmento.appendChild(btn);
    });

    el.gradeMapa.appendChild(fragmento);
  }

  function obterQuestaoAtual() {
    const lista = estado.simulado.ativo ? estado.simulado.questoes : estado.questoesFiltradas;
    return lista[estado.indiceAtual] || null;
  }

  function renderizarQuestaoAtual() {
    const lista = estado.simulado.ativo ? estado.simulado.questoes : estado.questoesFiltradas;

    if (lista.length === 0) {
      el.cartaoQuestao.classList.add("oculto");
      el.estadoVazio.classList.remove("oculto");
      if (window.FerramentasQuestao) window.FerramentasQuestao.desmontar();
      return;
    }

    el.estadoVazio.classList.add("oculto");
    el.cartaoQuestao.classList.remove("oculto");

    const questao = lista[estado.indiceAtual];
    const anulada = ehAnulada(questao);

    // No simulado, na Prova de Domínio aberta ou na revisão do caderno aguardando resposta, não mostra o gabarito ainda
    let registroSalvo = null;
    if (!estado.simulado.ativo && !emProvaDominioFechada() && !anulada) {
      if (!(estado.revisaoCaderno.ativa && estado.revisaoCaderno.aguardandoResposta)) {
        registroSalvo = estado.progresso[questao.id] || null;
      }
    }

    if (estado.simulado.ativo) {
      estado.alternativaSelecionada = estado.simulado.respostas[questao.id] || null;
    } else if (emProvaDominioFechada()) {
      estado.alternativaSelecionada = estado.desafio.respostas[questao.id] || null;
    } else {
      estado.alternativaSelecionada = registroSalvo ? registroSalvo.alternativa : null;
    }

    estado.mostrarRecorte = devePriorizarRecorte(questao) && Boolean(questao.imagem_questao_completa);
    estado.textoBaseAberto = true;
    estado.textoBaseComoTexto = !questao.imagem_texto_base;

    el.qIdentificacao.textContent = `${questao.ano} • P${questao.prova} • ${formatarNumeroQuestao(questao)}`;
    el.qMateria.textContent = questao.materia;
    el.qAssunto.textContent = questao.assunto;
    el.qSubassunto.textContent = questao.subassunto ? `Tema específico: ${questao.subassunto}` : "";
    el.qSubassunto.classList.toggle("oculto", !questao.subassunto);

    el.qBadgeAnulada.classList.toggle("oculto", !anulada);
    el.qBadgeRevisaoClassificacao.classList.toggle(
      "oculto",
      !questao.revisar_classificacao || estado.simulado.ativo
    );
    el.avisoAnulada.classList.toggle("oculto", !anulada);

    el.qPosicao.textContent = `${estado.indiceAtual + 1} de ${lista.length}`;
    el.btnAlternarRecorte.classList.toggle("oculto", !questao.imagem_questao_completa);

    if (estado.revisaoCaderno.ativa) {
      const itemCad = estado.cadernoErros[questao.id];
      const estagio = itemCad ? itemCad.estagio || 0 : 0;
      const dias = INTERVALOS_REVISAO[Math.min(estagio, INTERVALOS_REVISAO.length - 1)];
      el.revisaoCadernoInfo.textContent = `Questão ${estado.indiceAtual + 1} de ${lista.length} — ciclo atual: ${dias} dia(s)`;
    }

    // Tabela Periódica oficial: visível EXCLUSIVAMENTE nas questões de Química
    if (el.blocoTabelaPeriodica) {
      const ehQuimica = String(questao.materia || "").trim().toLowerCase() === "química";
      el.blocoTabelaPeriodica.classList.toggle("oculto", !ehQuimica);
      if (el.conteudoTabelaPeriodica) el.conteudoTabelaPeriodica.classList.add("oculto");
      if (el.btnToggleTabelaPeriodica) {
        el.btnToggleTabelaPeriodica.setAttribute("aria-expanded", "false");
        const sp = el.btnToggleTabelaPeriodica.querySelector("span");
        if (sp) sp.textContent = "Consultar Tabela Periódica";
      }
    }

    renderizarTextoBase(questao);
    atualizarExibicaoEnunciado(questao);
    renderizarAlternativas(questao, registroSalvo);
    atualizarBotoesResposta(questao, registroSalvo);

    el.btnAnterior.disabled = estado.indiceAtual === 0;
    el.btnProxima.disabled = estado.indiceAtual >= lista.length - 1;
    atualizarBotaoEnviarRevisao(questao);
  }

  function renderizarTextoBase(questao) {
    const temTextoBase = Boolean(questao.texto_base || questao.imagem_texto_base);
    el.blocoTextoBase.classList.toggle("oculto", !temTextoBase);
    if (!temTextoBase) return;

    const temAmbos = Boolean(questao.texto_base && questao.imagem_texto_base);
    el.btnAlternarBaseModo.classList.toggle("oculto", !temAmbos);
    atualizarConteudoTextoBase(questao);
  }

  function atualizarConteudoTextoBase(questao) {
    el.btnToggleTextoBase.setAttribute("aria-expanded", String(estado.textoBaseAberto));
    el.rotuloTextoBase.textContent = estado.textoBaseAberto
      ? "Ocultar texto de apoio"
      : "Mostrar texto de apoio";
    el.conteudoTextoBase.classList.toggle("oculto", !estado.textoBaseAberto);

    if (!estado.textoBaseAberto) return;

    el.conteudoTextoBase.innerHTML = "";
    if (questao.imagem_texto_base && !estado.textoBaseComoTexto) {
      el.btnAlternarBaseModo.textContent = "Ver texto corrido";
      const figura = document.createElement("figure");
      figura.className = "figura-questao";

      const img = document.createElement("img");
      img.src = questao.imagem_texto_base;
      img.alt = "Texto de apoio original da prova";
      img.loading = "lazy";
      img.addEventListener("click", () => abrirModalImagem(img.src, img.alt));

      const legenda = document.createElement("figcaption");
      legenda.textContent = "Texto de apoio original (clique para ampliar).";

      figura.appendChild(img);
      figura.appendChild(legenda);
      el.conteudoTextoBase.appendChild(figura);
    } else {
      el.btnAlternarBaseModo.textContent = "Ver imagem com numeração";
      renderizarParagrafos(el.conteudoTextoBase, questao.texto_base);
    }
  }

  function atualizarExibicaoEnunciado(questao) {
    const exibirRecorte = estado.mostrarRecorte && Boolean(questao.imagem_questao_completa);
    const recorteRecomendado = devePriorizarRecorte(questao);

    el.avisoRecortePrioritario.classList.toggle("oculto", !(exibirRecorte && recorteRecomendado));
    el.btnAlternarRecorte.textContent = exibirRecorte
      ? "Ver texto extraído"
      : "Ver recorte da prova";

    if (exibirRecorte) {
      el.blocoRecorteCompleto.classList.remove("oculto");
      el.blocoEnunciadoTexto.classList.add("oculto");
      el.imgRecorteCompleto.src = questao.imagem_questao_completa;
    } else {
      el.blocoRecorteCompleto.classList.add("oculto");
      el.blocoEnunciadoTexto.classList.remove("oculto");
      renderizarParagrafos(el.qEnunciado, questao.enunciado);

      el.qImagens.innerHTML = "";
      const listaImagens = Array.isArray(questao.imagens) ? questao.imagens : [];
      if (listaImagens.length > 0) {
        el.qImagens.classList.remove("oculto");
        listaImagens.forEach((caminho, idx) => {
          const figura = document.createElement("figure");
          figura.className = "figura-questao";

          const img = document.createElement("img");
          img.src = caminho;
          img.alt = `Figura ${idx + 1} da questão ${formatarNumeroQuestao(questao)}`;
          img.loading = "lazy";
          img.addEventListener("click", () => abrirModalImagem(img.src, img.alt));

          const legenda = document.createElement("figcaption");
          legenda.textContent = "Clique na imagem para ampliar.";

          figura.appendChild(img);
          figura.appendChild(legenda);
          el.qImagens.appendChild(figura);
        });
      } else {
        el.qImagens.classList.add("oculto");
      }
    }
  }

  function renderizarAlternativas(questao, registroSalvo) {
    el.listaAlternativas.innerHTML = "";
    const anulada = ehAnulada(questao);
    const jaRespondida = Boolean(registroSalvo);
    const gabarito = String(questao.gabarito || "").toLowerCase();
    const usarRotuloCurto = estado.mostrarRecorte && Boolean(questao.alternativas_em_imagem);

    const modoFechado = estado.simulado.ativo || emProvaDominioFechada();

    if (anulada) {
      el.tituloAlternativas.textContent = "Cartão-resposta · Questão anulada (apenas consulta)";
    } else if (estado.simulado.ativo) {
      el.tituloAlternativas.textContent = usarRotuloCurto
        ? "Cartão-resposta do simulado (conforme recorte acima)"
        : "Cartão-resposta do simulado (gabarito ao finalizar)";
    } else if (emProvaDominioFechada()) {
      el.tituloAlternativas.textContent = usarRotuloCurto
        ? "Prova de Domínio · Marque conforme o recorte (gabarito ao concluir as 5q)"
        : "Prova de Domínio · Marque sua alternativa (correção liberada ao concluir)";
    } else {
      el.tituloAlternativas.textContent = usarRotuloCurto
        ? "Cartão-resposta · Marque a bolinha correspondente ao recorte"
        : "Cartão-resposta · Selecione uma alternativa";
    }

    const alternativasObj = questao.alternativas || {};
    const letras = LETRAS_ALTERNATIVAS.filter((l) => l in alternativasObj);
    const letrasParaMostrar = letras.length > 0 ? letras : LETRAS_ALTERNATIVAS;

    letrasParaMostrar.forEach((letra) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "alternativa-btn";
      btn.dataset.letra = letra;
      btn.disabled = anulada || (!modoFechado && jaRespondida);

      const spanLetra = document.createElement("span");
      spanLetra.className = "alternativa-letra";
      spanLetra.textContent = letra.toUpperCase();

      const divCorpo = document.createElement("div");
      divCorpo.className = "alternativa-corpo";

      const spanTexto = document.createElement("span");
      spanTexto.className = "alternativa-texto";
      spanTexto.textContent = usarRotuloCurto
        ? `Alternativa ${letra.toUpperCase()}`
        : alternativasObj[letra] || `Alternativa ${letra.toUpperCase()}`;

      divCorpo.appendChild(spanTexto);

      if (!modoFechado && jaRespondida) {
        if (letra === gabarito) {
          btn.classList.add("correta");
          const selo = document.createElement("span");
          selo.className = "alternativa-status-selo selo-correta";
          selo.textContent =
            letra === registroSalvo.alternativa ? "✓ Resposta correta" : "✓ Gabarito oficial";
          divCorpo.appendChild(selo);
        } else if (letra === registroSalvo.alternativa && !registroSalvo.correta) {
          btn.classList.add("incorreta");
          const selo = document.createElement("span");
          selo.className = "alternativa-status-selo selo-incorreta";
          selo.textContent = "✗ Sua marcação · Incorreta";
          divCorpo.appendChild(selo);
        }
      } else if (estado.alternativaSelecionada === letra) {
        btn.classList.add("selecionada");
      }

      btn.appendChild(spanLetra);
      btn.appendChild(divCorpo);

      if (!anulada && (modoFechado || !jaRespondida)) {
        btn.addEventListener("click", () => {
          estado.alternativaSelecionada = letra;
          if (estado.simulado.ativo) {
            estado.simulado.respostas[questao.id] = letra;
            atualizarProgressoSimulado();
            renderizarMapa();
          } else if (emProvaDominioFechada()) {
            estado.desafio.respostas[questao.id] = letra;
            renderizarBarraDesafioAtivo();
            renderizarMapa();
            atualizarBotoesResposta(questao, null);
          } else {
            el.btnResponder.disabled = false;
          }
          atualizarSelecaoVisualAlternativas();
        });
      }

      el.listaAlternativas.appendChild(btn);
    });

    // As alternativas acabaram de ser recriadas: reaplica as ferramentas de estudo
    montarFerramentasDaQuestao(questao);
  }

  /**
   * Liga as ferramentas de estudo (eliminar alternativas e marcar a imagem)
   * na questão que está na tela. Chamada sempre que as alternativas são
   * desenhadas, o que cobre: abrir/trocar de questão, responder, refazer e
   * alternar entre "recorte da prova" e "texto extraído".
   * O idQuestao é o id da questão (ex.: "2023_p1_q01"), igual em todos os modos
   * (prova, conteúdo, simulado, caderno de erros e prova de domínio).
   */
  function montarFerramentasDaQuestao(questao) {
    if (!window.FerramentasQuestao || !questao) return;

    // Escolhe a imagem que está visível: recorte completo ou 1ª figura do enunciado.
    // O idImagem separa os desenhos de cada imagem (a mesma questão tem as duas).
    let imagem = null;
    let sufixoImagem = "";
    if (estado.mostrarRecorte && questao.imagem_questao_completa) {
      imagem = el.imgRecorteCompleto;
      sufixoImagem = "|recorte";
    } else {
      imagem = el.qImagens.querySelector("img");
      sufixoImagem = "|figura1";
    }

    // Questão anulada é só consulta: sem eliminar alternativas
    const alternativas = ehAnulada(questao)
      ? []
      : el.listaAlternativas.querySelectorAll(".alternativa-btn");

    window.FerramentasQuestao.montar({
      idQuestao: questao.id,
      idImagem: imagem ? questao.id + sufixoImagem : undefined,
      elementoImagem: imagem || undefined,
      elementosAlternativas: alternativas,
    });
  }

  function atualizarSelecaoVisualAlternativas() {
    const botoes = el.listaAlternativas.querySelectorAll(".alternativa-btn");
    botoes.forEach((btn) => {
      btn.classList.toggle("selecionada", btn.dataset.letra === estado.alternativaSelecionada);
    });
  }

  function atualizarBotoesResposta(questao, registroSalvo, mensagemExtraRevisao = "") {
    const anulada = ehAnulada(questao);

    if (anulada || estado.simulado.ativo) {
      el.btnResponder.classList.add("oculto");
      el.btnRefazer.classList.add("oculto");
      el.feedbackResposta.classList.add("oculto");
      return;
    }

    if (emProvaDominioFechada()) {
      el.btnResponder.classList.add("oculto");
      el.btnRefazer.classList.add("oculto");
      const d = estado.desafio;
      const marcadas = d.questoes.filter((q) => Boolean(d.respostas[q.id])).length;
      el.feedbackResposta.classList.remove("oculto", "acerto", "erro");
      if (marcadas === d.questoes.length) {
        el.feedbackResposta.innerHTML = `
          <div class="feedback-texto-bloco" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;width:100%">
            <span><strong>Todas as ${d.questoes.length} questões foram marcadas!</strong> Confira suas respostas ou conclua para liberar a correção e o Selo de Domínio.</span>
            <button type="button" class="botao-primario botao-pequeno" id="btn-concluir-dominio-card">Concluir Prova de Domínio →</button>
          </div>
        `;
        const b = document.getElementById("btn-concluir-dominio-card");
        if (b) b.addEventListener("click", finalizarProvaDominioAtiva);
      } else {
        el.feedbackResposta.classList.add("oculto");
      }
      return;
    }

    if (registroSalvo) {
      el.btnResponder.classList.add("oculto");
      el.btnRefazer.classList.remove("oculto");
      el.feedbackResposta.classList.remove("oculto", "acerto", "erro");

      const letraGabarito = String(questao.gabarito || "").toUpperCase();
      const letraMarcada = String(registroSalvo.alternativa || "").toUpperCase();

      if (registroSalvo.correta) {
        el.feedbackResposta.classList.add("acerto");
        el.feedbackResposta.innerHTML = `
          <span class="feedback-icone-box" aria-hidden="true">✓</span>
          <div class="feedback-texto-bloco">
            <strong>✓ Resposta correta — Alternativa ${letraMarcada}</strong>
            <span>Você acertou esta questão.${mensagemExtraRevisao || ""}</span>
          </div>
        `;
      } else {
        el.feedbackResposta.classList.add("erro");
        el.feedbackResposta.innerHTML = `
          <span class="feedback-icone-box" aria-hidden="true">✗</span>
          <div class="feedback-texto-bloco">
            <strong>✗ Resposta incorreta — Você marcou ${letraMarcada} · Gabarito oficial: ${letraGabarito}</strong>
            <span>Questão adicionada ao Caderno de Erros para revisão espaçada (1, 7 e 30 dias).${mensagemExtraRevisao || ""}</span>
          </div>
        `;
      }
    } else {
      el.btnResponder.classList.remove("oculto");
      el.btnResponder.disabled = !estado.alternativaSelecionada;
      el.btnRefazer.classList.add("oculto");
      el.feedbackResposta.classList.add("oculto");
    }
  }

  function responderQuestaoAtual() {
    const questao = obterQuestaoAtual();
    if (
      !questao ||
      ehAnulada(questao) ||
      !estado.alternativaSelecionada ||
      estado.simulado.ativo ||
      emProvaDominioFechada()
    ) {
      return;
    }

    const gabarito = String(questao.gabarito || "").toLowerCase();
    const correta = estado.alternativaSelecionada === gabarito;

    // Salva resposta unificada pelo id original
    estado.progresso[questao.id] = {
      alternativa: estado.alternativaSelecionada,
      correta,
      respondidaEm: new Date().toISOString(),
    };
    salvarProgresso();
    registrarEventoHistorico(correta);

    let mensagemExtraRevisao = "";
    let avancouRevisao = false;
    let dominouRevisao = false;

    if (correta) {
      // Se a questão estava no Caderno de Erros, avança o estágio da curva do esquecimento
      if (estado.cadernoErros[questao.id] && !estado.cadernoErros[questao.id].dominada) {
        const atualizado = registrarAcertoEmRevisao(questao.id);
        if (atualizado) {
          avancouRevisao = true;
          if (atualizado.dominada) {
            dominouRevisao = true;
            mensagemExtraRevisao = " Parabéns! Você completou o ciclo de 1, 7 e 30 dias — questão marcada como dominada no Caderno de Erros.";
          } else {
            const proxIntervalo = INTERVALOS_REVISAO[atualizado.estagio];
            mensagemExtraRevisao = ` Próxima revisão espaçada agendada para ${formatarDataBR(atualizado.proximaRevisao)} (${proxIntervalo} dias).`;
          }
        }
      }
    } else {
      registrarErroNoCaderno(questao.id);
    }

    document.dispatchEvent(
      new CustomEvent("ufsm:resposta", {
        detail: {
          correta,
          id: questao.id,
          materia: questao.materia,
          assunto: questao.assunto,
          avancouRevisao,
          dominouRevisao,
        },
      })
    );

    if (estado.revisaoCaderno.ativa) {
      estado.revisaoCaderno.aguardandoResposta = false;
    }

    if (estado.desafio.ativo && !estado.desafio.modoDominio) {
      renderizarBarraDesafioAtivo();
    }

    atualizarResumoGlobal();
    if (!estado.revisaoCaderno.ativa && !estado.desafio.ativo) atualizarResumoFiltro();
    if (el.painelAnaliseBloco && !el.painelAnaliseBloco.classList.contains("oculto")) {
      renderizarAnaliseBlocoAtual();
    }
    renderizarMapa();
    renderizarAlternativas(questao, estado.progresso[questao.id]);
    atualizarBotoesResposta(questao, estado.progresso[questao.id], mensagemExtraRevisao);
  }

  function refazerQuestaoAtual() {
    const questao = obterQuestaoAtual();
    if (!questao || ehAnulada(questao) || estado.simulado.ativo) return;

    delete estado.progresso[questao.id];
    estado.alternativaSelecionada = null;
    salvarProgresso();

    atualizarResumoGlobal();
    if (!estado.revisaoCaderno.ativa) atualizarResumoFiltro();
    renderizarMapa();
    renderizarAlternativas(questao, null);
    atualizarBotoesResposta(questao, null);
  }

  function limparRespostasDoFiltro() {
    if (estado.questoesFiltradas.length === 0) return;

    const respondidasNoFiltro = estado.questoesFiltradas.filter(
      (q) => !ehAnulada(q) && Boolean(estado.progresso[q.id])
    );

    if (respondidasNoFiltro.length === 0) {
      alert("Não há respostas salvas nas questões deste filtro.");
      return;
    }

    const confirmado = confirm(
      `Deseja limpar as ${respondidasNoFiltro.length} resposta(s) salva(s) das questões exibidas neste filtro?`
    );
    if (!confirmado) return;

    const idAtual = estado.questoesFiltradas[estado.indiceAtual]?.id || null;
    respondidasNoFiltro.forEach((q) => delete estado.progresso[q.id]);
    salvarProgresso();
    aplicarFiltros(idAtual);
  }

  function zerarTodoProgresso() {
    const totalSalvas = Object.keys(estado.progresso).length;
    const totalCaderno = Object.keys(estado.cadernoErros).length;
    if (totalSalvas === 0 && totalCaderno === 0 && estado.simulados.length === 0) {
      alert("Você ainda não possui respostas salvas.");
      return;
    }

    const confirmado = confirm(
      "Deseja apagar todo o seu progresso, caderno de erros e histórico de simulados salvos neste navegador?"
    );
    if (!confirmado) return;

    const idAtual = estado.questoesFiltradas[estado.indiceAtual]?.id || null;
    estado.progresso = {};
    estado.cadernoErros = {};
    estado.historicoDiario = {};
    estado.simulados = [];

    salvarProgresso();
    salvarCadernoErros();
    salvarHistoricoDiario();
    salvarSimulados();
    aplicarFiltros(idAtual);
  }

  /* ------------------------------------------------------------------------
     MÓDULO: SIMULADO CRONOMETRADO
     ------------------------------------------------------------------------ */

  function encerrarTimerSimulado() {
    if (estado.simulado.timerId) {
      clearInterval(estado.simulado.timerId);
      estado.simulado.timerId = null;
    }
  }

  function iniciarTimerSimulado() {
    encerrarTimerSimulado();
    estado.simulado.timerId = setInterval(() => {
      if (!estado.simulado.pausado) {
        estado.simulado.segundos += 1;
        el.simuladoCronometro.textContent = formatarTempo(estado.simulado.segundos);
      }
    }, 1000);
  }

  function atualizarProgressoSimulado() {
    const validas = estado.simulado.questoes.filter((q) => !ehAnulada(q));
    const marcadas = validas.filter((q) => Boolean(estado.simulado.respostas[q.id])).length;
    el.simuladoProgressoTexto.textContent = `${marcadas} de ${validas.length} marcadas`;
  }

  function obterQuestoesExatasProva(ano, prova, idioma) {
    const idm = idioma === "espanhol" ? "espanhol" : "inglês";
    return estado.bancoQuestoes
      .filter((q) => String(q.ano) === String(ano) && String(q.prova) === String(prova) && (!q.idioma || q.idioma === idm))
      .sort((a, b) => Number(a.numero) - Number(b.numero));
  }

  function abrirModalRedacaoOficial(ano) {
    if (!el.modalRedacao || !el.modalRedacaoCorpo) return;
    const paginas = (window.UFSM_REDACOES_OFICIAIS && window.UFSM_REDACOES_OFICIAIS[String(ano)]) || [];
    el.modalRedacaoTitulo.textContent = `Proposta Original de Redação — Vestibular UFSM ${ano}`;
    if (paginas.length === 0) {
      el.modalRedacaoCorpo.innerHTML = `<p class="texto-suave">Proposta original de redação não disponível nos arquivos para o ano ${ano}.</p>`;
    } else {
      el.modalRedacaoCorpo.innerHTML = paginas.map((src, idx) => `
        <figure class="figura-questao" style="margin:0 0 14px">
          <img src="${src}" alt="Proposta oficial de Redação UFSM ${ano} — página ${idx + 1}" style="width:100%;height:auto;border-radius:10px;cursor:zoom-in" onclick="document.getElementById('modal-img-alvo').src='${src}';document.getElementById('modal-imagem').classList.remove('oculto')">
          <figcaption>UFSM ${ano} · Página ${idx + 1} da Proposta Oficial (clique para ampliar)</figcaption>
        </figure>
      `).join("");
    }
    el.modalRedacao.classList.remove("oculto");
  }

  function fecharModalRedacao() {
    if (el.modalRedacao) el.modalRedacao.classList.add("oculto");
  }

  function obterEstruturaAno(ano) {
    if (Number(ano) === 2023) {
      return {
        provas: [
          { p: 1, esperado: 56, duracao: "4h (Manhã)", temRedacao: false, faixa: "1–56" },
          { p: 2, esperado: 30, duracao: "4h (Tarde · com Redação)", temRedacao: true, faixa: "1–30" },
        ],
        esperadoIntegrado: 86,
        rotuloIntegrado: "P1 + P2",
        subtituloAno: "Vestibular Extraordinário UFSM 2023",
      };
    }
    return {
      provas: [
        { p: 1, esperado: 40, duracao: "3h de duração", temRedacao: false, faixa: "1–40" },
        { p: 2, esperado: 40, duracao: "3h de duração", temRedacao: false, faixa: "1–40" },
        { p: 3, esperado: 40, duracao: "5h (com Redação)", temRedacao: true, faixa: "1–40" },
      ],
      esperadoIntegrado: 120,
      rotuloIntegrado: "P1 + P2 + P3",
      subtituloAno: `Vestibular UFSM ${ano}`,
    };
  }

  function iniciarSimuladoOficial({ ano, prova = null, integrado = false, idioma = "inglês" }) {
    const idm = idioma === "espanhol" ? "espanhol" : "inglês";
    const estrutura = obterEstruturaAno(ano);
    let questoes = [];
    let esperado = 40;
    if (integrado) {
      estrutura.provas.forEach((pr) => {
        questoes.push(...obterQuestoesExatasProva(ano, pr.p, idm));
      });
      esperado = estrutura.esperadoIntegrado;
    } else {
      questoes = obterQuestoesExatasProva(ano, prova, idm);
      const prInfo = estrutura.provas.find((x) => String(x.p) === String(prova));
      esperado = prInfo ? prInfo.esperado : 40;
    }

    if (questoes.length !== esperado) {
      alert(`Prova incompleta (${questoes.length}/${esperado} questões). Apenas provas completas podem iniciar simulado oficial.`);
      return;
    }

    estado.revisaoCaderno.ativa = false;
    estado.simulado = {
      ativo: true,
      pausado: false,
      ano: String(ano),
      prova: integrado ? estrutura.provas.map((x) => x.p).join("+") : String(prova),
      integrado,
      idioma: idm,
      questoes,
      respostas: {},
      segundos: 0,
      timerId: null,
    };

    estado.indiceAtual = 0;
    const textoIdioma = idm === "inglês" ? "Inglês" : "Espanhol";
    const usaIdioma = integrado || !(Number(ano) === 2023 && Number(prova) === 1);
    el.simuladoTitulo.textContent = integrado
      ? `Vestibular Completo UFSM ${ano} (${estrutura.rotuloIntegrado} · ${esperado}q) • ${textoIdioma}`
      : `UFSM ${ano} • Prova ${prova} (P${prova} · ${esperado}q)${usaIdioma ? ` • ${textoIdioma}` : ""}`;
    el.simuladoCronometro.textContent = "00:00:00";
    el.btnPausarSimulado.textContent = "Pausar";

    const prAtual = estrutura.provas.find((x) => String(x.p) === String(prova));
    const provaTemRedacao = integrado || Boolean(prAtual && prAtual.temRedacao);
    const temRedacao = provaTemRedacao && window.UFSM_REDACOES_OFICIAIS && (window.UFSM_REDACOES_OFICIAIS[String(ano)] || []).length > 0;
    if (el.btnRedacaoSimulado) {
      el.btnRedacaoSimulado.classList.toggle("oculto", !temRedacao);
      el.btnRedacaoSimulado.onclick = () => abrirModalRedacaoOficial(ano);
    }

    el.painelResultadoSimulado.classList.add("oculto");
    el.painelFiltros.classList.add("oculto");
    el.barraRevisaoCaderno.classList.add("oculto");
    if (el.secaoSimulados) el.secaoSimulados.classList.add("oculto");
    el.barraSimulado.classList.remove("oculto");
    el.secaoEstudo.classList.remove("oculto");

    atualizarProgressoSimulado();
    renderizarMapa();
    renderizarQuestaoAtual();
    iniciarTimerSimulado();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderizarCatalogoSimulados() {
    if (!el.catalogoSimuladosAnos) return;
    const idm = el.simuladosIdiomaSelect ? el.simuladosIdiomaSelect.value : "inglês";
    const anos = [...new Set(estado.bancoQuestoes.map((q) => Number(q.ano)))].sort((a, b) => b - a);
    let totalIndiv = 0, totalInteg = 0;

    const blocos = anos.map((ano) => {
      const estrutura = obterEstruturaAno(ano);
      const provasInfo = estrutura.provas.map((pr) => {
        const qs = obterQuestoesExatasProva(ano, pr.p, idm);
        const anul = qs.filter((q) => ehAnulada(q)).length;
        const completa = qs.length === pr.esperado;
        if (completa) totalIndiv++;
        return { ...pr, total: qs.length, anul, completa };
      });
      const todasCompletas = provasInfo.every((x) => x.completa);
      if (todasCompletas) totalInteg++;
      const redImgs = (window.UFSM_REDACOES_OFICIAIS && window.UFSM_REDACOES_OFICIAIS[String(ano)]) || [];
      const temRedacao = redImgs.length > 0;

      const cardsIndiv = provasInfo.map((info) => `
        <div class="card-simulado-oficial">
          <div class="simulado-card-topo">
            <strong>UFSM ${ano} · Prova ${info.p} (P${info.p})</strong>
            <span class="pill ${info.completa ? "green" : "rose"}">${info.total} questões</span>
          </div>
          <p class="texto-suave texto-pequeno">
            Ordem original ${info.faixa} · ${info.duracao}${info.anul > 0 ? ` · ${info.anul} anulada` : ""}
          </p>
          <div class="simulado-card-acoes">
            <button type="button" class="botao-primario botao-pequeno btn-start-sim-indiv" data-ano="${ano}" data-prova="${info.p}" ${!info.completa ? "disabled" : ""}>
              Iniciar P${info.p} (${info.esperado}q)
            </button>
            ${info.temRedacao && temRedacao ? `<button type="button" class="botao-secundario botao-pequeno btn-ver-redacao" data-ano="${ano}">Redação ${ano}</button>` : ""}
          </div>
        </div>
      `).join("");

      return `
        <div class="bloco-ano-simulados">
          <div class="ano-simulado-cabecalho">
            <h3>${estrutura.subtituloAno}</h3>
            <span class="pill accent">${todasCompletas ? `${provasInfo.length} provas individuais + 1 integrado (${estrutura.esperadoIntegrado}q)` : "Provas individuais"}</span>
          </div>
          <div class="grade-simulados-provas">${cardsIndiv}</div>
          ${todasCompletas ? `
            <div class="card-simulado-integrado">
              <div>
                <strong>Simulado Integrado — Vestibular Completo UFSM ${ano} (${estrutura.rotuloIntegrado})</strong>
                <p class="texto-suave texto-pequeno">
                  ${estrutura.esperadoIntegrado} questões reais em sequência fiel (${idm === "inglês" ? "Inglês" : "Espanhol"}) · ${temRedacao ? `Inclui Proposta Original de Redação (${redImgs.length} págs. do PDF oficial)` : "Aviso: proposta de Redação indisponível (experiência apenas objetiva)"}.
                </p>
              </div>
              <div class="simulado-card-acoes">
                ${temRedacao ? `<button type="button" class="botao-secundario botao-pequeno btn-ver-redacao" data-ano="${ano}">Ver Proposta de Redação</button>` : ""}
                <button type="button" class="botao-primario botao-pequeno btn-start-sim-integ" data-ano="${ano}">
                  Iniciar Completo (${estrutura.esperadoIntegrado}q)
                </button>
              </div>
            </div>
          ` : ""}
        </div>
      `;
    }).join("");

    el.catalogoSimuladosAnos.innerHTML = `
      <div class="resumo-simulados-disponiveis">
        <span class="pill accent">Total disponível: ${totalIndiv + totalInteg} simulados oficiais (${totalIndiv} provas individuais + ${totalInteg} vestibulares integrados · 2023–2026)</span>
        <span class="texto-suave texto-pequeno">Inclui o Vestibular Extraordinário 2023 (formato 2 provas: P1 56q + P2 30q + Redação) e os Vestibulares 2024–2026 (formato 3 provas × 40q + Redação), todos com gabarito definitivo oficial verificado.</span>
      </div>
      ${blocos}
    `;

    el.catalogoSimuladosAnos.querySelectorAll(".btn-start-sim-indiv").forEach((btn) => {
      btn.addEventListener("click", () => iniciarSimuladoOficial({ ano: btn.dataset.ano, prova: btn.dataset.prova, integrado: false, idioma: idm }));
    });
    el.catalogoSimuladosAnos.querySelectorAll(".btn-start-sim-integ").forEach((btn) => {
      btn.addEventListener("click", () => iniciarSimuladoOficial({ ano: btn.dataset.ano, integrado: true, idioma: idm }));
    });
    el.catalogoSimuladosAnos.querySelectorAll(".btn-ver-redacao").forEach((btn) => {
      btn.addEventListener("click", () => abrirModalRedacaoOficial(btn.dataset.ano));
    });

    renderizarResumoSimuladosTopo();
  }

  function renderizarResumoSimuladosTopo() {
    if (!el.resumoAprovacaoSimuladosTopo || !window.UFSMCore) return;
    const st = window.UFSMCore.loadUnifiedState();
    const fmt = window.UFSMCore.fmtPt;

    if (estado.simulados.length === 0) {
      const ch = window.UFSMCore.analyzeAdmissionChances({
        curso: st.curso,
        modalidade: st.modalidade,
        escoreFinal130: 0,
        escoreObjetivo120: 0,
        notaRedacao: st.metaRedacao,
      });
      const c1 = ch.oficial2026.chamada1;
      const oral = ch.oficial2026.chamadaOral;
      el.resumoAprovacaoSimuladosTopo.innerHTML = `
        <div class="cartao resumo-simulados-banner mb-12">
          <div class="resumo-simulados-banner-grid">
            <div>
              <span class="pill accent">Referência Oficial UFSM 2026 · ${ch.modalidadeCurto}</span>
              <h3 class="titulo-cartao mt-6">${ch.curso} (${ch.campus})</h3>
              <p class="texto-suave texto-pequeno">
                ${
                  c1.n > 0
                    ? `1ª Chamada 2026: corte <strong>${fmt(c1.min, 1)} pts</strong> · média <strong>${fmt(c1.med, 2)} pts</strong> (${c1.n} classificado(s))${oral.n > 0 ? ` · Chamada Oral (Edital 012/2026): convocou +${oral.n} até <strong>${fmt(oral.min, 1)} pts</strong>` : ""}.`
                    : `Sem classificados em ${ch.modalidadeCurto} na 1ª chamada de 2026 (${ch.oficial2026.vagasEdital2027 || 0} vaga(s) prevista(s) no Edital).`
                }
                Realize um simulado oficial abaixo para calcular sua posição estimada nas 3 listas.
              </p>
            </div>
            <button type="button" class="botao-secundario botao-pequeno" id="btn-abrir-simulador-chances-topo">
              Explorar listas e cenários →
            </button>
          </div>
        </div>
      `;
      const btn = document.getElementById("btn-abrir-simulador-chances-topo");
      if (btn) {
        btn.addEventListener("click", () => {
          alternarModo("perfil", { forcar: true });
          const bAba = document.querySelector('.subaba-perfil[data-aba-perfil="analise_aprovacao"]');
          if (bAba) bAba.click();
        });
      }
      return;
    }

    const ultimo = estado.simulados[0];
    const integrado120 = Boolean(ultimo.integrado) && (ultimo.totalValidas + (ultimo.anuladas || 0)) === 120;
    const redUltInfo = resolverEstadoRedacaoSim(ultimo, st);
    const est = window.UFSMCore.estimarPontuacaoUFSM({
      acertos: ultimo.acertos,
      totalValidas: ultimo.totalValidas,
      anuladas: ultimo.anuladas || 0,
      notaRedacao: redUltInfo.notaRedacao,
      pularRedacao: redUltInfo.pulada || redUltInfo.pendente,
      integrado120,
      anoProva: ultimo.ano,
    });
    const cursoAlvo = ultimo.cursoAnalise || st.curso;
    const modAlvo = ultimo.modalidadeAnalise || st.modalidade;
    const histResumo = window.UFSMCore.analisarChancesHistoricas({
      curso: cursoAlvo,
      modalidade: modAlvo,
      anoReferencia: "todos",
      escoreFinal130: est.escoreFinal130,
      escoreObjetivo120: est.escoreObjetivo120,
      notaRedacao: est.notaRedacao,
      pularRedacao: est.apenasObjetiva,
      eliminadoRedacao: est.eliminadoRedacao,
    });
    const analise = window.UFSMCore.analyzeAdmissionChances({
      curso: cursoAlvo,
      modalidade: modAlvo,
      escoreFinal130: est.escoreFinal130,
      escoreObjetivo120: est.escoreObjetivo120,
      notaRedacao: est.notaRedacao,
      eliminadoRedacao: est.eliminadoRedacao,
    });

    const badgePrincipal = est.apenasObjetiva
      ? `<span class="pill amber">${redUltInfo.pendente ? "Redação pendente" : "Somente nota objetiva"}</span>`
      : histResumo.visaoGeral.faixaGeral
        ? `<span class="pill ${histResumo.visaoGeral.faixaGeral.tom}">${histResumo.visaoGeral.faixaGeral.rotulo} (${histResumo.visaoGeral.anosAprovadoCount}/${histResumo.visaoGeral.anosDisponiveisCount} anos)</span>`
        : `<span class="pill ${analise.cenarios.primeiraChamada.tom}">${analise.cenarios.primeiraChamada.selo}</span>`;

    const tituloNotaTopo = est.apenasObjetiva
      ? `Nota objetiva: ${fmt(est.escoreObjetivo120, 1)} / 120 pts · ${histResumo.curso} (${histResumo.modalidadeCurto})`
      : `Nota final: ${fmt(est.escoreFinal130, 1)} / 130 pts em ${histResumo.curso} (${histResumo.modalidadeCurto})`;

    const detalheTopo = est.apenasObjetiva
      ? `${ultimo.acertos}/${ultimo.totalValidas} válidas (${ultimo.aproveitamento}%) · Abra a análise para informar a redação e calcular a nota final.`
      : `${ultimo.acertos}/${ultimo.totalValidas} válidas (${ultimo.aproveitamento}%) + Redação ${fmt(est.notaRedacao, 1)} · ${
          est.eliminadoRedacao
            ? `<strong class="cor-rose">Eliminado na Redação (&lt; 3,0 pts)</strong>`
            : histResumo.visaoGeral.anosDisponiveisCount > 0
              ? `Passaria em <strong>${histResumo.visaoGeral.anosAprovadoCount} de ${histResumo.visaoGeral.anosDisponiveisCount}</strong> edições históricas com dados nesta cota.`
              : "Consulte o detalhamento completo das edições históricas."
        }`;

    el.resumoAprovacaoSimuladosTopo.innerHTML = `
      <div class="cartao resumo-simulados-banner mb-12">
        <div class="resumo-simulados-banner-grid">
          <div>
            <div class="flex-linha" style="gap:8px;flex-wrap:wrap">
              <span class="pill accent">Último Simulado: UFSM ${ultimo.ano} • P${ultimo.prova}</span>
              ${badgePrincipal}
            </div>
            <h3 class="titulo-cartao mt-6">${tituloNotaTopo}</h3>
            <p class="texto-suave texto-pequeno">${detalheTopo}</p>
          </div>
          <div class="flex-linha" style="gap:8px;flex-wrap:wrap">
            <button type="button" class="botao-primario botao-pequeno" id="btn-reabrir-ultimo-sim-topo">
              Abrir análise completa do último simulado
            </button>
          </div>
        </div>
      </div>
    `;
    const btnReabrir = document.getElementById("btn-reabrir-ultimo-sim-topo");
    if (btnReabrir) {
      btnReabrir.addEventListener("click", () => exibirRelatorioSimulado(ultimo));
    }
  }

  function iniciarSimulado() {
    const idm = estado.filtros.idioma === "espanhol" ? "espanhol" : "inglês";
    iniciarSimuladoOficial({ ano: estado.filtros.ano, prova: estado.filtros.prova, integrado: false, idioma: idm });
  }

  function pausarOuRetomarSimulado() {
    if (!estado.simulado.ativo) return;
    estado.simulado.pausado = !estado.simulado.pausado;
    el.btnPausarSimulado.textContent = estado.simulado.pausado ? "Retomar" : "Pausar";
  }

  function cancelarSimulado() {
    if (!estado.simulado.ativo) return;
    if (!confirm("Deseja cancelar o simulado atual? As marcações não finalizadas serão descartadas.")) {
      return;
    }
    encerrarTimerSimulado();
    estado.simulado.ativo = false;
    el.barraSimulado.classList.add("oculto");
    if (el.btnRedacaoSimulado) el.btnRedacaoSimulado.classList.add("oculto");
    alternarModo(estado.modo, { forcar: true });
  }

  function finalizarSimulado() {
    if (!estado.simulado.ativo) return;

    const validas = estado.simulado.questoes.filter((q) => !ehAnulada(q));
    const emBranco = validas.filter((q) => !estado.simulado.respostas[q.id]).length;

    if (emBranco > 0) {
      const confirmar = confirm(
        `Ainda há ${emBranco} questão(ões) em branco. Deseja finalizar o simulado mesmo assim?`
      );
      if (!confirmar) return;
    }

    encerrarTimerSimulado();
    const tempoFinal = estado.simulado.segundos;
    const questoesSimulado = [...estado.simulado.questoes];
    const respostasSimulado = { ...estado.simulado.respostas };
    const { ano, prova, integrado, idioma } = estado.simulado;

    let acertos = 0;
    let erros = 0;
    let anuladas = 0;
    const porMateria = new Map();
    const porAssunto = new Map();
    const hoje = dataHojeISO();

    questoesSimulado.forEach((q) => {
      if (ehAnulada(q)) {
        anuladas += 1;
        return;
      }

      if (!porMateria.has(q.materia)) {
        porMateria.set(q.materia, { acertos: 0, erros: 0, branco: 0, total: 0 });
      }
      const statMat = porMateria.get(q.materia);
      statMat.total += 1;

      const chaveAssunto = `${q.materia}|||${q.assunto || "Geral"}`;
      if (!porAssunto.has(chaveAssunto)) {
        porAssunto.set(chaveAssunto, {
          materia: q.materia,
          assunto: q.assunto || "Geral",
          acertos: 0,
          erros: 0,
          branco: 0,
          total: 0,
        });
      }
      const statAss = porAssunto.get(chaveAssunto);
      statAss.total += 1;

      const marcada = respostasSimulado[q.id];
      if (!marcada) {
        statMat.branco += 1;
        statAss.branco += 1;
        return;
      }

      const gabarito = String(q.gabarito || "").toLowerCase();
      const correta = marcada === gabarito;

      // Sincroniza resposta com o progresso unificado pelo id
      estado.progresso[q.id] = {
        alternativa: marcada,
        correta,
        respondidaEm: new Date().toISOString(),
      };
      registrarEventoHistorico(correta, hoje);

      if (correta) {
        acertos += 1;
        statMat.acertos += 1;
        statAss.acertos += 1;
        if (estado.cadernoErros[q.id] && !estado.cadernoErros[q.id].dominada) {
          registrarAcertoEmRevisao(q.id);
        }
      } else {
        erros += 1;
        statMat.erros += 1;
        statAss.erros += 1;
        registrarErroNoCaderno(q.id, hoje);
      }
    });

    salvarProgresso();

    const totalValidas = validas.length;
    const aproveitamento = totalValidas > 0 ? Math.round((acertos / totalValidas) * 100) : 0;

    const porMateriaObj = {};
    porMateria.forEach((val, mat) => {
      porMateriaObj[mat] = val;
    });
    const porAssuntoLista = [...porAssunto.values()].map((item) => ({
      ...item,
      pct: item.total > 0 ? Math.round((item.acertos / item.total) * 100) : 0,
    }));

    const stUnif = window.UFSMCore ? window.UFSMCore.loadUnifiedState() : null;
    const anosHist = window.UFSMCore && window.UFSMCore.getHistoricoCatalog
      ? (window.UFSMCore.getHistoricoCatalog().metadata?.anos || [])
      : [];
    const anoRefPadrao = anosHist.includes(Number(ano)) ? String(ano) : "todos";
    const porProvaLista = calcularDesempenhoPorProva(questoesSimulado, respostasSimulado);
    const integrado120 = Boolean(integrado) && totalValidas + anuladas === 120;
    const estObjetivo = window.UFSMCore
      ? window.UFSMCore.estimarPontuacaoUFSM({
          acertos,
          totalValidas,
          anuladas,
          pularRedacao: true,
          integrado120,
          anoProva: ano,
        })
      : { escoreObjetivo120: 0 };

    const novoRegistro = {
      idSimulado: `sim_${Date.now()}`,
      data: hoje,
      ano,
      prova,
      integrado: Boolean(integrado),
      idioma,
      acertos,
      erros,
      emBranco,
      anuladas,
      totalValidas,
      aproveitamento,
      tempoSegundos: tempoFinal,
      escoreObjetivo120: estObjetivo.escoreObjetivo120,
      notaRedacao: null,
      redacaoStatus: "pendente", // "pendente" | "informada" | "pulada"
      escoreFinal130: null,
      eliminadoRedacao: false,
      cursoAnalise: stUnif ? stUnif.curso : "Medicina",
      modalidadeAnalise: stUnif ? stUnif.modalidade : "LB_PPI",
      anoReferenciaAnalise: anoRefPadrao,
      porProva: porProvaLista,
      porMateria: porMateriaObj,
      porAssunto: porAssuntoLista,
      respostas: respostasSimulado,
    };

    estado.simulados.unshift(novoRegistro);
    if (estado.simulados.length > 30) estado.simulados.pop();
    salvarSimulados();

    estado.simulado.ativo = false;
    el.barraSimulado.classList.add("oculto");

    document.dispatchEvent(
      new CustomEvent("ufsm:simulado-finalizado", { detail: novoRegistro })
    );

    atualizarResumoGlobal();
    exibirRelatorioSimulado(novoRegistro);
  }

  function reconstruirQuestoesDoSimulado(sim) {
    if (!sim) return [];
    const idm = sim.idioma === "espanhol" ? "espanhol" : "inglês";
    const partesProva = String(sim.prova || "1").split("+");
    const lista = [];
    partesProva.forEach((p) => {
      lista.push(...obterQuestoesExatasProva(sim.ano, p, idm));
    });
    return lista;
  }

  function exibirRelatorioSimulado(sim) {
    if (!sim) return;
    estado.relatorioSimuladoAtivo = sim;
    // Simulado terminou: remove as ferramentas de estudo (as marcações continuam salvas)
    if (window.FerramentasQuestao) window.FerramentasQuestao.desmontar();

    el.barraSimulado.classList.add("oculto");
    el.secaoEstudo.classList.add("oculto");
    if (el.secaoSimulados) el.secaoSimulados.classList.add("oculto");
    el.secaoCaderno.classList.add("oculto");
    el.secaoPerfil.classList.add("oculto");
    el.painelResultadoSimulado.classList.remove("oculto");

    const rotuloProva = String(sim.prova).includes("+")
      ? `Vestibular Integrado (${sim.prova})`
      : `Prova ${sim.prova} (P${sim.prova})`;

    el.resultadoTitulo.textContent = `Resultado — UFSM ${sim.ano} • ${rotuloProva}`;
    el.resultadoSubtitulo.textContent = `${sim.totalValidas} questões válidas${sim.anuladas > 0 ? ` · ${sim.anuladas} anulada(s)` : ""} · Realizado em ${formatarDataBR(sim.data)}`;

    el.resAcertos.textContent = String(sim.acertos);
    el.resErros.textContent = String(sim.erros);
    el.resBranco.textContent = String(sim.emBranco ?? Math.max(0, sim.totalValidas - sim.acertos - sim.erros));
    el.resAproveitamento.textContent = `${sim.aproveitamento}%`;
    el.resTempo.textContent = formatarTempo(sim.tempoSegundos || 0);

    if (el.btnAbrirCadernoPosSimulado) {
      const qtdErros = Number(sim.erros || 0);
      el.btnAbrirCadernoPosSimulado.disabled = qtdErros <= 0;
      el.btnAbrirCadernoPosSimulado.textContent =
        qtdErros > 0 ? `Ver erros no caderno (${qtdErros})` : "Nenhum erro neste simulado";
    }

    const questoesSimulado = reconstruirQuestoesDoSimulado(sim);
    const porProvaLista =
      Array.isArray(sim.porProva) && sim.porProva.length > 0
        ? sim.porProva
        : calcularDesempenhoPorProva(questoesSimulado, sim.respostas);

    // 1. Análise completa multi-ano (com ano padrão do simulado + opção todos os anos)
    if (el.resAnaliseAprovacaoContainer) {
      const integrado120 =
        (Boolean(sim.integrado) || String(sim.prova).includes("+")) &&
        sim.totalValidas + (sim.anuladas || 0) === 120;
      renderizarPainelAnaliseIngresso(el.resAnaliseAprovacaoContainer, {
        prefixo: "simres",
        modoPosSimulado: true,
        contextoTitulo: `UFSM ${sim.ano} • ${rotuloProva}`,
        acertos: sim.acertos,
        totalValidas: sim.totalValidas,
        anuladas: sim.anuladas || 0,
        integrado120,
        anoProva: sim.ano,
        porProva: porProvaLista,
        simAtual: sim,
      });
    }

    // Reconstruir porMateria e porAssunto caso seja um simulado antigo salvo sem esses mapas
    let porMateriaObj = sim.porMateria || null;
    let porAssuntoLista = sim.porAssunto || null;

    if ((!porMateriaObj || !porAssuntoLista) && questoesSimulado.length > 0 && sim.respostas) {
      const mapMat = new Map();
      const mapAss = new Map();
      questoesSimulado.forEach((q) => {
        if (ehAnulada(q)) return;
        if (!mapMat.has(q.materia)) mapMat.set(q.materia, { acertos: 0, erros: 0, branco: 0, total: 0 });
        const sm = mapMat.get(q.materia);
        sm.total++;
        const ch = `${q.materia}|||${q.assunto || "Geral"}`;
        if (!mapAss.has(ch)) {
          mapAss.set(ch, { materia: q.materia, assunto: q.assunto || "Geral", acertos: 0, erros: 0, branco: 0, total: 0 });
        }
        const sa = mapAss.get(ch);
        sa.total++;
        const m = sim.respostas[q.id];
        if (!m) {
          sm.branco++;
          sa.branco++;
        } else if (m.toLowerCase() === String(q.gabarito || "").toLowerCase()) {
          sm.acertos++;
          sa.acertos++;
        } else {
          sm.erros++;
          sa.erros++;
        }
      });
      porMateriaObj = Object.fromEntries(mapMat.entries());
      porAssuntoLista = [...mapAss.values()].map((x) => ({
        ...x,
        pct: x.total > 0 ? Math.round((x.acertos / x.total) * 100) : 0,
      }));
    }

    // 2. Diagnóstico de Conteúdos Dominados vs. Reforço Prioritário e Assuntos
    if (el.resDiagnosticoConteudosContainer) {
      renderizarDiagnosticoConteudos(el.resDiagnosticoConteudosContainer, {
        porMateriaObj,
        porAssuntoLista,
        tituloEscopo: "neste simulado",
      });
    }

    // 3. Barras por matéria
    el.resPorMateria.innerHTML = "";
    if (porMateriaObj && Object.keys(porMateriaObj).length > 0) {
      Object.entries(porMateriaObj)
        .sort((a, b) => a[0].localeCompare(b[0], "pt-BR"))
        .forEach(([materia, dados]) => {
          const pct = dados.total > 0 ? Math.round((dados.acertos / dados.total) * 100) : 0;
          const linha = document.createElement("div");
          linha.className = "linha-barra-materia";
          linha.innerHTML = `
            <div class="linha-barra-topo">
              <strong>${materia}</strong>
              <span>${dados.acertos}/${dados.total} (${pct}%)${dados.erros > 0 ? ` · <span class="cor-erro-texto">${dados.erros} erro(s)</span>` : ""}${dados.branco > 0 ? ` · ${dados.branco} em branco` : ""}</span>
            </div>
            <div class="trilha-progresso">
              <div class="preenchimento-progresso ${pct >= 70 ? "meta-atingida" : ""}" style="width: ${pct}%"></div>
            </div>
          `;
          el.resPorMateria.appendChild(linha);
        });
    } else {
      el.resPorMateria.innerHTML = `<p class="texto-suave texto-pequeno">Detalhamento por matéria registrado a partir desta atualização.</p>`;
    }

    // 4. Grade clicável do gabarito detalhado
    el.resGabaritoLista.innerHTML = "";
    if (questoesSimulado.length > 0) {
      const respMap = sim.respostas || null;
      questoesSimulado.forEach((q) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "item-gabarito-simulado";

        const num = formatarNumeroQuestao(q);
        if (ehAnulada(q)) {
          btn.classList.add("anulada");
          btn.innerHTML = `<strong>${num}</strong><span>Anulada</span>`;
        } else {
          const marcada = respMap
            ? respMap[q.id]
            : estado.progresso[q.id]
              ? estado.progresso[q.id].alternativa
              : null;
          const gab = String(q.gabarito || "").toUpperCase();
          if (!marcada) {
            btn.innerHTML = `<strong>${num}</strong><span>Em branco (Gab: ${gab})</span>`;
          } else if (marcada.toUpperCase() === gab) {
            btn.classList.add("acerto");
            btn.innerHTML = `<strong>${num}</strong><span>✓ ${marcada.toUpperCase()}</span>`;
          } else {
            btn.classList.add("erro");
            btn.innerHTML = `<strong>${num}</strong><span>✗ ${marcada.toUpperCase()} (Gab: ${gab})</span>`;
          }
        }

        btn.addEventListener("click", () => {
          estado.filtros.ano = String(q.ano);
          estado.filtros.prova = String(q.prova);
          estado.filtros.statusProva = "todas";
          el.filtroAno.value = estado.filtros.ano;
          atualizarOpcoesProvaDoAno();
          el.filtroProva.value = estado.filtros.prova;
          el.filtroStatusProva.value = "todas";
          alternarModo("prova", { forcar: true, manterIdAtual: q.id });
        });

        el.resGabaritoLista.appendChild(btn);
      });
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ------------------------------------------------------------------------
     MÓDULO: ANÁLISE APROFUNDADA DE DESEMPENHO E CHANCES DE INGRESSO UFSM
     Integra os 3 documentos oficiais do Vestibular UFSM 2026 + Edital 2027:
       1) Lista Definitiva dos Classificados (1ª Chamada Regular)
       2) Lista Definitiva de Suplentes (Aptos à Lista de Espera — desduplicada)
       3) Classificados na Chamada Oral (Edital 012/2026 — Retificado)
     Isola rigorosamente a modalidade selecionada (foco padrão: LB_PPI) e o curso.
     ------------------------------------------------------------------------ */

  let configSimuladorPerfil = {
    fonte: "auto", // "auto" | "ultimo_sim" | "melhor_sim" | "banco_global" | "manual"
    acertosManuais120: 72,
    anoReferencia: "todos", // "todos" | "2026" | "2025" | "2024" | "2023"
    editandoRedacaoSimId: null,
  };

  function resolverEstadoRedacaoSim(sim, st) {
    if (!sim) {
      return {
        status: "simulada",
        pendente: false,
        pulada: false,
        notaRedacao: st ? Number(st.metaRedacao ?? 8.0) : 8.0,
      };
    }
    if (sim.redacaoStatus === "pulada") {
      return { status: "pulada", pendente: false, pulada: true, notaRedacao: null };
    }
    if (sim.redacaoStatus === "pendente") {
      return { status: "pendente", pendente: true, pulada: false, notaRedacao: null };
    }
    if (sim.redacaoStatus === "informada" && sim.notaRedacao !== null && sim.notaRedacao !== undefined && !isNaN(sim.notaRedacao)) {
      return { status: "informada", pendente: false, pulada: false, notaRedacao: Number(sim.notaRedacao) };
    }
    if (typeof sim.notaRedacao === "number" && !isNaN(sim.notaRedacao)) {
      return { status: "informada", pendente: false, pulada: false, notaRedacao: Number(sim.notaRedacao) };
    }
    return {
      status: "legado",
      pendente: false,
      pulada: false,
      notaRedacao: st ? Number(st.metaRedacao ?? 8.0) : 8.0,
    };
  }

  function escaparAttr(txt) {
    return String(txt || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function gerarSecaoHistoricaHTML(hist, est, fmt, opts = {}) {
    if (!hist) return "";
    const vg = hist.visaoGeral || {};
    const temNota = !hist.pularRedacao && hist.notaFinal130 !== null;
    const isAnoUnico = hist.anoReferencia !== "todos";
    const metaAlvo130 = typeof opts.metaAlvo130 === "number" ? opts.metaAlvo130 : null;

    const fmtSinal = (n, dec = 1, suf = "") => {
      if (n === null || n === undefined || isNaN(n)) return "—";
      return `${n >= 0 ? "+" : ""}${fmt(n, dec)}${suf}`;
    };

    const htmlAlertaElim = hist.eliminadoRedacao
      ? `
        <div class="alerta-eliminacao-redacao" role="alert">
          <strong>Atenção: Eliminação pela nota de Redação (&lt; 3,0 pts)</strong>
          Você informou <b>${fmt(hist.notaRedacao, 1)} / 10,0</b> na Redação. Pelos critérios oficiais do Edital UFSM (item 10.2.3), notas abaixo de <b>3,0 pontos</b> eliminam o candidato automaticamente, independentemente da pontuação objetiva (${fmt(est.escoreObjetivo120, 1)}/120 pts).
        </div>
      `
      : "";

    let htmlVisaoGeral = "";
    if (temNota && vg.anosDisponiveisCount > 0) {
      const passouStr = `${vg.anosAprovadoCount} de ${vg.anosDisponiveisCount} ano(s)`;
      const subPassou = vg.faixaGeral
        ? `<span class="pill ${vg.faixaGeral.tom}">${vg.faixaGeral.rotulo}</span>`
        : "Sem referência";
      const mediaCorteStr =
        vg.mediaCortePct !== null
          ? `${fmt(vg.mediaCortePct, 1)}%`
          : "Indisponível";
      const mediaSubStr =
        vg.mediaCortePtsRef !== null
          ? `Equiv. a <strong>${fmt(vg.mediaCortePtsRef, 1)} / ${vg.escalaRefResumo} pts</strong>${hist.inclui2023 ? " (média calculada em %)" : ""}`
          : "Sem anos com dados";
      const margemStr =
        vg.margemMediaPtsRef !== null
          ? `${fmtSinal(vg.margemMediaPtsRef, 1)} pts`
          : "—";
      const faltaEquiv120 =
        vg.margemMediaPts130 !== null && vg.margemMediaPts130 < 0
          ? ` · equivale a +${Math.ceil(Math.abs(vg.margemMediaPts130) - 1e-6)} acerto(s) a mais numa prova de 120 questões`
          : "";
      const margemSubStr =
        vg.margemMediaPct !== null
          ? `${fmtSinal(vg.margemMediaPct, 1)} p.p. em % vs. média de corte${faltaEquiv120}`
          : "Sem referência";

      htmlVisaoGeral = `
        <div class="hist-visao-geral-grid">
          <div class="hist-kpi-card">
            <span class="hist-kpi-rotulo">Anos em que passaria</span>
            <div class="hist-kpi-valor">${passouStr}</div>
            <div class="hist-kpi-sub">${subPassou} ${hist.eliminadoRedacao ? "· Eliminado Redação" : ""}</div>
          </div>
          <div class="hist-kpi-card">
            <span class="hist-kpi-rotulo">Média das notas de corte</span>
            <div class="hist-kpi-valor">${mediaCorteStr}</div>
            <div class="hist-kpi-sub">${mediaSubStr}</div>
          </div>
          <div class="hist-kpi-card">
            <span class="hist-kpi-rotulo">Tendência do corte</span>
            <div class="hist-kpi-valor">
              <span class="pill ${vg.tendencia.tom === "neutral" ? "" : vg.tendencia.tom}">${vg.tendencia.rotulo}</span>
            </div>
            <div class="hist-kpi-sub">${vg.tendencia.descricao}</div>
          </div>
          <div class="hist-kpi-card">
            <span class="hist-kpi-rotulo">Margem até a média</span>
            <div class="hist-kpi-valor">${margemStr}</div>
            <div class="hist-kpi-sub">${margemSubStr}</div>
          </div>
        </div>
      `;
    } else if (temNota && vg.anosDisponiveisCount === 0) {
      htmlVisaoGeral = `
        <div class="aviso-estimativa-box mt-10">
          Nenhum ano selecionado possui dados disponíveis para <strong>${escaparAttr(hist.curso)}</strong> na cota <strong>${hist.modalidadeCurto}</strong> (combinações marcadas como "indisponível" nos documentos oficiais).
        </div>
      `;
    } else {
      htmlVisaoGeral = `
        <div class="hist-visao-geral-grid">
          <div class="hist-kpi-card">
            <span class="hist-kpi-rotulo">Nota Objetiva (sem Redação)</span>
            <div class="hist-kpi-valor">${fmt(est.escoreObjetivo120, 1)} <small>/ 120 pts</small></div>
            <div class="hist-kpi-sub">${fmt((est.escoreObjetivo120 / 120) * 100, 1)}% da prova objetiva</div>
          </div>
          <div class="hist-kpi-card">
            <span class="hist-kpi-rotulo">Média das notas de corte</span>
            <div class="hist-kpi-valor">${vg.mediaCortePct !== null ? `${fmt(vg.mediaCortePct, 1)}%` : "Indisponível"}</div>
            <div class="hist-kpi-sub">${vg.mediaCortePtsRef !== null ? `Equiv. a ${fmt(vg.mediaCortePtsRef, 1)} / ${vg.escalaRefResumo} pts (com redação)` : "Sem dados"}</div>
          </div>
          <div class="hist-kpi-card">
            <span class="hist-kpi-rotulo">Tendência do corte</span>
            <div class="hist-kpi-valor">
              <span class="pill ${vg.tendencia.tom === "neutral" ? "" : vg.tendencia.tom}">${vg.tendencia.rotulo}</span>
            </div>
            <div class="hist-kpi-sub">${vg.tendencia.descricao}</div>
          </div>
          <div class="hist-kpi-card">
            <span class="hist-kpi-rotulo">Cálculo de Chance</span>
            <div class="hist-kpi-valor">Pendente Redação</div>
            <div class="hist-kpi-sub">Informe a nota da sua redação para somar e calcular sua chance por ano.</div>
          </div>
        </div>
      `;
    }

    // Régua comparativa multi-ano na mesma escala da nota exibida
    const escalaRegua = vg.escalaRefResumo || 130;
    const notaAlunoRegua = temNota
      ? vg.notaAlunoResumoRef
      : Number((((est.escoreObjetivo120 || 0) / 130) * escalaRegua).toFixed(2));
    const pctPosRegua = (v) => Math.max(0, Math.min(100, (Number(v || 0) / escalaRegua) * 100));
    const anosComCorte = hist.porAno.filter((item) => item.disponivel);
    const metaNaEscalaRegua = metaAlvo130 !== null
      ? Number(((metaAlvo130 / 130) * escalaRegua).toFixed(1))
      : null;

    const htmlReguaMultiAno = anosComCorte.length > 0
      ? `
        <div class="regua-concorrencia-card mt-12">
          <div class="regua-topo">
            <strong>
              ${
                isAnoUnico && hist.porAno[0]
                  ? `Posição na Régua de ${hist.porAno[0].ano}${hist.porAno[0].escalaDiferente ? "*" : ""} — ${hist.modalidadeCurto} (Escala 0 a ${escalaRegua} pts)`
                  : `Posição na Régua Histórica 2023–2026 — ${hist.modalidadeCurto} (Escala unificada 0 a ${escalaRegua} pts)`
              }
            </strong>
            <span class="texto-suave texto-pequeno">
              ${temNota ? `Sua nota: <strong>${fmt(notaAlunoRegua, 1)} / ${escalaRegua} pts</strong>` : `Objetiva parcial: <strong>${fmt(notaAlunoRegua, 1)} / ${escalaRegua} pts</strong>`}
            </span>
          </div>
          <div class="regua-trilha-outer">
            <div class="regua-trilha">
              ${anosComCorte
                .map((item) => {
                  const valorCorteEscala = isAnoUnico
                    ? item.notaUltimo
                    : Number(((item.cortePct / 100) * escalaRegua).toFixed(1));
                  const leftPct = pctPosRegua(valorCorteEscala).toFixed(1);
                  return `<div class="regua-marcador-corte marcador-ano" style="left:${leftPct}%" title="Corte ${item.ano}: ${fmt(item.notaUltimo, 1)}/${item.escalaMaxima} pts (${fmt(item.cortePct, 1)}%)"><span>${item.ano}${item.escalaDiferente ? "*" : ""}: ${fmt(valorCorteEscala, 1)}</span></div>`;
                })
                .join("")}
              ${
                metaNaEscalaRegua !== null
                  ? `<div class="regua-marcador-corte marcador-meta" style="left:${pctPosRegua(metaNaEscalaRegua).toFixed(1)}%" title="Sua Meta: ${fmt(metaNaEscalaRegua, 1)}/${escalaRegua} pts"><span>Meta ${fmt(metaNaEscalaRegua, 1)}</span></div>`
                  : ""
              }
              <div class="regua-pino-estudante" style="left:${pctPosRegua(notaAlunoRegua).toFixed(1)}%" title="Você: ${fmt(notaAlunoRegua, 1)}/${escalaRegua} pts">
                <span class="pino-bolinha"></span>
                <span class="pino-rotulo">Você (${fmt(notaAlunoRegua, 1)})</span>
              </div>
            </div>
            <div class="regua-escala-base">
              <span>0 pts</span>
              <span>${fmt(Math.round(escalaRegua * 0.25), 0)} pts</span>
              <span>${fmt(Math.round(escalaRegua * 0.5), 0)} pts</span>
              <span>${fmt(Math.round(escalaRegua * 0.75), 0)} pts</span>
              <span>${escalaRegua} pts</span>
            </div>
          </div>
        </div>
      `
      : "";

    const htmlBarras = `
      <div class="hist-grafico-card">
        <div class="hist-grafico-topo">
          <div>
            <h4 class="subtitulo-analise">Comparativo por Edição — ${temNota ? "Sua Nota × Nota de Corte" : "Notas de Corte Históricas"}</h4>
            <p class="texto-suave texto-pequeno">
              ${
                temNota && !isAnoUnico
                  ? "Barras proporcionais ao % da nota máxima de cada edição (valores nativos exibidos sobre as barras)."
                  : isAnoUnico && hist.porAno[0]
                    ? `Comparação na escala oficial de ${hist.porAno[0].ano} (0 a ${hist.porAno[0].escalaMaxima} pts).`
                    : "Informe a nota da sua redação acima para visualizar sua barra comparativa em cada edição."
              }
            </p>
          </div>
          <div class="hist-grafico-legenda">
            ${temNota ? `<span><i class="hist-leg-dot aluno"></i>Sua nota</span><span><i class="hist-leg-dot passou"></i>Acima do corte</span>` : ""}
            <span><i class="hist-leg-dot corte"></i>Último classificado (corte)</span>
          </div>
        </div>
        <div class="hist-barras-anos">
          ${hist.porAno
            .map((item) => {
              const rotAno = item.escalaDiferente ? `${item.ano}*` : String(item.ano);
              if (!item.disponivel) {
                return `
                  <div class="hist-ano-col">
                    <div class="hist-ano-col-topo">
                      <strong>${rotAno}</strong>
                      <span class="pill">Indisponível</span>
                    </div>
                    <p class="texto-suave texto-pequeno" style="margin:auto 0;text-align:center;padding:18px 4px">
                      Sem classificados registrados nesta cota nos documentos de ${item.ano}.
                    </p>
                    <div class="hist-barra-sub" style="text-align:center">Escala 0–${item.escalaMaxima} pts</div>
                  </div>
                `;
              }
              const altCorte = Math.max(8, Math.min(100, Math.round(item.cortePct)));
              const altAluno = temNota && item.pctAluno !== null
                ? Math.max(8, Math.min(100, Math.round(item.pctAluno)))
                : 0;
              const clsAluno = hist.eliminadoRedacao
                ? "eliminado"
                : item.passou
                  ? "passou"
                  : "";
              const seloAno = temNota
                ? hist.eliminadoRedacao
                  ? `<span class="pill rose">Eliminado</span>`
                  : item.faixa
                    ? `<span class="pill ${item.faixa.tom}">${item.faixa.rotulo}</span>`
                    : ""
                : `<span class="pill">${item.vagas} vaga(s)</span>`;

              const textoDiffCol = temNota
                ? item.diffEscala < 0 && item.acertosEquiv120 > 0
                  ? `${fmtSinal(item.diffEscala, 1, " pts")} (+${item.acertosEquiv120} ac./120)`
                  : fmtSinal(item.diffEscala, 1, " pts")
                : `1º: ${fmt(item.notaPrimeiro, 1)}`;

              return `
                <div class="hist-ano-col">
                  <div class="hist-ano-col-topo">
                    <strong>${rotAno}${item.escalaDiferente ? ` <small class="texto-suave">(esc. 100)</small>` : ""}</strong>
                    ${seloAno}
                  </div>
                  <div class="hist-barras-par">
                    ${
                      temNota
                        ? `
                      <div class="hist-barra-wrap" title="Sua nota em ${item.ano}: ${fmt(item.notaAlunoNaEscala, 1)} / ${item.escalaMaxima} pts (${fmt(item.pctAluno, 1)}%)">
                        <span class="hist-barra-val">${fmt(item.notaAlunoNaEscala, 1)}</span>
                        <div class="hist-barra-trilha">
                          <div class="hist-barra-fill aluno ${clsAluno}" style="height:${altAluno}%"></div>
                        </div>
                        <span class="hist-barra-sub">Você (${fmt(item.pctAluno, 0)}%)</span>
                      </div>
                    `
                        : ""
                    }
                    <div class="hist-barra-wrap" title="Corte em ${item.ano}: ${fmt(item.notaUltimo, 1)} / ${item.escalaMaxima} pts (${fmt(item.cortePct, 1)}%)">
                      <span class="hist-barra-val">${fmt(item.notaUltimo, 1)}</span>
                      <div class="hist-barra-trilha">
                        <div class="hist-barra-fill corte" style="height:${altCorte}%"></div>
                      </div>
                      <span class="hist-barra-sub">Corte (${fmt(item.cortePct, 0)}%)</span>
                    </div>
                  </div>
                  <div class="hist-barra-sub" style="display:flex;justify-content:space-between;gap:6px">
                    <span>Esc. 0–${item.escalaMaxima}</span>
                    <span>${textoDiffCol}</span>
                  </div>
                </div>
              `;
            })
            .join("")}
        </div>
        ${
          hist.notaEscala2023
            ? `<p class="texto-suave texto-pequeno mt-10">${hist.notaEscala2023}</p>`
            : ""
        }
      </div>
    `;

    const htmlTabela = `
      <div class="hist-tabela-wrap">
        <table class="hist-tabela">
          <thead>
            <tr>
              <th>Ano</th>
              <th>Vagas</th>
              <th>1º Classificado</th>
              <th>Último (Corte)</th>
              <th>Sua Nota na Escala</th>
              <th>Margem / Equiv. 120q</th>
              <th>Resultado</th>
              <th>Chance</th>
            </tr>
          </thead>
          <tbody>
            ${hist.porAno
              .map((item) => {
                const rotAno = item.escalaDiferente
                  ? `<strong>${item.ano}*</strong> <span class="pill" title="Vestibular Extraordinário 2023 — escala 0 a 100 pts">escala diferente (0–100)</span>`
                  : `<strong>${item.ano}</strong> <span class="texto-suave">(0–${item.escalaMaxima})</span>`;
                if (!item.disponivel) {
                  return `
                    <tr>
                      <td>${rotAno}</td>
                      <td colspan="7" class="texto-suave">Indisponível — sem classificados registrados nesta cota em ${item.ano}.</td>
                    </tr>
                  `;
                }
                const suaNotaTd = temNota
                  ? `<strong>${fmt(item.notaAlunoNaEscala, 1)}</strong>/${item.escalaMaxima} (${fmt(item.pctAluno, 1)}%)`
                  : "—";
                const equivTxt = item.diffEscala < 0 && item.acertosEquiv120 > 0
                  ? `<br><span class="texto-suave texto-pequeno">equivale a +${item.acertosEquiv120} acerto(s) a mais numa prova de 120 questões</span>`
                  : "";
                const margemTd = temNota
                  ? `<strong style="color:${item.diffEscala >= 0 ? "var(--cor-acerto)" : "var(--cor-erro)"}">${fmtSinal(item.diffEscala, 1)} pts</strong> (${fmtSinal(item.diffPct, 1)} p.p.)${equivTxt}`
                  : "—";
                const abaixoLabel = item.diffEquiv130 <= -8 ? "Muito abaixo do corte" : "Abaixo do corte";
                const resTd = temNota
                  ? hist.eliminadoRedacao
                    ? `<span class="pill rose">Eliminado (Red. &lt; 3,0)</span>`
                    : item.passou
                      ? `<span class="pill green">Passaria</span>`
                      : `<span class="pill rose">${abaixoLabel}</span>`
                  : `<span class="pill">Só objetiva</span>`;
                const faixaTd = temNota && item.faixa
                  ? `<span class="pill ${item.faixa.tom}">${item.faixa.rotulo}</span>`
                  : "—";

                return `
                  <tr>
                    <td>${rotAno}</td>
                    <td>${item.vagas}</td>
                    <td>${fmt(item.notaPrimeiro, 1)} <span class="texto-suave">(${fmt(item.primeiroPct, 1)}%)</span></td>
                    <td><strong>${fmt(item.notaUltimo, 1)}</strong> <span class="texto-suave">(${fmt(item.cortePct, 1)}%)</span></td>
                    <td>${suaNotaTd}</td>
                    <td>${margemTd}</td>
                    <td>${resTd}</td>
                    <td>${faixaTd}</td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;

    const htmlCriterios = `
      <div class="hist-criterios-box">
        <div><strong>Como funciona a classificação por faixas de chance:</strong> ${hist.explicacaoUmaFrase}</div>
        <div class="hist-criterios-lista">
          ${(hist.criteriosFaixas || [])
            .map((f) => `<span><span class="pill ${f.tom}">${f.rotulo}</span> ${f.regra}</span>`)
            .join("")}
          <span><span class="pill rose">Eliminado</span> Redação &lt; 3,0 pts (Edital UFSM)</span>
        </div>
      </div>
      <div class="aviso-estimativa-box">
        <strong>${hist.avisoEstimativa}</strong> Os dados históricos utilizam exclusivamente os classificados publicados pela UFSM (sem inventar valores para combinações indisponíveis).
      </div>
    `;

    return `
      <div class="hist-multi-ano-bloco mt-12">
        ${htmlAlertaElim}
        ${htmlVisaoGeral}
        ${htmlReguaMultiAno}
        ${htmlBarras}
        ${htmlTabela}
        ${htmlCriterios}
      </div>
    `;
  }

  function calcularDesempenhoPorProva(questoesSimulado, respostasMap) {
    if (!Array.isArray(questoesSimulado) || questoesSimulado.length === 0) return [];
    const mapa = new Map();
    questoesSimulado.forEach((q) => {
      const p = String(q.prova || "1");
      if (!mapa.has(p)) {
        mapa.set(p, { prova: p, acertos: 0, erros: 0, branco: 0, anuladas: 0, totalValidas: 0 });
      }
      const item = mapa.get(p);
      if (ehAnulada(q)) {
        item.anuladas += 1;
        return;
      }
      item.totalValidas += 1;
      const marc = respostasMap ? respostasMap[q.id] : null;
      if (!marc) {
        item.branco += 1;
      } else if (String(marc).toLowerCase() === String(q.gabarito || "").toLowerCase()) {
        item.acertos += 1;
      } else {
        item.erros += 1;
      }
    });
    return [...mapa.values()]
      .sort((a, b) => Number(a.prova) - Number(b.prova))
      .map((item) => ({
        ...item,
        pontos: item.acertos + item.anuladas,
        aproveitamento: item.totalValidas > 0 ? Math.round((item.acertos / item.totalValidas) * 100) : 0,
      }));
  }

  function calcularEvolucaoSimulados(simAtual, notaRedacaoFallback) {
    if (!Array.isArray(estado.simulados) || estado.simulados.length === 0 || !window.UFSMCore) {
      return null;
    }
    const st = window.UFSMCore.loadUnifiedState();
    const avaliarSim = (s) => {
      const integ120 =
        (Boolean(s.integrado) || String(s.prova).includes("+")) &&
        s.totalValidas + (s.anuladas || 0) === 120;
      const redInfo = resolverEstadoRedacaoSim(s, st);
      const redUsar = redInfo.pendente || redInfo.pulada ? null : (redInfo.notaRedacao ?? notaRedacaoFallback);
      const est = window.UFSMCore.estimarPontuacaoUFSM({
        acertos: s.acertos,
        totalValidas: s.totalValidas,
        anuladas: s.anuladas || 0,
        notaRedacao: redUsar,
        pularRedacao: redInfo.pendente || redInfo.pulada,
        integrado120: integ120,
        anoProva: s.ano,
      });
      return { est, redInfo };
    };

    const serie = [...estado.simulados]
      .slice(0, 8)
      .reverse()
      .map((s, idx) => {
        const { est, redInfo } = avaliarSim(s);
        const notaExibicao = est.apenasObjetiva ? est.escoreObjetivo120 : est.escoreFinal130;
        return {
          idSimulado: s.idSimulado,
          ordem: idx + 1,
          rotulo: `${s.ano} P${s.prova}`,
          data: s.data,
          aproveitamento: s.aproveitamento,
          apenasObjetiva: est.apenasObjetiva,
          statusRedacao: redInfo.status,
          eliminadoRedacao: est.eliminadoRedacao,
          escoreFinal130: notaExibicao,
          escoreObjetivo120: est.escoreObjetivo120,
          atual: simAtual ? s.idSimulado === simAtual.idSimulado : idx === Math.min(7, estado.simulados.length - 1),
        };
      });

    let anterior = null;
    if (simAtual) {
      const idxNoArray = estado.simulados.findIndex((x) => x.idSimulado === simAtual.idSimulado);
      if (idxNoArray >= 0 && idxNoArray + 1 < estado.simulados.length) {
        anterior = estado.simulados[idxNoArray + 1];
      }
    } else if (estado.simulados.length >= 2) {
      anterior = estado.simulados[1];
    }

    let deltaPts = null;
    let deltaPct = null;
    if (anterior) {
      const alvo = simAtual || estado.simulados[0];
      const avAt = avaliarSim(alvo).est;
      const avAnt = avaliarSim(anterior).est;
      const nAt = avAt.apenasObjetiva ? avAt.escoreObjetivo120 : avAt.escoreFinal130;
      const nAnt = avAnt.apenasObjetiva ? avAnt.escoreObjetivo120 : avAnt.escoreFinal130;
      deltaPts = Number((nAt - nAnt).toFixed(1));
      deltaPct = alvo.aproveitamento - anterior.aproveitamento;
    }

    const melhorNota130 = Math.max(...serie.map((x) => x.escoreFinal130));
    return { serie, anterior, deltaPts, deltaPct, melhorNota130 };
  }

  function gerarTrilhaCandidatos2026HTML(analise) {
    const fmt = window.UFSMCore.fmtPt;
    const c1 = analise.oficial2026.chamada1;
    const supl = analise.oficial2026.suplentes;
    const oral = analise.oficial2026.chamadaOral;
    const modCurto = analise.modalidadeCurto;

    if (c1.n === 0 && supl.n === 0) {
      return `
        <p class="texto-suave texto-pequeno mt-8">
          Não houve candidatos classificados nem suplentes habilitados em <strong>${modCurto}</strong> para este curso no Vestibular UFSM 2026.
        </p>
      `;
    }

    const chips = [];

    // 1ª Chamada
    const notasC1 = Array.isArray(c1.notas) ? c1.notas : [];
    if (notasC1.length <= 12) {
      notasC1.forEach((n, idx) => {
        chips.push(`
          <span class="chip-cand-2026 chip-cand-c1" title="Classificado(a) na 1ª Chamada Regular em ${modCurto}">
            <strong>${idx + 1}º C1:</strong> ${fmt(n, 1)}
          </span>
        `);
      });
    } else {
      chips.push(`<span class="chip-cand-2026 chip-cand-c1"><strong>1º C1:</strong> ${fmt(notasC1[0], 1)}</span>`);
      chips.push(`<span class="chip-cand-2026 chip-cand-c1"><strong>Mediana C1:</strong> ${fmt(c1.mediana, 1)}</span>`);
      chips.push(`<span class="chip-cand-2026 chip-cand-c1"><strong>${notasC1.length}º C1 (Corte):</strong> ${fmt(c1.min, 1)}</span>`);
    }

    // Mapear ordens de suplentes convocados na Chamada Oral (na própria cota ou em outra cota)
    const mapaOralDireto = new Map();
    (oral.convocados || []).forEach((cv) => mapaOralDireto.set(cv.ordemSupl, cv));
    const mapaOralOutra = new Map();
    (oral.emOutraMod || []).forEach((om) => mapaOralOutra.set(om.ordemSupl, om));

    const notasSupl = Array.isArray(supl.notas) ? supl.notas : [];
    if (notasSupl.length > 0) {
      const limiteExibir = notasSupl.length <= 20 ? notasSupl.length : 10;
      for (let i = 0; i < limiteExibir; i++) {
        const ordem = i + 1;
        const pts = notasSupl[i];
        if (mapaOralDireto.has(ordem)) {
          const cv = mapaOralDireto.get(ordem);
          chips.push(`
            <span class="chip-cand-2026 chip-cand-oral" title="Efetivamente classificado(a) na Chamada Oral (Edital 012/2026) na vaga ${cv.cotaPos}º de ${modCurto}">
              <strong>✓ ${ordem}º Supl. (Oral):</strong> ${fmt(pts, 1)}
            </span>
          `);
        } else if (mapaOralOutra.has(ordem)) {
          const om = mapaOralOutra.get(ordem);
          chips.push(`
            <span class="chip-cand-2026 chip-cand-outra" title="Inscrito(a) em ${modCurto}, convocado(a) na Chamada Oral via modalidade concomitante ${om.modConvocada}">
              <strong>↗ ${ordem}º Supl. (via ${om.modConvocada}):</strong> ${fmt(pts, 1)}
            </span>
          `);
        } else {
          chips.push(`
            <span class="chip-cand-2026 chip-cand-espera" title="Apto(a) à lista de espera em ${modCurto}, sem convocação registrada até o Edital 012/2026">
              <strong>${ordem}º Supl.:</strong> ${fmt(pts, 1)}
            </span>
          `);
        }
      }

      // Se a lista de suplentes for longa, garantir que convocados em posições mais distantes (por abstenção) apareçam explicitamente
      if (notasSupl.length > limiteExibir) {
        (oral.convocados || []).forEach((cv) => {
          if (cv.ordemSupl > limiteExibir) {
            chips.push(`
              <span class="chip-cand-2026 chip-cand-oral" title="Convocado(a) na Chamada Oral após abstenções de suplentes anteriores">
                <strong>✓ ${cv.ordemSupl}º Supl. (Oral):</strong> ${fmt(cv.pts, 1)}
              </span>
            `);
          }
        });
        chips.push(`
          <span class="chip-cand-2026 chip-cand-espera">
            … até <strong>${notasSupl.length}º Supl.:</strong> ${fmt(supl.min, 1)}
          </span>
        `);
      }
    }

    return `
      <div class="trilha-candidatos-2026-wrap mt-10">
        <div class="trilha-candidatos-legenda">
          <span><strong>Candidatos reais de ${modCurto} em 2026 (desduplicados por inscrição):</strong></span>
          <span class="leg-item"><i class="dot-c1"></i>1ª Chamada</span>
          <span class="leg-item"><i class="dot-oral"></i>Convocado Chamada Oral (Edital 012/2026)</span>
          ${oral.nOutraMod > 0 ? `<span class="leg-item"><i class="dot-outra"></i>Absorvido em outra cota</span>` : ""}
          <span class="leg-item"><i class="dot-espera"></i>Apto à Espera (não convocado)</span>
        </div>
        <div class="trilha-candidatos-chips">${chips.join("")}</div>
      </div>
    `;
  }

  function renderizarPainelAnaliseIngresso(container, opcoes = {}) {
    if (!container || !window.UFSMCore) return;
    const st = window.UFSMCore.loadUnifiedState();
    const fmt = window.UFSMCore.fmtPt;
    const prefixo = opcoes.prefixo || "analise";
    const simAtual = opcoes.simAtual || null;
    const modoPosSimulado = Boolean(opcoes.modoPosSimulado && simAtual);

    const redInfo = modoPosSimulado
      ? resolverEstadoRedacaoSim(simAtual, st)
      : {
          status: "simulada",
          pendente: false,
          pulada: false,
          notaRedacao: Number(st.metaRedacao ?? 8.0),
        };

    const pularRedacao = modoPosSimulado && (redInfo.pendente || redInfo.pulada);
    const mostrarFormRedacao =
      modoPosSimulado &&
      (redInfo.pendente || configSimuladorPerfil.editandoRedacaoSimId === simAtual.idSimulado);

    const est = window.UFSMCore.estimarPontuacaoUFSM({
      acertos: opcoes.acertos ?? 0,
      totalValidas: opcoes.totalValidas ?? 40,
      anuladas: opcoes.anuladas ?? 0,
      notaRedacao: pularRedacao ? null : redInfo.notaRedacao,
      pularRedacao,
      integrado120: Boolean(opcoes.integrado120),
      anoProva: opcoes.anoProva || null,
    });

    const cursoSelecionado = (modoPosSimulado && simAtual.cursoAnalise) ? simAtual.cursoAnalise : st.curso;
    const modSelecionada = (modoPosSimulado && simAtual.modalidadeAnalise) ? simAtual.modalidadeAnalise : st.modalidade;
    const histMetaAnos = window.UFSMCore.getHistoricoCatalog
      ? (window.UFSMCore.getHistoricoCatalog().metadata?.anos || [])
      : [];
    const anoPadraoSim = simAtual && histMetaAnos.includes(Number(simAtual.ano)) ? String(simAtual.ano) : "todos";
    const anoReferenciaSelecionado = modoPosSimulado
      ? (simAtual.anoReferenciaAnalise || anoPadraoSim)
      : (configSimuladorPerfil.anoReferencia || "todos");

    const hist = window.UFSMCore.analisarChancesHistoricas({
      curso: cursoSelecionado,
      modalidade: modSelecionada,
      anoReferencia: anoReferenciaSelecionado,
      escoreFinal130: est.escoreFinal130,
      escoreObjetivo120: est.escoreObjetivo120,
      notaRedacao: est.notaRedacao,
      pularRedacao: est.apenasObjetiva,
      eliminadoRedacao: est.eliminadoRedacao,
    });

    const goalPlan = window.UFSMCore.calcGoalPlan({
      ...st,
      curso: hist.curso,
      modalidade: hist.modalidade,
    });
    const metaAlvo130 = Number(goalPlan.notaFinalAlvo || 90);
    const escalaAtiva = hist.visaoGeral.escalaRefResumo || 130;
    const notaAlunoEscalaAtiva = !hist.pularRedacao
      ? hist.visaoGeral.notaAlunoResumoRef
      : Number((((est.escoreObjetivo120 || 0) / 130) * escalaAtiva).toFixed(1));
    const metaNaEscalaAtiva = Number(((metaAlvo130 / 130) * escalaAtiva).toFixed(1));

    // Veredito de uma linha no topo (chance e quantos pontos faltam/sobram)
    let vereditoTom = "neutral";
    let vereditoTexto = "";
    let vereditoPill = "";
    const rotuloAnoRef = hist.anoReferencia === "todos" ? "2023–2026" : `UFSM ${hist.anoReferencia}`;
    if (est.eliminadoRedacao) {
      vereditoTom = "rose";
      vereditoPill = "Eliminado (Redação < 3,0)";
      vereditoTexto = `Veredito (${rotuloAnoRef}): Eliminado pelo critério mínimo de Redação (< 3,0 pts), apesar dos ${fmt(est.escoreObjetivo120, 1)}/120 pts objetivos.`;
    } else if (hist.pularRedacao) {
      vereditoTom = "amber";
      vereditoPill = "Somente nota objetiva";
      const corteMedia = hist.visaoGeral.mediaCortePtsRef;
      if (corteMedia !== null) {
        const faltaObjParaCorte = Number((corteMedia - notaAlunoEscalaAtiva).toFixed(1));
        vereditoTexto = `Veredito (${rotuloAnoRef}): Nota objetiva ${fmt(est.escoreObjetivo120, 1)}/120 pts — ${
          faltaObjParaCorte > 0
            ? `faltam ${fmt(faltaObjParaCorte, 1)} pt(s) para o corte de ${fmt(corteMedia, 1)}/${escalaAtiva} (inclua sua redação abaixo).`
            : `já supera o corte de ${fmt(corteMedia, 1)}/${escalaAtiva} mesmo sem somar a redação!`
        }`;
      } else {
        vereditoTexto = `Veredito (${rotuloAnoRef}): Nota objetiva ${fmt(est.escoreObjetivo120, 1)}/120 pts (sem corte registrado nesta cota para ${rotuloAnoRef}).`;
      }
    } else if (hist.visaoGeral.anosDisponiveisCount === 0) {
      vereditoTom = "amber";
      vereditoPill = "Sem dados";
      vereditoTexto = `Veredito (${rotuloAnoRef}): Não há classificados registrados em ${hist.modalidadeCurto} para ${hist.curso} neste filtro ("indisponível").`;
    } else {
      const vg = hist.visaoGeral;
      const faixaG = vg.faixaGeral || { rotulo: "—", tom: "neutral" };
      vereditoTom = faixaG.tom;
      vereditoPill = `Chance ${faixaG.rotulo}`;
      const diffRef = vg.margemMediaPtsRef;
      const falta130 = vg.margemMediaPts130 < 0 ? Math.abs(vg.margemMediaPts130) : 0;
      const acertos120Eq = falta130 > 0 ? Math.ceil(falta130 - 1e-6) : 0;
      if (diffRef >= 0) {
        vereditoTexto = `Veredito (${rotuloAnoRef}): Chance ${faixaG.rotulo} — você está +${fmt(diffRef, 1)} pt(s) acima do corte (${fmt(vg.notaAlunoResumoRef, 1)} vs. ${fmt(vg.mediaCortePtsRef, 1)}/${escalaAtiva}).`;
      } else {
        const prefixoDist = diffRef <= -8 ? "muito abaixo do corte — " : "";
        vereditoTexto = `Veredito (${rotuloAnoRef}): Chance ${faixaG.rotulo} (${prefixoDist}faltam ${fmt(Math.abs(diffRef), 1)} pt(s) na escala /${escalaAtiva} para alcançar ${fmt(vg.mediaCortePtsRef, 1)}, o que equivale a +${acertos120Eq} acerto(s) a mais numa prova de 120 questões).`;
      }
    }

    const htmlVereditoTopo = `
      <div class="hist-veredito-topo tom-${vereditoTom}">
        <span>${vereditoTexto}</span>
        <span class="pill ${vereditoTom === "neutral" ? "" : vereditoTom}">${vereditoPill}</span>
      </div>
    `;

    // Quanto falta para a Meta + Nota por Prova (P1, P2, P3)
    let htmlMetaBox = "";
    const metaObj120 = Math.max(0, Number((metaAlvo130 - Number(st.metaRedacao ?? 8.0)).toFixed(1)));
    if (!hist.pularRedacao) {
      const diffMetaEscala = Number((hist.visaoGeral.notaAlunoResumoRef - metaNaEscalaAtiva).toFixed(1));
      const diffMeta130 = Number((hist.notaFinal130 - metaAlvo130).toFixed(1));
      const acertosMeta120 = diffMeta130 < 0 ? Math.ceil(Math.abs(diffMeta130) - 1e-6) : 0;
      htmlMetaBox = `
        <div class="pos-sim-meta-box">
          <span class="hist-kpi-rotulo">Distância até a sua Meta ativa</span>
          <div style="font-size:1.05rem;font-weight:700;margin-top:3px">
            ${
              diffMetaEscala >= 0
                ? `<span style="color:var(--cor-acerto)">Meta atingida! (+${fmt(diffMetaEscala, 1)} pt(s) sobre ${fmt(metaNaEscalaAtiva, 1)}/${escalaAtiva})</span>`
                : `<span>Faltam ${fmt(Math.abs(diffMetaEscala), 1)} pt(s) para sua meta (${fmt(metaNaEscalaAtiva, 1)}/${escalaAtiva})</span>`
            }
          </div>
          <p class="texto-suave texto-pequeno" style="margin-top:3px">
            Meta do perfil: ${fmt(metaAlvo130, 1)}/130 pts (${goalPlan.curso} · ${goalPlan.cota.curto})${
              acertosMeta120 > 0 ? ` — equivale a +${acertosMeta120} acerto(s) a mais numa prova de 120 questões.` : "."
            }
          </p>
        </div>
      `;
    } else {
      const diffMetaObj = Number((est.escoreObjetivo120 - metaObj120).toFixed(1));
      const acertosMetaObj = diffMetaObj < 0 ? Math.ceil(Math.abs(diffMetaObj) - 1e-6) : 0;
      htmlMetaBox = `
        <div class="pos-sim-meta-box">
          <span class="hist-kpi-rotulo">Distância até a sua Meta (parte objetiva)</span>
          <div style="font-size:1.05rem;font-weight:700;margin-top:3px">
            ${
              diffMetaObj >= 0
                ? `<span style="color:var(--cor-acerto)">Meta objetiva atingida! (+${fmt(diffMetaObj, 1)} sobre ${fmt(metaObj120, 1)}/120)</span>`
                : `<span>Faltam ${fmt(Math.abs(diffMetaObj), 1)} pt(s) na parte objetiva da meta (${fmt(metaObj120, 1)}/120)</span>`
            }
          </div>
          <p class="texto-suave texto-pequeno" style="margin-top:3px">
            Meta total: ${fmt(metaAlvo130, 1)}/130 pts (com redação ${fmt(st.metaRedacao ?? 8.0, 1)})${
              acertosMetaObj > 0 ? ` — equivale a +${acertosMetaObj} acerto(s) a mais numa prova de 120 questões.` : "."
            }
          </p>
        </div>
      `;
    }

    const porProvaArr = Array.isArray(opcoes.porProva) ? opcoes.porProva : [];
    const htmlPorProvaBox = porProvaArr.length > 0
      ? `
        <div class="pos-sim-meta-box">
          <span class="hist-kpi-rotulo">Nota por Prova (Objetiva)</span>
          <div class="pos-sim-provas-chips">
            ${porProvaArr
              .map(
                (p) => `
                  <div class="pos-sim-prova-chip">
                    <strong>Prova ${p.prova}:</strong> ${p.pontos}/${p.totalValidas + p.anuladas} pts
                    (${p.acertos}/${p.totalValidas} · ${p.aproveitamento}%)
                    ${p.erros > 0 ? ` · <span class="cor-erro-texto">${p.erros} erro(s)</span>` : ""}
                  </div>
                `
              )
              .join("")}
          </div>
        </div>
      `
      : "";

    const htmlMetaEProvasStrip = `
      <div class="pos-sim-meta-provas-strip">
        ${htmlMetaBox}
        ${htmlPorProvaBox}
      </div>
    `;

    const notaRefPara2026 = est.apenasObjetiva ? est.escoreObjetivo120 : est.escoreFinal130;
    const analise = window.UFSMCore.analyzeAdmissionChances({
      curso: hist.curso,
      modalidade: hist.modalidade,
      escoreFinal130: notaRefPara2026,
      escoreObjetivo120: est.escoreObjetivo120,
      notaRedacao: est.notaRedacao ?? 0,
      eliminadoRedacao: est.eliminadoRedacao,
    });

    const of = analise.oficial2026;
    const c1 = of.chamada1;
    const supl = of.suplentes;
    const oral = of.chamadaOral;
    const pos = analise.posicaoEstimada;
    const cen = analise.cenarios;
    const evo = opcoes.ocultarEvolucaoSimulados
      ? null
      : calcularEvolucaoSimulados(simAtual, st.metaRedacao);

    // Escala fixa 0–130 na régua detalhada de 2026 (mesma escala da nota final UFSM)
    const minEscala = 0;
    const maxEscala = 130;
    const amplitude = 130;
    const pctEscala = (valor) =>
      Math.max(0, Math.min(100, ((valor - minEscala) / amplitude) * 100));

    const pinAlunoLeft = pctEscala(notaRefPara2026).toFixed(1);
    const temFaixaC1 = c1.n > 0 && c1.min !== null && c1.max !== null;
    const c1Left = temFaixaC1 ? pctEscala(c1.min).toFixed(1) : 0;
    const c1Width = temFaixaC1 ? Math.max(1.2, pctEscala(c1.max) - pctEscala(c1.min)).toFixed(1) : 0;
    const c1MedLeft = temFaixaC1 && c1.med !== null ? pctEscala(c1.med).toFixed(1) : null;

    const temFaixaOral = oral.n > 0 && oral.min !== null && oral.max !== null;
    const oralLeft = temFaixaOral ? pctEscala(oral.min).toFixed(1) : 0;
    const oralWidth = temFaixaOral ? Math.max(1.0, pctEscala(oral.max) - pctEscala(oral.min)).toFixed(1) : 0;

    const temFaixaSupl = supl.n > 0 && supl.min !== null && supl.max !== null;
    const suplLeft = temFaixaSupl ? pctEscala(supl.min).toFixed(1) : 0;
    const suplWidth = temFaixaSupl ? Math.max(1.0, pctEscala(supl.max) - pctEscala(supl.min)).toFixed(1) : 0;

    const cursos = window.UFSMCore.listCourses();
    const globalDatalist = document.getElementById("ufsm-cursos-datalist");
    if (globalDatalist) {
      globalDatalist.innerHTML = cursos.map((c) => `<option value="${escaparAttr(c)}"></option>`).join("");
    }
    const mods = Object.values(window.UFSMCore.MODALIDADES_META);
    const formulaDesc = window.UFSMCore.FORMULA_UFSM_OFICIAL
      ? window.UFSMCore.FORMULA_UFSM_OFICIAL.descricao
      : "Nota Final = Nota Objetiva (0–120) + Redação (0–10), máximo 130 pts.";

    // Posição textual 2026
    let textoPosicaoMod = "Sem base de candidatos em 2026 nesta cota";
    let subPosicaoMod = "O curso/modalidade não registrou classificados nem suplentes em 2026.";
    if (pos.abaixoDeTodosMod) {
      textoPosicaoMod = `Abaixo de todos os ${pos.totalQualificadosMod} da lista`;
      subPosicaoMod = `Sua referência está abaixo dos ${c1.n} classificado(s) da 1ª Chamada + ${supl.n} suplente(s) de ${analise.modalidadeCurto} em 2026.`;
    } else if (pos.posModalidadeMin !== null) {
      const faixaEmpate =
        pos.temEmpate && pos.posModalidadeMax > pos.posModalidadeMin
          ? `${pos.posModalidadeMin}º–${pos.posModalidadeMax}º`
          : `~${pos.posModalidadeMin}º`;
      textoPosicaoMod = `${faixaEmpate} de ${pos.totalQualificadosMod}`;
      subPosicaoMod = `Entre os ${c1.n} classificado(s) da 1ª Chamada + ${supl.n} suplente(s) único(s) de ${analise.modalidadeCurto} em 2026${
        pos.temEmpate ? ` (${pos.empatadosCount} empate(s) — desempate por Redação/Linguagens)` : ""
      }.`;
    }

    // Explicação de vagas e migrações 2026
    let notaVagasEdital =
      typeof of.vagasEdital2027 === "number"
        ? `Edital UFSM prevê ${of.vagasEdital2027} vaga(s) diretas em ${analise.modalidadeCurto}`
        : `Modalidade ${analise.modalidadeCurto}`;
    if (of.vagasMigradasParaCota > 0) {
      notaVagasEdital += ` (+${of.vagasMigradasParaCota} absorvida(s) por migração de cotas em 2026)`;
    } else if (of.vagasNaoPreenchidasNaCota > 0) {
      notaVagasEdital += ` (${of.vagasNaoPreenchidasNaCota} vaga(s) migrou/aram por falta de habilitados em 2026)`;
    }

    // Card Pós-Simulado: Etapa 1 (Objetiva) + Etapa 2 (Nota de Redação / Pular)
    let htmlPosSimuladoRedacao = "";
    if (modoPosSimulado) {
      const valorPrefill =
        redInfo.notaRedacao !== null && redInfo.notaRedacao !== undefined
          ? fmt(redInfo.notaRedacao, 1)
          : "";

      if (mostrarFormRedacao) {
        htmlPosSimuladoRedacao = `
          <div class="pos-sim-redacao-card">
            <div class="pos-sim-redacao-topo">
              <div>
                <div class="flex-linha" style="gap:8px;flex-wrap:wrap;margin-bottom:4px">
                  <span class="pill accent">Etapa 1 · Nota Objetiva: ${fmt(est.escoreObjetivo120, 1)} / 120 pts</span>
                  <span class="pill">${simAtual.acertos}/${simAtual.totalValidas} acertos (${simAtual.aproveitamento}%)</span>
                </div>
                <h3 style="margin:4px 0 2px">Nota da sua redação (0,0 a 10,0)</h3>
                <p class="texto-suave texto-pequeno">
                  ${est.descricaoMetodo} · Fórmula oficial: <strong>${formulaDesc}</strong>
                </p>
              </div>
              ${
                !redInfo.pendente
                  ? `<button type="button" class="botao-texto" id="${prefixo}-btn-cancelar-redacao">Cancelar</button>`
                  : ""
              }
            </div>
            <form class="pos-sim-redacao-form" id="${prefixo}-form-redacao" novalidate>
              <div class="pos-sim-redacao-campo">
                <label for="${prefixo}-input-redacao">Nota da sua redação (0,0 a 10,0)</label>
                <input id="${prefixo}-input-redacao" type="text" inputmode="decimal" placeholder="Ex.: 8,2" value="${escaparAttr(valorPrefill)}">
              </div>
              <button type="submit" class="botao-primario" id="${prefixo}-btn-calcular-redacao">
                Calcular pontuação final
              </button>
              <button type="button" class="botao-secundario" id="${prefixo}-btn-pular-redacao">
                Pular e ver só a nota objetiva
              </button>
            </form>
            <div class="pos-sim-redacao-erro oculto" id="${prefixo}-erro-redacao" role="alert"></div>
          </div>
        `;
      } else if (redInfo.pulada) {
        htmlPosSimuladoRedacao = `
          <div class="pos-sim-redacao-card">
            <div class="pos-sim-redacao-topo">
              <div>
                <div class="flex-linha" style="gap:8px;flex-wrap:wrap;margin-bottom:4px">
                  <span class="pill amber">Somente nota objetiva</span>
                  <span class="pill accent">${simAtual.acertos}/${simAtual.totalValidas} acertos (${simAtual.aproveitamento}%)</span>
                </div>
                <h3 style="margin:4px 0 2px">Pontuação Objetiva: ${fmt(est.escoreObjetivo120, 1)} / 120 pts</h3>
                <p class="texto-suave texto-pequeno">
                  ${est.descricaoMetodo}. Você optou por pular a Redação; informe uma nota abaixo quando quiser calcular sua pontuação final (0–130) e ver a chance por edição.
                </p>
              </div>
              <button type="button" class="botao-primario botao-pequeno" id="${prefixo}-btn-editar-redacao">
                Informar nota de Redação →
              </button>
            </div>
          </div>
        `;
      } else {
        htmlPosSimuladoRedacao = `
          <div class="pos-sim-redacao-card">
            <div class="pos-sim-redacao-topo">
              <div>
                <div class="flex-linha" style="gap:8px;flex-wrap:wrap;margin-bottom:4px">
                  <span class="pill ${est.eliminadoRedacao ? "rose" : "green"}">
                    ${est.eliminadoRedacao ? "Eliminado na Redação (&lt; 3,0)" : "Pontuação Final Calculada"}
                  </span>
                  <span class="pill">Objetiva: ${fmt(est.escoreObjetivo120, 1)}/120</span>
                  <span class="pill">Redação: ${fmt(est.notaRedacao, 1)}/10</span>
                </div>
                <h3 style="margin:4px 0 2px">Pontuação Final Oficial UFSM: ${fmt(est.escoreFinal130, 1)} / 130 pts (${fmt(hist.pctAluno, 1)}%)</h3>
                <p class="texto-suave texto-pequeno">
                  <strong>Fórmula oficial aplicada:</strong> ${formulaDesc} (${est.descricaoMetodo})
                </p>
              </div>
              <div class="flex-linha" style="gap:8px;flex-wrap:wrap">
                <button type="button" class="botao-secundario botao-pequeno" id="${prefixo}-btn-editar-redacao">
                  Editar Redação
                </button>
                <button type="button" class="botao-texto" id="${prefixo}-btn-pular-redacao" style="font-size:0.8rem">
                  Ver só objetiva
                </button>
              </div>
            </div>
          </div>
        `;
      }
    }

    // Gráfico comparativo de simulados salvos no localStorage (inclui linha da Meta)
    let htmlEvolucao = "";
    if (evo && evo.serie.length > 0) {
      const tetoGrafico = Math.max(
        100,
        metaAlvo130 || 0,
        c1.max || 0,
        evo.melhorNota130 || 0,
        c1.min || 0
      );
      const pctAlt = (v) => Math.max(6, Math.min(100, Math.round((v / Math.min(130, tetoGrafico + 8)) * 100)));
      const altCorte1a = c1.min ? pctAlt(c1.min) : null;
      const altCorteOral = oral.min ? pctAlt(oral.min) : null;
      const altMetaLinha = metaAlvo130 ? pctAlt(metaAlvo130) : null;

      const deltaBadge =
        evo.deltaPts !== null
          ? `<span class="pill ${evo.deltaPts >= 0 ? "green" : "amber"}">
               ${evo.deltaPts >= 0 ? "+" : ""}${fmt(evo.deltaPts, 1)} pt(s) vs. simulado anterior (${evo.deltaPct >= 0 ? "+" : ""}${evo.deltaPct}% acerto)
             </span>`
          : `<span class="pill">1º simulado registrado · Referência inicial criada</span>`;

      htmlEvolucao = `
        <div class="analise-evolucao-simulados mt-14">
          <div class="cabecalho-secao-cartao" style="margin-bottom:8px">
            <div>
              <h4 class="subtitulo-analise">Evolução dos seus Simulados no Histórico (${hist.modalidadeCurto})</h4>
              <p class="texto-suave texto-pequeno">Cada simulado usa sua própria nota final salva (ou apenas a objetiva /120 quando sem redação).</p>
            </div>
            ${deltaBadge}
          </div>
          <div class="evo-barras-container">
            ${altMetaLinha !== null ? `<div class="evo-linha-corte evo-corte-meta" style="bottom:${altMetaLinha}%" title="Sua Meta ativa: ${fmt(metaAlvo130, 1)} pts"><span>Meta (${fmt(metaAlvo130, 1)})</span></div>` : ""}
            ${altCorte1a !== null ? `<div class="evo-linha-corte evo-corte-c1" style="bottom:${altCorte1a}%" title="Corte 1ª Chamada 2026: ${fmt(c1.min, 1)} pts"><span>Corte 1ª Ch. (${fmt(c1.min, 1)})</span></div>` : ""}
            ${altCorteOral !== null ? `<div class="evo-linha-corte evo-corte-oral" style="bottom:${altCorteOral}%" title="Menor nota Chamada Oral 2026: ${fmt(oral.min, 1)} pts"><span>Oral (${fmt(oral.min, 1)})</span></div>` : ""}
            <div class="evo-colunas-grid">
              ${evo.serie
                .map((item) => {
                  const h = pctAlt(item.escoreFinal130);
                  const superaC1 = !item.apenasObjetiva && !item.eliminadoRedacao && c1.min !== null && item.escoreFinal130 >= c1.min - 1e-6;
                  const superaOral = !item.apenasObjetiva && !item.eliminadoRedacao && oral.min !== null && item.escoreFinal130 >= oral.min - 1e-6;
                  const corBarra = superaC1 ? "barra-evo-green" : superaOral ? "barra-evo-amber" : "barra-evo-accent";
                  const tagSub = item.apenasObjetiva ? " (obj.)" : "";
                  return `
                    <div class="evo-coluna-item ${item.atual ? "evo-atual" : ""}" title="${item.rotulo} (${formatarDataBR(item.data)}): ${fmt(item.escoreFinal130, 1)} pts${tagSub} (${item.aproveitamento}%)">
                      <span class="evo-coluna-nota">${fmt(item.escoreFinal130, 1)}</span>
                      <div class="evo-coluna-trilha">
                        <div class="evo-coluna-fill ${corBarra}" style="height:${h}%"></div>
                      </div>
                      <span class="evo-coluna-rotulo">${item.rotulo}${tagSub}</span>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        </div>
      `;
    }

    const difereDoPerfil =
      modoPosSimulado &&
      (hist.curso !== st.curso || hist.modalidade !== st.modalidade);

    const htmlDetalhes2026 = `
      <div class="analise-kpis-grid">
        <div class="analise-kpi-card kpi-destaque">
          <span class="analise-kpi-rotulo">Pontuação Referenciada em 2026</span>
          <div class="analise-kpi-valor">${fmt(notaRefPara2026, 1)} <small>/ ${est.apenasObjetiva ? "120 obj" : "130 pts"}</small></div>
          <p class="analise-kpi-detalhe">
            ${
              est.apenasObjetiva
                ? `Apenas objetiva: <strong>${fmt(est.escoreObjetivo120, 1)}/120</strong> (sem redação).`
                : `Objetiva: <strong>${fmt(est.escoreObjetivo120, 1)}/120</strong> + Redação: <strong>${fmt(est.notaRedacao, 1)}/10</strong>.`
            }<br>
            <span>${est.descricaoMetodo}</span>
          </p>
        </div>

        <div class="analise-kpi-card">
          <span class="analise-kpi-rotulo">Posição Estimada em ${analise.modalidadeCurto} (Ref. 2026)</span>
          <div class="analise-kpi-valor">${textoPosicaoMod}</div>
          <p class="analise-kpi-detalhe">${subPosicaoMod}</p>
        </div>

        <div class="analise-kpi-card">
          <span class="analise-kpi-rotulo">Referências de Corte em ${analise.modalidadeCurto} (2026)</span>
          <div class="analise-kpi-valor">
            ${c1.min !== null ? `${fmt(c1.min, 1)} <small>1ª Ch.</small>` : "—"}
            ${oral.min !== null ? ` · <span class="cor-accent">${fmt(oral.min, 1)}</span> <small>Oral</small>` : ""}
          </div>
          <p class="analise-kpi-detalhe">
            ${notaVagasEdital}.
            ${c1.med !== null ? ` Média da 1ª Chamada: <strong>${fmt(c1.med, 2)} pts</strong>.` : ""}
          </p>
        </div>
      </div>

      <div class="regua-concorrencia-card">
        <div class="regua-topo">
          <strong>Posição na Régua de Concorrência UFSM 2026 — ${analise.modalidadeCurto} (Escala ${minEscala} a ${maxEscala} pts)</strong>
          <span class="texto-suave texto-pequeno">Sua referência: <strong>${fmt(notaRefPara2026, 1)} pts</strong></span>
        </div>
        <div class="regua-trilha-outer">
          <div class="regua-trilha">
            ${temFaixaSupl ? `<div class="regua-faixa faixa-suplentes" style="left:${suplLeft}%;width:${suplWidth}%" title="Suplentes Aptos à Lista de Espera (${supl.n}): ${fmt(supl.min, 1)} a ${fmt(supl.max, 1)} pts"></div>` : ""}
            ${temFaixaOral ? `<div class="regua-faixa faixa-oral" style="left:${oralLeft}%;width:${oralWidth}%" title="Convocados na Chamada Oral Edital 012/2026 (${oral.n}): ${fmt(oral.min, 1)} a ${fmt(oral.max, 1)} pts"></div>` : ""}
            ${temFaixaC1 ? `<div class="regua-faixa faixa-c1" style="left:${c1Left}%;width:${c1Width}%" title="Classificados na 1ª Chamada (${c1.n}): ${fmt(c1.min, 1)} a ${fmt(c1.max, 1)} pts"></div>` : ""}
            ${c1MedLeft !== null ? `<div class="regua-marcador-corte marcador-med" style="left:${c1MedLeft}%" title="Média 1ª Chamada: ${fmt(c1.med, 2)} pts"><span>Méd. ${fmt(c1.med, 1)}</span></div>` : ""}
            <div class="regua-pino-estudante" style="left:${pinAlunoLeft}%" title="Sua referência: ${fmt(notaRefPara2026, 1)} pts">
              <span class="pino-bolinha"></span>
              <span class="pino-rotulo">Você (${fmt(notaRefPara2026, 1)})</span>
            </div>
          </div>
          <div class="regua-escala-base">
            <span>${minEscala} pts</span>
            ${supl.min !== null ? `<span>Min. Espera: ${fmt(supl.min, 1)}</span>` : ""}
            ${oral.min !== null ? `<span>Min. Oral: ${fmt(oral.min, 1)}</span>` : ""}
            ${c1.min !== null ? `<span>Corte 1ª Ch.: ${fmt(c1.min, 1)}</span>` : ""}
            <span>${maxEscala} pts</span>
          </div>
        </div>
        ${gerarTrilhaCandidatos2026HTML(analise)}
      </div>

      <div class="percurso-listas-grid">
        <div class="etapa-lista-card">
          <span class="etapa-lista-num">1 · Quadro de Vagas (Edital)</span>
          <strong>${typeof of.vagasEdital2027 === "number" ? `${of.vagasEdital2027} vaga(s) em ${analise.modalidadeCurto}` : "Cota Oficial"}</strong>
          <p class="texto-suave texto-pequeno">
            Curso oferta ${of.vagasTotalCursoEdital ?? "—"} vagas totais no vestibular.
            ${
              of.vagasMigradasParaCota > 0
                ? `Em 2026, ${analise.modalidadeCurto} recebeu +${of.vagasMigradasParaCota} vaga(s) migrada(s) de cotas sem inscritos habilitados.`
                : "Vagas seguem a Lei nº 14.723/2023 (item 10.3.1.8)."
            }
          </p>
        </div>

        <div class="etapa-lista-card">
          <span class="etapa-lista-num">2 · 1ª Chamada Regular</span>
          <strong>${c1.n} classificado(s)</strong>
          <p class="texto-suave texto-pequeno">
            ${
              c1.n > 0
                ? `Notas de <strong>${fmt(c1.min, 1)}</strong> (corte) a <strong>${fmt(c1.max, 1)} pts</strong> (1º da cota), com média de <strong>${fmt(c1.med, 2)} pts</strong>.`
                : `Nenhum candidato classificado diretamente nesta modalidade na 1ª chamada de 2026.`
            }
          </p>
        </div>

        <div class="etapa-lista-card">
          <span class="etapa-lista-num">3 · Aptos à Lista de Espera</span>
          <strong>${supl.n} suplente(s) único(s)</strong>
          <p class="texto-suave texto-pequeno">
            ${
              supl.n > 0
                ? `Faixa de <strong>${fmt(supl.max, 1)}</strong> a <strong>${fmt(supl.min, 1)} pts</strong> (desduplicados por inscrição). Estar nesta lista significa aptidão à espera, <em>não</em> convocação garantida.`
                : `Sem candidatos remanescentes na lista de espera desta modalidade em 2026.`
            }
          </p>
        </div>

        <div class="etapa-lista-card">
          <span class="etapa-lista-num">4 · Chamada Oral (Edital 012/2026)</span>
          <strong>${oral.n} convocado(s) na cota${oral.nOutraMod > 0 ? ` (+${oral.nOutraMod} noutra)` : ""}</strong>
          <p class="texto-suave texto-pequeno">
            ${
              oral.n > 0
                ? `Avançou até o <strong>${oral.maxOrdemSupl}º suplente</strong> (${oral.maxCotaPos}º da cota · <strong>${fmt(oral.min, 1)} pts</strong>). ${
                    oral.saltosAbstencao > 0
                      ? `Houve ${oral.saltosAbstencao} ausência(s) na habilitação oral${oral.corteContinuo ? ` (corte contínuo sem faltas: ${fmt(oral.corteContinuo, 1)} pts)` : ""}.`
                      : `Convocação contínua do 1º ao ${oral.maxOrdemSupl}º suplente.`
                  }`
                : oral.nOutraMod > 0
                  ? `Zero vagas diretas na cota, mas ${oral.nOutraMod} suplente(s) de ${analise.modalidadeCurto} ingressou(ram) via cota concomitante.`
                  : `Nenhuma convocação registrada nesta modalidade na Chamada Oral de 2026.`
            }
          </p>
        </div>
      </div>

      <div class="cenarios-ingresso-grid">
        <div class="cenario-card tom-${cen.primeiraChamada.tom}">
          <div class="cenario-card-topo">
            <span class="cenario-etapa-rotulo">Cenário A · 1ª Chamada Regular</span>
            <span class="pill ${cen.primeiraChamada.tom}">${cen.primeiraChamada.selo}</span>
          </div>
          <p>${cen.primeiraChamada.resumo}</p>
        </div>

        <div class="cenario-card tom-${cen.chamadaOral.tom}">
          <div class="cenario-card-topo">
            <span class="cenario-etapa-rotulo">Cenário B · Chamada Oral (Edital 012/2026)</span>
            <span class="pill ${cen.chamadaOral.tom === "neutral" ? "" : cen.chamadaOral.tom}">${cen.chamadaOral.selo}</span>
          </div>
          <p>${cen.chamadaOral.resumo}</p>
        </div>

        <div class="cenario-card tom-${cen.listaEspera.tom}">
          <div class="cenario-card-topo">
            <span class="cenario-etapa-rotulo">Cenário C · Lista de Espera (Suplentes)</span>
            <span class="pill ${cen.listaEspera.tom === "neutral" ? "" : cen.listaEspera.tom}">${cen.listaEspera.selo}</span>
          </div>
          <p>${cen.listaEspera.resumo}</p>
        </div>
      </div>
    `;

    const anosSelectOpts = [
      { v: "todos", l: "Todos os anos (2023–2026)" },
      { v: "2026", l: "2026 (escala 0–130 pts)" },
      { v: "2025", l: "2025 (escala 0–130 pts)" },
      { v: "2024", l: "2024 (escala 0–130 pts)" },
      { v: "2023", l: "2023* (Vest. Extraordinário — esc. 0–100)" },
    ];

    container.innerHTML = `
      <div class="painel-analise-ufsm">
        ${htmlVereditoTopo}
        ${htmlMetaEProvasStrip}
        ${htmlPosSimuladoRedacao}

        <div class="analise-ufsm-cabecalho">
          <div>
            <div class="flex-linha" style="gap:8px;flex-wrap:wrap;margin-bottom:4px">
              <span class="pill accent">Base Histórica UFSM (2023–2026)</span>
              <span class="pill green">Cota: ${hist.modalidadeCurto}</span>
              <span class="pill">Campus ${analise.campus} · ${analise.turno}</span>
              ${
                difereDoPerfil
                  ? `<button type="button" class="botao-texto" id="${prefixo}-btn-sinc-perfil" style="font-size:0.78rem">Salvar curso/cota no perfil →</button>`
                  : ""
              }
            </div>
            <h3>Perspectivas Históricas de Aprovação — ${hist.curso}</h3>
            <p class="texto-suave texto-pequeno">
              Comparação com os classificados oficiais de <strong>${hist.modalidadeLabel}</strong> nas edições disponíveis da UFSM.
            </p>
          </div>
        </div>

        <div class="${modoPosSimulado ? "hist-controles-4col" : "analise-controles-grid"}">
          <div class="ufsm-goal-field">
            <label for="${prefixo}-ano-select">Ano de Referência</label>
            <select id="${prefixo}-ano-select">
              ${anosSelectOpts.map((a) => `<option value="${a.v}" ${String(anoReferenciaSelecionado) === a.v ? "selected" : ""}>${a.l}</option>`).join("")}
            </select>
          </div>
          <div class="ufsm-goal-field">
            <label for="${prefixo}-curso-input">Curso e Campus (${cursos.length} opções)</label>
            <input id="${prefixo}-curso-input" list="ufsm-cursos-datalist" value="${escaparAttr(hist.curso)}" placeholder="Buscar curso...">
          </div>
          <div class="ufsm-goal-field">
            <label for="${prefixo}-mod-select">Modalidade / Cota</label>
            <select id="${prefixo}-mod-select">
              ${mods.map((m) => `<option value="${m.id}" ${hist.modalidade === m.id ? "selected" : ""}>${m.label}</option>`).join("")}
            </select>
          </div>
          ${
            !modoPosSimulado
              ? `
            <div class="ufsm-goal-field">
              <label for="${prefixo}-red-range">
                Nota da sua redação: <strong>${fmt(est.notaRedacao, 1)} / 10,0 pts</strong>
                ${est.eliminadoRedacao ? `<span class="pill rose" style="margin-left:6px">Eliminado (&lt; 3,0)</span>` : ""}
              </label>
              <input id="${prefixo}-red-range" type="range" min="0.0" max="10.0" step="0.2" value="${est.notaRedacao.toFixed(1)}">
            </div>
          `
              : ""
          }
        </div>

        ${gerarSecaoHistoricaHTML(hist, est, fmt, { metaAlvo130 })}

        ${htmlEvolucao}

        ${
          modoPosSimulado
            ? `
          <details class="transparencia-metodologica-box mt-12">
            <summary>
              <span>Detalhamento UFSM 2026: 1ª Chamada, Lista de Espera e Chamada Oral (Edital 012/2026)</span>
              <span class="pill">Expandir listas 2026</span>
            </summary>
            <div class="mt-12">${htmlDetalhes2026}</div>
          </details>
        `
            : `<div class="mt-14">${htmlDetalhes2026}</div>`
        }

        <details class="transparencia-metodologica-box mt-12">
          <summary>
            <span>Transparência Metodológica: Fórmula Oficial, Dados dos Editais e Limitações</span>
            <span class="pill">Ver critérios</span>
          </summary>
          <div class="transparencia-colunas">
            <div>
              <strong>1. Fórmula e Dados Oficiais (2023–2026)</strong>
              <ul>
                <li>${formulaDesc}</li>
                ${analise.transparencia.dadosOficiais.map((li) => `<li>${li}</li>`).join("")}
              </ul>
            </div>
            <div>
              <strong>2. Estimativas e Regra de Escalas</strong>
              <ul>
                <li>2024, 2025 e 2026 operam na escala de 0–130 pontos; 2023 (Vestibular Extraordinário) operou na escala 0–100 pontos e é normalizado em % na visão geral.</li>
                ${analise.transparencia.estimativasSistema.map((li) => `<li>${li}</li>`).join("")}
              </ul>
            </div>
            <div>
              <strong>3. Limitações &amp; Combinações Indisponíveis</strong>
              <ul>
                <li>Quando um curso/cota não registrou classificados em determinado ano, o registro permanece marcado como "indisponível" (sem invenção de valores).</li>
                ${analise.transparencia.limitacoes.map((li) => `<li>${li}</li>`).join("")}
              </ul>
            </div>
          </div>
        </details>
      </div>
    `;

    // Conectar controles Pós-Simulado (Redação)
    const formRed = document.getElementById(`${prefixo}-form-redacao`);
    const inpRed = document.getElementById(`${prefixo}-input-redacao`);
    const erroRed = document.getElementById(`${prefixo}-erro-redacao`);
    if (formRed && inpRed && simAtual) {
      formRed.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const res = window.UFSMCore.validarNotaRedacao(inpRed.value);
        if (!res.ok) {
          inpRed.setAttribute("aria-invalid", "true");
          if (erroRed) {
            erroRed.textContent = res.erro;
            erroRed.classList.remove("oculto");
          }
          inpRed.focus();
          return;
        }
        const integ120 =
          (Boolean(simAtual.integrado) || String(simAtual.prova).includes("+")) &&
          simAtual.totalValidas + (simAtual.anuladas || 0) === 120;
        const estNovo = window.UFSMCore.estimarPontuacaoUFSM({
          acertos: simAtual.acertos,
          totalValidas: simAtual.totalValidas,
          anuladas: simAtual.anuladas || 0,
          notaRedacao: res.valor,
          pularRedacao: false,
          integrado120: integ120,
          anoProva: simAtual.ano,
        });
        simAtual.notaRedacao = res.valor;
        simAtual.redacaoStatus = "informada";
        simAtual.escoreObjetivo120 = estNovo.escoreObjetivo120;
        simAtual.escoreFinal130 = estNovo.escoreFinal130;
        simAtual.eliminadoRedacao = estNovo.eliminadoRedacao;
        configSimuladorPerfil.editandoRedacaoSimId = null;
        salvarSimulados();
        renderizarHistoricoSimulados();
        renderizarResumoSimuladosTopo();
        renderizarPainelAnaliseIngresso(container, opcoes);
      });
    }

    const btnPularRed = document.getElementById(`${prefixo}-btn-pular-redacao`);
    if (btnPularRed && simAtual) {
      btnPularRed.addEventListener("click", () => {
        simAtual.notaRedacao = null;
        simAtual.redacaoStatus = "pulada";
        simAtual.escoreFinal130 = null;
        simAtual.eliminadoRedacao = false;
        configSimuladorPerfil.editandoRedacaoSimId = null;
        salvarSimulados();
        renderizarHistoricoSimulados();
        renderizarResumoSimuladosTopo();
        renderizarPainelAnaliseIngresso(container, opcoes);
      });
    }

    const btnEditarRed = document.getElementById(`${prefixo}-btn-editar-redacao`);
    if (btnEditarRed && simAtual) {
      btnEditarRed.addEventListener("click", () => {
        configSimuladorPerfil.editandoRedacaoSimId = simAtual.idSimulado;
        renderizarPainelAnaliseIngresso(container, opcoes);
      });
    }

    const btnCancelarRed = document.getElementById(`${prefixo}-btn-cancelar-redacao`);
    if (btnCancelarRed) {
      btnCancelarRed.addEventListener("click", () => {
        configSimuladorPerfil.editandoRedacaoSimId = null;
        renderizarPainelAnaliseIngresso(container, opcoes);
      });
    }

    // Seletores de Ano, Curso e Cota
    const selAno = document.getElementById(`${prefixo}-ano-select`);
    if (selAno) {
      selAno.addEventListener("change", () => {
        if (modoPosSimulado && simAtual) {
          simAtual.anoReferenciaAnalise = selAno.value;
          salvarSimulados();
          renderizarPainelAnaliseIngresso(container, opcoes);
        } else {
          configSimuladorPerfil.anoReferencia = selAno.value;
          renderizarPainelAnaliseIngresso(container, opcoes);
        }
      });
    }

    const inpCurso = document.getElementById(`${prefixo}-curso-input`);
    if (inpCurso) {
      inpCurso.addEventListener("change", () => {
        const val = inpCurso.value.trim();
        if (!window.UFSMCore.listCourses().includes(val)) {
          inpCurso.value = hist.curso;
          return;
        }
        if (modoPosSimulado && simAtual) {
          simAtual.cursoAnalise = val;
          salvarSimulados();
          renderizarPainelAnaliseIngresso(container, opcoes);
        } else {
          window.UFSMCore.saveUnifiedState({ curso: val });
          sincronizarAposMudancaObjetivo();
        }
      });
    }

    const selMod = document.getElementById(`${prefixo}-mod-select`);
    if (selMod) {
      selMod.addEventListener("change", () => {
        if (modoPosSimulado && simAtual) {
          simAtual.modalidadeAnalise = selMod.value;
          salvarSimulados();
          renderizarPainelAnaliseIngresso(container, opcoes);
        } else {
          window.UFSMCore.saveUnifiedState({ modalidade: selMod.value });
          sincronizarAposMudancaObjetivo();
        }
      });
    }

    const btnSincPerfil = document.getElementById(`${prefixo}-btn-sinc-perfil`);
    if (btnSincPerfil && modoPosSimulado && simAtual) {
      btnSincPerfil.addEventListener("click", () => {
        window.UFSMCore.saveUnifiedState({
          curso: hist.curso,
          modalidade: hist.modalidade,
        });
        sincronizarAposMudancaObjetivo();
      });
    }

    const rngRed = document.getElementById(`${prefixo}-red-range`);
    if (rngRed) {
      rngRed.addEventListener("change", () => {
        window.UFSMCore.saveUnifiedState({ metaRedacao: Number(rngRed.value) });
        sincronizarAposMudancaObjetivo();
      });
    }
  }

  function sincronizarAposMudancaObjetivo() {
    document.dispatchEvent(new CustomEvent("ufsm:perfil"));
    renderizarPainelMetas();
    atualizarAnalisesVisiveis();
  }

  function renderizarDiagnosticoConteudos(container, { porMateriaObj, porAssuntoLista, tituloEscopo = "nesta bateria" } = {}) {
    if (!container) return;
    if (!porAssuntoLista || porAssuntoLista.length === 0) {
      container.innerHTML = "";
      return;
    }

    const dominados = porAssuntoLista
      .filter((a) => a.total > 0 && a.pct >= 75)
      .sort((a, b) => b.pct - a.pct || b.total - a.total);
    const consolidando = porAssuntoLista
      .filter((a) => a.total > 0 && a.pct >= 50 && a.pct < 75)
      .sort((a, b) => a.pct - b.pct);
    const reforco = porAssuntoLista
      .filter((a) => a.total > 0 && a.pct < 50)
      .sort((a, b) => (b.erros + b.branco) - (a.erros + a.branco) || a.pct - b.pct);

    // Matérias onde há mais pontos perdidos para recuperar
    const alavancasMateria = Object.entries(porMateriaObj || {})
      .map(([materia, d]) => ({
        materia,
        perdidos: (d.erros || 0) + (d.branco || 0),
        acertos: d.acertos || 0,
        total: d.total || 0,
        pct: d.total > 0 ? Math.round((d.acertos / d.total) * 100) : 0,
      }))
      .filter((m) => m.perdidos > 0)
      .sort((a, b) => b.perdidos - a.perdidos || a.pct - b.pct)
      .slice(0, 5);

    const renderItemAssunto = (item, mostrarAcaoReforco) => `
      <div class="diag-assunto-item">
        <div>
          <strong>${item.materia} — ${item.assunto}</strong>
          <span class="texto-suave texto-pequeno">
            ${item.acertos}/${item.total} acerto(s) (${item.pct}%)${item.erros > 0 ? ` · ${item.erros} erro(s)` : ""}${item.branco > 0 ? ` · ${item.branco} em branco` : ""}
          </span>
        </div>
        ${
          mostrarAcaoReforco
            ? `<button type="button" class="botao-secundario botao-pequeno btn-treinar-assunto-diag" data-materia="${escaparAttr(item.materia)}" data-assunto="${escaparAttr(item.assunto)}">
                 Praticar assunto →
               </button>`
            : `<span class="pill green">${item.pct}%</span>`
        }
      </div>
    `;

    container.innerHTML = `
      <div class="diagnostico-conteudos-painel">
        <div class="cabecalho-secao-cartao">
          <div>
            <h3>Diagnóstico por Assunto e Prioridades para Subir Nota (${tituloEscopo})</h3>
            <p class="texto-suave texto-pequeno">
              Cada questão objetiva na UFSM vale <strong>1,0 ponto direto</strong> no escore final (0–130). Priorize os tópicos abaixo para ganhar posições reais na sua modalidade.
            </p>
          </div>
        </div>

        ${
          alavancasMateria.length > 0
            ? `
          <div class="alavancas-pontos-strip mt-10">
            <span class="alavanca-titulo">Maiores oportunidades de ganho imediato:</span>
            <div class="alavancas-chips">
              ${alavancasMateria
                .map(
                  (m) => `
                <button type="button" class="chip-alavanca-mat" data-materia="${escaparAttr(m.materia)}" title="Estudar ${escaparAttr(m.materia)} ou fazer Prova de Domínio">
                  <strong>${m.materia}:</strong> +${m.perdidos} pt(s) em jogo (${m.acertos}/${m.total}) →
                </button>
              `
                )
                .join("")}
            </div>
          </div>
        `
            : ""
        }

        <div class="diag-tres-colunas mt-12">
          <div class="diag-coluna diag-col-reforco">
            <div class="diag-col-topo">
              <span class="pill rose">Reforço Prioritário (&lt; 50%)</span>
              <strong>${reforco.length} assunto(s)</strong>
            </div>
            <div class="diag-lista-assuntos">
              ${
                reforco.length > 0
                  ? reforco.map((it) => renderItemAssunto(it, true)).join("")
                  : `<p class="texto-suave texto-pequeno">Nenhum assunto abaixo de 50% ${tituloEscopo}!</p>`
              }
            </div>
          </div>

          <div class="diag-coluna diag-col-consolidando">
            <div class="diag-col-topo">
              <span class="pill amber">Em Consolidação (50–74%)</span>
              <strong>${consolidando.length} assunto(s)</strong>
            </div>
            <div class="diag-lista-assuntos">
              ${
                consolidando.length > 0
                  ? consolidando.map((it) => renderItemAssunto(it, true)).join("")
                  : `<p class="texto-suave texto-pequeno">Nenhum assunto na faixa intermediária.</p>`
              }
            </div>
          </div>

          <div class="diag-coluna diag-col-dominados">
            <div class="diag-col-topo">
              <span class="pill green">Conteúdos Dominados (≥ 75%)</span>
              <strong>${dominados.length} assunto(s)</strong>
            </div>
            <div class="diag-lista-assuntos">
              ${
                dominados.length > 0
                  ? dominados.map((it) => renderItemAssunto(it, false)).join("")
                  : `<p class="texto-suave texto-pequeno">Avance nos acertos para consolidar tópicos ≥ 75%.</p>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll(".btn-treinar-assunto-diag").forEach((btn) => {
      btn.addEventListener("click", () => estudarAssunto(btn.dataset.materia, btn.dataset.assunto));
    });
    container.querySelectorAll(".chip-alavanca-mat").forEach((btn) => {
      btn.addEventListener("click", () => estudarMateria(btn.dataset.materia));
    });
  }

  /* ---------- Análise de Bloco / Questionário Filtrado no Modo Estudo ---------- */
  function renderizarAnaliseBlocoAtual() {
    if (!el.painelAnaliseBloco) return;
    const respondidasLista = estado.questoesFiltradas.filter(
      (q) => !ehAnulada(q) && Boolean(estado.progresso[q.id])
    );
    const totalValidasBloco = estado.questoesFiltradas.filter((q) => !ehAnulada(q)).length;

    if (respondidasLista.length === 0) {
      el.painelAnaliseBloco.innerHTML = `
        <div class="analise-bloco-vazio">
          <div>
            <strong>Análise deste bloco de questões</strong>
            <p class="texto-suave texto-pequeno">
              Responda ao menos 1 questão neste filtro (${totalValidasBloco} questões válidas disponíveis) para visualizar o diagnóstico por matéria/assunto e a projeção na sua modalidade UFSM.
            </p>
          </div>
          <button type="button" class="botao-texto" id="btn-fechar-analise-bloco">Fechar</button>
        </div>
      `;
      const bf = document.getElementById("btn-fechar-analise-bloco");
      if (bf) bf.addEventListener("click", () => el.painelAnaliseBloco.classList.add("oculto"));
      return;
    }

    const mapMat = new Map();
    const mapAss = new Map();
    let acertos = 0;
    let erros = 0;

    respondidasLista.forEach((q) => {
      const reg = estado.progresso[q.id];
      if (!mapMat.has(q.materia)) mapMat.set(q.materia, { acertos: 0, erros: 0, branco: 0, total: 0 });
      const sm = mapMat.get(q.materia);
      sm.total++;

      const ch = `${q.materia}|||${q.assunto || "Geral"}`;
      if (!mapAss.has(ch)) {
        mapAss.set(ch, { materia: q.materia, assunto: q.assunto || "Geral", acertos: 0, erros: 0, branco: 0, total: 0 });
      }
      const sa = mapAss.get(ch);
      sa.total++;

      if (reg && reg.correta) {
        acertos++;
        sm.acertos++;
        sa.acertos++;
      } else {
        erros++;
        sm.erros++;
        sa.erros++;
      }
    });

    const porMateriaObj = Object.fromEntries(mapMat.entries());
    const porAssuntoLista = [...mapAss.values()].map((x) => ({
      ...x,
      pct: x.total > 0 ? Math.round((x.acertos / x.total) * 100) : 0,
    }));
    const pctBloco = Math.round((acertos / respondidasLista.length) * 100);

    el.painelAnaliseBloco.innerHTML = `
      <div class="analise-bloco-header">
        <div>
          <span class="pill accent">Diagnóstico do Questionário / Filtro Atual</span>
          <strong style="margin-left:8px">${acertos} acerto(s) em ${respondidasLista.length} respondida(s) (${pctBloco}%) · Total no bloco: ${totalValidasBloco}q</strong>
        </div>
        <button type="button" class="botao-texto" id="btn-fechar-analise-bloco">Ocultar análise ×</button>
      </div>
      <div id="bloco-sub-diagnostico" class="mt-10"></div>
      <div id="bloco-sub-ingresso" class="mt-12"></div>
    `;

    const bf = document.getElementById("btn-fechar-analise-bloco");
    if (bf) bf.addEventListener("click", () => el.painelAnaliseBloco.classList.add("oculto"));

    renderizarDiagnosticoConteudos(document.getElementById("bloco-sub-diagnostico"), {
      porMateriaObj,
      porAssuntoLista,
      tituloEscopo: `nas ${respondidasLista.length} questões respondidas deste filtro`,
    });

    renderizarPainelAnaliseIngresso(document.getElementById("bloco-sub-ingresso"), {
      prefixo: "bloco",
      acertos,
      totalValidas: respondidasLista.length,
      anuladas: 0,
      integrado120: false,
      ocultarEvolucaoSimulados: true,
    });
  }

  /* ---------- Sub-aba do Perfil: Simulador e Análise Completa de Aprovação ---------- */
  function renderizarPainelPerfilAprovacao() {
    const root = el.painelPerfilAnaliseAprovacao;
    if (!root || !window.UFSMCore) return;

    const temSimulados = estado.simulados.length > 0;
    const statsBanco = calcularEstatisticas(estado.bancoQuestoes);
    const temBanco = statsBanco.respondidas >= 5;

    let fonteEfetiva = configSimuladorPerfil.fonte;
    if (fonteEfetiva === "auto") {
      fonteEfetiva = temSimulados ? "ultimo_sim" : temBanco ? "banco_global" : "manual";
    } else if ((fonteEfetiva === "ultimo_sim" || fonteEfetiva === "melhor_sim") && !temSimulados) {
      fonteEfetiva = temBanco ? "banco_global" : "manual";
    }

    let acertosBase = configSimuladorPerfil.acertosManuais120;
    let totalValidasBase = 120;
    let anuladasBase = 0;
    let integrado120 = true;
    let anoRef = 2026;
    let simRef = null;
    let descFonte = "";

    if (fonteEfetiva === "ultimo_sim" && temSimulados) {
      simRef = estado.simulados[0];
      acertosBase = simRef.acertos;
      totalValidasBase = simRef.totalValidas;
      anuladasBase = simRef.anuladas || 0;
      integrado120 = (Boolean(simRef.integrado) || String(simRef.prova).includes("+")) && totalValidasBase + anuladasBase === 120;
      anoRef = simRef.ano;
      descFonte = `Baseado no seu último simulado: UFSM ${simRef.ano} • P${simRef.prova} (${simRef.acertos}/${simRef.totalValidas} — ${simRef.aproveitamento}%).`;
    } else if (fonteEfetiva === "melhor_sim" && temSimulados) {
      simRef = [...estado.simulados].sort((a, b) => (b.aproveitamento || 0) - (a.aproveitamento || 0))[0];
      acertosBase = simRef.acertos;
      totalValidasBase = simRef.totalValidas;
      anuladasBase = simRef.anuladas || 0;
      integrado120 = (Boolean(simRef.integrado) || String(simRef.prova).includes("+")) && totalValidasBase + anuladasBase === 120;
      anoRef = simRef.ano;
      descFonte = `Baseado no seu melhor simulado: UFSM ${simRef.ano} • P${simRef.prova} (${simRef.acertos}/${simRef.totalValidas} — ${simRef.aproveitamento}%).`;
    } else if (fonteEfetiva === "banco_global" && statsBanco.respondidas > 0) {
      acertosBase = statsBanco.acertos;
      totalValidasBase = statsBanco.respondidas;
      anuladasBase = 0;
      integrado120 = false;
      descFonte = `Projeção proporcional a partir de todas as ${statsBanco.respondidas} questões que você já respondeu no banco (${statsBanco.acertos} acertos · ${statsBanco.aproveitamento}%).`;
    } else {
      fonteEfetiva = "manual";
      acertosBase = Math.max(0, Math.min(120, Number(configSimuladorPerfil.acertosManuais120) || 72));
      totalValidasBase = 120;
      anuladasBase = 0;
      integrado120 = true;
      descFonte = `Simulação direta de acertos nas 120 questões objetivas (P1 + P2 + P3). Ajuste o controle ao lado para testar diferentes cenários.`;
    }

    root.innerHTML = `
      <div class="cartao mb-12">
        <div class="cabecalho-secao-cartao">
          <div>
            <h2 class="titulo-cartao">Análise Histórica de Classificação, Chamada Oral e Lista de Espera</h2>
            <p class="texto-suave texto-pequeno">
              Cruzamento integral da 1ª Chamada Regular, Lista Definitiva de Suplentes e Chamada Oral (Edital 012/2026) do Vestibular UFSM 2026.
            </p>
          </div>
        </div>

        <div class="fonte-simulacao-barra mt-10">
          <div class="abas-rapidas-missoes" style="margin-bottom:8px">
            <button type="button" class="aba-rapida-missao ${fonteEfetiva === "ultimo_sim" ? "ativa" : ""}" data-fonte="ultimo_sim" ${!temSimulados ? "disabled" : ""}>
              Último Simulado ${temSimulados ? "" : "(nenhum)"}
            </button>
            <button type="button" class="aba-rapida-missao ${fonteEfetiva === "melhor_sim" ? "ativa" : ""}" data-fonte="melhor_sim" ${!temSimulados ? "disabled" : ""}>
              Melhor Simulado
            </button>
            <button type="button" class="aba-rapida-missao ${fonteEfetiva === "banco_global" ? "ativa" : ""}" data-fonte="banco_global" ${statsBanco.respondidas === 0 ? "disabled" : ""}>
              Desempenho Global (${statsBanco.respondidas}q)
            </button>
            <button type="button" class="aba-rapida-missao ${fonteEfetiva === "manual" ? "ativa" : ""}" data-fonte="manual">
              Simulador de Acertos (/120)
            </button>
          </div>
          ${
            fonteEfetiva === "manual"
              ? `
            <div class="simulador-manual-linha">
              <label for="perfil-sim-acertos-range">
                Acertos simulados (P1 + P2 + P3): <strong id="perfil-sim-acertos-lbl">${acertosBase} / 120 questões</strong> (${Math.round((acertosBase / 120) * 100)}%)
              </label>
              <input type="range" id="perfil-sim-acertos-range" min="15" max="120" step="1" value="${acertosBase}">
            </div>
          `
              : `<p class="texto-suave texto-pequeno">${descFonte}</p>`
          }
        </div>
      </div>

      <div id="perfil-analise-ingresso-inner"></div>
    `;

    root.querySelectorAll("[data-fonte]").forEach((btn) => {
      btn.addEventListener("click", () => {
        configSimuladorPerfil.fonte = btn.dataset.fonte;
        renderizarPainelPerfilAprovacao();
      });
    });

    const rngManual = document.getElementById("perfil-sim-acertos-range");
    if (rngManual) {
      rngManual.addEventListener("change", () => {
        configSimuladorPerfil.acertosManuais120 = Number(rngManual.value);
        renderizarPainelPerfilAprovacao();
      });
      rngManual.addEventListener("input", () => {
        const lbl = document.getElementById("perfil-sim-acertos-lbl");
        if (lbl) {
          const v = Number(rngManual.value);
          lbl.textContent = `${v} / 120 questões`;
        }
      });
    }

    renderizarPainelAnaliseIngresso(document.getElementById("perfil-analise-ingresso-inner"), {
      prefixo: "perfilaprov",
      acertos: acertosBase,
      totalValidas: totalValidasBase,
      anuladas: anuladasBase,
      integrado120,
      anoProva: anoRef,
      simAtual: simRef,
    });
  }

  function atualizarAnalisesVisiveis() {
    if (
      el.painelResultadoSimulado &&
      !el.painelResultadoSimulado.classList.contains("oculto") &&
      estado.relatorioSimuladoAtivo
    ) {
      exibirRelatorioSimulado(estado.relatorioSimuladoAtivo);
    }
    if (el.painelAnaliseBloco && !el.painelAnaliseBloco.classList.contains("oculto")) {
      renderizarAnaliseBlocoAtual();
    }
    const abaPerfilAprov = document.getElementById("perfil-aba-analise-aprovacao");
    if (abaPerfilAprov && !abaPerfilAprov.classList.contains("oculto")) {
      renderizarPainelPerfilAprovacao();
    }
    if (el.secaoSimulados && !el.secaoSimulados.classList.contains("oculto")) {
      renderizarResumoSimuladosTopo();
    }
  }

  /* ------------------------------------------------------------------------
     MÓDULO: CADERNO DE ERROS COM REVISÃO ESPAÇADA
     ------------------------------------------------------------------------ */

  function renderizarCadernoDeErros() {
    const { paraHoje, ativos, dominadas } = obterListasCaderno();

    el.cadContHoje.textContent = String(paraHoje.length);
    el.cadContAtivos.textContent = String(ativos.length);
    el.cadContDominadas.textContent = String(dominadas.length);

    el.btnRevisarFilaHoje.classList.toggle("oculto", paraHoje.length === 0);

    el.subabasCaderno.forEach((btn) => {
      btn.classList.toggle("ativa", btn.dataset.subaba === estado.subabaCaderno);
    });

    const listaExibida =
      estado.subabaCaderno === "hoje"
        ? paraHoje
        : estado.subabaCaderno === "ativos"
          ? ativos
          : dominadas;

    el.listaCaderno.innerHTML = "";

    if (listaExibida.length === 0) {
      const vazio = document.createElement("div");
      vazio.className = "cartao estado-vazio";
      if (estado.subabaCaderno === "hoje") {
        vazio.innerHTML = `
          <h3>Nenhuma revisão pendente para hoje!</h3>
          <p class="texto-suave">
            ${
              ativos.length > 0
                ? `Você tem ${ativos.length} erro(s) agendado(s) para os próximos dias. Veja todos na aba "Todos os erros ativos".`
                : "Quando você errar uma questão em qualquer prova ou simulado, ela aparecerá aqui automaticamente."
            }
          </p>
        `;
      } else if (estado.subabaCaderno === "ativos") {
        vazio.innerHTML = `
          <h3>Seu caderno de erros está limpo!</h3>
          <p class="texto-suave">Nenhuma questão errada pendente de revisão.</p>
        `;
      } else {
        vazio.innerHTML = `
          <h3>Nenhuma questão dominada ainda</h3>
          <p class="texto-suave">
            Ao acertar uma questão nos três ciclos da curva do esquecimento (1, 7 e 30 dias), ela aparece aqui.
          </p>
        `;
      }
      el.listaCaderno.appendChild(vazio);
      return;
    }

    const hoje = dataHojeISO();

    listaExibida.forEach(({ questao, item }) => {
      const card = document.createElement("article");
      card.className = "cartao card-erro-item";

      const vencida = !item.dominada && item.proximaRevisao && item.proximaRevisao <= hoje;
      const cicloAtual = item.dominada
        ? "Dominada (1d → 7d → 30d)"
        : `Ciclo ${INTERVALOS_REVISAO[Math.min(item.estagio || 0, 2)]} dia(s)`;

      const trecho = (questao.enunciado || "Questão com imagem/recorte da prova")
        .replace(/\s+/g, " ")
        .trim();
      const resumo = trecho.length > 140 ? `${trecho.slice(0, 140)}...` : trecho;

      const badgeStatus = item.dominada
        ? `<span class="etiqueta etiqueta-acerto">Dominada</span>`
        : vencida
          ? `<span class="etiqueta etiqueta-aviso">Revisar hoje</span>`
          : `<span class="etiqueta etiqueta-assunto">Próxima: ${formatarDataBR(item.proximaRevisao)}</span>`;

      card.innerHTML = `
        <div class="card-erro-info">
          <div class="questao-etiquetas">
            <span class="etiqueta etiqueta-prova">${questao.ano} • P${questao.prova} • ${formatarNumeroQuestao(questao)}</span>
            <span class="etiqueta etiqueta-materia">${questao.materia}</span>
            <span class="etiqueta etiqueta-assunto">${questao.assunto}</span>
            ${badgeStatus}
          </div>
          <p class="card-erro-trecho">${resumo}</p>
          <div class="card-erro-meta">
            <span>Último erro: <strong>${formatarDataBR(item.dataUltimoErro)}</strong></span>
            <span>Erros acumulados: <strong>${item.totalErros || 1}</strong></span>
            <span>Estágio: <strong>${cicloAtual}</strong></span>
          </div>
        </div>
        <div class="card-erro-acoes">
          <button type="button" class="botao-primario botao-pequeno btn-revisar-item">
            ${vencida ? "Revisar agora" : "Revisar questão"}
          </button>
          <button type="button" class="botao-texto botao-perigo btn-remover-caderno">
            Remover
          </button>
        </div>
      `;

      card.querySelector(".btn-revisar-item").addEventListener("click", () => {
        abrirRevisaoCaderno([questao.id]);
      });

      card.querySelector(".btn-remover-caderno").addEventListener("click", () => {
        if (!confirm("Remover esta questão do Caderno de Erros?")) return;
        delete estado.cadernoErros[questao.id];
        salvarCadernoErros();
        atualizarBadgeCaderno();
        renderizarCadernoDeErros();
      });

      el.listaCaderno.appendChild(card);
    });
  }

  function abrirRevisaoCaderno(listaIds) {
    const questoes = listaIds
      .map((id) => estado.mapaPorId.get(id))
      .filter((q) => Boolean(q) && !ehAnulada(q));

    if (questoes.length === 0) return;

    estado.revisaoCaderno = {
      ativa: true,
      filaIds: questoes.map((q) => q.id),
      indiceFila: 0,
      aguardandoResposta: true,
    };

    estado.questoesFiltradas = questoes;
    estado.indiceAtual = 0;

    alternarModo("caderno", { forcar: true, manterRevisaoCaderno: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ------------------------------------------------------------------------
     MÓDULO: TELA DE PERFIL (Avatar, Nome, Metas, Conteúdos a Corrigir, Gráfico)
     ------------------------------------------------------------------------ */

  function atualizarPreviewMetaOnboarding() {
    if (!el.onbMetaPreview || !window.UFSMCore) return;
    const st = window.UFSMCore.loadUnifiedState();
    const cursoCandidato = el.onbCurso && el.onbCurso.value.trim();
    const catalogo = window.UFSMCore.getCursosCatalog();
    const cursoValido = catalogo[cursoCandidato] ? cursoCandidato : st.curso;
    const modValida = (el.onbModalidade && el.onbModalidade.value) || st.modalidade;
    const g = window.UFSMCore.calcGoalPlan({ ...st, curso: cursoValido, modalidade: modValida });
    const fmt = window.UFSMCore.fmtPt;

    el.onbMetaPreview.innerHTML = `
      <strong>Meta calculada para ${g.curso} (${g.cota.curto}):</strong>
      Nota-alvo de <strong>${fmt(g.notaFinalAlvo, 1)} pts</strong> (de 130) ·
      equivale a acertar cerca de <strong>${g.acertosPorProva} de 40 questões por prova</strong>
      (${g.acertosTotal120}/120 no total) + <strong>${fmt(g.notaRedacao, 1)}</strong> na Redação.
    `;
  }

  function renderizarOnboardingPerfil(forcarExibicao = false) {
    if (!el.painelOnboardingPerfil) return;
    const novo = ehNovoUsuario();
    const deveMostrar = novo || forcarExibicao;
    el.painelOnboardingPerfil.classList.toggle("oculto", !deveMostrar);
    if (el.btnFecharOnboarding) {
      el.btnFecharOnboarding.classList.toggle("oculto", novo && !forcarExibicao);
    }

    if (el.onbNome) {
      el.onbNome.value = estado.perfil.nome === "Estudante" && novo ? "" : estado.perfil.nome;
    }

    if (window.UFSMCore) {
      const st = window.UFSMCore.loadUnifiedState();
      if (el.onbCurso) el.onbCurso.value = st.curso || "Medicina";
      if (el.onbIdioma) {
        el.onbIdioma.value = st.linguaEstrangeira === "esp" ? "espanhol" : "inglês";
      }
      if (el.onbModalidade) {
        const mods = Object.values(window.UFSMCore.MODALIDADES_META);
        el.onbModalidade.innerHTML = mods
          .map((m) => `<option value="${m.id}" ${st.modalidade === m.id ? "selected" : ""}>${m.label}</option>`)
          .join("");
      }
      atualizarPreviewMetaOnboarding();
    }
  }

  function renderizarTelaPerfil() {
    el.inputNomeUsuario.value = estado.perfil.nome;
    el.statusPerfilSalvo.textContent = "";
    atualizarAvatarCabecalhoEPerfil();
    renderizarOnboardingPerfil();
    renderizarGraficoSemanal();
    renderizarConteudosACorrigir();
    renderizarPainelMetas();
    renderizarHistoricoSimulados();
    document.dispatchEvent(new CustomEvent("ufsm:perfil"));
  }

  function renderizarGraficoSemanal() {
    el.graficoEvolucao.innerHTML = "";
    const hoje = dataHojeISO();
    const dias = [];

    for (let i = 6; i >= 0; i -= 1) {
      const dataIso = somarDiasISO(hoje, -i);
      const reg = estado.historicoDiario[dataIso] || { acertos: 0, erros: 0 };
      dias.push({
        dataIso,
        rotulo: i === 0 ? "Hoje" : formatarDiaCurto(dataIso),
        acertos: reg.acertos || 0,
        erros: reg.erros || 0,
        total: (reg.acertos || 0) + (reg.erros || 0),
      });
    }

    const maximo = Math.max(1, ...dias.map((d) => d.total));

    dias.forEach((dia) => {
      const coluna = document.createElement("div");
      coluna.className = "coluna-dia";
      coluna.title = `${formatarDataBR(dia.dataIso)}: ${dia.acertos} acerto(s) e ${dia.erros} erro(s)`;

      const alturaAcertos = Math.round((dia.acertos / maximo) * 100);
      const alturaErros = Math.round((dia.erros / maximo) * 100);

      coluna.innerHTML = `
        <span class="coluna-total">${dia.total > 0 ? dia.total : ""}</span>
        <div class="coluna-barras">
          ${
            dia.total === 0
              ? `<div class="barra-vazia"></div>`
              : `
                ${dia.erros > 0 ? `<div class="barra-erro" style="height: ${alturaErros}%"></div>` : ""}
                ${dia.acertos > 0 ? `<div class="barra-acerto" style="height: ${alturaAcertos}%"></div>` : ""}
              `
          }
        </div>
        <span class="coluna-rotulo">${dia.rotulo}</span>
      `;

      el.graficoEvolucao.appendChild(coluna);
    });
  }

  function renderizarConteudosACorrigir() {
    el.listaConteudosCorrigir.innerHTML = "";

    const agrupado = new Map();
    estado.bancoQuestoes.forEach((q) => {
      if (ehAnulada(q)) return;
      const reg = estado.progresso[q.id];
      if (!reg || reg.correta) return;

      const chave = `${q.materia}|||${q.assunto}`;
      if (!agrupado.has(chave)) {
        agrupado.set(chave, { materia: q.materia, assunto: q.assunto, erros: 0 });
      }
      agrupado.get(chave).erros += 1;
    });

    const lista = [...agrupado.values()].sort(
      (a, b) => b.erros - a.erros || a.materia.localeCompare(b.materia, "pt-BR")
    );

    if (lista.length === 0) {
      el.listaConteudosCorrigir.innerHTML = `
        <p class="texto-suave texto-pequeno">
          Nenhum erro acumulado no momento! Conforme você responder às questões, os conteúdos com erros aparecerão aqui.
        </p>
      `;
      return;
    }

    lista.forEach((item) => {
      const linha = document.createElement("div");
      linha.className = "item-conteudo-corrigir";
      linha.innerHTML = `
        <div class="item-conteudo-texto">
          <strong>${item.materia} — ${item.assunto}</strong>
          <span>${item.erros} ${item.erros === 1 ? "erro registrado" : "erros registrados"}</span>
        </div>
        <button type="button" class="botao-secundario botao-pequeno">
          Revisar este conteúdo
        </button>
      `;

      linha.querySelector("button").addEventListener("click", () => {
        estado.filtros.materia = item.materia;
        estado.filtros.assunto = item.assunto;
        estado.filtros.anoConteudo = "todos";
        estado.filtros.statusConteudo = "erros";

        el.filtroMateria.value = item.materia;
        popularFiltroAssuntos();
        el.filtroAssunto.value = item.assunto;
        el.filtroAnoConteudo.value = "todos";
        el.filtroStatusConteudo.value = "erros";

        alternarModo("conteudo", { forcar: true });
      });

      el.listaConteudosCorrigir.appendChild(linha);
    });
  }

  function renderizarPainelMetas() {
    el.gradeMetas.innerHTML = "";

    // Listar todas as combinações de ano/prova disponíveis (mais recentes primeiro)
    const combinacoes = [];
    const vistas = new Set();
    estado.bancoQuestoes.forEach((q) => {
      const chave = chaveProva(q.ano, q.prova);
      if (!vistas.has(chave)) {
        vistas.add(chave);
        combinacoes.push({ ano: q.ano, prova: q.prova, chave });
      }
    });

    combinacoes.sort((a, b) => b.ano - a.ano || a.prova - b.prova);

    combinacoes.forEach(({ ano, prova, chave }) => {
      const questoesDaProva = estado.bancoQuestoes.filter(
        (q) => q.ano === ano && q.prova === prova
      );
      const stats = calcularEstatisticas(questoesDaProva);

      const metaPadraoBase40 = window.UFSMCore
        ? window.UFSMCore.calcGoalPlan().acertosPorProva
        : META_PADRAO_PROVA;
      const metaPadraoProporcional = Math.max(
        1,
        Math.min(stats.totalValidas, Math.round((metaPadraoBase40 / 40) * stats.totalValidas))
      );
      const metaSalva = Number(estado.perfil.metas[chave]);
      const meta =
        Number.isFinite(metaSalva) && metaSalva > 0
          ? Math.min(metaSalva, stats.totalValidas)
          : metaPadraoProporcional;

      const faltam = Math.max(0, meta - stats.acertos);
      const pct = meta > 0 ? Math.min(100, Math.round((stats.acertos / meta) * 100)) : 0;
      const atingida = faltam === 0 && meta > 0;

      const card = document.createElement("div");
      card.className = "card-meta";
      card.innerHTML = `
        <div class="card-meta-topo">
          <strong>UFSM ${ano} • P${prova}</strong>
          <button type="button" class="botao-texto btn-abrir-prova-meta">Abrir prova</button>
        </div>

        <div class="card-meta-numeros">
          <div>
            <span class="meta-stat-valor">${meta}</span>
            <span class="meta-stat-rotulo">Meta</span>
          </div>
          <div>
            <span class="meta-stat-valor" style="color: var(--cor-acerto)">${stats.acertos}</span>
            <span class="meta-stat-rotulo">Acertos</span>
          </div>
          <div>
            <span class="meta-stat-valor" style="color: ${atingida ? "var(--cor-acerto)" : "var(--cor-primaria)"}">
              ${atingida ? "✓" : faltam}
            </span>
            <span class="meta-stat-rotulo">${atingida ? "Concluída" : "Faltam"}</span>
          </div>
        </div>

        <div class="trilha-progresso">
          <div class="preenchimento-progresso ${atingida ? "meta-atingida" : ""}" style="width: ${pct}%"></div>
        </div>

        <div class="meta-input-linha">
          <label for="meta-${chave}">Meta de acertos (máx. ${stats.totalValidas}):</label>
          <input
            type="number"
            id="meta-${chave}"
            min="1"
            max="${stats.totalValidas}"
            value="${meta}"
          >
        </div>
      `;

      const inputMeta = card.querySelector(`#meta-${chave}`);
      inputMeta.addEventListener("change", () => {
        const novoValor = Math.max(1, Math.min(stats.totalValidas, Number(inputMeta.value) || 1));
        estado.perfil.metas[chave] = novoValor;
        salvarPerfil();
        renderizarPainelMetas();
      });

      card.querySelector(".btn-abrir-prova-meta").addEventListener("click", () => {
        estado.filtros.ano = String(ano);
        estado.filtros.prova = String(prova);
        estado.filtros.statusProva = "todas";
        el.filtroAno.value = estado.filtros.ano;
        atualizarOpcoesProvaDoAno();
        el.filtroProva.value = estado.filtros.prova;
        el.filtroStatusProva.value = "todas";
        alternarModo("prova", { forcar: true });
      });

      el.gradeMetas.appendChild(card);
    });
  }

  function renderizarHistoricoSimulados() {
    el.listaSimuladosPerfil.innerHTML = "";
    if (estado.simulados.length === 0) {
      el.listaSimuladosPerfil.innerHTML = `
        <p class="texto-suave texto-pequeno">
          Nenhum simulado finalizado ainda. Acesse "Simulados" ou "Estudar por prova" para iniciar um simulado oficial.
        </p>
      `;
      return;
    }

    const fmt = window.UFSMCore ? window.UFSMCore.fmtPt : (n) => String(n);
    const st = window.UFSMCore ? window.UFSMCore.loadUnifiedState() : { metaRedacao: 8.0 };

    estado.simulados.slice(0, 10).forEach((sim) => {
      const integ120 =
        (Boolean(sim.integrado) || String(sim.prova).includes("+")) &&
        sim.totalValidas + (sim.anuladas || 0) === 120;
      const redInfo = resolverEstadoRedacaoSim(sim, st);
      const semRed = redInfo.pendente || redInfo.pulada;
      const est = window.UFSMCore
        ? window.UFSMCore.estimarPontuacaoUFSM({
            acertos: sim.acertos,
            totalValidas: sim.totalValidas,
            anuladas: sim.anuladas || 0,
            notaRedacao: semRed ? null : redInfo.notaRedacao,
            pularRedacao: semRed,
            integrado120: integ120,
            anoProva: sim.ano,
          })
        : null;

      let resumoPontuacao = "";
      if (est) {
        if (redInfo.pendente) {
          resumoPontuacao = ` · Obj.: <strong>${fmt(est.escoreObjetivo120, 1)}/120</strong> (Redação pendente)`;
        } else if (redInfo.pulada) {
          resumoPontuacao = ` · Só objetiva: <strong>${fmt(est.escoreObjetivo120, 1)}/120</strong>`;
        } else {
          resumoPontuacao = ` · Nota final: <strong>${fmt(est.escoreFinal130, 1)}/130 pts</strong> (Red. ${fmt(est.notaRedacao, 1)}${est.eliminadoRedacao ? " · Eliminado" : ""})`;
        }
      }
      const alvoSim = sim.cursoAnalise
        ? ` · ${sim.cursoAnalise} (${sim.modalidadeAnalise || st.modalidade || "AC"})`
        : "";

      const linha = document.createElement("div");
      linha.className = "item-simulado-historico";
      linha.innerHTML = `
        <div>
          <strong>UFSM ${sim.ano} • P${sim.prova}</strong>
          <div class="texto-suave texto-pequeno">
            ${formatarDataBR(sim.data)} · Tempo: ${formatarTempo(sim.tempoSegundos || 0)}${resumoPontuacao}${alvoSim}
          </div>
        </div>
        <div class="flex-linha" style="gap:8px">
          <span class="etiqueta ${sim.aproveitamento >= 70 ? "etiqueta-acerto" : "etiqueta-materia"}">
            ${sim.acertos}/${sim.totalValidas} (${sim.aproveitamento}%)
          </span>
          <button type="button" class="botao-secundario botao-pequeno btn-abrir-analise-sim">
            Ver análise
          </button>
        </div>
      `;
      linha
        .querySelector(".btn-abrir-analise-sim")
        .addEventListener("click", () => exibirRelatorioSimulado(sim));
      el.listaSimuladosPerfil.appendChild(linha);
    });
  }

  function processarUploadFoto(arquivo) {
    if (!arquivo || !arquivo.type.startsWith("image/")) {
      alert("Selecione um arquivo de imagem válido.");
      return;
    }

    const leitor = new FileReader();
    leitor.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        // Redimensiona para quadrado 200x200 para economizar espaço no localStorage
        const tamanho = 200;
        const canvas = document.createElement("canvas");
        canvas.width = tamanho;
        canvas.height = tamanho;
        const ctx = canvas.getContext("2d");

        const ladoMenor = Math.min(img.width, img.height);
        const sx = (img.width - ladoMenor) / 2;
        const sy = (img.height - ladoMenor) / 2;
        ctx.drawImage(img, sx, sy, ladoMenor, ladoMenor, 0, 0, tamanho, tamanho);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        estado.perfil.foto = dataUrl;
        if (salvarPerfil()) {
          atualizarAvatarCabecalhoEPerfil();
          el.statusPerfilSalvo.textContent = "Foto de perfil atualizada!";
        } else {
          alert("Não foi possível salvar a foto no armazenamento local do navegador.");
        }
      };
      img.src = ev.target.result;
    };
    leitor.readAsDataURL(arquivo);
  }

  function exportarBackupJSON() {
    const pacote = {
      versao: 2,
      exportadoEm: new Date().toISOString(),
      perfil: estado.perfil,
      progresso: estado.progresso,
      cadernoErros: estado.cadernoErros,
      historicoDiario: estado.historicoDiario,
      simulados: estado.simulados,
      objetivoUnificado: window.UFSMCore ? window.UFSMCore.loadUnifiedState() : null,
      gamificacao:
        window.UFSMGamificacao && typeof window.UFSMGamificacao.exportarEstadoGamificacao === "function"
          ? window.UFSMGamificacao.exportarEstadoGamificacao()
          : null,
    };

    const blob = new Blob([JSON.stringify(pacote, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `backup_ufsm_${dataHojeISO()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function importarBackupJSON(arquivo) {
    if (!arquivo) return;
    const leitor = new FileReader();
    leitor.onload = (ev) => {
      try {
        const dados = JSON.parse(ev.target.result);
        if (!dados || typeof dados !== "object" || !dados.progresso) {
          throw new Error("Arquivo de backup inválido.");
        }

        if (!confirm("Importar este backup substituirá o progresso atual neste navegador. Continuar?")) {
          return;
        }

        if (dados.perfil && typeof dados.perfil === "object") {
          estado.perfil = {
            nome: dados.perfil.nome || "Estudante",
            foto: dados.perfil.foto || null,
            metas: dados.perfil.metas || {},
          };
          salvarPerfil();
        }
        estado.progresso = dados.progresso || {};
        estado.cadernoErros = dados.cadernoErros || {};
        estado.historicoDiario = dados.historicoDiario || {};
        estado.simulados = Array.isArray(dados.simulados) ? dados.simulados : [];

        salvarProgresso();
        salvarCadernoErros();
        salvarHistoricoDiario();
        salvarSimulados();

        if (dados.objetivoUnificado && window.UFSMCore) {
          window.UFSMCore.saveUnifiedState(dados.objetivoUnificado);
        }
        if (
          dados.gamificacao &&
          window.UFSMGamificacao &&
          typeof window.UFSMGamificacao.importarEstadoGamificacao === "function"
        ) {
          window.UFSMGamificacao.importarEstadoGamificacao(dados.gamificacao);
        }

        atualizarResumoGlobal();
        renderizarTelaPerfil();
        el.statusPerfilSalvo.textContent = "Backup restaurado com sucesso!";
      } catch (erro) {
        alert(`Não foi possível importar o arquivo: ${erro.message}`);
      }
    };
    leitor.readAsText(arquivo);
  }

  /* ------------------------------------------------------------------------
     Modal de imagem ampliada
     ------------------------------------------------------------------------ */

  function abrirModalImagem(src, alt) {
    el.modalImgAlvo.src = src;
    el.modalImgAlvo.alt = alt || "Imagem ampliada";
    el.modalImagem.classList.remove("oculto");
    document.body.style.overflow = "hidden";
  }

  function fecharModalImagem() {
    el.modalImagem.classList.add("oculto");
    el.modalImgAlvo.src = "";
    document.body.style.overflow = "";
  }

  /* ------------------------------------------------------------------------
     Registro de eventos
     ------------------------------------------------------------------------ */

  function registrarEventos() {
    // Alternância de tema claro/escuro e sincronização com o aparelho no 1º acesso
    atualizarBotaoTemaUI(obterTemaAtual());
    if (el.btnAlternarTema) {
      el.btnAlternarTema.addEventListener("click", alternarTema);
    }
    if (window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const aoMudarTemaSistema = (ev) => {
        try {
          if (!localStorage.getItem(CHAVE_TEMA)) {
            aplicarTema(ev.matches ? "dark" : "light", false);
          }
        } catch {}
      };
      if (typeof mq.addEventListener === "function") {
        mq.addEventListener("change", aoMudarTemaSistema);
      }
    }

    // Abas principais e atalho do cabeçalho
    el.abaProva.addEventListener("click", () => alternarModo("prova"));
    el.abaConteudo.addEventListener("click", () => alternarModo("conteudo"));
    if (el.abaSimulados) el.abaSimulados.addEventListener("click", () => alternarModo("simulados"));
    el.abaCaderno.addEventListener("click", () => alternarModo("caderno"));
    el.abaPerfil.addEventListener("click", () => alternarModo("perfil"));
    if (el.btnAtalhoPerfil) el.btnAtalhoPerfil.addEventListener("click", () => alternarModo("perfil"));

    // Eventos do Onboarding de Perfil e Guia de Funcionalidades
    if (el.onbCurso) el.onbCurso.addEventListener("change", atualizarPreviewMetaOnboarding);
    if (el.onbModalidade) el.onbModalidade.addEventListener("change", atualizarPreviewMetaOnboarding);
    if (el.btnSalvarOnboarding) {
      el.btnSalvarOnboarding.addEventListener("click", () => {
        const novoNome = (el.onbNome && el.onbNome.value.trim()) || estado.perfil.nome || "Estudante";
        estado.perfil.nome = novoNome;
        if (el.inputNomeUsuario) el.inputNomeUsuario.value = novoNome;
        salvarPerfil();

        const idiomaEscolhido = el.onbIdioma ? el.onbIdioma.value : "inglês";
        estado.filtros.idioma = idiomaEscolhido;
        if (el.filtroIdioma) el.filtroIdioma.value = idiomaEscolhido;
        if (el.simuladosIdiomaSelect) el.simuladosIdiomaSelect.value = idiomaEscolhido;
        salvarFiltros();

        if (window.UFSMCore) {
          const patch = {
            nomeUsuario: novoNome,
            linguaEstrangeira: idiomaEscolhido === "espanhol" ? "esp" : "ing",
          };
          const cursoCand = el.onbCurso && el.onbCurso.value.trim();
          if (cursoCand && window.UFSMCore.getCursosCatalog()[cursoCand]) {
            patch.curso = cursoCand;
          }
          if (el.onbModalidade && el.onbModalidade.value) {
            patch.modalidade = el.onbModalidade.value;
          }
          window.UFSMCore.saveUnifiedState(patch);
        }

        try {
          localStorage.setItem(CHAVE_ONBOARDING, "1");
        } catch {}

        atualizarAvatarCabecalhoEPerfil();
        renderizarPainelMetas();
        atualizarPreviewMetaOnboarding();
        document.dispatchEvent(new CustomEvent("ufsm:perfil"));

        if (el.onbStatusSalvo) {
          el.onbStatusSalvo.textContent = "✓ Perfil salvo! Agora escolha um módulo ao lado para começar.";
        }
        if (el.btnFecharOnboarding) {
          el.btnFecharOnboarding.classList.remove("oculto");
        }
      });
    }

    if (el.btnFecharOnboarding && el.painelOnboardingPerfil) {
      el.btnFecharOnboarding.addEventListener("click", () => {
        try {
          localStorage.setItem(CHAVE_ONBOARDING, "1");
        } catch {}
        el.painelOnboardingPerfil.classList.add("oculto");
      });
    }

    if (el.btnReabrirOnboarding) {
      el.btnReabrirOnboarding.addEventListener("click", () => {
        renderizarOnboardingPerfil(true);
        if (el.painelOnboardingPerfil) {
          el.painelOnboardingPerfil.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    }

    if (el.painelOnboardingPerfil) {
      el.painelOnboardingPerfil.querySelectorAll(".roteiro-item[data-destino]").forEach((btn) => {
        btn.addEventListener("click", () => {
          try {
            localStorage.setItem(CHAVE_ONBOARDING, "1");
          } catch {}
          const destino = btn.dataset.destino;
          if (destino === "trilha") {
            const btnSubabaTrilha = document.querySelector('.subaba-perfil[data-aba-perfil="trilha"]');
            if (btnSubabaTrilha) btnSubabaTrilha.click();
            const secaoTrilha = document.getElementById("perfil-aba-trilha");
            if (secaoTrilha) secaoTrilha.scrollIntoView({ behavior: "smooth", block: "start" });
          } else {
            alternarModo(destino, { forcar: true });
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        });
      });
    }

    if (el.simuladosIdiomaSelect) {
      const langInit = window.UFSMCore && window.UFSMCore.loadUnifiedState().linguaEstrangeira === "esp" ? "espanhol" : "inglês";
      el.simuladosIdiomaSelect.value = langInit;
      el.simuladosIdiomaSelect.addEventListener("change", () => {
        if (window.UFSMCore) {
          window.UFSMCore.saveUnifiedState({ linguaEstrangeira: el.simuladosIdiomaSelect.value === "espanhol" ? "esp" : "ing" });
        }
        renderizarCatalogoSimulados();
      });
    }

    // Tabela Periódica (somente Química)
    if (el.btnToggleTabelaPeriodica && el.conteudoTabelaPeriodica) {
      el.btnToggleTabelaPeriodica.addEventListener("click", () => {
        const abriu = !el.conteudoTabelaPeriodica.classList.toggle("oculto");
        el.btnToggleTabelaPeriodica.setAttribute("aria-expanded", String(abriu));
        const sp = el.btnToggleTabelaPeriodica.querySelector("span");
        if (sp) sp.textContent = abriu ? "Ocultar Tabela Periódica" : "Consultar Tabela Periódica";
      });
    }
    if (el.imgTabelaPeriodica) {
      el.imgTabelaPeriodica.addEventListener("click", () => {
        abrirModalImagem(el.imgTabelaPeriodica.src, el.imgTabelaPeriodica.alt);
      });
    }

    // Modal de Proposta de Redação
    if (el.btnFecharModalRedacao) el.btnFecharModalRedacao.addEventListener("click", fecharModalRedacao);
    if (el.modalRedacao) {
      el.modalRedacao.addEventListener("click", (ev) => {
        if (ev.target === el.modalRedacao) fecharModalRedacao();
      });
    }

    // Filtros Modo 1: Por prova
    el.filtroAno.addEventListener("change", () => {
      estado.filtros.ano = el.filtroAno.value;
      atualizarOpcoesProvaDoAno();
      aplicarFiltros();
    });
    el.filtroProva.addEventListener("change", () => {
      estado.filtros.prova = el.filtroProva.value;
      aplicarFiltros();
    });
    el.filtroIdioma.addEventListener("change", () => {
      estado.filtros.idioma = el.filtroIdioma.value;
      aplicarFiltros();
    });
    el.filtroStatusProva.addEventListener("change", () => {
      estado.filtros.statusProva = el.filtroStatusProva.value;
      aplicarFiltros();
    });

    // Filtros Modo 2: Por conteúdo
    el.filtroMateria.addEventListener("change", () => {
      estado.filtros.materia = el.filtroMateria.value;
      estado.filtros.assunto = "todos";
      popularFiltroAssuntos();
      aplicarFiltros();
    });
    el.filtroAssunto.addEventListener("change", () => {
      estado.filtros.assunto = el.filtroAssunto.value;
      aplicarFiltros();
    });
    el.filtroAnoConteudo.addEventListener("change", () => {
      estado.filtros.anoConteudo = el.filtroAnoConteudo.value;
      aplicarFiltros();
    });
    el.filtroStatusConteudo.addEventListener("change", () => {
      estado.filtros.statusConteudo = el.filtroStatusConteudo.value;
      aplicarFiltros();
    });

    el.btnResetarStatus.addEventListener("click", () => {
      if (estado.modo === "prova") {
        estado.filtros.statusProva = "todas";
        el.filtroStatusProva.value = "todas";
      } else {
        estado.filtros.statusConteudo = "todas";
        estado.filtros.anoConteudo = "todos";
        estado.filtros.assunto = "todos";
        el.filtroStatusConteudo.value = "todas";
        el.filtroAnoConteudo.value = "todos";
        el.filtroAssunto.value = "todos";
      }
      aplicarFiltros();
    });

    // Progresso e Análise do Bloco Atual
    if (el.btnAnalisarBloco) {
      el.btnAnalisarBloco.addEventListener("click", () => {
        if (!el.painelAnaliseBloco) return;
        const abriu = !el.painelAnaliseBloco.classList.toggle("oculto");
        if (abriu) renderizarAnaliseBlocoAtual();
      });
    }
    el.btnLimparFiltro.addEventListener("click", limparRespostasDoFiltro);
    el.btnZerarTudo.addEventListener("click", zerarTodoProgresso);

    // Simulado cronometrado
    el.btnIniciarSimulado.addEventListener("click", iniciarSimulado);
    el.btnPausarSimulado.addEventListener("click", pausarOuRetomarSimulado);
    el.btnFinalizarSimulado.addEventListener("click", finalizarSimulado);
    el.btnCancelarSimulado.addEventListener("click", cancelarSimulado);
    el.btnVoltarEstudo.addEventListener("click", () => alternarModo("prova", { forcar: true }));
    el.btnAbrirCadernoPosSimulado.addEventListener("click", () => {
      estado.subabaCaderno = "ativos";
      alternarModo("caderno", { forcar: true });
    });

    // Caderno de Erros
    el.subabasCaderno.forEach((btn) => {
      btn.addEventListener("click", () => {
        estado.subabaCaderno = btn.dataset.subaba;
        renderizarCadernoDeErros();
      });
    });

    el.btnRevisarFilaHoje.addEventListener("click", () => {
      const { paraHoje } = obterListasCaderno();
      abrirRevisaoCaderno(paraHoje.map((e) => e.questao.id));
    });

    el.btnVoltarCaderno.addEventListener("click", () => {
      estado.revisaoCaderno.ativa = false;
      alternarModo("caderno", { forcar: true });
    });

    // Tela de Perfil
    const salvarNome = () => {
      const novoNome = el.inputNomeUsuario.value.trim() || "Estudante";
      estado.perfil.nome = novoNome;
      el.inputNomeUsuario.value = novoNome;
      salvarPerfil();
      if (window.UFSMCore) window.UFSMCore.saveUnifiedState({ nomeUsuario: novoNome });
      atualizarAvatarCabecalhoEPerfil();
      el.statusPerfilSalvo.textContent = "Nome salvo!";
    };
    el.btnSalvarNome.addEventListener("click", salvarNome);
    el.inputNomeUsuario.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") salvarNome();
    });

    el.inputFotoPerfil.addEventListener("change", (ev) => {
      const arquivo = ev.target.files?.[0];
      if (arquivo) processarUploadFoto(arquivo);
      ev.target.value = "";
    });

    el.btnRemoverFoto.addEventListener("click", () => {
      estado.perfil.foto = null;
      salvarPerfil();
      atualizarAvatarCabecalhoEPerfil();
      el.statusPerfilSalvo.textContent = "Foto removida.";
    });

    el.btnExportarBackup.addEventListener("click", exportarBackupJSON);
    el.inputImportarBackup.addEventListener("change", (ev) => {
      const arquivo = ev.target.files?.[0];
      if (arquivo) importarBackupJSON(arquivo);
      ev.target.value = "";
    });

    // Controles do cartão da questão
    el.btnAlternarRecorte.addEventListener("click", () => {
      const questao = obterQuestaoAtual();
      if (!questao) return;
      estado.mostrarRecorte = !estado.mostrarRecorte;
      atualizarExibicaoEnunciado(questao);

      let registroSalvo = null;
      if (!estado.simulado.ativo && !emProvaDominioFechada() && !ehAnulada(questao)) {
        if (!(estado.revisaoCaderno.ativa && estado.revisaoCaderno.aguardandoResposta)) {
          registroSalvo = estado.progresso[questao.id] || null;
        }
      }
      renderizarAlternativas(questao, registroSalvo);
    });

    el.btnToggleTextoBase.addEventListener("click", () => {
      const questao = obterQuestaoAtual();
      if (!questao) return;
      estado.textoBaseAberto = !estado.textoBaseAberto;
      atualizarConteudoTextoBase(questao);
    });

    el.btnAlternarBaseModo.addEventListener("click", () => {
      const questao = obterQuestaoAtual();
      if (!questao) return;
      estado.textoBaseComoTexto = !estado.textoBaseComoTexto;
      atualizarConteudoTextoBase(questao);
    });

    el.imgRecorteCompleto.addEventListener("click", () => {
      abrirModalImagem(el.imgRecorteCompleto.src, el.imgRecorteCompleto.alt);
    });

    el.btnResponder.addEventListener("click", responderQuestaoAtual);
    el.btnRefazer.addEventListener("click", refazerQuestaoAtual);

    el.btnEnviarRevisao.addEventListener("click", () => {
      const lista = estado.simulado.ativo ? estado.simulado.questoes : estado.questoesFiltradas;
      const questao = lista[estado.indiceAtual];
      if (!questao) return;
      enviarQuestaoParaRevisao(questao.id);
      atualizarBotaoEnviarRevisao(questao);
    });

    el.btnAnterior.addEventListener("click", () => {
      if (estado.indiceAtual > 0) {
        estado.indiceAtual -= 1;
        if (estado.revisaoCaderno.ativa) estado.revisaoCaderno.aguardandoResposta = true;
        renderizarMapa();
        renderizarQuestaoAtual();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    el.btnProxima.addEventListener("click", () => {
      const lista = estado.simulado.ativo ? estado.simulado.questoes : estado.questoesFiltradas;
      if (estado.indiceAtual < lista.length - 1) {
        estado.indiceAtual += 1;
        if (estado.revisaoCaderno.ativa) estado.revisaoCaderno.aguardandoResposta = true;
        renderizarMapa();
        renderizarQuestaoAtual();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    // Modal de ampliação de imagem
    el.btnFecharModal.addEventListener("click", fecharModalImagem);
    el.modalImagem.addEventListener("click", (ev) => {
      if (ev.target === el.modalImagem) fecharModalImagem();
    });

    // Atalhos de teclado
    document.addEventListener("keydown", (ev) => {
      if (!el.modalImagem.classList.contains("oculto")) {
        if (ev.key === "Escape") fecharModalImagem();
        return;
      }

      const tagAtiva = document.activeElement?.tagName;
      if (tagAtiva === "SELECT" || tagAtiva === "INPUT" || tagAtiva === "TEXTAREA") return;

      if (el.secaoEstudo.classList.contains("oculto")) return;

      if (ev.key === "ArrowLeft" && !el.btnAnterior.disabled) {
        el.btnAnterior.click();
      } else if (ev.key === "ArrowRight" && !el.btnProxima.disabled) {
        el.btnProxima.click();
      }
    });
  }

  function inicializarInterface() {
    el.painelEstado.classList.add("oculto");
    el.aplicacao.classList.remove("oculto");

    popularFiltrosIniciais();
    atualizarAvatarCabecalhoEPerfil();
    atualizarResumoGlobal();
    registrarEventos();
    alternarModo(estado.modo, { forcar: true });
  }

  function estudarMateria(materia) {
    if (!materia) return;
    estado.filtros.materia = materia;
    estado.filtros.assunto = "todos";
    estado.filtros.anoConteudo = "todos";
    estado.filtros.statusConteudo = "todas";
    if (el.filtroMateria) el.filtroMateria.value = materia;
    popularFiltroAssuntos();
    if (el.filtroAssunto) el.filtroAssunto.value = "todos";
    if (el.filtroAnoConteudo) el.filtroAnoConteudo.value = "todos";
    if (el.filtroStatusConteudo) el.filtroStatusConteudo.value = "todas";
    alternarModo("conteudo", { forcar: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function estudarAssunto(materia, assunto) {
    if (!materia) return;
    estado.filtros.materia = materia;
    estado.filtros.anoConteudo = "todos";
    estado.filtros.statusConteudo = "todas";
    if (el.filtroMateria) el.filtroMateria.value = materia;
    popularFiltroAssuntos();
    estado.filtros.assunto = assunto || "todos";
    if (el.filtroAssunto) el.filtroAssunto.value = estado.filtros.assunto;
    if (el.filtroAnoConteudo) el.filtroAnoConteudo.value = "todos";
    if (el.filtroStatusConteudo) el.filtroStatusConteudo.value = "todas";
    alternarModo("conteudo", { forcar: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function iniciarRevisaoHoje() {
    const { paraHoje } = obterListasCaderno();
    if (paraHoje.length > 0) {
      abrirRevisaoCaderno(paraHoje.map((e) => e.questao.id));
    } else {
      alternarModo("caderno", { forcar: true });
    }
  }

  // Expõe o estado e utilitários de navegação para o módulo de gamificação e análises
  window.UFSM = {
    estado,
    estudarMateria,
    estudarAssunto,
    iniciarDesafioQuestoes,
    iniciarRevisaoHoje,
    alternarModo,
    exibirRelatorioSimulado,
    renderizarPainelMetas,
    renderizarPainelPerfilAprovacao,
    atualizarAnalisesVisiveis,
    atualizarResumoGlobal,
  };

  // Inicialização
  (window.UFSMAuthSync?.ready || Promise.resolve()).then(() => {
    carregarDadosSalvos();
    carregarDados();
  });
})();
