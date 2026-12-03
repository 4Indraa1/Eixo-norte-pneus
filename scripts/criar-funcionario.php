<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require __DIR__ . '/../dist/api/conexao.php';

function perguntar(string $rotulo): string
{
    fwrite(STDOUT, $rotulo);
    $valor = fgets(STDIN);
    return trim($valor === false ? '' : $valor);
}

$codigoUnidade = perguntar('Código da unidade (a ou b): ');
$nome = perguntar('Nome do funcionário: ');
$identificacao = perguntar('Usuário de acesso: ');
$senha = perguntar('Senha nova (mínimo 12 caracteres): ');
$confirmacao = perguntar('Confirme a senha: ');
if (!in_array($codigoUnidade, ['a', 'b'], true) || $nome === '' || $identificacao === ''
    || strlen($senha) < 12 || $senha !== $confirmacao) {
    fwrite(STDERR, "Dados inválidos. Confira a unidade, os campos e a senha.\n");
    exit(1);
}

try {
    $pdo = banco();
    $unidade = $pdo->prepare('SELECT id FROM unidades WHERE codigo = :codigo');
    $unidade->execute(['codigo' => $codigoUnidade]);
    $unidadeId = $unidade->fetchColumn();
    if (!$unidadeId) throw new RuntimeException('Importe primeiro o esquema e os dados das unidades.');

    $inserir = $pdo->prepare(
        'INSERT INTO funcionarios (unidade_id, nome, identificacao, senha_hash)
         VALUES (:unidade, :nome, :identificacao, :senha)'
    );
    $inserir->execute([
        'unidade' => $unidadeId, 'nome' => $nome, 'identificacao' => $identificacao,
        'senha' => password_hash($senha, PASSWORD_DEFAULT),
    ]);
    fwrite(STDOUT, "Funcionário criado para a unidade {$codigoUnidade}.\n");
} catch (Throwable $erro) {
    fwrite(STDERR, 'Não foi possível criar o funcionário: ' . $erro->getMessage() . "\n");
    exit(1);
}
