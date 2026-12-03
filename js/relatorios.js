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
  return td;
}

function linhaVazia(tabela, colunas, texto) {
  const linha = document.createElement('tr');
  const celula = document.createElement('td');

  celula.colSpan = colunas;
  celula.className = 'text-secondary';
  celula.textContent = texto;

  linha.appendChild(celula);
  tabela.appendChild(linha);
}

function preencherProdutos(resultado) {
  elementos.produtos.replaceChildren();

  const linhas = resultado.linhas || [];

  if (linhas.length === 0) {
    linhaVazia(
      elementos.produtos,
      7,
      'Nenhum produto encontrado.'
    );
  }

  for (const produto of linhas) {
    const linha = document.createElement('tr');

    adicionarCelula(
      linha,
      produto.nome_produto
    );

    adicionarCelula(
      linha,
      produto.nome_categoria
    );

    const saldo = adicionarCelula(
      linha,
      numero(produto.estoque_atual)
    );

    if (
      Number(produto.estoque_atual) <=
      Number(produto.estoque_minimo)
    ) {
      saldo.classList.add(
        'text-danger',
        'fw-bold'
      );
    }

    adicionarCelula(
      linha,
      numero(produto.estoque_minimo)
    );

    adicionarCelula(
      linha,
      dinheiro(produto.preco_custo)
    );

    adicionarCelula(
      linha,
      dinheiro(produto.valor_custo_total)
    );

    adicionarCelula(
      linha,
      produto.vencimento || '—'
    );

    elementos.produtos.appendChild(linha);
  }

  colocarTexto(
    'avisoProdutos',
    resultado.truncado
      ? 'Exibindo os primeiros 1.000 produtos.'
      : ''
  );
}

function preencherMovimentacoes(resultado) {
  elementos.movimentacoes.replaceChildren();

  const linhas = resultado.linhas || [];

  if (linhas.length === 0) {
    linhaVazia(
      elementos.movimentacoes,
      7,
      'Nenhuma movimentação encontrada.'
    );
  }

  for (const movimento of linhas) {
    const linha = document.createElement('tr');

    adicionarCelula(
      linha,
      movimento.data_formatada
    );

    adicionarCelula(
      linha,
      movimento.nome_produto
    );

    adicionarCelula(
      linha,
      movimento.nome_usuario
    );

    const tipo = adicionarCelula(
      linha,
      movimento.tipo_movimentacao
    );

    tipo.classList.add(
      movimento.tipo_movimentacao === 'ENTRADA'
        ? 'text-success'
        : 'text-danger',
      'fw-bold'
    );

    adicionarCelula(
      linha,
      numero(movimento.quantidade)
    );

    adicionarCelula(
      linha,
      numero(movimento.estoque_anterior)
    );

    adicionarCelula(
      linha,
      numero(movimento.estoque_posterior)
    );

    elementos.movimentacoes.appendChild(linha);
  }

  colocarTexto(
    'avisoMovimentacoes',
    resultado.truncado
      ? 'Exibindo as primeiras 1.000 movimentações.'
      : ''
  );
}

async function carregarOpcoes() {
  const resposta =
    await api.obterOpcoesRelatorios();

  if (!resposta?.ok) {
    throw new Error(
      resposta?.mensagem ||
      'Erro ao consultar opções.'
    );
  }

  opcoesProdutos = resposta.dados.produtos;

  preencherSelect(
    elementos.categoria,
    resposta.dados.categorias,
    'id_categoria',
    'nome_categoria',
    'Todas as categorias'
  );

  atualizarProdutosSelect();
}

async function carregarRelatorio() {
  consultaConcluida = false;

  avisar('Consultando relatórios...');

  const botao = document.querySelector(
    '#btnAplicar'
  );

  botao.disabled = true;

  try {
    const resposta =
      await api.consultarRelatorioEstoque(
        filtrosAtuais()
      );

    if (!resposta?.ok) {
      avisar(
        resposta?.mensagem ||
        'Não foi possível gerar o relatório.',
        true
      );
      return;
    }

    preencherIndicadores(resposta.dados);

    preencherProdutos(
      resposta.dados.produtos
    );

    preencherMovimentacoes(
      resposta.dados.movimentacoes
    );

    consultaConcluida = true;

    avisar('Relatórios atualizados.');
  } catch (erro) {
    console.error(erro);

    avisar(
      'Erro de comunicação ao consultar relatórios.',
      true
    );
  } finally {
    botao.disabled = false;
  }
}

async function exportar(tipo) {
  if (!consultaConcluida) {
    avisar(
      'Aplique os filtros antes de exportar.',
      true
    );
    return;
  }

  avisar('Preparando arquivo CSV...');

  try {
    const resposta =
      await api.exportarRelatorioEstoque(
        tipo,
        filtrosAtuais()
      );

    if (!resposta?.ok) {
      avisar(
        resposta?.mensagem ||
        'Erro ao exportar.',
        true
      );
      return;
    }

    if (resposta.dados.cancelado) {
      avisar('Exportação cancelada.');
      return;
    }

    const total = resposta.dados.quantidade;

    avisar(
      `CSV salvo com ${numero(total)} registros.` +
      (
        resposta.dados.truncado
          ? ' O resultado foi limitado a 1.000.'
          : ''
      )
    );
  } catch (erro) {
    console.error(erro);

    avisar(
      'Erro ao exportar arquivo CSV.',
      true
    );
  }
}

elementos.categoria.addEventListener(
  'change',
  atualizarProdutosSelect
);

elementos.formulario.addEventListener(
  'submit',
  (evento) => {
    evento.preventDefault();
    carregarRelatorio();
  }
);

document.querySelector(
  '#btnLimpar'
).addEventListener('click', () => {
  elementos.formulario.reset();
  atualizarProdutosSelect();
  datasPadrao();
  carregarRelatorio();
});

document.querySelector(
  '#btnExportarProdutos'
).addEventListener('click', () => {
  exportar('produtos');
});

document.querySelector(
  '#btnExportarMovimentacoes'
).addEventListener('click', () => {
  exportar('movimentacoes');
});

document.querySelector(
  '#btnImprimir'
).addEventListener('click', () => {
  if (!consultaConcluida) {
    avisar(
      'Aplique os filtros antes de imprimir.',
      true
    );
    return;
  }

  window.print();
});

async function iniciar() {
  try {
    const sessao = await api.sessao();

    if (
      !sessao?.ok ||
      Number(sessao.usuario?.nivel) !== 1
    ) {
      avisar(
        'Acesso exclusivo do administrador.',
        true
      );
      return;
    }

    datasPadrao();

    await carregarOpcoes();
    await carregarRelatorio();

  } catch (erro) {
    console.error(erro);

    avisar(
      'Erro ao iniciar a página de relatórios.',
      true
    );
  }
}

iniciar();''