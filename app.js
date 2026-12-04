/**
 * app.js — Dashboard Operacional UTD Sobradinho
 * Carrega e exibe 100% dos eletricistas presentes no database.js (sem slice(0, 10)).
 */

(function () {
  "use strict";

  let baseCompleta = [];
  let baseFiltrada = [];
  let charts = {
    geral: null,
    servico: null,
    mtdYtd: null
  };

  /**
   * Extrai TODOS os registros de eletricistas do database.js,
   * independentemente do nome da variável global usada na exportação do Excel.
   */
  function carregarBaseDados() {
    let bruto = [];

    const candidatos = [
      window.eletricistas,
      window.ELETRICISTAS,
      window.database,
      window.DATABASE,
      window.dadosEletricistas,
      window.dados,
      window.DADOS,
      window.colaboradores,
      window.utdSobradinho
    ];

    for (const item of candidatos) {
      if (Array.isArray(item) && item.length > 0) {
        bruto = item;
        break;
      }
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const arraysInternos = Object.values(item).filter(Array.isArray);
        if (arraysInternos.length > 0) {
          // Pega o maior array encontrado (evita pegar lista resumida de Top 10)
          bruto = arraysInternos.reduce((maior, atual) =>
            atual.length > maior.length ? atual : maior
          , []);
          if (bruto.length > 0) break;
        }
      }
    }

    // Varredura de fallback no escopo global para encontrar o maior array de objetos
    if (bruto.length === 0) {
      for (const chave of Object.keys(window)) {
        try {
          const val = window[chave];
          if (
            Array.isArray(val) &&
            val.length > bruto.length &&
            val[0] &&
            typeof val[0] === "object" &&
            ("nome" in val[0] || "Nome" in val[0] || "matricula" in val[0] || "Matricula" in val[0])
          ) {
            bruto = val;
          }
        } catch (e) {
          // Ignora propriedades protegidas do window
        }
      }
    }

    // Normaliza campos vindos de planilhas Excel (aceita variações de maiúsculas/acentos)
    return bruto.map((row, idx) => {
      const num = (val) => {
        if (typeof val === "number") return Number.isFinite(val) ? val : 0;
        if (typeof val === "string") {
          const limpo = val.replace("%", "").replace(/\./g, "").replace(",", ".").trim();
          const parsed = parseFloat(limpo);
          return Number.isFinite(parsed) ? parsed : 0;
        }
        return 0;
      };

      const pick = (...keys) => {
        for (const k of keys) {
          if (row[k] !== undefined && row[k] !== null && row[k] !== "") return row[k];
        }
        return undefined;
      };

      const notasProd = num(pick("notasProdutivas", "NotasProdutivas", "Notas Produtivas", "notas_produtivas"));
      const notasImprod = num(pick("notasImprodutivas", "NotasImprodutivas", "Notas Improdutivas", "notas_improdutivas"));
      const notasTotal = num(pick("notas", "Notas", "totalNotas", "Total Notas")) || (notasProd + notasImprod);
      const produtividade = num(pick("produtividade", "Produtividade", "produtividadeMTD", "Produtividade MTD"));

      return {
        id: pick("id", "matricula", "Matricula", "Matrícula") || `EL-${idx + 1}`,
        matricula: String(pick("matricula", "Matricula", "Matrícula", "registro", "Registro") || `MAT-${1000 + idx}`),
        nome: String(pick("nome", "Nome", "eletricista", "Eletricista", "colaborador", "Colaborador") || `Eletricista ${idx + 1}`),
        equipe: String(pick("equipe", "Equipe", "turma", "Turma", "supervisor", "Supervisor") || "Equipe Sobradinho"),
        utd: String(pick("utd", "UTD", "unidade", "Unidade") || "UTD Sobradinho"),
        produtividade: produtividade,
        produtividadeYTD: num(pick("produtividadeYTD", "ProdutividadeYTD", "Produtividade YTD")) || produtividade,
        utilizacao: num(pick("utilizacao", "Utilizacao", "Utilização")),
        eficacia: num(pick("eficacia", "Eficacia", "Eficácia")),
        eficiencia: num(pick("eficiencia", "Eficiencia", "Eficiência")),
        diasTrabalhados: num(pick("diasTrabalhados", "DiasTrabalhados", "Dias Trabalhados", "dias_trabalhados")),
        notas: notasTotal,
        notasYTD: num(pick("notasYTD", "NotasYTD", "Notas YTD")) || notasTotal,
        notasProdutivas: notasProd,
        notasImprodutivas: notasImprod,
        execucao: num(pick("execucao", "Execucao", "Execução")),
        deslocamento: num(pick("deslocamento", "Deslocamento")),
        execucaoProdutiva: num(pick("execucaoProdutiva", "ExecucaoProdutiva", "Execução Produtiva", "execucao_produtiva")),
        deslocamentoProdutivo: num(pick("deslocamentoProdutivo", "DeslocamentoProdutivo", "Deslocamento Produtivo", "deslocamento_produtivo")),
        execucaoPadrao: num(pick("execucaoPadrao", "ExecucaoPadrao", "Execução Padrão", "execucao_padrao"))
      };
    });
  }

  function formatarNumero(valor, decimais = 1) {
    return Number(valor || 0).toLocaleString("pt-BR", {
      minimumFractionDigits: decimais,
      maximumFractionDigits: decimais
    });
  }

  function preencherFiltroEquipes() {
    const select = document.getElementById("filtroEquipe");
    if (!select) return;

    const equipes = [...new Set(baseCompleta.map((e) => e.equipe))].sort();
    select.innerHTML = `<option value="TODAS">Todas as Equipes (${equipes.length})</option>`;
    equipes.forEach((eq) => {
      const opt = document.createElement("option");
      opt.value = eq;
      opt.textContent = eq;
      select.appendChild(opt);
    });
  }

  function aplicarFiltrosEOrdenacao() {
    const busca = (document.getElementById("filtroBusca")?.value || "").toLowerCase().trim();
    const equipe = document.getElementById("filtroEquipe")?.value || "TODAS";
    const ordenacao = document.getElementById("filtroOrdenacao")?.value || "produtividade";

    // Filtra sem nenhum corte artificial (.slice(0, 10) removido)
    baseFiltrada = baseCompleta.filter((item) => {
      const matchBusca =
        !busca ||
        item.nome.toLowerCase().includes(busca) ||
        item.matricula.toLowerCase().includes(busca);
      const matchEquipe = equipe === "TODAS" || item.equipe === equipe;
      return matchBusca && matchEquipe;
    });

    baseFiltrada.sort((a, b) => {
      if (ordenacao === "nome") return a.nome.localeCompare(b.nome, "pt-BR");
      return (b[ordenacao] || 0) - (a[ordenacao] || 0);
    });

    atualizarContadores();
    renderizarKPIsGerais();
    renderizarTabelaGeral();
    renderizarGraficoGeral();
    renderizarPerformanceServico();
    renderizarRankingCompleto();
    renderizarMtdYtd();
  }

  function atualizarContadores() {
    const totalBase = baseCompleta.length;
    const totalExibidos = baseFiltrada.length;

    const sidebarEl = document.getElementById("sidebarTotalCount");
    const badgeEl = document.getElementById("badgeTotalExibidos");
    const rankingBadge = document.getElementById("badgeRankingCount");

    if (sidebarEl) sidebarEl.textContent = `${totalBase} Eletricistas`;
    if (badgeEl) badgeEl.textContent = `Exibindo: ${totalExibidos} de ${totalBase} eletricistas`;
    if (rankingBadge) rankingBadge.textContent = `${totalExibidos} posições`;
  }

  function renderizarKPIsGerais() {
    const qtd = baseFiltrada.length || 1;
    const somaProd = baseFiltrada.reduce((acc, e) => acc + e.produtividade, 0);
    const somaEfic = baseFiltrada.reduce((acc, e) => acc + e.eficiencia, 0);
    const somaNotas = baseFiltrada.reduce((acc, e) => acc + e.notas, 0);

    document.getElementById("kpiTotalEletricistas").textContent = baseFiltrada.length;
    document.getElementById("kpiMediaProdutividade").textContent = `${formatarNumero(somaProd / qtd)}%`;
    document.getElementById("kpiMediaEficiencia").textContent = `${formatarNumero(somaEfic / qtd)}%`;
    document.getElementById("kpiTotalNotas").textContent = somaNotas.toLocaleString("pt-BR");
  }

  function renderizarTabelaGeral() {
    const tbody = document.getElementById("tbodyGeral");
    if (!tbody) return;

    // Renderiza TODOS os registros de baseFiltrada (sem slice)
    tbody.innerHTML = baseFiltrada
      .map(
        (e, index) => `
        <tr>
          <td class="fw-bold text-secondary">${index + 1}</td>
          <td><span class="badge bg-light text-dark border">${e.matricula}</span></td>
          <td class="fw-semibold">${e.nome}</td>
          <td>${e.equipe}</td>
          <td>${e.utd}</td>
          <td class="text-end fw-bold text-primary">${formatarNumero(e.produtividade)}%</td>
          <td class="text-end">${formatarNumero(e.utilizacao)}%</td>
          <td class="text-end">${formatarNumero(e.eficacia)}%</td>
          <td class="text-end">${formatarNumero(e.eficiencia)}%</td>
          <td class="text-end">${e.diasTrabalhados}</td>
          <td class="text-end fw-semibold">${e.notas}</td>
          <td class="text-center">
            <button class="btn btn-sm btn-outline-primary" onclick="abrirDetalhesEletricista('${e.matricula}')">
              <i class="bi bi-eye"></i> Detalhes
            </button>
          </td>
        </tr>
      `
      )
      .join("");
  }

  function renderizarGraficoGeral() {
    const canvas = document.getElementById("chartProdutividadeGeral");
    const wrapper = document.getElementById("chartGeralWrapper");
    if (!canvas || !wrapper) return;

    // Ajusta altura dinamicamente para caber todos os 50+ eletricistas sem esmagar barras
    const alturaCalculada = Math.max(480, baseFiltrada.length * 26);
    wrapper.style.height = `${alturaCalculada}px`;

    if (charts.geral) charts.geral.destroy();

    charts.geral = new Chart(canvas, {
      type: "bar",
      data: {
        labels: baseFiltrada.map((e) => `${e.nome} (${e.matricula})`),
        datasets: [
          {
            label: "Produtividade (%)",
            data: baseFiltrada.map((e) => e.produtividade),
            backgroundColor: "#0284c7",
            borderRadius: 4
          }
        ]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: true, position: "top" }
        },
        scales: {
          x: { beginAtZero: true }
        }
      }
    });
  }

  function renderizarPerformanceServico() {
    const tbody = document.getElementById("tbodyServico");
    if (tbody) {
      tbody.innerHTML = baseFiltrada
        .map(
          (e) => `
          <tr>
            <td>${e.matricula}</td>
            <td class="fw-semibold">${e.nome}</td>
            <td>${e.equipe}</td>
            <td class="text-end fw-bold">${e.notas}</td>
            <td class="text-end text-success fw-semibold">${e.notasProdutivas}</td>
            <td class="text-end text-danger fw-semibold">${e.notasImprodutivas}</td>
            <td class="text-end">${formatarNumero(e.execucao)}</td>
            <td class="text-end">${formatarNumero(e.deslocamento)}</td>
            <td class="text-end">${formatarNumero(e.execucaoProdutiva)}</td>
            <td class="text-end">${formatarNumero(e.deslocamentoProdutivo)}</td>
            <td class="text-end">${formatarNumero(e.execucaoPadrao)}</td>
          </tr>
        `
        )
        .join("");
    }

    const canvas = document.getElementById("chartServicoEletricista");
    const wrapper = document.getElementById("chartServicoWrapper");
    if (!canvas || !wrapper) return;

    wrapper.style.height = `${Math.max(480, baseFiltrada.length * 26)}px`;
    if (charts.servico) charts.servico.destroy();

    charts.servico = new Chart(canvas, {
      type: "bar",
      data: {
        labels: baseFiltrada.map((e) => e.nome),
        datasets: [
          {
            label: "Notas Produtivas",
            data: baseFiltrada.map((e) => e.notasProdutivas),
            backgroundColor: "#10b981"
          },
          {
            label: "Notas Improdutivas",
            data: baseFiltrada.map((e) => e.notasImprodutivas),
            backgroundColor: "#ef4444"
          }
        ]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { stacked: true, beginAtZero: true },
          y: { stacked: true }
        }
      }
    });
  }

  function renderizarRankingCompleto() {
    const tbody = document.getElementById("tbodyRanking");
    if (!tbody) return;

    // Ranking completo de todos os eletricistas (sem cortar Top 10)
    const rankingOrdenado = [...baseFiltrada].sort((a, b) => b.produtividade - a.produtividade);

    tbody.innerHTML = rankingOrdenado
      .map((e, idx) => {
        const pos = idx + 1;
        let medalha = `<span class="badge bg-secondary">${pos}º</span>`;
        if (pos === 1) medalha = `<span class="badge bg-warning text-dark">1º</span>`;
        else if (pos === 2) medalha = `<span class="badge bg-info text-dark">2º</span>`;
        else if (pos === 3) medalha = `<span class="badge bg-primary">3º</span>`;

        return `
          <tr style="cursor:pointer" onclick="abrirDetalhesEletricista('${e.matricula}')">
            <td>${medalha}</td>
            <td>${e.matricula}</td>
            <td class="fw-semibold">${e.nome}</td>
            <td>${e.equipe}</td>
            <td class="text-end fw-bold text-primary">${formatarNumero(e.produtividade)}%</td>
            <td class="text-end">${formatarNumero(e.eficiencia)}%</td>
            <td class="text-end">${formatarNumero(e.eficacia)}%</td>
            <td class="text-end">${formatarNumero(e.utilizacao)}%</td>
            <td class="text-end">${e.notasProdutivas}</td>
          </tr>
        `;
      })
      .join("");
  }

  function renderizarMtdYtd() {
    const tbody = document.getElementById("tbodyMtdYtd");
    if (tbody) {
      tbody.innerHTML = baseFiltrada
        .map(
          (e) => `
          <tr>
            <td>${e.matricula}</td>
            <td class="fw-semibold">${e.nome}</td>
            <td>${e.equipe}</td>
            <td class="text-end fw-bold text-primary">${formatarNumero(e.produtividade)}%</td>
            <td class="text-end fw-bold text-dark">${formatarNumero(e.produtividadeYTD)}%</td>
            <td class="text-end">${e.notas}</td>
            <td class="text-end">${e.notasYTD}</td>
            <td class="text-end">${e.diasTrabalhados}</td>
          </tr>
        `
        )
        .join("");
    }

    const canvas = document.getElementById("chartMtdYtd");
    const wrapper = document.getElementById("chartMtdYtdWrapper");
    if (!canvas || !wrapper) return;

    wrapper.style.height = `${Math.max(480, baseFiltrada.length * 26)}px`;
    if (charts.mtdYtd) charts.mtdYtd.destroy();

    charts.mtdYtd = new Chart(canvas, {
      type: "bar",
      data: {
        labels: baseFiltrada.map((e) => e.nome),
        datasets: [
          {
            label: "Produtividade MTD (%)",
            data: baseFiltrada.map((e) => e.produtividade),
            backgroundColor: "#0284c7"
          },
          {
            label: "Produtividade YTD (%)",
            data: baseFiltrada.map((e) => e.produtividadeYTD),
            backgroundColor: "#0f172a"
          }
        ]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { beginAtZero: true }
        }
      }
    });
  }

  function configurarNavegacao() {
    const titulos = {
      "dashboard-geral": ["Dashboard Geral — UTD Sobradinho", "Visão consolidada de 100% dos eletricistas ativos"],
      "performance-servico": ["Performance Serviço x Eletricista", "Análise de notas produtivas, improdutivas e tempos operacionais"],
      "ranking": ["Ranking Completo — UTD Sobradinho", "Classificação integral de todos os colaboradores"],
      "mtd-ytd": ["MTD & YTD — UTD Sobradinho", "Comparativo acumulado mensal e anual por eletricista"],
      "detalhes-eletricista": ["Detalhes do Eletricista", "Análise individual e comparação com a média da UTD Sobradinho"]
    };

    window.alternarAba = function (viewId) {
      document.querySelectorAll("#sidebarNav .nav-link").forEach((link) => {
        link.classList.toggle("active", link.dataset.view === viewId);
      });

      document.querySelectorAll(".view-section").forEach((sec) => {
        sec.classList.toggle("active", sec.id === `view-${viewId}`);
      });

      const globalFilters = document.getElementById("globalFiltersCard");
      if (globalFilters) {
        globalFilters.style.display = viewId === "detalhes-eletricista" ? "none" : "block";
      }

      if (titulos[viewId]) {
        document.getElementById("pageTitle").textContent = titulos[viewId][0];
        document.getElementById("pageSubtitle").textContent = titulos[viewId][1];
      }

      document.getElementById("sidebar")?.classList.remove("show");
    };

    document.querySelectorAll("#sidebarNav .nav-link").forEach((link) => {
      link.addEventListener("click", () => window.alternarAba(link.dataset.view));
    });

    document.getElementById("openSidebarBtn")?.addEventListener("click", () => {
      document.getElementById("sidebar")?.classList.add("show");
    });

    document.getElementById("closeSidebarBtn")?.addEventListener("click", () => {
      document.getElementById("sidebar")?.classList.remove("show");
    });
  }

  // Expõe API compartilhada para eletricista.js
  window.DashboardUTD = {
    getBaseCompleta: () => baseCompleta,
    formatarNumero
  };

  document.addEventListener("DOMContentLoaded", () => {
    baseCompleta = carregarBaseDados();
    configurarNavegacao();
    preencherFiltroEquipes();
    aplicarFiltrosEOrdenacao();

    document.getElementById("filtroBusca")?.addEventListener("input", aplicarFiltrosEOrdenacao);
    document.getElementById("filtroEquipe")?.addEventListener("change", aplicarFiltrosEOrdenacao);
    document.getElementById("filtroOrdenacao")?.addEventListener("change", aplicarFiltrosEOrdenacao);

    document.getElementById("btnLimparFiltros")?.addEventListener("click", () => {
      document.getElementById("filtroBusca").value = "";
      document.getElementById("filtroEquipe").value = "TODAS";
      document.getElementById("filtroOrdenacao").value = "produtividade";
      aplicarFiltrosEOrdenacao();
    });

    if (typeof window.inicializarDetalhesEletricista === "function") {
      window.inicializarDetalhesEletricista();
    }
  });
})();