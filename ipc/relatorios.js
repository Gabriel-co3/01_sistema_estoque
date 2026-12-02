const {
  ipcMain,
  dialog
} = require('electron');

const path = require('node:path');
const fs = require('node:fs/promises');
const { fileURLToPath } = require('node:url');

const { obterSessao } = require('../auth/sessao');
const { obterPool } = require('../db/conexao');

const banco = require('../db/relatorios');

function numeroOpcional(valor) {
  if (
    valor === '' ||
    valor === null ||
    valor === undefined
  ) {
    return null;
  }

  const texto = String(valor);

  if (!/^[1-9]\d*$/.test(texto)) {
    throw new Error('FILTRO_INVALIDO');
  }

  const numero = Number(texto);

  if (!Number.isSafeInteger(numero)) {
    throw new Error('FILTRO_INVALIDO');
  }

  return numero;
}

function dataOpcional(valor) {
  if (
    valor === '' ||
    valor === null ||
    valor === undefined
  ) {
    return null;
  }

  if (
    typeof valor !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(valor)
  ) {
    throw new Error('FILTRO_INVALIDO');
  }

  const [ano, mes, dia] =
    valor.split('-').map(Number);

  if (ano < 2000 || ano > 2100) {
    throw new Error('FILTRO_INVALIDO');
  }

  const data = new Date(Date.UTC(
    ano, mes - 1, dia
  ));

  if (
    data.getUTCFullYear() !== ano ||
    data.getUTCMonth() !== mes - 1 ||
    data.getUTCDate() !== dia
  ) {
    throw new Error('FILTRO_INVALIDO');
  }

  return valor;
}

function validarFiltros(entrada) {
  const dados = entrada || {};

  if (
    typeof dados !== 'object' ||
    Array.isArray(dados)
  ) {
    throw new Error('FILTRO_INVALIDO');
  }

  const situacao = dados.situacao || 'todos';

  if (
    !['todos', 'baixo', 'zerado']
      .includes(situacao)
  ) {
    throw new Error('FILTRO_INVALIDO');
  }

  const inicio = dataOpcional(dados.inicio);
  const fim = dataOpcional(dados.fim);

  if (inicio && fim && inicio > fim) {
    throw new Error('FILTRO_INVALIDO');
  }

  return {
    idCategoria: numeroOpcional(
      dados.idCategoria
    ),
    idProduto: numeroOpcional(
      dados.idProduto
    ),
    situacao,
    inicio,
    fim
  };
}

function valorCsv(valor) {
  let texto = String(valor ?? '');

  texto = texto.replace(
    /[\r\n]+/g,
    ' '
  );

  if (/^\s*[=+\-@\t]/.test(texto)) {
    texto = "'" + texto;
  }

  return '"' + texto.replace(
    /"/g, '""'
  ) + '"';
}

function gerarCsv(tipo, linhas) {
  const configuracoes = {
    produtos: [
      ['ID', 'id_produto'],
      ['Produto', 'nome_produto'],
      ['Categoria', 'nome_categoria'],
      ['Código de barras', 'codigo_barras'],
      ['Estoque atual', 'estoque_atual'],
      ['Estoque mínimo', 'estoque_minimo'],
      ['Preço de custo', 'preco_custo'],
      ['Preço de venda', 'preco_venda'],
      ['Valor do estoque', 'valor_custo_total'],
      ['Vencimento', 'vencimento']
    ],

    movimentacoes: [
      ['ID', 'id_movimentacao'],
      ['Data', 'data_formatada'],
      ['Produto', 'nome_produto'],
      ['Categoria', 'nome_categoria'],
      ['Usuário', 'nome_usuario'],
      ['Tipo', 'tipo_movimentacao'],
      ['Quantidade', 'quantidade'],
      ['Saldo anterior', 'estoque_anterior'],
      ['Saldo posterior', 'estoque_posterior'],
      ['Observação', 'observacao']
    ]
  };

  const colunas = configuracoes[tipo];

  if (!colunas) {
    throw new Error('TIPO_INVALIDO');
  }

  const cabecalho = colunas.map(
    ([titulo]) => valorCsv(titulo)
  ).join(';');

  const registros = linhas.map((linha) =>
    colunas.map(([, campo]) =>
      valorCsv(linha[campo])
    ).join(';')
  );

  return '\uFEFF' +
    [cabecalho, ...registros].join('\r\n') +
    '\r\n';
}

