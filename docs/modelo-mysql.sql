-- Eixo Norte Pneus: esquema inicial de desenvolvimento
-- Compatível com MySQL/MariaDB do XAMPP. Usa InnoDB e utf8mb4.
-- Importar pelo phpMyAdmin em um ambiente local vazio.
-- Este arquivo cria e popula as tabelas iniciais. Não apaga dados.

CREATE DATABASE IF NOT EXISTS eixo_norte_pneus
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE eixo_norte_pneus;

CREATE TABLE IF NOT EXISTS unidades (
  id TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  codigo CHAR(1) NOT NULL,
  nome VARCHAR(100) NOT NULL,
  bairro VARCHAR(100) NOT NULL,
  endereco VARCHAR(180) NOT NULL,
  telefone VARCHAR(24) NOT NULL,
  instrucao_retirada VARCHAR(240) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_unidades_codigo (codigo)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS produtos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  codigo VARCHAR(30) NOT NULL,
  nome VARCHAR(120) NOT NULL,
  marca VARCHAR(60) NOT NULL,
  modelo VARCHAR(80) NOT NULL,
  medida VARCHAR(40) NOT NULL,
  aplicacao VARCHAR(60) NOT NULL,
  indice_carga VARCHAR(12) NOT NULL,
  indice_velocidade VARCHAR(8) NOT NULL,
  descricao TEXT NOT NULL,
  preco DECIMAL(10,2) UNSIGNED NOT NULL,
  imagem VARCHAR(255) NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  UNIQUE KEY uq_produtos_codigo (codigo)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS estoque (
  unidade_id TINYINT UNSIGNED NOT NULL,
  produto_id INT UNSIGNED NOT NULL,
  quantidade_fisica INT UNSIGNED NOT NULL DEFAULT 0,
  localizacao VARCHAR(120) NULL,
  PRIMARY KEY (unidade_id, produto_id),
  CONSTRAINT fk_estoque_unidade FOREIGN KEY (unidade_id) REFERENCES unidades(id),
  CONSTRAINT fk_estoque_produto FOREIGN KEY (produto_id) REFERENCES produtos(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS funcionarios (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  unidade_id TINYINT UNSIGNED NOT NULL,
  identificacao VARCHAR(80) NOT NULL,
  nome VARCHAR(120) NOT NULL,
  senha_hash VARCHAR(255) NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  UNIQUE KEY uq_funcionarios_identificacao (identificacao),
  CONSTRAINT fk_funcionarios_unidade FOREIGN KEY (unidade_id) REFERENCES unidades(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pedidos (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  unidade_id TINYINT UNSIGNED NOT NULL,
  cliente_nome VARCHAR(120) NULL,
  cliente_telefone VARCHAR(24) NULL,
  situacao ENUM('carrinho','atendimento','retirada','finalizado') NOT NULL DEFAULT 'carrinho',
  pagamento ENUM('pendente','pago') NOT NULL DEFAULT 'pendente',
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  reserva_expira_em DATETIME NULL,
  pago_em DATETIME NULL,
  funcionario_pagamento_id INT UNSIGNED NULL,
  finalizado_em DATETIME NULL,
  funcionario_finalizacao_id INT UNSIGNED NULL,
  PRIMARY KEY (id),
  KEY ix_pedidos_unidade_situacao (unidade_id, situacao),
  CONSTRAINT fk_pedidos_unidade FOREIGN KEY (unidade_id) REFERENCES unidades(id),
  CONSTRAINT fk_pedidos_funcionario_pagamento FOREIGN KEY (funcionario_pagamento_id) REFERENCES funcionarios(id),
  CONSTRAINT fk_pedidos_funcionario_finalizacao FOREIGN KEY (funcionario_finalizacao_id) REFERENCES funcionarios(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS itens_pedido (
  pedido_id BIGINT UNSIGNED NOT NULL,
  produto_id INT UNSIGNED NOT NULL,
  quantidade SMALLINT UNSIGNED NOT NULL,
  preco_unitario DECIMAL(10,2) UNSIGNED NOT NULL,
  reserva ENUM('sem_reserva','ativa','vencida','encerrada') NOT NULL DEFAULT 'sem_reserva',
  PRIMARY KEY (pedido_id, produto_id),
  CONSTRAINT fk_itens_pedido_pedido FOREIGN KEY (pedido_id) REFERENCES pedidos(id),
  CONSTRAINT fk_itens_pedido_produto FOREIGN KEY (produto_id) REFERENCES produtos(id)
) ENGINE=InnoDB;

INSERT INTO unidades (codigo,nome,bairro,endereco,telefone,instrucao_retirada) VALUES
('a','Matriz do Mercado','Vila do Mercado','Rua dos Torneiros, 184','(00) 3458-2140','Retirada no balcão térreo, pela entrada da Rua dos Torneiros.'),
('b','Filial Pátio Norte','Distrito das Oficinas','Av. dos Fundidores, 620','(00) 3458-6275','Acesso pelo portão lateral do galpão 2, com espaço para utilitários.')
ON DUPLICATE KEY UPDATE codigo=VALUES(codigo);

INSERT INTO produtos (codigo,nome,marca,modelo,medida,aplicacao,indice_carga,indice_velocidade,descricao,preco,imagem) VALUES
('PN-001','Linha Avenida','Rodavento','Avenida Touring','205/55 R16','Carro','91','V','Modelo de passeio para o dia a dia, com 205 mm de largura e montagem em rodas de aro 16.',399.00,'assets/avenida-touring.webp'),
('PN-002','Linha Travessa','Rodavento','Travessa Compact','175/70 R14','Carro','84','T','Opção para compactos com rodas de aro 14. O perfil 70 indica uma lateral com altura equivalente a 70% da largura do pneu.',319.00,'assets/travessa-compact.webp'),
('PN-003','Linha Estradão','Rodavento','Estradão AT','215/65 R16','SUV','98','H','Modelo para SUVs com rodas de aro 16. A seção de 215 mm e o perfil 65 identificam sua medida entre os pneus de utilitários.',459.00,'assets/estradao-at.webp')
ON DUPLICATE KEY UPDATE codigo=VALUES(codigo);

INSERT INTO estoque (unidade_id,produto_id,quantidade_fisica,localizacao)
SELECT u.id,p.id,
  CASE CONCAT(u.codigo,':',p.codigo)
    WHEN 'a:PN-001' THEN 12 WHEN 'a:PN-002' THEN 6 WHEN 'a:PN-003' THEN 0
    WHEN 'b:PN-001' THEN 4 WHEN 'b:PN-002' THEN 0 WHEN 'b:PN-003' THEN 9
  END,
  CASE CONCAT(u.codigo,':',p.codigo)
    WHEN 'a:PN-001' THEN 'Mezanino A · módulo 04'
    WHEN 'a:PN-002' THEN 'Balcão 2 · estante B'
    WHEN 'a:PN-003' THEN 'Ala utilitários · C03'
    WHEN 'b:PN-001' THEN 'Galpão 2 · posição 14'
    WHEN 'b:PN-002' THEN 'Setor compacto · B02'
    WHEN 'b:PN-003' THEN 'Portão lateral · C06'
  END
FROM unidades u CROSS JOIN produtos p
WHERE 1 = 1
ON DUPLICATE KEY UPDATE produto_id=VALUES(produto_id);
