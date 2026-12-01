const apiProdutos = window.estoqueAPI;

const formulario = document.querySelector(
    '#formProduto'
);

const areaFormulario = document.querySelector(
    '#areaFormularioProduto'
);

const tabela = document.querySelector(
    '#linhasProdutos'
);

const mensagem = document.querySelector(
    '#mensagemProdutos'
);

const campoId = document.querySelector(
    '#produtoId'
);

const campoNome = document.querySelector(
    '#produtoNome'
);

const campoCategoria = document.querySelector(
    '#produtoCategoria'
);

const campoCodigo = document.querySelector(
    '#produtoCodigo'
);

const campoCusto = document.querySelector(
    '#produtoCusto'
);

const campoVenda = document.querySelector(
    '#produtoVenda'
);

const campoEstoque = document.querySelector(
    '#produtoEstoque'
);

const campoMinimo = document.querySelector(
    '#produtoMinimo'
);

const campoVencimento = document.querySelector(
    '#produtoVencimento'
);

const preview = document.querySelector(
    '#previewProduto'
);

const semImagem = document.querySelector(
    '#semImagem'
);

const botaoSalvar = document.querySelector(
    '#btnSalvarProduto'
);

let imagemDataUrl = null;
let removerImagemAtual = false;
let contadorPrevia = 0;
let administrador = false;
let produtosAtuais = [];

function avisar(texto, erro = false) {
    mensagem.textContent = texto;
    mensagem.className = erro
        ? 'small text-danger'
        : 'small text-success';
}

function mostrarPrevia(dataUrl) {
    if (dataUrl) {
        preview.src = dataUrl;
        preview.hidden = false;
        semImagem.hidden = true;
    } else {
        preview.removeAttribute('src');
        preview.hidden = true;
        semImagem.hidden = false;
    }
}

function valorDinheiro(valor) {
    return Number(valor || 0).toLocaleString(
        'pt-BR',
        {
            style: 'currency',
            currency: 'BRL'
        }
    );
}

function adicionarCelula(linha, texto) {
    const td = document.createElement('td');
    td.textContent = String(texto ?? '');
    linha.appendChild(td);
    return td;
}

function fecharFormulario() {
    contadorPrevia++;
    formulario.reset();
    campoId.value = '';
    imagemDataUrl = null;
    removerImagemAtual = false;
    mostrarPrevia(null);
    areaFormulario.hidden = true;
}

async function obterPrevia(nome) {
    if (!nome) return null;

    const resposta = await apiProdutos.obterImagemProduto(
        nome
    );

    return resposta?.ok ? resposta.dados : null;
}

async function abrirFormulario(produto = null) {
    formulario.reset();
    imagemDataUrl = null;
    removerImagemAtual = false;

    const versao = ++contadorPrevia;

    if (produto) {
        campoId.value = produto.id_produto;
        campoNome.value = produto.nome_produto;
        campoCategoria.value = produto.id_categoria;
        campoCodigo.value = produto.codigo_barras ?? '';
        campoCusto.value = produto.preco_custo;
        campoVenda.value = produto.preco_venda;
        campoEstoque.value = produto.estoque_atual;
        campoMinimo.value = produto.estoque_minimo;
        campoVencimento.value =
            produto.data_vencimento ?? '';

        document.querySelector(
            '#tituloFormularioProduto'
        ).textContent = 'Editar produto';
    } else {
        campoId.value = '';

        document.querySelector(
            '#tituloFormularioProduto'
        ).textContent = 'Novo produto';
    }

    mostrarPrevia(null);
    areaFormulario.hidden = false;

    if (produto?.imagem) {
        try {
            const dataUrl = await obterPrevia(
                produto.imagem
            );

            if (versao === contadorPrevia) {
                mostrarPrevia(dataUrl);
            }
        } catch (erro) {
            console.error('[PREVIA]', erro);
        }
    }

    campoNome.focus();
}

async function carregarCategorias() {
    const resposta =
        await apiProdutos.listarCategoriasProdutos();

    if (!resposta?.ok) {
        avisar(
            resposta?.mensagem ||
            'Erro ao consultar categorias.',
            true
        );
        return;
    }

    campoCategoria.replaceChildren();

    const inicial = document.createElement('option');
    inicial.value = '';
    inicial.textContent = 'Selecione uma categoria';

    campoCategoria.appendChild(inicial);

    for (const categoria of resposta.dados) {
        const option = document.createElement('option');

        option.value = String(
            categoria.id_categoria
        );

        option.textContent =
            categoria.nome_categoria;

        campoCategoria.appendChild(option);
    }
}

