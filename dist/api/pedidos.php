<?php
declare(strict_types=1);
require __DIR__ . '/conexao.php';

function executarAcaoPedido(array $entrada): never
{
    $sessao = exigirFuncionario();
    $acao = $entrada['acao'] ?? '';
    $id = filter_var($entrada['pedido'] ?? null, FILTER_VALIDATE_INT);
    $unidade = $entrada['unidade'] ?? '';
    if (!in_array($acao, ['pagar', 'retirada'], true) || $id === false || $id < 1
        || !in_array($unidade, ['a', 'b'], true)) {
        respostaJson(['erro' => 'Dados inválidos para atualizar o pedido.'], 400);
    }
    if ($sessao['unidade_codigo'] !== $unidade) {
        respostaJson(['erro' => 'Este funcionário não pertence à unidade do pedido.'], 403);
    }
    if ($acao === 'retirada' && !preg_match('/^\d{11}$/', preg_replace('/\D+/', '', (string) ($entrada['cpf'] ?? '')))) {
        respostaJson(['erro' => 'Informe 11 dígitos no campo CPF.'], 400);
    }

    try {
        $pdo = banco();
        $pdo->beginTransaction();
        $pedidoConsulta = $pdo->prepare(
            'SELECT p.id, p.unidade_id, p.situacao, p.pagamento,
                    p.reserva_expira_em > NOW() AS reserva_valida
             FROM pedidos p INNER JOIN unidades u ON u.id = p.unidade_id
             WHERE p.id = :pedido AND u.codigo = :unidade FOR UPDATE'
        );
        $pedidoConsulta->execute(['pedido' => $id, 'unidade' => $unidade]);
        $pedido = $pedidoConsulta->fetch();
        if (!$pedido) throw new DomainException('Pedido não encontrado nesta unidade.');

        $itensConsulta = $pdo->prepare(
            'SELECT i.produto_id, i.quantidade, i.reserva, e.quantidade_fisica
             FROM itens_pedido i
             INNER JOIN estoque e ON e.produto_id = i.produto_id AND e.unidade_id = :unidade
             WHERE i.pedido_id = :pedido ORDER BY i.produto_id FOR UPDATE'
        );
        $itensConsulta->execute(['unidade' => $pedido['unidade_id'], 'pedido' => $id]);
        $itens = $itensConsulta->fetchAll();
        if (!$itens) throw new DomainException('O pedido não contém itens.');

        if ($acao === 'pagar') {
            if ($pedido['situacao'] !== 'atendimento' || $pedido['pagamento'] !== 'pendente'
                || !$pedido['reserva_valida']) {
                throw new DomainException('O pedido precisa estar em atendimento com reserva ativa para registrar o pagamento.');
            }
            foreach ($itens as $item) {
                if ($item['reserva'] !== 'ativa' || (int) $item['quantidade_fisica'] < (int) $item['quantidade']) {
                    throw new DomainException('O estoque precisa ser conferido antes do pagamento.');
                }
            }
            $atualizar = $pdo->prepare(
                "UPDATE pedidos SET pagamento = 'pago', situacao = 'retirada',
                 pago_em = NOW(), funcionario_pagamento_id = :funcionario,
                 reserva_expira_em = NULL WHERE id = :pedido"
            );
            $atualizar->execute(['funcionario' => $sessao['funcionario_id'], 'pedido' => $id]);
            $mensagem = 'Pagamento registrado. Pedido aguardando retirada.';
        } else {
            if ($pedido['situacao'] !== 'retirada' || $pedido['pagamento'] !== 'pago') {
                throw new DomainException('A retirada exige pagamento registrado.');
            }
            foreach ($itens as $item) {
                if ($item['reserva'] !== 'ativa' || (int) $item['quantidade_fisica'] < (int) $item['quantidade']) {
                    throw new DomainException('O estoque precisa ser conferido antes da retirada.');
                }
            }
            $baixar = $pdo->prepare(
                'UPDATE estoque SET quantidade_fisica = quantidade_fisica - :quantidade
                 WHERE unidade_id = :unidade AND produto_id = :produto AND quantidade_fisica >= :verificacao'
            );
            $encerrarItem = $pdo->prepare(
                "UPDATE itens_pedido SET reserva = 'encerrada' WHERE pedido_id = :pedido AND produto_id = :produto"
            );
            foreach ($itens as $item) {
                $baixar->execute([
                    'quantidade' => $item['quantidade'], 'unidade' => $pedido['unidade_id'],
                    'produto' => $item['produto_id'], 'verificacao' => $item['quantidade'],
                ]);
                if ($baixar->rowCount() !== 1) throw new DomainException('O saldo físico mudou. Atualize o estoque e tente novamente.');
                $encerrarItem->execute(['pedido' => $id, 'produto' => $item['produto_id']]);
            }
            $atualizar = $pdo->prepare(
                "UPDATE pedidos SET situacao = 'finalizado', finalizado_em = NOW(),
                 funcionario_finalizacao_id = :funcionario
                 WHERE id = :pedido AND pagamento = 'pago' AND situacao = 'retirada'"
            );
            $atualizar->execute(['funcionario' => $sessao['funcionario_id'], 'pedido' => $id]);
            if ($atualizar->rowCount() !== 1) throw new DomainException('O pedido já foi finalizado.');
            $mensagem = 'Retirada confirmada. Estoque físico atualizado.';
        }
        $pdo->commit();
        respostaJson(['mensagem' => $mensagem]);
    } catch (DomainException $erro) {
        if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
        respostaJson(['erro' => $erro->getMessage()], 409);
    } catch (Throwable $erro) {
        if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
        error_log($erro->getMessage());
        respostaJson(['erro' => 'Não foi possível atualizar o pedido.'], 503);
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $sessao = exigirFuncionario();
    $unidade = $_GET['unidade'] ?? '';
    $situacao = $_GET['situacao'] ?? '';
    if (!in_array($unidade, ['a', 'b'], true)
        || ($situacao !== '' && !in_array($situacao, ['carrinho', 'atendimento', 'retirada', 'finalizado'], true))) {
        respostaJson(['erro' => 'Informe filtros válidos para consultar os pedidos.'], 400);
    }
    if ($sessao['unidade_codigo'] !== $unidade) {
        respostaJson(['erro' => 'Este funcionário não pertence à unidade solicitada.'], 403);
    }
    try {
        $pdo = banco();
        $consulta = $pdo->prepare(
            'SELECT p.id, u.codigo AS loja, p.cliente_nome AS cliente, p.situacao,
                    p.pagamento, p.reserva_expira_em AS expira, p.pago_em AS pagamento_em,
                    p.finalizado_em AS finalizado_em, fp.nome AS funcionario_pagamento,
                    ff.nome AS funcionario_finalizacao, pr.codigo AS produto,
                    pr.nome AS produto_nome, i.quantidade, i.preco_unitario AS preco,
                    CASE WHEN i.reserva = \'ativa\' AND p.reserva_expira_em <= NOW()
                         THEN \'vencida\' ELSE i.reserva END AS reserva
             FROM pedidos p
             INNER JOIN unidades u ON u.id = p.unidade_id
             LEFT JOIN itens_pedido i ON i.pedido_id = p.id
             LEFT JOIN produtos pr ON pr.id = i.produto_id
             LEFT JOIN funcionarios fp ON fp.id = p.funcionario_pagamento_id
             LEFT JOIN funcionarios ff ON ff.id = p.funcionario_finalizacao_id
             WHERE u.codigo = :unidade AND (:filtro_vazio = \'\' OR p.situacao = :situacao)
             ORDER BY p.criado_em DESC, p.id DESC'
        );
        $consulta->execute(['unidade' => $unidade, 'filtro_vazio' => $situacao, 'situacao' => $situacao]);
        $pedidos = [];
        foreach ($consulta->fetchAll() as $linha) {
            $id = (int) $linha['id'];
            if (!isset($pedidos[$id])) {
                $pedidos[$id] = [
                    'id' => $id, 'loja' => $linha['loja'], 'cliente' => $linha['cliente'],
                    'situacao' => $linha['situacao'], 'pago' => $linha['pagamento'] === 'pago',
                    'expira' => $linha['expira'], 'pagamentoEm' => $linha['pagamento_em'],
                    'retiradaEm' => $linha['finalizado_em'],
                    'funcionarioPagamento' => $linha['funcionario_pagamento'],
                    'funcionarioRetirada' => $linha['funcionario_finalizacao'],
                    'origem' => 'banco', 'itens' => [],
                ];
            }
            if ($linha['produto'] !== null) {
                $pedidos[$id]['itens'][] = [
                    'produto' => $linha['produto'], 'nome' => $linha['produto_nome'],
                    'quantidade' => (int) $linha['quantidade'],
                    'preco' => (int) round((float) $linha['preco'] * 100),
                    'reserva' => $linha['reserva'],
                ];
            }
        }
        respostaJson(['pedidos' => array_values($pedidos)]);
    } catch (Throwable $erro) {
        error_log($erro->getMessage());
        respostaJson(['erro' => 'Não foi possível consultar os pedidos.'], 503);
    }
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respostaJson(['erro' => 'Método não permitido.'], 405);
}
$entrada = json_decode(file_get_contents('php://input'), true);
if (is_array($entrada) && in_array($entrada['acao'] ?? '', ['pagar', 'retirada'], true)) {
    executarAcaoPedido($entrada);
}
$unidade = $entrada['unidade'] ?? '';
$nome = trim((string) ($entrada['cliente']['nome'] ?? ''));
$telefone = preg_replace('/\D+/', '', (string) ($entrada['cliente']['telefone'] ?? ''));
$itens = $entrada['itens'] ?? null;
if (!in_array($unidade, ['a', 'b'], true) || $nome === '' || strlen($nome) > 480
    || !preg_match('/^\d{10,11}$/', $telefone) || !is_array($itens) || count($itens) < 1 || count($itens) > 20) {
    respostaJson(['erro' => 'Confira a unidade, os dados de contato e os itens do pedido.'], 400);
}

try {
    $pdo = banco();
    $pdo->beginTransaction();
    $localizar = $pdo->prepare('SELECT id FROM unidades WHERE codigo = :codigo');
    $localizar->execute(['codigo' => $unidade]);
    $unidadeId = $localizar->fetchColumn();
    if (!$unidadeId) throw new DomainException('Unidade não encontrada.');

    $itensValidados = [];
    $codigosVistos = [];
    foreach ($itens as $item) {
        $codigo = (string) ($item['codigo'] ?? '');
        $quantidade = filter_var($item['quantidade'] ?? null, FILTER_VALIDATE_INT);
        if (!preg_match('/^[A-Z0-9_-]{2,30}$/', $codigo) || isset($codigosVistos[$codigo])
            || $quantidade === false || $quantidade < 1 || $quantidade > 20) {
            throw new DomainException('Quantidade ou código de produto inválido.');
        }
        $codigosVistos[$codigo] = true;
        $consulta = $pdo->prepare(
            'SELECT p.id, p.preco, e.quantidade_fisica
             FROM produtos p
             INNER JOIN estoque e ON e.produto_id = p.id
             INNER JOIN unidades u ON u.id = e.unidade_id
             WHERE p.codigo = :codigo AND u.codigo = :unidade AND p.ativo = 1
             FOR UPDATE'
        );
        $consulta->execute(['codigo' => $codigo, 'unidade' => $unidade]);
        $produto = $consulta->fetch();
        if (!$produto) throw new DomainException('Produto indisponível nesta unidade.');

        $reservadas = $pdo->prepare(
            "SELECT COALESCE(SUM(i.quantidade), 0)
             FROM itens_pedido i INNER JOIN pedidos p ON p.id = i.pedido_id
             WHERE i.produto_id = :produto AND p.unidade_id = :unidade_id
               AND i.reserva = 'ativa'
               AND (p.situacao = 'retirada'
                    OR (p.pagamento = 'pendente' AND p.situacao IN ('carrinho','atendimento')
                        AND p.reserva_expira_em > NOW()))"
        );
        $reservadas->execute(['produto' => $produto['id'], 'unidade_id' => (int) $unidadeId]);
        $disponivel = (int) $produto['quantidade_fisica'] - (int) $reservadas->fetchColumn();
        if ($quantidade > $disponivel) throw new DomainException("Estoque insuficiente para {$codigo}.");
        $itensValidados[] = ['id' => (int) $produto['id'], 'quantidade' => $quantidade, 'preco' => $produto['preco']];
    }

    $criar = $pdo->prepare(
        "INSERT INTO pedidos (unidade_id, cliente_nome, cliente_telefone, situacao, pagamento, reserva_expira_em)
         VALUES (:unidade, :nome, :telefone, 'atendimento', 'pendente', DATE_ADD(NOW(), INTERVAL 12 HOUR))"
    );
    $criar->execute(['unidade' => $unidadeId, 'nome' => $nome, 'telefone' => $telefone]);
    $pedidoId = (int) $pdo->lastInsertId();
    $adicionar = $pdo->prepare(
        "INSERT INTO itens_pedido (pedido_id, produto_id, quantidade, preco_unitario, reserva)
         VALUES (:pedido, :produto, :quantidade, :preco, 'ativa')"
    );
    foreach ($itensValidados as $item) {
        $adicionar->execute(['pedido' => $pedidoId, 'produto' => $item['id'], 'quantidade' => $item['quantidade'], 'preco' => $item['preco']]);
    }
    $pdo->commit();
    respostaJson(['pedido' => $pedidoId, 'reserva_horas' => 12], 201);
} catch (DomainException $erro) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    respostaJson(['erro' => $erro->getMessage()], 409);
} catch (Throwable $erro) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    error_log($erro->getMessage());
    respostaJson(['erro' => 'Não foi possível salvar o pedido no banco de dados.'], 503);
}
