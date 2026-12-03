const {
  contextBridge,
  ipcRenderer
} = require('electron');

contextBridge.exposeInMainWorld('estoqueAPI', {

  login: (login, senha) =>
    ipcRenderer.invoke(
      'auth:login',
      { login, senha }
    ),

  sessao: () =>
    ipcRenderer.invoke('auth:sessao'),

  sair: () =>
    ipcRenderer.invoke('auth:sair'),

  testarConexao: () =>
    ipcRenderer.invoke('estoque:testar'),

  obterResumo: () =>
    ipcRenderer.invoke('estoque:resumo'),

  obterProdutos: () =>
    ipcRenderer.invoke('estoque:produtos'),

  obterCategorias: () =>
    ipcRenderer.invoke('estoque:categorias'),

  listarUsuarios: () =>
    ipcRenderer.invoke(
      'admin:usuarios:listar'
    ),

  criarUsuario: (dados) =>
    ipcRenderer.invoke(
      'admin:usuarios:criar',
      dados
    ),

  alterarSituacaoUsuario: (id, ativo) =>
    ipcRenderer.invoke(
      'admin:usuarios:situacao',
      { id, ativo }
    ),

  alterarSenhaPerfil: (atual, nova) =>
    ipcRenderer.invoke(
      'perfil:alterarSenha',
      { atual, nova }
    ),

  listarCategorias: () =>
    ipcRenderer.invoke('categorias:listar'),

  criarCategoria: (dados) =>
    ipcRenderer.invoke(
      'categorias:criar',
      dados
    ),

  atualizarCategoria: (id, dados) =>
    ipcRenderer.invoke(
      'categorias:atualizar',
      id,
      dados
    ),

  excluirCategoria: (id) =>
    ipcRenderer.invoke(
      'categorias:excluir',
      id
    ),

  listarProdutos: () =>
    ipcRenderer.invoke('produtos:listar'),

  listarCategoriasProdutos: () =>
    ipcRenderer.invoke(
      'produtos:categorias'
    ),

  selecionarImagemProduto: () =>
    ipcRenderer.invoke(
      'produtos:selecionarImagem'
    ),

  obterImagemProduto: (nome) =>
    ipcRenderer.invoke(
      'produtos:imagem',
      nome
    ),

  criarProduto: (entrada) =>
    ipcRenderer.invoke(
      'produtos:criar',
      entrada
    ),

  atualizarProduto: (entrada) =>
    ipcRenderer.invoke(
      'produtos:atualizar',
      entrada
    ),

  excluirProduto: (id) =>
    ipcRenderer.invoke(
      'produtos:excluir',
      id
    ),

  listarProdutosMovimentacao: () =>
    ipcRenderer.invoke(
      'movimentacoes:produtos'
    ),

  listarMovimentacoes: (filtros) =>
    ipcRenderer.invoke(
      'movimentacoes:listar',
      filtros
    ),

  registrarMovimentacao: (dados) =>
    ipcRenderer.invoke(
      'movimentacoes:registrar',
      dados
    ),

  obterOpcoesRelatorios: () =>
    ipcRenderer.invoke(
      'relatorios:opcoes'
    ),

  consultarRelatorioEstoque: (filtros) =>
    ipcRenderer.invoke(
      'relatorios:consultar',
      filtros
    ),

  exportarRelatorioEstoque: (tipo, filtros) =>
    ipcRenderer.invoke(
      'relatorios:exportar',
      { tipo, filtros }
    ),

  obterCategoriasDashboard: () =>
    ipcRenderer.invoke(
      'dashboard:categorias'
    ),

  consultarDashboardGerencial: (filtros) =>
    ipcRenderer.invoke(
      'dashboard:consultar',
      filtros
    ),

  // NOVO - AUDITORIA

  obterOpcoesAuditoria: () =>
    ipcRenderer.invoke(
      'auditoria:opcoes'
    ),

  consultarAuditoria: (filtros) =>
    ipcRenderer.invoke(
      'auditoria:consultar',
      filtros
    )
});