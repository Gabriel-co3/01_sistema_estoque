'use strict';

const api = window.estoqueAPI;

const el = {
  mensagem: document.querySelector(
    '#mensagemAuditoria'
  ),

  formulario: document.querySelector(
    '#formFiltrosAuditoria'
  ),

  usuario: document.querySelector(
    '#fUsuario'
  ),

  acao: document.querySelector(
    '#fAcao'
  ),

  entidade: document.querySelector(
    '#fEntidade'
  ),

  resultado: document.querySelector(
    '#fResultado'
  ),

  inicio: document.querySelector(
    '#fInicio'
  ),

  fim: document.querySelector(
    '#fFim'
  ),

  busca: document.querySelector(
    '#fBusca'
  ),

  limite: document.querySelector(
    '#fLimite'
  ),

  tabela: document.querySelector(
    '#linhasAuditoria'
  ),

  aplicar: document.querySelector(
    '#btnAplicarAuditoria'
  ),

  anterior: document.querySelector(
    '#btnAnterior'
  ),

  proxima: document.querySelector(
    '#btnProxima'
  )
};

let paginaAtual = 1;
let totalPaginas = 1;
let consultaEmAndamento = false;

function avisar(mensagem, erro = false) {
  el.mensagem.textContent = mensagem;

  el.mensagem.className = erro
    ? 'small text-danger'
    : 'small text-success';
}

