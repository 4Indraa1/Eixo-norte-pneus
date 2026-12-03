export const PRAZO_RESERVA = 12 * 60 * 60 * 1000;

export const LOJAS = [
  { id: 'a', nome: 'Matriz do Mercado', local: 'Vila do Mercado', endereco: 'Rua dos Torneiros, 184', telefone: '(00) 3458-2140', acesso: 'Retirada no balcão térreo, pela entrada da Rua dos Torneiros.' },
  { id: 'b', nome: 'Filial Pátio Norte', local: 'Distrito das Oficinas', endereco: 'Av. dos Fundidores, 620', telefone: '(00) 3458-6275', acesso: 'Acesso pelo portão lateral do galpão 2, com espaço para utilitários.' },
];

const CATALOGO = [
  { id: 'PN-001', nome: 'Linha Avenida', marca: 'Rodavento', modelo: 'Avenida Touring', medida: '205/55 R16', aplicacao: 'Carro', carga: '91', velocidade: 'V', preco: 39900, descricao: 'Modelo de passeio para o dia a dia, com 205 mm de largura e montagem em rodas de aro 16.', foto: 0 },
  { id: 'PN-002', nome: 'Linha Travessa', marca: 'Rodavento', modelo: 'Travessa Compact', medida: '175/70 R14', aplicacao: 'Carro', carga: '84', velocidade: 'T', preco: 31900, descricao: 'Opção para compactos com rodas de aro 14. O perfil 70 indica uma lateral com altura equivalente a 70% da largura do pneu.', foto: 1 },
  { id: 'PN-003', nome: 'Linha Estradão', marca: 'Rodavento', modelo: 'Estradão AT', medida: '215/65 R16', aplicacao: 'SUV', carga: '98', velocidade: 'H', preco: 45900, descricao: 'Modelo para SUVs com rodas de aro 16. A seção de 215 mm e o perfil 65 identificam sua medida entre os pneus de utilitários.', foto: 2 },
];

export const SITUACOES = {
  atendimento: 'Em atendimento',
  retirada: 'Aguardando retirada',
  finalizado: 'Finalizado',
};

// Atualiza apenas descrições de fábrica em sessões anteriores, preservando os cadastros editados.
export function atualizarDescricoes(produtos) {
  const anteriores = {
    'PN-001': 'Pneu novo de passeio para uso diário.',
    'PN-002': 'Pneu novo para carros compactos.',
    'PN-003': 'Pneu novo para veículos utilitários.',
  };
  for (const produto of produtos) {

    const original = CATALOGO.find(item => item.id === produto.id && item.medida === produto.medida);
    if (!original) continue;
    const letra = { 'PN-001': 'A', 'PN-002': 'B', 'PN-003': 'C' }[produto.id];
    if (produto.nome === 'Pneu ' + letra) produto.nome = original.nome;
    if (produto.modelo === 'Modelo ' + letra) produto.modelo = original.modelo;
    if (produto.marca === 'Marca exemplo') produto.marca = original.marca;
    if (produto.descricao === anteriores[produto.id]) produto.descricao = original.descricao;
  }
}

export function novoEstado() {
  return {
    loja: null,
    funcionario: false,
    relogio: 0,
    proximoPedido: 4,
    produtos: CATALOGO.map(produto => ({ ...produto })),
    estoque: {
      a: { 'PN-001': { fisico: 12, local: 'Mezanino A · módulo 04' }, 'PN-002': { fisico: 6, local: 'Balcão 2 · estante B' }, 'PN-003': { fisico: 0, local: 'Ala utilitários · C03' } },
      b: { 'PN-001': { fisico: 4, local: 'Galpão 2 · posição 14' }, 'PN-002': { fisico: 0, local: 'Setor compacto · B02' }, 'PN-003': { fisico: 9, local: 'Portão lateral · C06' } },
    },
    pedidos: [
      { id: 1, cliente: 'Lia Valverde', loja: 'a', situacao: 'atendimento', pago: false, expira: Date.now() + PRAZO_RESERVA, itens: [{ produto: 'PN-001', quantidade: 2, preco: 39900, reserva: 'ativa' }] },
      { id: 2, cliente: 'Mauro Vilar', loja: 'a', situacao: 'retirada', pago: true, expira: null, itens: [{ produto: 'PN-001', quantidade: 2, preco: 39900, reserva: 'ativa' }] },
      { id: 3, cliente: 'Rosa Meireles', loja: 'a', situacao: 'finalizado', pago: true, expira: null, itens: [{ produto: 'PN-002', quantidade: 1, preco: 31900, reserva: 'encerrada' }] },
    ],
  };
}

export function agora(estado) {
  return Date.now() + estado.relogio;
}

export function expirar(estado, instante = agora(estado)) {
  let mudou = false;
  for (const pedido of estado.pedidos) {
    if (pedido.pago || pedido.expira === null || pedido.expira > instante) continue;
    for (const item of pedido.itens) {
      if (item.reserva === 'ativa') item.reserva = 'vencida';
    }
    pedido.expira = null;
    mudou = true;
  }
  return mudou;
}