async function carregarProdutos() {
    avisar('Carregando produtos...');

    try {
        const resposta =
            await apiProdutos.listarProdutos();

        tabela.replaceChildren();

        if (!resposta?.ok) {
            avisar(
                resposta?.mensagem ||
                'Erro ao consultar produtos.',
                true
            );
            return;
        }

        produtosAtuais = resposta.dados || [];

        if (produtosAtuais.length === 0) {
            const linha = document.createElement('tr');
            const celula = document.createElement('td');

            celula.colSpan = 7;
            celula.textContent =
                'Nenhum produto cadastrado.';

            linha.appendChild(celula);
            tabela.appendChild(linha);
            avisar('Lista atualizada.');
            return;
        }

        for (const produto of produtosAtuais) {
            const linha = document.createElement('tr');

            const fotoCelula = document.createElement('td');


            const imagem = document.createElement('img');

            imagem.width = 64;
            imagem.height = 64;
            imagem.alt = 'Foto do produto';
            imagem.className = 'img-thumbnail';

            const icone = document.createElement('span');
            icone.textContent = '📦';

            const nomeProduto = produto.nome_produto.toLowerCase();

            if (nomeProduto.includes('mouse')) {
                imagem.src = 'image/mouse.png';
                imagem.hidden = false;
                icone.hidden = true;

            } else if (nomeProduto.includes('papel')) {
                imagem.src = 'image/papel.webp';
                imagem.hidden = false;
                icone.hidden = true;

            } else {
                imagem.hidden = true;
                icone.hidden = false;
            }

            imagem.onerror = () => {
                imagem.hidden = true;
                icone.hidden = false;
            };

            fotoCelula.appendChild(imagem);
            fotoCelula.appendChild(icone);
            linha.appendChild(fotoCelula);

            if (produto.imagem) {
                obterPrevia(produto.imagem)
                    .then((dataUrl) => {
                        if (dataUrl) {
                            imagem.src = dataUrl;
                            imagem.hidden = false;
                            icone.hidden = true;
                        }
                    })
                    .catch(console.error);
            }

            adicionarCelula(
                linha,
                produto.nome_produto
            );

            adicionarCelula(
                linha,
                produto.nome_categoria
            );

            adicionarCelula(
                linha,
                produto.codigo_barras || '—'
            );

            adicionarCelula(
                linha,
                valorDinheiro(produto.preco_venda)
            );

            const celulaEstoque = adicionarCelula(
                linha,
                produto.estoque_atual
            );

            if (
                Number(produto.estoque_atual) <=
                Number(produto.estoque_minimo)
            ) {
                celulaEstoque.classList.add(
                    'text-danger',
                    'fw-bold'
                );
            }

            const acoes = document.createElement('td');

            if (administrador) {
                const grupo = document.createElement('div');
                grupo.className =
                    'd-flex flex-wrap gap-2';

                const editar = document.createElement(
                    'button'
                );

                editar.type = 'button';
                editar.className =
                    'btn btn-sm btn-outline-primary';
                editar.textContent = 'Editar';

                editar.addEventListener('click', () => {
                    abrirFormulario(produto);
                });

                const excluir = document.createElement(
                    'button'
                );

                excluir.type = 'button';
                excluir.className =
                    'btn btn-sm btn-outline-danger';
                excluir.textContent = 'Excluir';

                excluir.addEventListener(
                    'click',
                    async () => {
                        const confirmado = confirm(
                            `Excluir o produto "${produto.nome_produto}"?`
                        );

                        if (!confirmado) return;

                        excluir.disabled = true;

                        try {
                            const resultado =
                                await apiProdutos.excluirProduto(
                                    produto.id_produto
                                );

                            if (!resultado?.ok) {
                                avisar(
                                    resultado?.mensagem ||
                                    'Não foi possível excluir.',
                                    true
                                );
                                return;
                            }

                            fecharFormulario();
                            await carregarProdutos();

                            avisar(
                                'Produto excluído com sucesso.'
                            );
                        } catch (erro) {
                            console.error(erro);

                            avisar(
                                'Erro de comunicação ao excluir.',
                                true
                            );
                        } finally {
                            excluir.disabled = false;
                        }
                    }
                );

                grupo.appendChild(editar);
                grupo.appendChild(excluir);

                acoes.appendChild(grupo);
            } else {
                acoes.textContent = 'Somente consulta';
            }

            linha.appendChild(acoes);
            tabela.appendChild(linha);
        }

        avisar('Produtos atualizados.');
    } catch (erro) {
        console.error(erro);

        avisar(
            'Erro de comunicação ao listar produtos.',
            true
        );
    }
}

