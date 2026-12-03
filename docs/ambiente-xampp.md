# Ambiente local com XAMPP

Este projeto usa a interface estática servida pelo Apache, endpoints PHP e MariaDB (compatível com MySQL). O XAMPP fornece Apache, PHP, MariaDB e phpMyAdmin no mesmo ambiente. Baixe o instalador Windows no [site oficial do Apache Friends](https://www.apachefriends.org/download.html). A página de downloads informa as versões incluídas; o pacote XAMPP atual usa MariaDB no lugar do produto MySQL, mas a aplicação conversa com ambos pelo PDO MySQL. Consulte também o [FAQ oficial do XAMPP para Windows](https://www.apachefriends.org/faq_windows.html).

## 1. Instalar e iniciar os serviços

1. Instale o XAMPP, por exemplo em `C:\xampp`.
2. Abra o **XAMPP Control Panel**.
3. Clique em **Start** para **Apache** e **MySQL** (o serviço chamado MySQL no painel é MariaDB nas versões atuais do XAMPP).
4. Abra `http://localhost/` e confirme que o painel local aparece. Abra também `http://localhost/phpmyadmin/`.

Se Apache não iniciar, outra aplicação pode estar ocupando a porta 80. O FAQ oficial do XAMPP lista causas e caminhos para diagnosticar conflitos de portas. Não é necessário expor essas portas à internet para testar o site neste computador.

## 2. Publicar os arquivos da loja no Apache

Copie **o conteúdo** da pasta `projeto-pneus/dist` para uma nova pasta `C:\xampp\htdocs\eixo-norte`. O resultado deve incluir:

```text
C:\xampp\htdocs\eixo-norte\index.html
C:\xampp\htdocs\eixo-norte\api\catalogo.php
C:\xampp\htdocs\eixo-norte\api\pedidos.php
C:\xampp\htdocs\eixo-norte\api\sessao.php
C:\xampp\htdocs\eixo-norte\api\estoque.php
C:\xampp\htdocs\eixo-norte\assets\
C:\xampp\htdocs\eixo-norte\js\
```

No PowerShell, execute na pasta raiz do repositório (ajuste o caminho se salvou o projeto em outro local):

```powershell
New-Item -ItemType Directory -Force C:\xampp\htdocs\eixo-norte
Copy-Item -Path .\dist\* -Destination C:\xampp\htdocs\eixo-norte -Recurse -Force
```

Abra `http://localhost/eixo-norte/`. Use este endereço para o modo XAMPP; `http://127.0.0.1:4173/` é apenas o servidor Node estático e não executa PHP.

## 3. Criar e preencher o banco

1. Em `http://localhost/phpmyadmin/`, abra a aba **Importar**.
2. Selecione `projeto-pneus/docs/modelo-mysql.sql` e clique em **Importar** / **Executar**.
3. Confirme que o banco `eixo_norte_pneus` apareceu com as tabelas `unidades`, `produtos`, `estoque`, `funcionarios`, `pedidos` e `itens_pedido`.

O arquivo cria o banco e carrega as unidades, produtos e saldos demonstrativos. Ele foi feito para a primeira importação em um banco local limpo; não o reimporte sobre tabelas já utilizadas esperando que ele migre a estrutura.

## 4. Criar um usuário de funcionário

A senha não vem gravada no projeto. Crie uma credencial para teste no PowerShell, na pasta raiz do repositório:

```powershell
C:\xampp\php\php.exe .\scripts\criar-funcionario.php
```

Informe `a` para Matriz do Mercado ou `b` para Filial Pátio Norte, depois nome, usuário e uma senha com pelo menos 12 caracteres. O script grava somente o hash da senha na tabela `funcionarios`. O prompt padrão do terminal exibe os caracteres digitados; faça esse passo localmente e não compartilhe a senha.

O endpoint padrão conecta em `127.0.0.1`, banco `eixo_norte_pneus`, usuário `root` e senha vazia — configuração local comum do XAMPP. Se alterou essas credenciais, defina `PNEUS_DB_HOST`, `PNEUS_DB_NAME`, `PNEUS_DB_USER` e `PNEUS_DB_PASSWORD` no ambiente usado pelo Apache e pelo PHP CLI.

## 5. Conferir a integração

- Navegue no catálogo; preço, produtos e saldo vêm do banco.
- Faça um pedido de demonstração pela loja. O pedido, os itens e a reserva são gravados juntos.
- Entre em **Acesso do funcionário** com a credencial criada. O acesso interno fica limitado à unidade associada ao funcionário.
- Registre o pagamento e confirme a retirada. A retirada fecha a reserva e baixa o estoque físico.
- Em **Produtos e estoque**, ajuste o saldo ou cadastre um produto. O ajuste não pode deixar o saldo físico abaixo das reservas ativas. A foto do produto é armazenada em `assets/produtos/`.

No XAMPP, a loja deve ser aberta pelo Apache (`localhost/eixo-norte`), porque a sessão e os endpoints PHP dependem dele. Após editar arquivos dentro de `dist`, copie as alterações novamente para `htdocs/eixo-norte`.

## Solução rápida de problemas

- **A página abre mas os dados não carregam:** confirme que Apache e MySQL estão iniciados e que a página foi aberta em `localhost/eixo-norte`, não na porta 4173.
- **Erro de conexão no catálogo:** confira se importou o SQL e se o nome do banco é `eixo_norte_pneus`.
- **Login não aceito:** crie um funcionário com o script e confirme se selecionou a unidade certa.
- **Upload recusado:** use JPG, PNG ou WebP de até 1 MB. O PHP precisa poder gravar em `htdocs/eixo-norte/assets/produtos`.
- **Ver erro PHP:** consulte `C:\xampp\apache\logs\error.log`; a API devolve mensagens simples ao navegador e registra detalhes técnicos no log.
