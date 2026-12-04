/**
 * eletricista.js — Módulo "Detalhes do Eletricista"
 * Exibe os 17 indicadores individuais, KPIs, Gráfico Radar e Gráfico de Barras (Eletricista VS Média da UTD).
 */

(function () {
  "use strict";

  let radarChart = null;
  let barrasChart = null;

  function calcularMediasUTD(lista) {
    const n = lista.length || 1;
    const soma = (campo) => lista.reduce((acc, item) => acc + (Number(item[campo]) || 0), 0) / n;

    return {
      produtividade: soma("produtividade"),
      utilizacao: soma("utilizacao"),
      eficacia: soma("eficacia"),
      eficiencia: soma("eficiencia"),
      diasTrabalhados: soma("diasTrabalhados"),
      notas: soma("notas"),
      notasProdutivas: soma("notasProdutivas"),
      notasImprodutivas: soma("notasImprodutivas"),
      execucao: soma("execucao"),
      deslocamento: soma("deslocamento"),
      execucaoProdutiva: soma("execucaoProdutiva"),
      deslocamentoProdutivo: soma("deslocamentoProdutivo"),
      execucaoPadrao: soma("execucaoPadrao")
    };
  }

  function renderizarDetalhes(matriculaSelecionada) {
    const lista = window.DashboardUTD?.getBaseCompleta() || [];
    const fmt = window.DashboardUTD?.formatarNumero || ((v) => Number(v || 0).toFixed(1));
    if (lista.length === 0) return;

    const ordenadoRanking = [...lista].sort((a, b) => b.produtividade - a.produtividade);
    const eletricista =
      lista.find((e) => String(e.matricula) === String(matriculaSelecionada)) || ordenadoRanking[0];

    const posicaoRanking =
      ordenadoRanking.findIndex((e) => String(e.matricula) === String(eletricista.matricula)) + 1;

    const mediasUTD = calcularMediasUTD(lista);

    // Sincroniza select
    const select = document.getElementById("selectEletricistaDetalhe");
    if (select && select.value !== String(eletricista.matricula)) {
      select.value = String(eletricista.matricula);
    }

    // Identificação
    document.getElementById("detalheRankingPos").textContent = `#${posicaoRanking} de ${lista.length}`;
    document.getElementById("detNome").textContent = eletricista.nome;
    document.getElementById("detMatricula").textContent = eletricista.matricula;
    document.getElementById("detEquipe").textContent = eletricista.equipe;
    document.getElementById("detUtd").textContent = eletricista.utd;

    // Cards KPI Principais + Comparação com Média UTD
    document.getElementById("detKpiProdutividade").textContent = `${fmt(eletricista.produtividade)}%`;
    document.getElementById("detCompProdutividade").textContent = `Média UTD: ${fmt(mediasUTD.produtividade)}%`;

    document.getElementById("detKpiUtilizacao").textContent = `${fmt(eletricista.utilizacao)}%`;
    document.getElementById("detCompUtilizacao").textContent = `Média UTD: ${fmt(mediasUTD.utilizacao)}%`;

    document.getElementById("detKpiEficacia").textContent = `${fmt(eletricista.eficacia)}%`;
    document.getElementById("detCompEficacia").textContent = `Média UTD: ${fmt(mediasUTD.eficacia)}%`;

    document.getElementById("detKpiEficiencia").textContent = `${fmt(eletricista.eficiencia)}%`;
    document.getElementById("detCompEficiencia").textContent = `Média UTD: ${fmt(mediasUTD.eficiencia)}%`;

    // Todos os demais indicadores solicitados
    document.getElementById("detDiasTrabalhados").textContent = eletricista.diasTrabalhados;
    document.getElementById("detNotas").textContent = eletricista.notas;
    document.getElementById("detNotasProdutivas").textContent = eletricista.notasProdutivas;
    document.getElementById("detNotasImprodutivas").textContent = eletricista.notasImprodutivas;
    document.getElementById("detExecucao").textContent = fmt(eletricista.execucao);
    document.getElementById("detDeslocamento").textContent = fmt(eletricista.deslocamento);
    document.getElementById("detExecucaoProdutiva").textContent = fmt(eletricista.execucaoProdutiva);
    document.getElementById("detDeslocamentoProdutivo").textContent = fmt(eletricista.deslocamentoProdutivo);
    document.getElementById("detExecucaoPadrao").textContent = fmt(eletricista.execucaoPadrao);

    renderizarGraficoRadar(eletricista, mediasUTD);
    renderizarGraficoBarras(eletricista, mediasUTD);
  }

  function renderizarGraficoRadar(eletricista, mediasUTD) {
    const canvas = document.getElementById("chartDetalheRadar");
    if (!canvas) return;

    if (radarChart) radarChart.destroy();

    radarChart = new Chart(canvas, {
      type: "radar",
      data: {
        labels: ["Produtividade (%)", "Utilização (%)", "Eficácia (%)", "Eficiência (%)"],
        datasets: [
          {
            label: eletricista.nome,
            data: [
              eletricista.produtividade,
              eletricista.utilizacao,
              eletricista.eficacia,
              eletricista.eficiencia
            ],
            backgroundColor: "rgba(2, 132, 199, 0.22)",
            borderColor: "#0284c7",
            pointBackgroundColor: "#0284c7",
            borderWidth: 2
          },
          {
            label: "Média UTD Sobradinho",
            data: [
              Number(mediasUTD.produtividade.toFixed(1)),
              Number(mediasUTD.utilizacao.toFixed(1)),
              Number(mediasUTD.eficacia.toFixed(1)),
              Number(mediasUTD.eficiencia.toFixed(1))
            ],
            backgroundColor: "rgba(100, 116, 139, 0.18)",
            borderColor: "#475569",
            pointBackgroundColor: "#475569",
            borderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          r: {
            beginAtZero: true
          }
        }
      }
    });
  }

  function renderizarGraficoBarras(eletricista, mediasUTD) {
    const canvas = document.getElementById("chartDetalheBarras");
    if (!canvas) return;

    if (barrasChart) barrasChart.destroy();

    barrasChart = new Chart(canvas, {
      type: "bar",
      data: {
        labels: [
          "Notas",
          "Notas Prod.",
          "Notas Improd.",
          "Execução",
          "Deslocamento",
          "Exec. Produtiva",
          "Desloc. Produtivo",
          "Exec. Padrão"
        ],
        datasets: [
          {
            label: eletricista.nome,
            data: [
              eletricista.notas,
              eletricista.notasProdutivas,
              eletricista.notasImprodutivas,
              eletricista.execucao,
              eletricista.deslocamento,
              eletricista.execucaoProdutiva,
              eletricista.deslocamentoProdutivo,
              eletricista.execucaoPadrao
            ],
            backgroundColor: "#0284c7",
            borderRadius: 4
          },
          {
            label: "Média UTD Sobradinho",
            data: [
              Number(mediasUTD.notas.toFixed(1)),
              Number(mediasUTD.notasProdutivas.toFixed(1)),
              Number(mediasUTD.notasImprodutivas.toFixed(1)),
              Number(mediasUTD.execucao.toFixed(1)),
              Number(mediasUTD.deslocamento.toFixed(1)),
              Number(mediasUTD.execucaoProdutiva.toFixed(1)),
              Number(mediasUTD.deslocamentoProdutivo.toFixed(1)),
              Number(mediasUTD.execucaoPadrao.toFixed(1))
            ],
            backgroundColor: "#94a3b8",
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true }
        }
      }
    });
  }

  window.inicializarDetalhesEletricista = function () {
    const lista = window.DashboardUTD?.getBaseCompleta() || [];
    const select = document.getElementById("selectEletricistaDetalhe");
    if (!select) return;

    const ordenadosPorNome = [...lista].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    select.innerHTML = ordenadosPorNome
      .map(
        (e) => `<option value="${e.matricula}">${e.nome} — Mat: ${e.matricula} (${e.equipe})</option>`
      )
      .join("");

    select.addEventListener("change", (ev) => {
      renderizarDetalhes(ev.target.value);
    });

    if (ordenadosPorNome.length > 0) {
      renderizarDetalhes(ordenadosPorNome[0].matricula);
    }
  };

  // Atalho global chamado pelos botões/linhas das tabelas
  window.abrirDetalhesEletricista = function (matricula) {
    if (typeof window.alternarAba === "function") {
      window.alternarAba("detalhes-eletricista");
    }
    renderizarDetalhes(matricula);
  };
})();