function registrarRelatoriosHandlers(obterJanela) {

  async function autorizar(evento) {
    const janela = obterJanela();

    if (
      !janela ||
      evento.sender !== janela.webContents ||
      evento.senderFrame !==
        janela.webContents.mainFrame
    ) {
      throw new Error('ORIGEM_INVALIDA');
    }

    let arquivo;

    try {
      arquivo = fileURLToPath(
        evento.senderFrame.url
      );
    } catch {
      throw new Error('ORIGEM_INVALIDA');
    }

    if (
      path.dirname(arquivo) !==
        path.resolve(__dirname, '..') ||
      path.basename(arquivo) !==
        'relatorios.html'
    ) {
      throw new Error('PAGINA_INVALIDA');
    }

    const sessao = obterSessao();

    if (!sessao) {
      throw new Error('LOGIN_NECESSARIO');
    }

    const id = Number(
      sessao.id ?? sessao.id_usuario
    );

    if (
      !Number.isSafeInteger(id) ||
      id < 1
    ) {
      throw new Error('SESSAO_INVALIDA');
    }

    const [linhas] = await obterPool().execute(
      `SELECT id_usuario
       FROM usuarios_tb
       WHERE id_usuario = ?
         AND nivel_usuario = 1
         AND ativo_usuario = 1`,
      [id]
    );

    if (linhas.length !== 1) {
      throw new Error('ACESSO_NEGADO');
    }

    return id;
  }

  function tratarErro(erro) {
    console.error(
      '[RELATORIOS]',
      erro.code || erro.message
    );

    const mensagens = {
      ORIGEM_INVALIDA:
        'Origem não autorizada.',
      PAGINA_INVALIDA:
        'Página não autorizada.',
      LOGIN_NECESSARIO:
        'Faça login novamente.',
      SESSAO_INVALIDA:
        'Sessão inválida.',
      ACESSO_NEGADO:
        'Acesso exclusivo do administrador.',
      FILTRO_INVALIDO:
        'Confira os filtros informados.',
      TIPO_INVALIDO:
        'Tipo de relatório inválido.'
    };

    return {
      ok: false,
      mensagem:
        mensagens[erro.code] ||
        mensagens[erro.message] ||
        'Não foi possível executar o relatório.'
    };
  }

  async function executar(evento, funcao) {
    try {
      await autorizar(evento);

      const dados = await funcao();

      return {
        ok: true,
        dados
      };
    } catch (erro) {
      return tratarErro(erro);
    }
  }

  ipcMain.handle(
    'relatorios:opcoes',
    (evento) => executar(
      evento,
      () => banco.obterOpcoes()
    )
  );

  ipcMain.handle(
    'relatorios:consultar',
    (evento, entrada) => executar(
      evento,
      () => banco.consultarRelatorio(
        validarFiltros(entrada)
      )
    )
  );

  ipcMain.handle(
    'relatorios:exportar',
    (evento, entrada) => executar(
      evento,
      async () => {
        const tipo = entrada?.tipo;

        if (
          !['produtos', 'movimentacoes']
            .includes(tipo)
        ) {
          throw new Error('TIPO_INVALIDO');
        }

        const filtros = validarFiltros(
          entrada?.filtros
        );

        const resultado = tipo === 'produtos'
          ? await banco.listarProdutos(filtros)
          : await banco.listarMovimentacoes(
              filtros
            );

        const conteudo = gerarCsv(
          tipo,
          resultado.linhas
        );

        const nomePadrao = tipo === 'produtos'
          ? 'relatorio_produtos.csv'
          : 'relatorio_movimentacoes.csv';

        const janela = obterJanela();

        const escolha = await dialog.showSaveDialog(
          janela,
          {
            title: 'Exportar relatório CSV',
            defaultPath: nomePadrao,
            filters: [
              {
                name: 'Arquivo CSV',
                extensions: ['csv']
              }
            ]
          }
        );

        if (escolha.canceled || !escolha.filePath) {
          return { cancelado: true };
        }

        await fs.writeFile(
          escolha.filePath,
          conteudo,
          'utf8'
        );

        return {
          cancelado: false,
          quantidade: resultado.linhas.length,
          truncado: resultado.truncado
        };
      }
    )
  );
}

module.exports = {
  registrarRelatoriosHandlers
};