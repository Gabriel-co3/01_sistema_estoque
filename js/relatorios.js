const api = window.estoqueAPI;

const elementos = {
  mensagem: document.querySelector(
    '#mensagemRelatorios'
  ),

  formulario: document.querySelector(
    '#formFiltros'
  ),

  categoria: document.querySelector(
    '#fCategoria'
  ),

  produto: document.querySelector(
    '#fProduto'
  ),

  situacao: document.querySelector(
    '#fSituacao'
  ),

  inicio: document.querySelector(
    '#fInicio'
  ),

  fim: document.querySelector(
    '#fFim'
  ),

  produtos: document.querySelector(
    '#linhasProdutosRelatorio'
  ),

  movimentacoes: document.querySelector(
    '#linhasMovimentacoesRelatorio'
  )
};

let opcoesProdutos = [];
let consultaConcluida = false;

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

function datasPadrao() {
  const hoje = new Date();
  const inicio = new Date(hoje);

  inicio.setDate(
    inicio.getDate() - 29
  );

  elementos.inicio.value = dataLocal(inicio);
  elementos.fim.value = dataLocal(hoje);
}

function filtrosAtuais() {
  return {
    idCategoria: elementos.categoria.value,
    idProduto: elementos.produto.value,
    situacao: elementos.situacao.value,
    inicio: elementos.inicio.value,
    fim: elementos.fim.value
  };
}

function preencherSelect(
  select,
  registros,
  campoId,
  campoNome,
  textoInicial
) {
  select.replaceChildren();

  const inicial = document.createElement(
    'option'
  );

  inicial.value = '';
  inicial.textContent = textoInicial;

  select.appendChild(inicial);

  for (const registro of registros) {
    const option = document.createElement(
      'option'
    );

    option.value = String(
      registro[campoId]
    );

    option.textContent = String(
      registro[campoNome]
    );

    select.appendChild(option);
  }
}

function atualizarProdutosSelect() {
  const categoria = elementos.categoria.value;

  const produtoAnterior = elementos.produto.value;

  const filtrados = opcoesProdutos.filter(
    (produto) =>
      !categoria ||
      String(produto.id_categoria) === categoria
  );

  preencherSelect(
    elementos.produto,
    filtrados,
    'id_produto',
    'nome_produto',
    'Todos os produtos'
  );

  const existe = filtrados.some(
    (produto) =>
      String(produto.id_produto) ===
      produtoAnterior
  );

  if (existe) {
    elementos.produto.value = produtoAnterior;
  }
}

function colocarTexto(id, texto) {
  document.querySelector(
    '#' + id
  ).textContent = texto;
}

function preencherIndicadores(dados) {
  const p = dados.indicadores;
  const m = dados.totaisMovimentacoes;

  colocarTexto(
    'kProdutos',
    numero(p.total_produtos)
  );

  colocarTexto(
    'kBaixo',
    numero(p.estoque_baixo)
  );

  colocarTexto(
    'kZerados',
    numero(p.zerados)
  );

  colocarTexto(
    'kVencimento',
    numero(p.vencimentos)
  );

  colocarTexto(
    'kValor',
    dinheiro(p.valor_estoque)
  );

  colocarTexto(
    'kMovimentacoes',
    numero(m.total_movimentacoes)
  );

  colocarTexto(
    'kEntradas',
    numero(m.entradas)
  );

  colocarTexto(
    'kSaidas',
    numero(m.saidas)
  );

  const filtros = filtrosAtuais();

  const periodo = (
    filtros.inicio || filtros.fim
  )
    ? `Período: ${filtros.inicio || 'início'} até ${filtros.fim || 'hoje'}`
    : 'Todas as datas';

  colocarTexto(
    'periodoRelatorio',
    periodo
  );

  const entradas = Number(
    m.entradas || 0
  );

  const saidas = Number(
    m.saidas || 0
  );

  const maior = Math.max(
    entradas,
    saidas,
    1
  );

  const percentualEntrada =
    Math.min(100, entradas / maior * 100);

  const percentualSaida =
    Math.min(100, saidas / maior * 100);

  document.querySelector(
    '#barraEntradas'
  ).style.width = percentualEntrada + '%';

  document.querySelector(
    '#barraSaidas'
  ).style.width = percentualSaida + '%';

  colocarTexto(
    'graficoTextoEntradas',
    numero(entradas)
  );

  colocarTexto(
    'graficoTextoSaidas',
    numero(saidas)
  );
}

function adicionarCelula(linha, texto) {
  const td = document.createElement('td');

  td.textContent = String(texto ?? '');

  linha.appendChild(td);
}