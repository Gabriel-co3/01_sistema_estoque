USE estoque_bd;

SHOW COLUMNS FROM produtos_tb;
SHOW COLUMNS FROM categorias_tb;
SHOW COLUMNS FROM movimentacoes_tb;
SHOW COLUMNS FROM usuarios_tb;

SELECT
  COUNT(*) AS total_produtos,

  COALESCE(SUM(
    CASE WHEN estoque_atual = 0
    THEN 1 ELSE 0 END
  ), 0) AS zerados,

  COALESCE(SUM(
    CASE WHEN estoque_atual <= estoque_minimo
    THEN 1 ELSE 0 END
  ), 0) AS estoque_baixo,

  COALESCE(SUM(
    estoque_atual * preco_custo
  ), 0) AS valor_custo,

  COALESCE(SUM(
    estoque_atual * preco_venda
  ), 0) AS potencial_venda

FROM produtos_tb;