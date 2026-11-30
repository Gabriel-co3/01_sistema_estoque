const apiCategorias = window.estoqueAPI;

const formCategoria = document.querySelector(
  '#formCategoria'
);

const areaFormulario = document.querySelector(
  '#areaFormularioCategoria'
);

const tabelaCategorias = document.querySelector(
  '#linhasCategorias'
);

const mensagemCategorias = document.querySelector(
  '#mensagemCategorias'
);

const campoId = document.querySelector(
  '#categoriaId'
);

const campoNome = document.querySelector(
  '#categoriaNome'
);

const campoDescricao = document.querySelector(
  '#categoriaDescricao'
);

const botaoSalvar = document.querySelector(
  '#btnSalvarCategoria'
);

function mostrarMensagem(texto, erro = false) {
  mensagemCategorias.textContent = texto;
  mensagemCategorias.className = erro
    ? 'small text-danger'
    : 'small text-success';
}

function adicionarCelula(linha, valor) {
  const celula = document.createElement('td');

  celula.textContent = String(valor ?? '');

  linha.appendChild(celula);

  return celula;
}

function fecharFormulario() {
  formCategoria.reset();
  campoId.value = '';
  areaFormulario.hidden = true;
}

function abrirFormulario(categoria = null) {
  formCategoria.reset();

  if (categoria) {
    campoId.value = categoria.id_categoria;
    campoNome.value = categoria.nome_categoria;
    campoDescricao.value =
      categoria.descricao_categoria ?? '';

    document.querySelector(
      '#tituloFormularioCategoria'
    ).textContent = 'Editar categoria';
  } else {
    campoId.value = '';

    document.querySelector(
      '#tituloFormularioCategoria'
    ).textContent = 'Nova categoria';
  }

  areaFormulario.hidden = false;
  campoNome.focus();
}

async function listarCategorias() {
  mostrarMensagem('Carregando categorias...');

  try {
    const resposta = await apiCategorias.listarCategorias();

    tabelaCategorias.replaceChildren();

    if (!resposta?.ok) {
      mostrarMensagem(
        resposta?.mensagem ||
          'Não foi possível consultar as categorias.',
        true
      );
      return;
    }

    const categorias = resposta.dados || [];

    if (categorias.length === 0) {
      const linha = document.createElement('tr');
      const celula = document.createElement('td');

      celula.colSpan = 4;
      celula.className = 'text-secondary';
      celula.textContent =
        'Nenhuma categoria cadastrada.';

      linha.appendChild(celula);
      tabelaCategorias.appendChild(linha);

      mostrarMensagem('Lista atualizada.');
      return;
    }

    for (const categoria of categorias) {
      const linha = document.createElement('tr');

      adicionarCelula(
        linha,
        categoria.id_categoria
      );

      adicionarCelula(
        linha,
        categoria.nome_categoria
      );

      adicionarCelula(
        linha,
        categoria.descricao_categoria
      );

      const acoes = document.createElement('td');

      const grupo = document.createElement('div');
      grupo.className = 'd-flex gap-2 flex-wrap';

      const editar = document.createElement('button');
      editar.type = 'button';
      editar.className =
        'btn btn-sm btn-outline-primary';
      editar.textContent = 'Editar';

      editar.addEventListener('click', () => {
        abrirFormulario(categoria);
      });

      const excluir = document.createElement('button');
      excluir.type = 'button';
      excluir.className =
        'btn btn-sm btn-outline-danger';
      excluir.textContent = 'Excluir';

      excluir.addEventListener('click', async () => {
        const confirmado = confirm(
          `Excluir a categoria "${categoria.nome_categoria}"?`
        );

        if (!confirmado) return;

        excluir.disabled = true;

        try {
          const resposta =
            await apiCategorias.excluirCategoria(
              categoria.id_categoria
            );

          if (!resposta?.ok) {
            mostrarMensagem(
              resposta?.mensagem ||
                'Não foi possível excluir.',
              true
            );

            excluir.disabled = false;
            return;
          }

          fecharFormulario();
          await listarCategorias();

          mostrarMensagem(
            'Categoria excluída com sucesso.'
          );
        } catch (erro) {
          console.error(erro);

          mostrarMensagem(
            'Erro de comunicação ao excluir.',
            true
          );

          excluir.disabled = false;
        }
      });

      grupo.appendChild(editar);
      grupo.appendChild(excluir);

      acoes.appendChild(grupo);
      linha.appendChild(acoes);

      tabelaCategorias.appendChild(linha);
    }

    mostrarMensagem('Categorias atualizadas.');
  } catch (erro) {
    console.error(erro);

    mostrarMensagem(
      'Erro de comunicação com o sistema.',
      true
    );
  }
}

document.querySelector('#btnNovoCategoria')
  .addEventListener('click', () => {
    abrirFormulario();
  });

document.querySelector('#btnAtualizarCategorias')
  .addEventListener('click', listarCategorias);

document.querySelector('#btnCancelarCategoria')
  .addEventListener('click', fecharFormulario);

formCategoria.addEventListener(
  'submit',
  async (evento) => {
    evento.preventDefault();

    const id = campoId.value;

    const dados = {
      nome: campoNome.value.trim(),
      descricao: campoDescricao.value.trim()
    };

    if (
      dados.nome.length < 2 ||
      dados.nome.length > 80 ||
      dados.descricao.length > 255
    ) {
      mostrarMensagem(
        'Revise os dados informados.',
        true
      );
      return;
    }

    botaoSalvar.disabled = true;

    mostrarMensagem('Salvando categoria...');

    try {
      let resposta;

      if (id) {
        resposta =
          await apiCategorias.atualizarCategoria(
            Number(id),
            dados
          );
      } else {
        resposta =
          await apiCategorias.criarCategoria(
            dados
          );
      }

      if (!resposta?.ok) {
        mostrarMensagem(
          resposta?.mensagem ||
            'Não foi possível salvar.',
          true
        );
        return;
      }

      fecharFormulario();
      await listarCategorias();

      mostrarMensagem(
        id
          ? 'Categoria atualizada com sucesso.'
          : 'Categoria cadastrada com sucesso.'
      );
    } catch (erro) {
      console.error(erro);

      mostrarMensagem(
        'Erro de comunicação ao salvar.',
        true
      );
    } finally {
      botaoSalvar.disabled = false;
    }
  }
);

listarCategorias();