# Eixo Norte Pneus

Protótipo navegável de uma loja de pneus com catálogo, reserva de produtos e retirada em unidades fictícias. O site apresenta a experiência de uma loja profissional, com interface responsiva, identidade visual em preto carbono e vermelho, e conteúdo demonstrativo.

## Executar localmente

Requer Node.js 22 ou superior.

```sh
node scripts/serve.mjs
```

Abra [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Para rodar os testes das regras de negócio, execute `node --test`.

## Experiência da loja

- **Início:** cabeçalho escuro com navegação para catálogo, carrinho e área interna. O hero de largura total alterna três destaques com setas e chamadas para ação. Entre o hero e as unidades, uma faixa branca apresenta Michelin, Bridgestone, Firestone, Goodyear, Continental e Toyo em movimento contínuo, com divisores diagonais vermelhos. O movimento é reduzido quando o sistema operacional solicita redução de animações.
- **Unidades:** duas opções selecionáveis mostram endereço, telefone e instruções de retirada. Ao passar o mouse, focar ou tocar numa opção, a imagem de fundo muda para a fachada correspondente, com sobreposição escura para manter a leitura. Selecionar a unidade atualiza o catálogo e a disponibilidade.
- **Catálogo:** cartões de produto agrupam foto, aplicação, medida, descrição, ficha técnica, preço, saldo e ação para adicionar ao carrinho. As fotos ilustram as linhas Avenida, Travessa e Estradão, com carros inteiros e rodas em destaque. Um fundo fotográfico de carros aparece atrás dos cartões com baixa opacidade. Os filtros de contraste mantêm os textos e ações legíveis.
- **Carrinho:** o cabeçalho mostra um indicador vermelho com a quantidade de itens pendentes. A página do carrinho exibe foto, produto, medida, status da reserva, controles de quantidade, subtotal por item, prazo e resumo total. O estado vazio oferece acesso direto ao catálogo.
- **Contato e atendimento:** dados de contato vêm preenchidos para demonstração. O atendimento e a mensagem de WhatsApp são simulados.
- **Área interna:** demonstração de acesso de funcionário, consulta e situação de pedidos, registro de pagamento, confirmação de retirada e administração de produtos e estoque.
- **Rodapé:** faixa compacta com nome da loja, horário de atendimento e informação expansível sobre oportunidades de trabalho.

## Regras de negócio

O cliente seleciona uma unidade, consulta o saldo, reserva pneus e acompanha o prazo. Reservas podem expirar sem remover os itens do carrinho. Quando há estoque, o cliente pode renovar a reserva. O funcionário registra o pagamento antes de confirmar a retirada, que dá baixa física no estoque uma única vez. Os dados da demonstração ficam na sessão do navegador.

## Organização do projeto

- `dist/index.html` é a entrada da loja.
- `dist/css/site.css` contém estilos compartilhados e responsivos.
- `dist/css/demo.css` contém os estilos da loja, do catálogo e do carrinho.
- `dist/js/demo.mjs` controla a interface, rotas e interações.
- `dist/js/hero.mjs` controla a apresentação rotativa do hero.
- `dist/js/dominio.mjs` contém as regras de reserva, pagamento, retirada e estoque.
- `dist/api/conexao.php` abre uma conexão PDO com MySQL/MariaDB usando variáveis de ambiente. No XAMPP local, os padrões são banco `eixo_norte_pneus`, usuário `root` e senha vazia.
- `dist/api/catalogo.php` fornece o catálogo e o saldo físico da unidade selecionada. O catálogo do navegador consulta esse endpoint e mantém os dados de demonstração caso o PHP ou o banco ainda não estejam disponíveis.
- `dist/api/pedidos.php` consulta pedidos da unidade e valida contato e disponibilidade antes de gravar pedido, itens e reserva numa transação. Pagamento e retirada são operações internas autenticadas; a retirada baixa o estoque na mesma transação.
- `dist/api/sessao.php` autentica funcionários por senha armazenada com hash e cria uma sessão PHP. As consultas e alterações de pedidos, produtos e estoque exigem sessão da unidade correspondente.
- `dist/api/estoque.php` ajusta saldos respeitando as reservas ativas, cria e edita produtos e guarda fotos enviadas em `dist/assets/produtos/`.
- `scripts/criar-funcionario.php` cria um usuário local de funcionário com senha protegida por hash.
- `dist/assets/` contém fotografias, marca e logotipos utilizados pela interface.
- `docs/modelo-mysql.sql` cria as tabelas relacionais e carrega os dados fictícios iniciais de unidades, produtos e estoque. `docs/ambiente-xampp.md` ensina a publicar no Apache, importar o banco e criar o primeiro funcionário. `docs/` também reúne o roteiro de apresentação.
- `scripts/` contém o servidor local.
- `test/` contém testes das regras de negócio.

Endereços, telefones, catálogo e registros iniciais são fictícios. O fluxo de WhatsApp, os dados da sessão e a área interna são demonstrações locais.

### Banco de dados

A API PHP precisa ser executada pelo Apache com PHP, como no XAMPP. O servidor Node de desenvolvimento serve a interface estática e informa quando um endpoint PHP é solicitado, sem expor o código-fonte PHP. A integração lê produtos e estoque no catálogo e grava o pedido e a reserva quando o cliente continua para contato. A listagem e a visualização de pedidos do painel interno consultam o MySQL. O registro de pagamento e a confirmação da retirada atualizam o MySQL em transações; a retirada também dá baixa no estoque físico. No modo MySQL, o acesso interno usa sessão PHP e senha protegida por hash. Ajustes de estoque e cadastro/edição de produtos também persistem no banco. As fotos enviadas são gravadas em `assets/produtos/`. O acesso continua simulado apenas no servidor Node de demonstração.

Para configurar e testar com Apache/PHP/MariaDB no Windows, siga [`docs/ambiente-xampp.md`](docs/ambiente-xampp.md).
