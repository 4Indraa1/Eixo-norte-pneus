import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRAZO_RESERVA, carrinhoDaLoja, estoqueDoProduto, expirar, finalizarRetirada,
  iniciarAtendimento, mensagemDoCliente, novoEstado, registrarPagamento, reservar,
} from '../dist/js/dominio.mjs';

test('vencimento libera o saldo e mantém a seleção até a nova reserva explícita', () => {
  const estado = novoEstado();
  estado.loja = 'b';
  const pneu = 'PN-003';
  reservar(estado, pneu, 'adicionar');
  const pedido = carrinhoDaLoja(estado);
  assert.equal(estoqueDoProduto(estado, 'b', pneu).disponivel, 8);
  estado.relogio += PRAZO_RESERVA;
  expirar(estado);
  assert.equal(pedido.itens[0].reserva, 'vencida');
  assert.equal(estoqueDoProduto(estado, 'b', pneu).disponivel, 9);
  mensagemDoCliente(estado, pedido);
  reservar(estado, pneu, 'adicionar');
  assert.equal(pedido.itens[0].quantidade, 1);
  assert.equal(pedido.itens[0].reserva, 'vencida');
  reservar(estado, pneu, 'renovar');
  assert.equal(pedido.itens[0].reserva, 'ativa');
  assert.equal(estoqueDoProduto(estado, 'b', pneu).disponivel, 8);
});

test('nova reserva exige estoque para toda a quantidade na unidade do pedido', () => {
  const estado = novoEstado();
  estado.loja = 'b';
  const pneu = 'PN-003';
  reservar(estado, pneu, 'adicionar');
  reservar(estado, pneu, 'adicionar');
  estado.relogio += PRAZO_RESERVA;
  expirar(estado);
  estado.estoque.b[pneu].fisico = 1;
  assert.match(reservar(estado, pneu, 'renovar'), /quantidade completa/);
  assert.equal(carrinhoDaLoja(estado).itens[0].reserva, 'vencida');
  estado.loja = 'a';
  assert.equal(carrinhoDaLoja(estado), undefined);
  assert.equal(estoqueDoProduto(estado, 'a', pneu).fisico, 0);
});

test('pagamento bloqueia expiração e retirada dá baixa física uma única vez', () => {
  const estado = novoEstado();
  estado.loja = 'b';
  const pneu = 'PN-003';
  reservar(estado, pneu, 'adicionar');
  const pedido = iniciarAtendimento(estado, 'Cliente de teste');
  assert.match(registrarPagamento(estado, pedido), /indisponível/);
  estado.funcionario = true;
  assert.match(finalizarRetirada(estado, pedido, '000.000.000-00'), /exige pagamento/);
  registrarPagamento(estado, pedido);
  estado.relogio += PRAZO_RESERVA * 2;
  expirar(estado);
  assert.equal(pedido.situacao, 'retirada');
  assert.equal(pedido.expira, null);
  assert.equal(pedido.itens[0].reserva, 'ativa');
  assert.match(finalizarRetirada(estado, pedido, '000'), /11 dígitos/);
  const antes = estoqueDoProduto(estado, 'b', pneu);
  finalizarRetirada(estado, pedido, '000.000.000-00');
  assert.equal(pedido.situacao, 'finalizado');
  assert.equal(estoqueDoProduto(estado, 'b', pneu).fisico, antes.fisico - 1);
  assert.equal(estoqueDoProduto(estado, 'b', pneu).disponivel, antes.disponivel);
  finalizarRetirada(estado, pedido, '000.000.000-00');
  assert.equal(estoqueDoProduto(estado, 'b', pneu).fisico, antes.fisico - 1);
});
