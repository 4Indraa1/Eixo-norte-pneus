<?php
declare(strict_types=1);
require __DIR__ . '/conexao.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respostaJson(['erro' => 'Método não permitido.'], 405);
}
$entrada = json_decode(file_get_contents('php://input'), true);
$acao = $entrada['acao'] ?? '';
iniciarSessao();

if ($acao === 'sair') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $cookie = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $cookie['path'], $cookie['domain'], $cookie['secure'], $cookie['httponly']);
    }
    session_destroy();
    respostaJson(['mensagem' => 'Sessão encerrada.']);
}

$identificacao = trim((string) ($entrada['identificacao'] ?? ''));
$senha = (string) ($entrada['senha'] ?? '');
if ($acao !== 'entrar' || $identificacao === '' || $senha === '' || strlen($identificacao) > 80) {
    respostaJson(['erro' => 'Informe usuário e senha.'], 400);
}

try {
    $pdo = banco();
    $consulta = $pdo->prepare(
        'SELECT f.id, f.nome, f.senha_hash, f.unidade_id, u.codigo AS unidade
         FROM funcionarios f INNER JOIN unidades u ON u.id = f.unidade_id
         WHERE f.identificacao = :identificacao AND f.ativo = 1'
    );
    $consulta->execute(['identificacao' => $identificacao]);
    $funcionario = $consulta->fetch();
    if (!$funcionario || !password_verify($senha, $funcionario['senha_hash'])) {
        respostaJson(['erro' => 'Usuário ou senha inválidos.'], 401);
    }
    session_regenerate_id(true);
    $_SESSION['funcionario_id'] = (int) $funcionario['id'];
    $_SESSION['funcionario_nome'] = $funcionario['nome'];
    $_SESSION['unidade_id'] = (int) $funcionario['unidade_id'];
    $_SESSION['unidade_codigo'] = $funcionario['unidade'];
    respostaJson(['funcionario' => $funcionario['nome'], 'unidade' => $funcionario['unidade']]);
} catch (Throwable $erro) {
    error_log($erro->getMessage());
    respostaJson(['erro' => 'Não foi possível validar o acesso.'], 503);
}
