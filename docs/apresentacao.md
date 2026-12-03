# Apresentação da demonstração

## Visão geral

A Eixo Norte Pneus é uma demonstração navegável de uma loja de pneus. A experiência inclui escolha de unidade, consulta de produtos, reserva, contato e uma área de operação para acompanhar pedidos e estoque. Os dados e contatos de exemplo são fictícios. O protótipo pode rodar em modo de demonstração local ou conectado ao MySQL/MariaDB pelo XAMPP.

## Roteiro de navegação

1. Na página inicial, explore os três destaques do hero pelas setas ou aguarde a rotação automática. As chamadas abrem o catálogo ou levam até a escolha de unidades.
2. Veja a faixa de marcas parceiras entre o hero e as unidades. Passe o mouse, toque ou navegue pelo teclado entre as opções de unidade para visualizar cada loja.
3. Selecione uma unidade e abra o catálogo. Compare as linhas Avenida, Travessa e Estradão, suas medidas, descrições, fichas técnicas, preços e disponibilidade. Adicione um produto ao carrinho.
4. Observe o indicador de quantidade no item Carrinho do cabeçalho. No carrinho, altere quantidades, confira os subtotais e o total e veja o prazo de reserva.
5. A reserva fica ativa por 12 horas desde a última interação. Use **Simular 12 horas** para avançar a demonstração, e renove um item ainda disponível usando **Reservar novamente**.
6. Continue para contato com os dados de demonstração. A mensagem de atendimento é simulada.
7. Acesse a área interna para consultar pedidos, registrar pagamento e confirmar a retirada. O estoque físico da unidade é atualizado após a retirada.

## Interface e imagens

A identidade visual combina preto carbono, vermelho e fundos cinza. O layout se adapta a telas menores, preserva estados de foco visíveis e respeita a preferência do sistema por movimento reduzido.

O hero usa as fotografias `deposito.webp`, `promocoes.webp` e `duas-unidades.webp`. A seção de unidades usa `matriz-mercado.webp` e `filial-patio.webp`. O catálogo usa `avenida-touring.webp`, `travessa-compact.webp` e `estradao-at.webp` nas imagens dos cartões, além de `fundo-catalogo.webp` como textura de fundo. Os seis logotipos em `assets/marcas/` aparecem na faixa de parceiros.

## Capturas sugeridas

| Tela | Conteúdo |
| --- | --- |
| Início | Cabeçalho, destaque do hero, faixa de marcas e seção interativa das unidades |
| Unidade selecionada | Fotografia, endereço, telefone, instruções e ação para selecionar |
| Catálogo | Cartões com imagens, medidas, disponibilidade e ações |
| Carrinho | Indicador no cabeçalho, produtos, controles, prazo, subtotais e total |
| Pedidos | Situação do pedido e registro de pagamento |
| Estoque | Saldos por produto e unidade |

## Execução

Na pasta do projeto, inicie o servidor local com `node scripts/serve.mjs` e acesse [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Para executar os testes das regras de negócio, use `node --test`.

O esquema MySQL/MariaDB e os dados iniciais estão em `modelo-mysql.sql`. Os endpoints PHP consultam produtos, estoque e pedidos. Quando o cliente continua para contato, o pedido e seus itens são gravados juntos numa transação com reserva de 12 horas. A listagem interna lê pedidos do MySQL. O pagamento altera a situação do pedido, e a retirada confirma a operação e baixa o estoque na mesma transação. No servidor de demonstração Node, as operações continuam locais.

No modo MySQL, o acesso interno valida o usuário pela tabela de funcionários e usa uma sessão PHP. Crie a conta local pelo terminal com `php scripts/criar-funcionario.php` depois de importar o esquema. O modo Node continua oferecendo o acesso demonstrativo local.

Para usar a integração PHP e MySQL/MariaDB, siga o guia [`ambiente-xampp.md`](ambiente-xampp.md). Em modo XAMPP, catálogo, reservas, pedidos, autenticação de funcionários, pagamentos, retiradas, estoque e cadastro de produtos persistem no banco.
