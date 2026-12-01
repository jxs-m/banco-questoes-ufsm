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
    btnVoltarEstudo: document.getElementById("btn-voltar-estudo"),
    btnAbrirCadernoPosSimulado: document.getElementById("btn-abrir-caderno-pos-simulado"),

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

  /* ------------------------------------------------------------------------
     Navegação entre as 4 abas principais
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

    // Encerrar modo de revisão do caderno se o usuário clicou em outra aba
    if (!opcoes.manterRevisaoCaderno) {
      estado.revisaoCaderno.ativa = false;
    }

    // Esconder resultado anterior de simulado ao trocar de aba
    el.painelResultadoSimulado.classList.add("oculto");
    el.barraSimulado.classList.add("oculto");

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

    const emEstudo = novoModo === "prova" || novoModo === "conteudo" || estado.revisaoCaderno.ativa;
    el.secaoEstudo.classList.toggle("oculto", !emEstudo);
    if (el.secaoSimulados) el.secaoSimulados.classList.toggle("oculto", novoModo !== "simulados" || estado.revisaoCaderno.ativa);
    el.secaoCaderno.classList.toggle("oculto", novoModo !== "caderno" || estado.revisaoCaderno.ativa);
    el.secaoPerfil.classList.toggle("oculto", novoModo !== "perfil");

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

    if (estado.simulado.ativo) {
      el.mapaTitulo.textContent = "Mapa do simulado";
      el.legendaMapa.innerHTML = `
        <span><i class="ponto ponto-atual"></i>Atual</span>
        <span><i class="ponto ponto-marcada"></i>● Marcada</span>
        <span><i class="ponto ponto-anulada"></i>Anulada</span>
      `;
    } else {
      el.mapaTitulo.textContent = estado.revisaoCaderno.ativa
        ? "Fila de revisão espaçada"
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
      return;
    }

    el.estadoVazio.classList.add("oculto");
    el.cartaoQuestao.classList.remove("oculto");

    const questao = lista[estado.indiceAtual];
    const anulada = ehAnulada(questao);

    // No simulado ou na revisão do caderno aguardando resposta, não mostra o gabarito ainda
    let registroSalvo = null;
    if (!estado.simulado.ativo && !anulada) {
      if (!(estado.revisaoCaderno.ativa && estado.revisaoCaderno.aguardandoResposta)) {
        registroSalvo = estado.progresso[questao.id] || null;
      }
    }

    if (estado.simulado.ativo) {
      estado.alternativaSelecionada = estado.simulado.respostas[questao.id] || null;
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

    if (anulada) {
      el.tituloAlternativas.textContent = "Cartão-resposta · Questão anulada (apenas consulta)";
    } else if (estado.simulado.ativo) {
      el.tituloAlternativas.textContent = usarRotuloCurto
        ? "Cartão-resposta do simulado (conforme recorte acima)"
        : "Cartão-resposta do simulado (gabarito ao finalizar)";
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
      btn.disabled = anulada || (!estado.simulado.ativo && jaRespondida);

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

      if (!estado.simulado.ativo && jaRespondida) {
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

      if (!anulada && (estado.simulado.ativo || !jaRespondida)) {
        btn.addEventListener("click", () => {
          estado.alternativaSelecionada = letra;
          if (estado.simulado.ativo) {
            estado.simulado.respostas[questao.id] = letra;
            atualizarProgressoSimulado();
            renderizarMapa();
          } else {
            el.btnResponder.disabled = false;
          }
          atualizarSelecaoVisualAlternativas();
        });
      }

      el.listaAlternativas.appendChild(btn);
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
    if (!questao || ehAnulada(questao) || !estado.alternativaSelecionada || estado.simulado.ativo) {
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
    document.dispatchEvent(new CustomEvent("ufsm:resposta", { detail: { correta, id: questao.id } }));

    let mensagemExtraRevisao = "";
    if (correta) {
      // Se a questão estava no Caderno de Erros, avança o estágio da curva do esquecimento
      if (estado.cadernoErros[questao.id] && !estado.cadernoErros[questao.id].dominada) {
        const atualizado = registrarAcertoEmRevisao(questao.id);
        if (atualizado && atualizado.dominada) {
          mensagemExtraRevisao = " Parabéns! Você completou o ciclo de 1, 7 e 30 dias — questão marcada como dominada no Caderno de Erros.";
        } else if (atualizado) {
          const proxIntervalo = INTERVALOS_REVISAO[atualizado.estagio];
          mensagemExtraRevisao = ` Próxima revisão espaçada agendada para ${formatarDataBR(atualizado.proximaRevisao)} (${proxIntervalo} dias).`;
        }
      }
    } else {
      registrarErroNoCaderno(questao.id);
    }

    if (estado.revisaoCaderno.ativa) {
      estado.revisaoCaderno.aguardandoResposta = false;
    }

    atualizarResumoGlobal();
    if (!estado.revisaoCaderno.ativa) atualizarResumoFiltro();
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
    const { ano, prova, idioma } = estado.simulado;

    let acertos = 0;
    let erros = 0;
    let anuladas = 0;
    const porMateria = new Map();
    const hoje = dataHojeISO();

    questoesSimulado.forEach((q) => {
      if (ehAnulada(q)) {
        anuladas += 1;
        return;
      }

      if (!porMateria.has(q.materia)) {
        porMateria.set(q.materia, { acertos: 0, total: 0 });
      }
      const statMat = porMateria.get(q.materia);
      statMat.total += 1;

      const marcada = respostasSimulado[q.id];
      if (!marcada) return;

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
        if (estado.cadernoErros[q.id] && !estado.cadernoErros[q.id].dominada) {
          registrarAcertoEmRevisao(q.id);
        }
      } else {
        erros += 1;
        registrarErroNoCaderno(q.id, hoje);
      }
    });

    salvarProgresso();

    const totalValidas = validas.length;
    const aproveitamento = totalValidas > 0 ? Math.round((acertos / totalValidas) * 100) : 0;

    // Salvar no histórico de simulados
    estado.simulados.unshift({
      idSimulado: `sim_${Date.now()}`,
      data: hoje,
      ano,
      prova,
      idioma,
      acertos,
      erros,
      emBranco,
      anuladas,
      totalValidas,
      aproveitamento,
      tempoSegundos: tempoFinal,
    });
    if (estado.simulados.length > 30) estado.simulados.pop();
    salvarSimulados();

    // Encerrar modo simulado e mostrar tela de resultado
    estado.simulado.ativo = false;
    el.barraSimulado.classList.add("oculto");
    el.secaoEstudo.classList.add("oculto");
    el.painelResultadoSimulado.classList.remove("oculto");

    el.resultadoTitulo.textContent = `Resultado — ${ano} • Prova ${prova} (P${prova})`;
    el.resultadoSubtitulo.textContent = `${totalValidas} questões válidas${anuladas > 0 ? ` · ${anuladas} anulada(s)` : ""} · Finalizado em ${formatarDataBR(hoje)}`;

    el.resAcertos.textContent = String(acertos);
    el.resErros.textContent = String(erros);
    el.resBranco.textContent = String(emBranco);
    el.resAproveitamento.textContent = `${aproveitamento}%`;
    el.resTempo.textContent = formatarTempo(tempoFinal);

    // Barras por matéria
    el.resPorMateria.innerHTML = "";
    [...porMateria.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], "pt-BR"))
      .forEach(([materia, dados]) => {
        const pct = dados.total > 0 ? Math.round((dados.acertos / dados.total) * 100) : 0;
        const linha = document.createElement("div");
        linha.className = "linha-barra-materia";
        linha.innerHTML = `
          <div class="linha-barra-topo">
            <strong>${materia}</strong>
            <span>${dados.acertos}/${dados.total} (${pct}%)</span>
          </div>
          <div class="trilha-progresso">
            <div class="preenchimento-progresso ${pct >= 70 ? "meta-atingida" : ""}" style="width: ${pct}%"></div>
          </div>
        `;
        el.resPorMateria.appendChild(linha);
      });

    // Grade clicável do gabarito detalhado
    el.resGabaritoLista.innerHTML = "";
    questoesSimulado.forEach((q) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "item-gabarito-simulado";

      const num = formatarNumeroQuestao(q);
      if (ehAnulada(q)) {
        btn.classList.add("anulada");
        btn.innerHTML = `<strong>${num}</strong><span>Anulada</span>`;
      } else {
        const marcada = respostasSimulado[q.id];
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

    atualizarResumoGlobal();
    window.scrollTo({ top: 0, behavior: "smooth" });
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
          Nenhum simulado finalizado ainda. Acesse "Estudar por prova" e clique em "Iniciar simulado".
        </p>
      `;
      return;
    }

    estado.simulados.slice(0, 10).forEach((sim) => {
      const linha = document.createElement("div");
      linha.className = "item-simulado-historico";
      linha.innerHTML = `
        <div>
          <strong>UFSM ${sim.ano} • P${sim.prova}</strong>
          <div class="texto-suave texto-pequeno">
            ${formatarDataBR(sim.data)} · Tempo: ${formatarTempo(sim.tempoSegundos)}
          </div>
        </div>
        <div>
          <span class="etiqueta ${sim.aproveitamento >= 70 ? "etiqueta-acerto" : "etiqueta-materia"}">
            ${sim.acertos}/${sim.totalValidas} (${sim.aproveitamento}%)
          </span>
        </div>
      `;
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
      versao: 1,
      exportadoEm: new Date().toISOString(),
      perfil: estado.perfil,
      progresso: estado.progresso,
      cadernoErros: estado.cadernoErros,
      historicoDiario: estado.historicoDiario,
      simulados: estado.simulados,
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

    // Progresso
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
      if (!estado.simulado.ativo && !ehAnulada(questao)) {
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
    alternarModo("conteudo");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Expõe o estado e utilitários de navegação para o módulo de gamificação
  window.UFSM = { estado, estudarMateria, alternarModo, renderizarPainelMetas, atualizarResumoGlobal };

  // Inicialização
  (window.UFSMAuthSync?.ready || Promise.resolve()).then(() => {
    carregarDadosSalvos();
    carregarDados();
  });
})();