function numero(valor) {
  return Number(valor || 0).toLocaleString(
    'pt-BR'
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

function periodoPadrao() {
  const hoje = new Date();
  const inicio = new Date(hoje);

  inicio.setDate(
    inicio.getDate() - 29
  );

  el.inicio.value = dataLocal(inicio);
  el.fim.value = dataLocal(hoje);
}

function preencherSelect(
  elemento,
  registros,
  campo,
  campoTexto,
  textoInicial
) {
  elemento.replaceChildren();

  const inicial = document.createElement(
    'option'
  );

  inicial.value = '';
  inicial.textContent = textoInicial;

  elemento.appendChild(inicial);

  for (const registro of registros) {
    const option = document.createElement(
      'option'
    );

    option.value = String(
      registro[campo] ?? ''
    );

    option.textContent = String(
      registro[campoTexto] ?? ''
    );

    elemento.appendChild(option);
  }
}

function filtrosAtuais(pagina = 1) {
  return {
    idUsuario: el.usuario.value,
    acao: el.acao.value,
    entidade: el.entidade.value,
    resultado: el.resultado.value,
    inicio: el.inicio.value,
    fim: el.fim.value,
    busca: el.busca.value.trim(),
    limite: Number(el.limite.value),
    pagina
  };
}

function adicionarCelula(linha, valor) {
  const td = document.createElement('td');

  td.textContent = String(
    valor ?? ''
  );

  linha.appendChild(td);

  return td;
}

function preencherIndicadores(dados) {
  document.querySelector(
    '#kEventos'
  ).textContent = numero(
    dados.total_eventos
  );

  document.querySelector(
    '#kUsuarios'
  ).textContent = numero(
    dados.usuarios_distintos
  );

  document.querySelector(
    '#kSucessos'
  ).textContent = numero(
    dados.sucessos
  );

  document.querySelector(
    '#kOutros'
  ).textContent = numero(
    dados.outros_resultados
  );
}

function preencherTabela(registros) {
  el.tabela.replaceChildren();

  if (registros.length === 0) {
    const linha = document.createElement(
      'tr'
    );

    const td = document.createElement('td');

    td.colSpan = 7;
    td.className = 'text-secondary';
    td.textContent =
      'Nenhum evento encontrado para os filtros.';

    linha.appendChild(td);
    el.tabela.appendChild(linha);

    return;
  }

  for (const evento of registros) {
    const linha = document.createElement('tr');

    adicionarCelula(
      linha,
      evento.data_formatada
    );

    adicionarCelula(
      linha,
      evento.nome_usuario
    );

    adicionarCelula(
      linha,
      evento.acao
    );

    adicionarCelula(
      linha,
      evento.entidade || '—'
    );

    adicionarCelula(
      linha,
      evento.id_registro ?? '—'
    );

    const resultado = adicionarCelula(
      linha,
      evento.resultado || '—'
    );

    if (evento.resultado === 'SUCESSO') {
      resultado.classList.add(
        'text-success',
        'fw-bold'
      );
    } else {
      resultado.classList.add(
        'text-warning',
        'fw-bold'
      );
    }

    adicionarCelula(
      linha,
      evento.descricao || '—'
    );

    el.tabela.appendChild(linha);
  }
}

function atualizarPaginacao(dados) {
  paginaAtual = dados.pagina;
  totalPaginas = dados.totalPaginas;

  document.querySelector(
    '#resumoPaginacao'
  ).textContent =
    `${numero(dados.total)} eventos encontrados`;

  document.querySelector(
    '#indicadorPagina'
  ).textContent =
    `Página ${paginaAtual} de ${totalPaginas}`;

  el.anterior.disabled =
    consultaEmAndamento ||
    paginaAtual <= 1;

  el.proxima.disabled =
    consultaEmAndamento ||
    paginaAtual >= totalPaginas;
}

async function carregarOpcoes() {
  const resposta =
    await api.obterOpcoesAuditoria();

  if (!resposta?.ok) {
    throw new Error(
      resposta?.mensagem ||
      'Erro ao consultar as opções.'
    );
  }

  const dados = resposta.dados;

  preencherSelect(
    el.usuario,
    dados.usuarios,
    'id_usuario',
    'nome_usuario',
    'Todos os usuários'
  );

  preencherSelect(
    el.acao,
    dados.acoes,
    'acao',
    'acao',
    'Todas as ações'
  );

  preencherSelect(
    el.entidade,
    dados.entidades,
    'entidade',
    'entidade',
    'Todas as entidades'
  );

  preencherSelect(
    el.resultado,
    dados.resultados,
    'resultado',
    'resultado',
    'Todos os resultados'
  );
}

async function consultar(pagina = 1) {
  if (consultaEmAndamento) return;

  consultaEmAndamento = true;

  el.aplicar.disabled = true;
  el.anterior.disabled = true;
  el.proxima.disabled = true;

  avisar('Consultando histórico...');

  try {
    const resposta =
      await api.consultarAuditoria(
        filtrosAtuais(pagina)
      );

    if (!resposta?.ok) {
      avisar(
        resposta?.mensagem ||
        'Erro ao consultar auditoria.',
        true
      );
      return;
    }

    const dados = resposta.dados;

    preencherIndicadores(
      dados.indicadores
    );

    preencherTabela(
      dados.registros
    );

    paginaAtual = dados.paginacao.pagina;
    totalPaginas =
      dados.paginacao.totalPaginas;

    avisar('Histórico atualizado.');

    atualizarPaginacao(
      dados.paginacao
    );

  } catch (erro) {
    console.error(
      '[AUDITORIA]',
      erro
    );

    avisar(
      'Erro de comunicação ao consultar o histórico.',
      true
    );
  } finally {
    consultaEmAndamento = false;
    el.aplicar.disabled = false;

    el.anterior.disabled =
      paginaAtual <= 1;

    el.proxima.disabled =
      paginaAtual >= totalPaginas;
  }
}

el.formulario.addEventListener(
  'submit',
  (evento) => {
    evento.preventDefault();
    consultar(1);
  }
);

document.querySelector(
  '#btnAtualizarAuditoria'
).addEventListener(
  'click',
  () => consultar(paginaAtual)
);

document.querySelector(
  '#btnLimparAuditoria'
).addEventListener(
  'click',
  () => {
    el.formulario.reset();
    periodoPadrao();
    consultar(1);
  }
);

el.anterior.addEventListener(
  'click',
  () => {
    if (paginaAtual > 1) {
      consultar(paginaAtual - 1);
    }
  }
);

el.proxima.addEventListener(
  'click',
  () => {
    if (paginaAtual < totalPaginas) {
      consultar(paginaAtual + 1);
    }
  }
);

async function iniciarAuditoria() {
  try {
    const resposta = await api.sessao();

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

    periodoPadrao();

    await carregarOpcoes();

    await consultar(1);

  } catch (erro) {
    console.error(
      '[AUDITORIA]',
      erro
    );

    avisar(
      'Não foi possível iniciar a auditoria.',
      true
    );
  }
}

iniciarAuditoria();