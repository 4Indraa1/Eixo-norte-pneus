<?php
declare(strict_types=1);
require __DIR__ . '/conexao.php';

$sessao = exigirFuncionario();
$entrada = $_SERVER['REQUEST_METHOD'] === 'POST' ? $_POST : [];
$acao = $entrada['acao'] ?? '';

function campo(string $nome, int $limite, bool $obrigatorio = true): string
{
    global $entrada;
    $valor = trim((string) ($entrada[$nome] ?? ''));
    if (($obrigatorio && $valor === '') || strlen($valor) > $limite) {
        respostaJson(['erro' => 'Confira os campos do produto e os limites de caracteres.'], 400);
    }
    return $valor;
}

function imagemProduto(?string $atual): ?string
{
    if (empty($_FILES['foto']) || $_FILES['foto']['error'] === UPLOAD_ERR_NO_FILE) return $atual;
    $arquivo = $_FILES['foto'];
    if ($arquivo['error'] !== UPLOAD_ERR_OK || $arquivo['size'] > 1024 * 1024) {
        respostaJson(['erro' => 'A foto deve ter até 1 MB.'], 400);
    }
    $tipo = (new finfo(FILEINFO_MIME_TYPE))->file($arquivo['tmp_name']);
    $extensoes = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!isset($extensoes[$tipo])) respostaJson(['erro' => 'Use uma foto JPG, PNG ou WebP.'], 400);
    $pasta = __DIR__ . '/../assets/produtos';
    if (!is_dir($pasta) && !mkdir($pasta, 0755, true) && !is_dir($pasta)) {
        respostaJson(['erro' => 'Não foi possível preparar a pasta de fotos.'], 503);
    }
    $nome = bin2hex(random_bytes(16)) . '.' . $extensoes[$tipo];
    if (!move_uploaded_file($arquivo['tmp_name'], $pasta . '/' . $nome)) {
        respostaJson(['erro' => 'Não foi possível salvar a foto enviada.'], 503);
    }
    return 'assets/produtos/' . $nome;
}

if ($acao === 'ajustar') {
    $codigo = campo('codigo', 30);
    $local = campo('local', 120);
    $fisico = filter_var($entrada['fisico'] ?? null, FILTER_VALIDATE_INT);
    if ($fisico === false || $fisico < 0 || $fisico > 999999) {
        respostaJson(['erro' => 'Informe uma quantidade física entre 0 e 999999.'], 400);
    }
    try {
        $pdo = banco();
        $pdo->beginTransaction();
        $consulta = $pdo->prepare(
            'SELECT p.id, e.unidade_id, e.quantidade_fisica,
                    COALESCE((SELECT SUM(i.quantidade) FROM itens_pedido i
                      INNER JOIN pedidos pd ON pd.id = i.pedido_id
                      WHERE i.produto_id = p.id AND pd.unidade_id = e.unidade_id
                        AND i.reserva = \'ativa\' AND (pd.situacao = \'retirada\'
                          OR (pd.pagamento = \'pendente\' AND pd.reserva_expira_em > NOW()))), 0) AS reservado
             FROM produtos p INNER JOIN estoque e ON e.produto_id = p.id
             INNER JOIN unidades u ON u.id = e.unidade_id
             WHERE p.codigo = :codigo AND u.codigo = :unidade FOR UPDATE'
        );
        $consulta->execute(['codigo' => $codigo, 'unidade' => $sessao['unidade_codigo']]);
        $registro = $consulta->fetch();
        if (!$registro) respostaJson(['erro' => 'Produto não encontrado nesta unidade.'], 404);
        if ($fisico < (int) $registro['reservado']) {
            respostaJson(['erro' => 'O saldo físico não pode ficar abaixo da quantidade reservada.'], 409);
        }
        $atualizar = $pdo->prepare('UPDATE estoque SET quantidade_fisica = :fisico, localizacao = :local WHERE unidade_id = :unidade AND produto_id = :produto');
        $atualizar->execute(['fisico' => $fisico, 'local' => $local, 'unidade' => $registro['unidade_id'], 'produto' => $registro['id']]);
        $pdo->commit();
        respostaJson(['mensagem' => 'Estoque atualizado.']);
    } catch (Throwable $erro) {
        if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
        error_log($erro->getMessage());
        respostaJson(['erro' => 'Não foi possível atualizar o estoque.'], 503);
    }
}

if ($acao !== 'produto' || $_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respostaJson(['erro' => 'Ação não permitida.'], 405);
}

$codigo = strtoupper(campo('codigo', 24));
if (!preg_match('/^[A-Z0-9][A-Z0-9_-]{1,23}$/', $codigo)) {
    respostaJson(['erro' => 'Código inválido. Use 2 a 24 letras, números, hífen ou sublinhado.'], 400);
}
$campos = [
    'nome' => campo('nome', 120), 'marca' => campo('marca', 60),
    'modelo' => campo('modelo', 80), 'medida' => campo('medida', 40),
    'aplicacao' => campo('aplicacao', 60), 'carga' => campo('carga', 12),
    'velocidade' => campo('velocidade', 8), 'descricao' => campo('descricao', 400),
];
$preco = filter_var($entrada['preco'] ?? null, FILTER_VALIDATE_FLOAT);
if ($preco === false || $preco <= 0 || $preco > 999999) respostaJson(['erro' => 'Informe um preço válido.'], 400);
$preco = number_format($preco, 2, '.', '');
$idOriginal = trim((string) ($entrada['id_original'] ?? ''));

try {
    $pdo = banco();
    $pdo->beginTransaction();
    $buscar = $pdo->prepare('SELECT id, imagem FROM produtos WHERE codigo = :codigo FOR UPDATE');
    $buscar->execute(['codigo' => $codigo]);
    $existente = $buscar->fetch();
    if ($existente && (!$idOriginal || $idOriginal !== $codigo)) {
        throw new DomainException('Esse código já está em uso.');
    }
    if ($idOriginal && (!$existente || $idOriginal !== $codigo)) {
        throw new DomainException('O produto não foi encontrado para edição.');
    }
    $imagem = imagemProduto($existente['imagem'] ?? null);
    if ($existente) {
        $sql = 'UPDATE produtos SET nome=:nome, marca=:marca, modelo=:modelo, medida=:medida,
                aplicacao=:aplicacao, indice_carga=:carga, indice_velocidade=:velocidade,
                descricao=:descricao, preco=:preco, imagem=:imagem WHERE id=:id';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($campos + ['preco' => $preco, 'imagem' => $imagem, 'id' => $existente['id']]);
    } else {
        $sql = 'INSERT INTO produtos (codigo,nome,marca,modelo,medida,aplicacao,indice_carga,indice_velocidade,descricao,preco,imagem)
                VALUES (:codigo,:nome,:marca,:modelo,:medida,:aplicacao,:carga,:velocidade,:descricao,:preco,:imagem)';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($campos + ['codigo' => $codigo, 'preco' => $preco, 'imagem' => $imagem]);
        $produtoId = (int) $pdo->lastInsertId();
        $estoque = $pdo->prepare('INSERT INTO estoque (unidade_id, produto_id, quantidade_fisica, localizacao) SELECT id, :produto, 0, \'A definir\' FROM unidades');
        $estoque->execute(['produto' => $produtoId]);
    }
    $pdo->commit();
    respostaJson(['mensagem' => 'Produto salvo.']);
} catch (DomainException $erro) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    respostaJson(['erro' => $erro->getMessage()], 409);
} catch (Throwable $erro) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    error_log($erro->getMessage());
    respostaJson(['erro' => 'Não foi possível salvar o produto.'], 503);
}
