<?php
declare(strict_types=1);

function iniciarSessao(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_set_cookie_params([
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    ]);
    session_start();
}

function exigirFuncionario(): array
{
    iniciarSessao();
    if (empty($_SESSION['funcionario_id']) || empty($_SESSION['unidade_codigo'])) {
        respostaJson(['erro' => 'Acesso de funcionário necessário.'], 401);
    }
    return $_SESSION;
}

function banco(): PDO
{
    $host = getenv('PNEUS_DB_HOST') ?: '127.0.0.1';
    $nome = getenv('PNEUS_DB_NAME') ?: 'eixo_norte_pneus';
    $usuario = getenv('PNEUS_DB_USER') ?: 'root';
    $senha = getenv('PNEUS_DB_PASSWORD') ?: '';
    $dsn = "mysql:host={$host};dbname={$nome};charset=utf8mb4";
    return new PDO($dsn, $usuario, $senha, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
}

function respostaJson(array $dados, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
