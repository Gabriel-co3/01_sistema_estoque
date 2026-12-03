'use strict';
const { ipcMain } = require('electron');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
const { obterSessao } = require('../auth/sessao');
const { obterPool } = require('../db/conexao');
const banco = require('../db/dashboard');
function validarIdOpcional(valor) {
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
function validarData(valor) {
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
  const data = new Date(0);
  data.setUTCFullYear(
    ano,
    mes - 1,
    dia
  );
  data.setUTCHours(0, 0, 0, 0);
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
  if (
    !entrada ||
    typeof entrada !== 'object' ||
    Array.isArray(entrada)
  ) {
    throw new Error('FILTRO_INVALIDO');
  }
  const inicio = validarData(entrada.inicio);
  const fim = validarData(entrada.fim);
  const diferenca =
    Date.parse(fim + 'T00:00:00Z') -
    Date.parse(inicio + 'T00:00:00Z');
  const dias =
    diferenca / 86400000;
  if (
    dias < 0 ||
    dias > 365
  ) {
    throw new Error('FILTRO_INVALIDO');
  }
  return {
    idCategoria: validarIdOpcional(
      entrada.idCategoria
    ),
    inicio,
    fim
  };
}
function registrarDashboardHandlers(obterJanela) {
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
        'dashboard.html'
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
  }
function tratarErro(erro) {
  console.error('\n========== ERRO DASHBOARD ==========');
  console.error('Mensagem:', erro.message);
  console.error('Código:', erro.code || 'SEM_CODIGO');
  console.error('SQL:', erro.sql || 'NÃO INFORMADO');
  console.error('Detalhes:', erro.sqlMessage || 'NÃO INFORMADO');
  console.error('Stack:', erro.stack);
  console.error('====================================\n');
  const mensagens = {
    ORIGEM_INVALIDA: 'Origem não autorizada.',
    PAGINA_INVALIDA: 'Página não autorizada.',
    LOGIN_NECESSARIO: 'Faça login novamente.',
    SESSAO_INVALIDA: 'Sessão inválida.',
    ACESSO_NEGADO: 'Acesso exclusivo do administrador.',
    FILTRO_INVALIDO: 'Confira os filtros informados.',
    ER_BAD_FIELD_ERROR: 'Uma coluna não foi encontrada no MySQL.',
    ER_NO_SUCH_TABLE: 'Uma tabela não foi encontrada no MySQL.',
    ER_ACCESS_DENIED_ERROR: 'Acesso ao MySQL negado.',
    ER_TABLEACCESS_DENIED_ERROR: 'Permissão insuficiente no MySQL.'
  };
  return {
    ok: false,
    mensagem:
      mensagens[erro.code] ||
      mensagens[erro.message] ||
      'Não foi possível carregar o dashboard.'
  };
}
  async function executar(evento, funcao) {
    try {
      await autorizar(evento);
      return {
        ok: true,
        dados: await funcao()
      };
    } catch (erro) {
      return tratarErro(erro);
    }
  }
  ipcMain.handle(
    'dashboard:categorias',
    (evento) => executar(
      evento,
      () => banco.listarCategorias()
    )
  );
  ipcMain.handle(
    'dashboard:consultar',
    (evento, filtros) => executar(
      evento,
      () => banco.consultarDashboard(
        validarFiltros(filtros)
      )
    )
  );
}
module.exports = {
  registrarDashboardHandlers
};