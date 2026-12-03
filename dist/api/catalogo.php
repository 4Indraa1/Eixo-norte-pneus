<?php
declare(strict_types=1);
require __DIR__ . '/conexao.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    respostaJson(['erro' => 'Método não permitido.'], 405);
}

$unidade = $_GET['unidade'] ?? '';
if (!in_array($unidade, ['a', 'b'], true)) {
    respostaJson(['erro' => 'Informe uma unidade válida.'], 400);
}

try {
    $pdo = banco();
    $consulta = $pdo->prepare(
        'SELECT p.codigo AS id, p.nome, p.marca, p.modelo, p.medida,
                p.aplicacao, p.indice_carga AS carga,
                p.indice_velocidade AS velocidade, p.descricao,
                p.preco, p.imagem AS imagem,
                e.quantidade_fisica AS fisico, e.localizacao,
                COALESCE(r.reservado, 0) AS reservado
         FROM produtos p
         INNER JOIN estoque e ON e.produto_id = p.id
         INNER JOIN unidades u ON u.id = e.unidade_id
         LEFT JOIN (
             SELECT pd.unidade_id, ip.produto_id, SUM(ip.quantidade) AS reservado
             FROM pedidos pd INNER JOIN itens_pedido ip ON ip.pedido_id = pd.id
             WHERE ip.reserva = \'ativa\'
               AND (pd.situacao = \'retirada\'
                    OR (pd.pagamento = \'pendente\' AND pd.reserva_expira_em > NOW()))
             GROUP BY pd.unidade_id, ip.produto_id
         ) r ON r.unidade_id = e.unidade_id AND r.produto_id = e.produto_id
         WHERE u.codigo = :unidade AND p.ativo = 1
         ORDER BY p.id'
    );
    $consulta->execute(['unidade' => $unidade]);
    $produtos = $consulta->fetchAll();
    foreach ($produtos as &$produto) {
        $produto['preco'] = (int) round((float) $produto['preco'] * 100);
        $produto['fisico'] = (int) $produto['fisico'];
        $produto['reservado'] = (int) $produto['reservado'];
        $produto['foto'] = match ($produto['id']) {
            'PN-001' => 0,
            'PN-002' => 1,
            'PN-003' => 2,
            default => null,
        };
    }
    unset($produto);
    respostaJson(['unidade' => $unidade, 'produtos' => $produtos]);
} catch (Throwable $erro) {
    error_log($erro->getMessage());
    respostaJson(['erro' => 'Não foi possível consultar o catálogo.'], 503);
}
