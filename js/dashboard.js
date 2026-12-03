'use strict';
const apiDashboard = window.estoqueAPI;
const elementos = {
  mensagem: document.querySelector(
    '#mensagemDashboard'
  ),
  formulario: document.querySelector(
    '#formFiltrosDashboard'
  ),
  categoria: document.querySelector(
    '#fCategoriaDashboard'
  ),
  inicio: document.querySelector(
    '#fInicioDashboard'
  ),
  fim: document.querySelector(
    '#fFimDashboard'
  ),
  botao: document.querySelector(
    '#btnAplicarDashboard'
  ),
  alertas: document.querySelector(
    '#linhasAlertas'
  ),
  ranking: document.querySelector(
    '#linhasRanking'
  )
};
const graficos = {
  categorias: null,
  movimentos: null,
  evolucao: null
};
const cores = [
  '#0d6efd',
  '#20c997',
  '#ffc107',
  '#dc3545',
  '#6f42c1',
  '#0dcaf0',
  '#fd7e14',
  '#198754',
  '#6610f2',
  '#adb5bd',
  '#d63384',
  '#6c757d'
];
function avisar(texto, erro = false) {
  elementos.mensagem.textContent = texto;
  elementos.mensagem.className = erro
    ? 'small text-danger'
    : 'small text-success';
}
function numero(valor) {
  return Number(valor || 0).toLocaleString(
    'pt-BR'
  );
}
function dinheiro(valor) {
  return Number(valor || 0).toLocaleString(
    'pt-BR',
    {
      style: 'currency',
      currency: 'BRL'
    }
  );
}
function texto(id, valor) {
  document.querySelector(
    '#' + id
  ).textContent = valor;
}
function dataLocal(data) {
  const ano = data.getFullYear();
  const mes = String(
    data.getMonth() + 1
  ).padStart(2, '0');
  const dia = String(
    data.getDate()
  ).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}
