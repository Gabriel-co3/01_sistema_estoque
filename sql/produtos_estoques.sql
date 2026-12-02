USE estoque_bd;

SHOW COLUMNS FROM produtos_tb;

SHOW COLUMNS FROM categorias_tb;

SHOW COLUMNS FROM movimentacoes_tb;

SHOW COLUMNS FROM usuarios_tb;
SELECT
    id_produto,
    nome_produto,
    estoque_atual,
    estoque_minimo
FROM produtos_tb
WHERE estoque_atual <= estoque_minimo
ORDER BY estoque_atual;

SELECT
    COALESCE(
        SUM(estoque_atual * preco_custo),
        0
    ) AS valor_estoque
FROM produtos_tb;
SELECT
    c.nome_categoria,
    COUNT(p.id_produto) AS total_produtos
FROM categorias_tb AS c
LEFT JOIN produtos_tb AS p
    ON p.id_categoria = c.id_categoria
GROUP BY c.id_categoria, c.nome_categoria
ORDER BY total_produtos DESC;

SELECT
    tipo_movimentacao,
    COUNT(*) AS numero_movimentacoes,
    SUM(quantidade) AS total_unidades
FROM movimentacoes_tb
GROUP BY tipo_movimentacao;

SELECT
    m.id_movimentacao,
    p.nome_produto,
    u.nome_usuario,
    m.tipo_movimentacao,
    m.quantidade,
    m.data_movimentacao
FROM movimentacoes_tb AS m
INNER JOIN produtos_tb AS p
    ON p.id_produto = m.id_produto
INNER JOIN usuarios_tb AS u
    ON u.id_usuario = m.id_usuario
ORDER BY m.id_movimentacao DESC;