'use strict';
const { ipcMain } = require('electron');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
const { obterSessao } = require('../auth/sessao');
const { obterPool } = require('../db/conexao');
const banco = require('../db/movimentacoes');

function idPositivo(valor) {
  const id = Number(valor);
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('DADOS_INVALIDOS');
  return id;
}
function dataValida(valor) {
  if (valor == null || valor === '') return null;
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) throw new Error('DADOS_INVALIDOS');
  const [ano, mes, dia] = valor.split('-').map(Number);
  const data = new Date(0);
  data.setUTCFullYear(ano, mes - 1, dia);
  if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) {
    throw new Error('DADOS_INVALIDOS');
  }
  return valor;
}
function validarFiltros(obj) {
  const f = obj && typeof obj === 'object' ? obj : {};
  const tipo = f.tipo || null;
  if (tipo !== null && !['ENTRADA', 'SAIDA'].includes(tipo)) throw new Error('DADOS_INVALIDOS');
  const inicio = dataValida(f.inicio);
  const fim = dataValida(f.fim);
  if (inicio && fim && inicio > fim) throw new Error('PERIODO_INVALIDO');
  return { idProduto: f.idProduto ? idPositivo(f.idProduto) : null, tipo, inicio, fim };
}
function validarMovimentacao(obj) {
  if (!obj || typeof obj !== 'object') throw new Error('DADOS_INVALIDOS');
  if (obj.tipo !== 'ENTRADA' && obj.tipo !== 'SAIDA') throw new Error('DADOS_INVALIDOS');
  const quantidade = Number(obj.quantidade);
  if (!Number.isSafeInteger(quantidade) || quantidade < 1 || quantidade > 1000000) {
    throw new Error('DADOS_INVALIDOS');
  }
  if (typeof obj.observacao !== 'string' && obj.observacao != null) throw new Error('DADOS_INVALIDOS');
  const observacao = String(obj.observacao || '').trim();
  if (observacao.length > 255) throw new Error('DADOS_INVALIDOS');
  return { idProduto: idPositivo(obj.idProduto), tipo: obj.tipo, quantidade,
    observacao: observacao || null };
}
function tratarErro(erro) {

  console.error('================================');
  console.error('[ERRO DE MOVIMENTACOES]');
  console.error('Código:', erro.code);
  console.error('Mensagem:', erro.message);
  console.error('Stack:', erro.stack);
  console.error('================================');

  const mensagens = {

    ORIGEM_INVALIDA:
      'Origem não autorizada.',

    PAGINA_INVALIDA:
      'Esta página não pode executar essa operação.',

    LOGIN_NECESSARIO:
      'Faça login novamente.',

    ACESSO_NEGADO:
      'Usuário inativo ou não autorizado.',

    DADOS_INVALIDOS:
      'Revise produto, tipo, quantidade e observação.',

    PERIODO_INVALIDO:
      'A data inicial deve ser anterior ou igual à final.',

    PRODUTO_NAO_ENCONTRADO:
      'Produto não encontrado.',

    ESTOQUE_INSUFICIENTE:
      'Estoque insuficiente para a saída solicitada.',

    ESTOQUE_INVALIDO:
      'Saldo de estoque inválido ou fora do limite.',

    ER_NO_REFERENCED_ROW_2:
      'Produto ou usuário não encontrado.',

    ER_BAD_FIELD_ERROR:
      'Erro na estrutura das colunas do banco de dados.',

    ER_NO_SUCH_TABLE:
      'Tabela não encontrada no banco de dados.',

    ER_ACCESS_DENIED_ERROR:
      'Acesso negado ao banco de dados.',

    ER_TABLEACCESS_DENIED_ERROR:
      'Usuário MySQL sem permissão de acesso à tabela.',

    ER_DBACCESS_DENIED_ERROR:
      'Usuário sem permissão de acesso ao banco.',

    ECONNREFUSED:
      'Não foi possível conectar ao MySQL.'

  };

  return {
    ok: false,
    mensagem:
      mensagens[erro.code] ||
      mensagens[erro.message] ||
      'Operação indisponível. Consulte o terminal.'
  };

}
function registrarMovimentacoesHandlers(obterJanela) {
  async function autorizar(evento) {
    const janela = obterJanela();
    if (!janela || evento.sender !== janela.webContents ||
        evento.senderFrame !== janela.webContents.mainFrame) throw new Error('ORIGEM_INVALIDA');
    let arquivo;
    try { arquivo = fileURLToPath(evento.senderFrame.url); }
    catch { throw new Error('ORIGEM_INVALIDA'); }
    if (path.dirname(arquivo) !== path.resolve(__dirname, '..') ||
        path.basename(arquivo) !== 'movimentacoes.html') throw new Error('PAGINA_INVALIDA');
    const sessao = obterSessao();
    if (!sessao) throw new Error('LOGIN_NECESSARIO');
    const id = idPositivo(sessao.id ?? sessao.id_usuario);
    const [usuarios] = await obterPool().execute(
      'SELECT id_usuario FROM usuarios_tb WHERE id_usuario = ? AND ativo_usuario = 1', [id]
    );
    if (usuarios.length !== 1) throw new Error('ACESSO_NEGADO');
    return id;
  }
  async function executar(evento, acao) {
    try {
      const idUsuario = await autorizar(evento);
      return { ok: true, dados: await acao(idUsuario) };
    } catch (erro) { return tratarErro(erro); }
  }
  ipcMain.handle('movimentacoes:produtos', (e) => executar(e, () => banco.listarProdutos()));
  ipcMain.handle('movimentacoes:listar', (e, filtros) =>
    executar(e, () => banco.listarMovimentacoes(validarFiltros(filtros))));
  ipcMain.handle('movimentacoes:registrar', (e, dados) =>
    executar(e, (idUsuario) => banco.registrarMovimentacao(validarMovimentacao(dados), idUsuario)));
}
module.exports = { registrarMovimentacoesHandlers };