function configurarPeriodo() {
  const hoje = new Date();
  const inicio = new Date(hoje);
  inicio.setDate(inicio.getDate() - 29);
  elementos.inicio.value = dataLocal(inicio);
  elementos.fim.value = dataLocal(hoje);
}
function filtros() {
  return {
    idCategoria: elementos.categoria.value,
    inicio: elementos.inicio.value,
    fim: elementos.fim.value
  };
}
function adicionarCelula(linha, valor) {
  const td = document.createElement('td');
  td.textContent = String(valor ?? '');
  linha.appendChild(td);
  return td;
}
function linhaVazia(tabela, colunas, mensagem) {
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = colunas;
  td.className = 'text-secondary';
  td.textContent = mensagem;
  tr.appendChild(td);
  tabela.appendChild(tr);
}
function preencherIndicadores(dados) {
  const i = dados.indicadores;
  const m = dados.movimentacoes;
  texto('kTotalProdutos', numero(
    i.total_produtos
  ));
  texto('kEstoqueBaixo', numero(
    i.estoque_baixo
  ));
  texto('kZerados', numero(
    i.zerados
  ));
  texto('kVencimentos', numero(
    i.vencimentos
  ));
  texto('kValorCusto', dinheiro(
    i.valor_custo
  ));
  texto('kPotencialVenda', dinheiro(
    i.potencial_venda
  ));
  texto('kOperacoes', numero(
    m.operacoes
  ));
  texto('kEntradas', numero(
    m.entradas
  ));
  texto('kSaidas', numero(
    m.saidas
  ));
  texto(
    'textoPeriodo',
    `Movimentações de ${dados.periodo.inicio} a ${dados.periodo.fim}`
  );
}
function destruirGrafico(nome) {
  if (graficos[nome]) {
    graficos[nome].destroy();
    graficos[nome] = null;
  }
}
function criarGraficoCategorias(categorias) {
  destruirGrafico('categorias');
  const canvas = document.querySelector(
    '#graficoCategorias'
  );
  const etiquetas = categorias.map(
    item => item.nome_categoria
  );
  const valores = categorias.map(
    item => Number(item.total_produtos)
  );
  graficos.categorias = new Chart(
    canvas,
    {
      type: 'doughnut',
      data: {
        labels: etiquetas,
        datasets: [{
          label: 'Produtos',
          data: valores,
          backgroundColor: cores,
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom'
          }
        }
      }
    }
  );
}
function criarGraficoMovimentos(movimentos) {
  destruirGrafico('movimentos');
  const canvas = document.querySelector(
    '#graficoMovimentos'
  );
  graficos.movimentos = new Chart(
    canvas,
    {
      type: 'bar',
      data: {
        labels: ['Entradas', 'Saídas'],
        datasets: [{
          label: 'Unidades movimentadas',
          data: [
            Number(movimentos.entradas),
            Number(movimentos.saidas)
          ],
          backgroundColor: [
            '#198754',
            '#dc3545'
          ],
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              precision: 0
            }
          }
        },
        plugins: {
          legend: {
            display: false
          }
        }
      }
    }
  );
}
function criarGraficoEvolucao(serie) {
  destruirGrafico('evolucao');
  const canvas = document.querySelector(
    '#graficoEvolucao'
  );
  const datas = serie.map(
    item => item.dia
  );
  const entradas = serie.map(
    item => Number(item.entradas)
  );
  const saidas = serie.map(
    item => Number(item.saidas)
  );
  graficos.evolucao = new Chart(
    canvas,
    {
      type: 'line',
      data: {
        labels: datas,
        datasets: [
          {
            label: 'Entradas',
            data: entradas,
            borderColor: '#198754',
            backgroundColor:
              'rgba(25,135,84,0.12)',
            borderWidth: 2,
            tension: 0.25,
            fill: false
          },
          {
            label: 'Saídas',
            data: saidas,
            borderColor: '#dc3545',
            backgroundColor:
              'rgba(220,53,69,0.12)',
            borderWidth: 2,
            tension: 0.25,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              precision: 0
            }
          }
        }
      }
    }
  );
}
function preencherAlertas(alertas) {
  elementos.alertas.replaceChildren();
  if (alertas.length === 0) {
    linhaVazia(
      elementos.alertas,
      4,
      'Nenhum produto com alerta.'
    );
    return;
  }
  for (const produto of alertas) {
    const linha = document.createElement('tr');
    adicionarCelula(
      linha,
      produto.nome_produto
    );
    adicionarCelula(
      linha,
      numero(produto.estoque_atual)
    );
    adicionarCelula(
      linha,
      numero(produto.estoque_minimo)
    );
    const situacao = adicionarCelula(
      linha,
      produto.situacao
    );
    if (
      produto.situacao === 'ZERADO' ||
      produto.situacao === 'VENCIDO'
    ) {
      situacao.classList.add(
        'text-danger',
        'fw-bold'
      );
    } else {
      situacao.classList.add(
        'text-warning',
        'fw-bold'
      );
    }
    elementos.alertas.appendChild(linha);
  }
}
function preencherRanking(ranking) {
  elementos.ranking.replaceChildren();
  if (ranking.length === 0) {
    linhaVazia(
      elementos.ranking,
      2,
      'Não existem saídas no período.'
    );
    return;
  }
  for (const produto of ranking) {
    const linha = document.createElement('tr');
    adicionarCelula(
      linha,
      produto.nome_produto
    );
    adicionarCelula(
      linha,
      numero(produto.total_saidas)
    );
    elementos.ranking.appendChild(linha);
  }
}
async function carregarCategorias() {
  const resposta =
    await apiDashboard.obterCategoriasDashboard();
  if (!resposta?.ok) {
    throw new Error(
      resposta?.mensagem ||
      'Erro ao carregar categorias.'
    );
  }
  elementos.categoria.replaceChildren();
  const inicial = document.createElement(
    'option'
  );
  inicial.value = '';
  inicial.textContent =
    'Todas as categorias';
  elementos.categoria.appendChild(inicial);
  for (const categoria of resposta.dados) {
    const option = document.createElement(
      'option'
    );
    option.value = String(
      categoria.id_categoria
    );
    option.textContent =
      categoria.nome_categoria;
    elementos.categoria.appendChild(option);
  }
}
async function atualizarDashboard() {
  elementos.botao.disabled = true;
  avisar('Atualizando indicadores...');
  try {
    const resposta =
      await apiDashboard.consultarDashboardGerencial(
        filtros()
      );
    if (!resposta?.ok) {
      avisar(
        resposta?.mensagem ||
        'Erro ao carregar dashboard.',
        true
      );
      return;
    }
    const dados = resposta.dados;
    preencherIndicadores(dados);
    criarGraficoCategorias(
      dados.categorias
    );
    criarGraficoMovimentos(
      dados.movimentacoes
    );
    criarGraficoEvolucao(
      dados.serieDiaria
    );
    preencherAlertas(
      dados.alertas
    );
    preencherRanking(
      dados.ranking
    );
    avisar('Dashboard atualizado.');
  } catch (erro) {
    console.error(
      '[DASHBOARD]',
      erro
    );
    avisar(
      'Erro de comunicação ao carregar indicadores.',
      true
    );
  } finally {
    elementos.botao.disabled = false;
  }
}
elementos.formulario.addEventListener(
  'submit',
  evento => {
    evento.preventDefault();
    atualizarDashboard();
  }
);
document.querySelector(
  '#btnAtualizarDashboard'
).addEventListener(
  'click',
  atualizarDashboard
);
async function iniciarDashboard() {
  try {
    if (typeof Chart === 'undefined') {
      throw new Error(
        'Chart.js não carregado.'
      );
    }
    const resposta = await apiDashboard.sessao();
    if (
      !resposta?.ok ||
      Number(resposta.usuario?.nivel) !== 1
    ) {
      avisar(
        'Acesso exclusivo do administrador.',
        true
      );
      return;
    }
    configurarPeriodo();
    await carregarCategorias();
    await atualizarDashboard();
  } catch (erro) {
    console.error(erro);
    avisar(
      'Não foi possível iniciar o Dashboard. Confira a instalação do Chart.js e a sessão.',
      true
    );
  }
}
iniciarDashboard();