document.querySelector(
    '#btnNovoProduto'
).addEventListener('click', () => {
    abrirFormulario();
});

document.querySelector(
    '#btnAtualizarProdutos'
).addEventListener('click', carregarProdutos);

document.querySelector(
    '#btnCancelarProduto'
).addEventListener('click', fecharFormulario);

document.querySelector(
    '#btnSelecionarImagem'
).addEventListener('click', async () => {
    try {
        const resposta =
            await apiProdutos.selecionarImagemProduto();

        if (!resposta?.ok) {
            avisar(
                resposta?.mensagem ||
                'Não foi possível selecionar a imagem.',
                true
            );
            return;
        }

        if (resposta.dados?.cancelado) {
            return;
        }

        imagemDataUrl = resposta.dados.dataUrl;
        removerImagemAtual = false;

        mostrarPrevia(imagemDataUrl);
        avisar('Imagem selecionada.');
    } catch (erro) {
        console.error(erro);

        avisar(
            'Erro ao selecionar a imagem.',
            true
        );
    }
});

document.querySelector(
    '#btnRemoverImagem'
).addEventListener('click', () => {
    imagemDataUrl = null;
    removerImagemAtual = true;
    contadorPrevia++;

    mostrarPrevia(null);
    avisar('Imagem marcada para remoção.');
});

formulario.addEventListener(
    'submit',
    async (evento) => {
        evento.preventDefault();

        const dados = {
            nome: campoNome.value.trim(),
            idCategoria: campoCategoria.value,
            codigoBarras: campoCodigo.value.trim(),
            precoCusto: campoCusto.value,
            precoVenda: campoVenda.value,
            estoqueAtual: campoEstoque.value,
            estoqueMinimo: campoMinimo.value,
            vencimento: campoVencimento.value
        };

        if (
            !dados.nome ||
            !dados.idCategoria
        ) {
            avisar(
                'Informe nome e categoria.',
                true
            );
            return;
        }

        const id = campoId.value;

        const entrada = {
            dados,
            imagemDataUrl,
            removerImagem: removerImagemAtual
        };

        botaoSalvar.disabled = true;
        avisar('Salvando produto...');

        try {
            let resposta;

            if (id) {
                entrada.id = Number(id);

                resposta =
                    await apiProdutos.atualizarProduto(
                        entrada
                    );
            } else {
                resposta =
                    await apiProdutos.criarProduto(
                        entrada
                    );
            }

            if (!resposta?.ok) {
                avisar(
                    resposta?.mensagem ||
                    'Não foi possível salvar o produto.',
                    true
                );
                return;
            }

            fecharFormulario();
            await carregarProdutos();

            avisar(
                id
                    ? 'Produto atualizado com sucesso.'
                    : 'Produto cadastrado com sucesso.'
            );
        } catch (erro) {
            console.error(erro);

            avisar(
                'Erro de comunicação ao salvar.',
                true
            );
        } finally {
            botaoSalvar.disabled = false;
        }
    }
);

async function iniciarPagina() {
    try {
        const resposta = await apiProdutos.sessao();

        if (!resposta?.ok || !resposta.usuario) {
            avisar(
                'Não foi possível identificar a sessão.',
                true
            );
            return;
        }

        administrador =
            Number(resposta.usuario.nivel) === 1;

        document.querySelector(
            '#btnNovoProduto'
        ).hidden = !administrador;

        await carregarCategorias();
        await carregarProdutos();

    } catch (erro) {
        console.error(erro);

        avisar(
            'Erro ao iniciar a página de produtos.',
            true
        );
    }
}

iniciarPagina();