export function estoqueDoProduto(estado, loja, produto) {
  const registro = estado.estoque[loja][produto] ?? { fisico: 0, local: '' };
  const reservado = estado.pedidos
    .filter(pedido => pedido.loja === loja)
    .flatMap(pedido => pedido.itens)
    .filter(item => item.produto === produto && item.reserva === 'ativa')
    .reduce((soma, item) => soma + item.quantidade, 0);
  return { ...registro, reservado, disponivel: registro.fisico - reservado };
}

export function carrinhoDaLoja(estado) {
  return estado.pedidos.find(pedido => pedido.loja === estado.loja && pedido.situacao === 'carrinho');
}

function criarCarrinho(estado) {
  const pedido = { id: estado.proximoPedido++, loja: estado.loja, situacao: 'carrinho', pago: false, expira: null, itens: [] };
  estado.pedidos.push(pedido);
  return pedido;
}

function renovar(estado, pedido) {
  if (!pedido.pago && pedido.itens.some(item => item.reserva === 'ativa')) {
    pedido.ultimaInteracaoEm = agora(estado);
    pedido.expira = pedido.ultimaInteracaoEm + PRAZO_RESERVA;
  }
}

export function reservar(estado, produtoId, acao) {
  expirar(estado);
  const produto = estado.produtos.find(item => item.id === produtoId);
  if (!estado.loja || !produto) return 'Escolha uma unidade e um produto.';
  const carrinho = carrinhoDaLoja(estado);
  const item = carrinho?.itens.find(item => item.produto === produtoId);
  const { disponivel } = estoqueDoProduto(estado, estado.loja, produtoId);

  if (acao === 'remover') {
    if (!item) return 'O item não está no carrinho.';
    item.quantidade -= 1;
    if (!item.quantidade) carrinho.itens.splice(carrinho.itens.indexOf(item), 1);
    renovar(estado, carrinho);
    if (!carrinho.itens.some(item => item.reserva === 'ativa')) carrinho.expira = null;
    return 'Quantidade atualizada.';
  }

  if (acao === 'renovar') {
    if (item?.reserva !== 'vencida' || disponivel < item.quantidade) return 'Sem estoque para reservar a quantidade completa.';
    item.reserva = 'ativa';
    renovar(estado, carrinho);
    return 'Reserva reativada.';
  }

  if (item?.reserva === 'vencida') return 'Use “Reservar novamente” no carrinho.';
  if (disponivel < 1) return 'Sem estoque nesta unidade.';
  const pedido = carrinho ?? criarCarrinho(estado);
  if (item) item.quantidade += 1;
  else pedido.itens.push({ produto: produtoId, quantidade: 1, preco: produto.preco, reserva: 'ativa' });
  renovar(estado, pedido);
  return 'Pneu reservado no carrinho.';
}

export function iniciarAtendimento(estado, nome) {
  expirar(estado);
  const pedido = carrinhoDaLoja(estado);
  if (!pedido?.itens.length) return null;
  pedido.cliente = nome.trim();
  pedido.origem = 'demonstracao';
  pedido.situacao = 'atendimento';
  renovar(estado, pedido);
  return pedido;
}

export function mensagemDoCliente(estado, pedido) {
  expirar(estado);
  renovar(estado, pedido);
}

export function voltarAoCarrinho(estado, pedido) {
  if (pedido.origem !== 'demonstracao' || pedido.situacao !== 'atendimento' || pedido.loja !== estado.loja || carrinhoDaLoja(estado)?.itens.length) return false;
  const vazio = carrinhoDaLoja(estado);
  if (vazio) estado.pedidos.splice(estado.pedidos.indexOf(vazio), 1);
  pedido.situacao = 'carrinho';
  return true;
}

export function registrarPagamento(estado, pedido) {
  expirar(estado);
  if (!estado.funcionario || pedido.loja !== estado.loja || pedido.situacao !== 'atendimento') return 'Ação indisponível.';
  if (!pedido.itens.length || pedido.itens.some(item => item.reserva !== 'ativa')) return 'Todos os itens precisam de uma reserva ativa para registrar o pagamento.';
  pedido.pago = true;
  pedido.expira = null;
  pedido.situacao = 'retirada';
  pedido.pagamentoEm = agora(estado);
  pedido.funcionarioPagamento = 'Caio Serrano';
  return 'Pagamento registrado. Pedido aguardando retirada.';
}

export function finalizarRetirada(estado, pedido, cpf) {
  if (!estado.funcionario || pedido.loja !== estado.loja || !pedido.pago || pedido.situacao !== 'retirada') return 'A retirada exige pagamento registrado.';
  if (!/^\d{11}$/.test(cpf.replace(/[.\s-]/g, ''))) return 'Informe 11 dígitos no campo CPF.';
  if (pedido.itens.some(item => item.reserva !== 'ativa' || estoqueDoProduto(estado, pedido.loja, item.produto).fisico < item.quantidade)) return 'O estoque precisa ser conferido antes da retirada.';
  for (const item of pedido.itens) {
    estado.estoque[pedido.loja][item.produto].fisico -= item.quantidade;
    item.reserva = 'encerrada';
  }
  pedido.situacao = 'finalizado';
  pedido.retiradaEm = agora(estado);
  pedido.funcionarioRetirada = 'Caio Serrano';
  return 'Retirada confirmada. Estoque físico atualizado.';
}
