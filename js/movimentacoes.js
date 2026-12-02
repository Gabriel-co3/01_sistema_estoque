'use strict';
const api = window.estoqueAPI;
const $ = (seletor) => document.querySelector(seletor);
const form = $('#formMovimentacao');
const aviso = $('#mensagemMovimentacoes');
const linhas = $('#linhasMovimentacoes');
const seletorProduto = $('#idProduto');
const filtroProduto = $('#filtroProduto');
let processando = false;
function mensagem(texto, erro = false) {
  aviso.textContent = texto;
  aviso.className = erro ? 'small text-danger' : 'small text-success';
}
function celula(linha, texto) {
  const td = document.createElement('td');
  td.textContent = String(texto ?? '');
  linha.appendChild(td);
  return td;
}
async function carregarProdutos() {
  const resposta = await api.listarProdutosMovimentacao();
  if (!resposta?.ok) throw new Error(resposta?.mensagem || 'Falha ao carregar produtos');
  seletorProduto.replaceChildren();
  filtroProduto.replaceChildren();
  for (const [el, titulo] of [[seletorProduto, 'Selecione um produto'], [filtroProduto, 'Todos os produtos']]) {
    const opt = document.createElement('option'); opt.value = ''; opt.textContent = titulo; el.appendChild(opt);
  }
  for (const p of resposta.dados) {
    const texto = `${p.nome_produto} (saldo: ${p.estoque_atual})`;
    for (const el of [seletorProduto, filtroProduto]) {
      const opt = document.createElement('option'); opt.value = String(p.id_produto);
      opt.textContent = texto; el.appendChild(opt);
    }
  }
}
async function carregarMovimentacoes() {
  const filtros = { idProduto: filtroProduto.value, tipo: $('#filtroTipo').value,
    inicio: $('#filtroInicio').value, fim: $('#filtroFim').value };
  const resposta = await api.listarMovimentacoes(filtros);
  if (!resposta?.ok) throw new Error(resposta?.mensagem || 'Falha na consulta');
  linhas.replaceChildren();
  if (!resposta.dados.length) {
    const tr = document.createElement('tr'); const td = celula(tr, 'Nenhuma movimentação encontrada.');
    td.colSpan = 8; linhas.appendChild(tr); return;
  }
  for (const m of resposta.dados) {
    const tr = document.createElement('tr');
    celula(tr, m.id_movimentacao);
    celula(tr, m.data_formatada);
    celula(tr, m.nome_produto);
    const tipo = celula(tr, m.tipo_movimentacao);
    tipo.className = m.tipo_movimentacao === 'ENTRADA' ? 'text-success fw-semibold' : 'text-danger fw-semibold';
    celula(tr, m.quantidade);
    celula(tr, `${m.estoque_anterior} → ${m.estoque_posterior}`);
    celula(tr, m.nome_usuario);
    celula(tr, m.observacao || '—');
    linhas.appendChild(tr);
  }
}
async function atualizarTudo() {
  try {
    mensagem('Atualizando informações...');
    await carregarProdutos();
    await carregarMovimentacoes();
    mensagem('Dados atualizados.');
  } catch (erro) { console.error(erro); mensagem(erro.message, true); }
}
form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (processando) return;
  const dados = { idProduto: seletorProduto.value, tipo: $('#tipoMovimentacao').value,
    quantidade: $('#quantidadeMovimentacao').value, observacao: $('#observacaoMovimentacao').value.trim() };
  if (!dados.idProduto || !['ENTRADA','SAIDA'].includes(dados.tipo) ||
      !Number.isSafeInteger(Number(dados.quantidade)) || Number(dados.quantidade) < 1) {
    mensagem('Informe produto, tipo e quantidade válida.', true); return;
  }
  const produtoNome = seletorProduto.selectedOptions[0]?.textContent || 'produto';
  if (!confirm(`Confirmar ${dados.tipo.toLowerCase()} de ${dados.quantidade} unidade(s) em ${produtoNome}?`)) return;
  processando = true;
  $('#btnRegistrar').disabled = true;
  try {
    const resposta = await api.registrarMovimentacao(dados);
    if (!resposta?.ok) { mensagem(resposta?.mensagem || 'Operação recusada.', true); return; }
    form.reset();
    await carregarProdutos();
    await carregarMovimentacoes();
    mensagem(`Movimentação #${resposta.dados.idMovimentacao} registrada. Novo saldo: ${resposta.dados.estoquePosterior}.`);
  } catch (erro) { console.error(erro); mensagem('Falha na comunicação.', true); }
  finally { processando = false; $('#btnRegistrar').disabled = false; }
});
$('#formFiltros').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  try { await carregarMovimentacoes(); mensagem('Consulta atualizada.'); }
  catch (erro) { mensagem(erro.message, true); }
});
$('#btnLimparFiltros').addEventListener('click', async () => {
  $('#formFiltros').reset();
  try { await carregarMovimentacoes(); mensagem('Filtros removidos.'); }
  catch (erro) { mensagem(erro.message, true); }
});
$('#btnAtualizar').addEventListener('click', atualizarTudo);
atualizarTudo();
