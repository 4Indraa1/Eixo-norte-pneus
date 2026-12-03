import { iniciarCarrossel } from './hero.mjs';
import {
  LOJAS, PRAZO_RESERVA, SITUACOES, agora, carrinhoDaLoja, estoqueDoProduto, expirar,
  finalizarRetirada, iniciarAtendimento, mensagemDoCliente, novoEstado, registrarPagamento,
  reservar, voltarAoCarrinho, atualizarDescricoes,
} from './dominio.mjs';

const storageKey = 'projeto-pneus-demo-v1';
const painel = document.querySelector('#painel');
const aviso = document.querySelector('#aviso');
const bar = document.querySelector('#unidade-atual');
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const valor = centavos => moeda.format(centavos / 100);
const escapados = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const texto = value => String(value ?? '').replace(/[&<>"']/g, char => escapados[char]);
const numeroPedido = id => '#' + String(id).padStart(3, '0');
const total = pedido => (pedido?.itens ?? []).reduce((soma, item) => soma + item.preco * item.quantidade, 0);
const itemNome = id => estado.produtos.find(produto => produto.id === id)?.nome ?? id;
const lojaAtual = () => LOJAS.find(loja => loja.id === estado.loja);
const registro = id => {
  const saldo = estado.estoque?.[estado.loja]?.[id];
  if (Number.isInteger(saldo?.reservado)) {
    return { ...saldo, disponivel: saldo.fisico - saldo.reservado };
  }
  return estoqueDoProduto(estado, estado.loja, id);
};
const produtoDoCodigo = id => estado.produtos.find(produto => produto.id === id);
const pedidosBanco = new Map();
const pedidosTentados = new Set();
const pedidoDaRota = id => pedidosBanco.get(estado.loja)?.find(pedido => pedido.id === Number(id))
  ?? estado.pedidos.find(pedido => pedido.id === Number(id) && pedido.loja === estado.loja);
const rotaAtual = () => location.hash.slice(1).split('/');
const catalogoTentado = new Set();
const link = (href, label, classe = 'outline') => `<a class="button ${classe}" href="#${href}">${label}</a>`;
const botao = (acao, label, { id = '', classe = 'outline', desabilitado = false, acessivel = '' } = {}) =>
  `<button type="button" class="button ${classe}" data-action="${acao}" data-id="${texto(id)}"${acessivel ? ` aria-label="${texto(acessivel)}"` : ''}${desabilitado ? ' disabled' : ''}>${label}</button>`;

let estado;
let avisoDeNavegacao = '';
try {
  estado = JSON.parse(sessionStorage.getItem(storageKey)) ?? novoEstado();
  atualizarDescricoes(estado.produtos);
} catch {
  estado = novoEstado();
}

function guardar() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(estado));
    return true;
  } catch {
    return false;
  }
}

function ir(rota, mensagem = '') {
  aviso.textContent = mensagem;
  const destino = '#' + rota;
  if (location.hash === destino) render();
  else {
    avisoDeNavegacao = mensagem;
    location.hash = destino;
  }
}

function cabecalho(grupo, titulo, descricao, acoes = '') {
  return `<div class="demo-heading"><div><p class="eyebrow accent">${grupo}</p>
    <h1 id="titulo-tela" tabindex="-1">${titulo}</h1><p>${descricao}</p></div>
    ${acoes ? `<div class="actions">${acoes}</div>` : ''}</div>`;
}

function navegacaoInterna() {
  const emPedidos = ['pedidos', 'pedido'].includes(rotaAtual()[0]);
  return `<nav class="staff-nav" aria-label="Área interna"><a href="#pedidos"${emPedidos ? ' aria-current="page"' : ''}>Pedidos</a>
    <a href="#estoque"${emPedidos ? '' : ' aria-current="page"'}>Produtos e estoque</a>${botao('sair', 'Sair da área interna', { classe: 'text-button' })}</nav>`;
}

function tabela(titulo, colunas, linhas, vazio = 'Nenhum registro nesta lista.') {
  return `<div class="table-wrap" role="region" aria-label="${titulo}" tabindex="0"><table>
    <caption class="sr-only">${titulo}</caption>
    <thead><tr>${colunas.map(coluna => `<th scope="col">${coluna}</th>`).join('')}</tr></thead>
    <tbody>${linhas || `<tr><td colspan="${colunas.length}">${vazio}</td></tr>`}</tbody>
    </table></div>`;
}

let encerrarCarrossel;

function faixaMarcas() {
  const marcas = ['Michelin', 'Bridgestone', 'Firestone', 'Goodyear', 'Continental', 'Toyo'];
  const logos = marcas.map(marca => `<li><img src="assets/marcas/${marca.toLowerCase()}.png" alt="${marca}"></li>`).join('');
  return `<section class="brand-strip" aria-label="Marcas parceiras"><div class="brand-track">
    <ul>${logos}</ul><ul aria-hidden="true">${logos}</ul>
  </div></section>`;
}

function unidades() {
  const destaque = produtoDoCodigo('PN-002');
  return `<h1 tabindex="-1" class="sr-only" id="titulo-tela">Eixo Norte Pneus</h1>
    <section class="store-cover" aria-label="Destaques da loja" aria-roledescription="carrossel">
      <article class="hero-slide"><img src="assets/deposito.webp" alt="" fetchpriority="high">
        <div><h2>Pneus novos,<br>retirada na loja.</h2>
        <p>Consulte as medidas disponíveis, reserve seus pneus e retire na unidade escolhida.</p><button type="button" class="hero-cta" data-action="ver-catalogo">Explorar pneus <span aria-hidden="true">→</span></button></div></article>
      <article class="hero-slide" hidden><img src="assets/promocoes.webp" alt="Pneus expostos na bancada da oficina">
        <div><span class="hero-label">Promoções</span><h2>${texto(destaque.nome)}<br>por ${valor(destaque.preco)}.</h2>
        <p>${texto(destaque.medida)} para ${texto(destaque.aplicacao.toLowerCase())}. Consulte o saldo da sua unidade antes de reservar.</p><button type="button" class="hero-cta" data-action="ver-catalogo">Consultar disponibilidade <span aria-hidden="true">→</span></button></div></article>
      <article class="hero-slide slide-lojas" hidden><img src="assets/duas-unidades.webp" alt="Fachadas ilustrativas da Matriz do Mercado e da Filial Pátio Norte">
        <div><h2>Duas lojas em<br>Vale do Cedro.</h2><p>Matriz do Mercado e Filial Pátio Norte. Escolha onde retirar seus pneus.</p><button type="button" class="hero-cta" data-action="ver-unidades">Conhecer as unidades <span aria-hidden="true">↓</span></button></div></article>
      <button class="hero-arrow anterior" type="button" data-passo="-1" aria-label="Foto anterior">‹</button>
      <button class="hero-arrow seguinte" type="button" data-passo="1" aria-label="Próxima foto">›</button>
    </section>
    ${faixaMarcas()}
    <section class="locations" aria-labelledby="locations-title" data-local="${lojaAtual()?.id ?? LOJAS[0].id}">
      <div class="wrap locations-inner">
        <h2 id="locations-title" tabindex="-1">Nossas unidades</h2>
        <div class="locations-options" role="group" aria-label="Prévia das unidades">
          ${LOJAS.map(loja => `<button type="button" data-preview="${loja.id}" aria-pressed="${loja.id === (lojaAtual()?.id ?? LOJAS[0].id)}">${loja.nome}</button>`).join('')}
        </div>
        ${LOJAS.map(loja => `<article class="location-details" data-details="${loja.id}" ${loja.id !== (lojaAtual()?.id ?? LOJAS[0].id) ? 'hidden' : ''}>
          <h3>${loja.local}</h3><p>${loja.endereco} · ${loja.telefone}</p><p>${loja.acesso}</p>
          ${botao('selecionar', 'Selecionar esta unidade', { id: loja.id, classe: 'primary', acessivel: 'Selecionar ' + loja.nome })}
        </article>`).join('')}
      </div></section>`;
}

function fotoProduto(produto, decorativa = false) {
  const alt = decorativa ? '' : 'Pneu ilustrativo, ' + texto(produto.medida);
  if (!Number.isInteger(produto.foto)) return `<img src="${texto(produto.foto)}" alt="${alt}" loading="lazy">`;
  const atributos = decorativa ? 'aria-hidden="true"' : `role="img" aria-label="${alt}"`;
  return `<span class="tire-photo tire-${produto.foto}" ${atributos}></span>`;
}

const fotosCatalogo = ['avenida-touring', 'travessa-compact', 'estradao-at'];

function fotoCatalogo(produto) {
  const arquivo = fotosCatalogo[produto.foto];
  const src = Number.isInteger(produto.foto) && arquivo
    ? `assets/${arquivo}.webp`
    : produto.imagem;
  if (!src) return fotoProduto(produto);
  return `<img src="${texto(src)}" alt="Pneu da ${texto(produto.nome)} montado em um veículo" decoding="async">`;
}

async function carregarCatalogoBanco(unidade) {
  if (catalogoTentado.has(unidade)) return;
  catalogoTentado.add(unidade);
  try {
    const resposta = await fetch(`api/catalogo.php?unidade=${encodeURIComponent(unidade)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!resposta.ok) throw new Error('Catálogo indisponível');
    const dados = await resposta.json();
    if (dados.unidade !== unidade || !Array.isArray(dados.produtos)) throw new Error('Resposta inválida');
    estado.produtos = dados.produtos.map(produto => ({ ...produto }));
    estado.estoque[unidade] = Object.fromEntries(dados.produtos.map(produto => [
      produto.id, { fisico: produto.fisico, reservado: produto.reservado, local: produto.localizacao ?? '' },
    ]));
    guardar();
    if (['catalogo', 'estoque'].includes(rotaAtual()[0]) && estado.loja === unidade) render();
  } catch {
    if (['catalogo', 'estoque'].includes(rotaAtual()[0]) && estado.loja === unidade) {
      aviso.textContent = 'Banco de dados indisponível. Exibindo os dados de demonstração.';
    }
  }
}

async function criarPedidoBanco(unidade, nome, telefone, itens) {
  let resposta;
  try {
    resposta = await fetch('api/pedidos.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        unidade,
        cliente: { nome, telefone },
        itens: itens.map(item => ({ codigo: item.produto, quantidade: item.quantidade })),
      }),
    });
  } catch {
    return null;
  }
  if (resposta.status === 405 || resposta.status === 501) return null;
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível salvar o pedido.');
  pedidosTentados.delete(unidade);
  pedidosBanco.delete(unidade);
  return dados.pedido;
}

async function carregarPedidosBanco(unidade) {
  if (pedidosTentados.has(unidade)) return;
  pedidosTentados.add(unidade);
  try {
    const resposta = await fetch(`api/pedidos.php?unidade=${encodeURIComponent(unidade)}`, {
      headers: { Accept: 'application/json' },
    });
    if (resposta.status === 401 || resposta.status === 403) {
      pedidosTentados.delete(unidade);
      pedidosBanco.delete(unidade);
      estado.funcionario = false;
      ir('funcionario', 'Sua sessão expirou ou não corresponde à unidade. Entre novamente.');
      return;
    }
    if (resposta.status === 405 || resposta.status === 501) {
      if (['pedidos', 'pedido'].includes(rotaAtual()[0])) render();
      return;
    }
    const dados = await resposta.json();
    if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível consultar os pedidos.');
    if (!Array.isArray(dados.pedidos)) throw new Error('Resposta inválida do servidor.');
    pedidosBanco.set(unidade, dados.pedidos.map(pedido => ({
      ...pedido,
      id: Number(pedido.id),
      pago: Boolean(pedido.pago),
      expira: pedido.expira ? new Date(pedido.expira.replace(' ', 'T')).getTime() : null,
      pagamentoEm: pedido.pagamentoEm ? new Date(pedido.pagamentoEm.replace(' ', 'T')).getTime() : null,
      retiradaEm: pedido.retiradaEm ? new Date(pedido.retiradaEm.replace(' ', 'T')).getTime() : null,
    })));
    if (['pedidos', 'pedido'].includes(rotaAtual()[0]) && estado.loja === unidade) render();
  } catch {
    aviso.textContent = 'Banco indisponível. Exibindo os pedidos de demonstração.';
    if (['pedidos', 'pedido'].includes(rotaAtual()[0])) render();
  }
}

async function atualizarPedidoBanco(acao, pedido, cpf = '') {
  const resposta = await fetch('api/pedidos.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      acao, pedido: pedido.id, unidade: pedido.loja, cpf,
    }),
  });
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível atualizar o pedido.');
  pedidosBanco.delete(pedido.loja);
  pedidosTentados.delete(pedido.loja);
  catalogoTentado.delete(pedido.loja);
  await Promise.all([carregarPedidosBanco(pedido.loja), carregarCatalogoBanco(pedido.loja)]);
  return dados.mensagem;
}

async function salvarEstoqueBanco(codigo, fisico, local) {
  let resposta;
  try {
    const dados = new FormData();
    dados.set('acao', 'ajustar');
    dados.set('codigo', codigo);
    dados.set('fisico', String(fisico));
    dados.set('local', local);
    resposta = await fetch('api/estoque.php', { method: 'POST', body: dados, headers: { Accept: 'application/json' } });
  } catch { return null; }
  if (resposta.status === 405 || resposta.status === 501) return null;
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível atualizar o estoque.');
  catalogoTentado.delete(estado.loja);
  await carregarCatalogoBanco(estado.loja);
  return dados.mensagem;
}

async function salvarProdutoBanco(form, dados, codigo, idOriginal) {
  let resposta;
  try {
    dados.set('acao', 'produto');
    dados.set('codigo', codigo);
    dados.set('id_original', idOriginal);
    resposta = await fetch('api/estoque.php', { method: 'POST', body: dados, headers: { Accept: 'application/json' } });
  } catch { return null; }
  if (resposta.status === 405 || resposta.status === 501) return null;
  const retorno = await resposta.json();
  if (!resposta.ok) throw new Error(retorno.erro || 'Não foi possível salvar o produto.');
  catalogoTentado.delete(estado.loja);
  await carregarCatalogoBanco(estado.loja);
  return retorno.mensagem;
}

async function autenticarFuncionario(identificacao, senha) {
  let resposta;
  try {
    resposta = await fetch('api/sessao.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ acao: 'entrar', identificacao, senha }),
    });
  } catch {
    return null;
  }
  if (resposta.status === 405 || resposta.status === 501) return null;
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível entrar.');
  return dados;
}

function catalogo() {
  const carrinho = carrinhoDaLoja(estado);
  return '<h1 class="sr-only" id="titulo-tela" tabindex="-1">Catálogo</h1>' +
    `<div class="product-grid">${estado.produtos.map(produto => {
      const { disponivel } = registro(produto.id);
      const noCarrinho = carrinho?.itens.find(item => item.produto === produto.id);
      const vencido = noCarrinho?.reserva === 'vencida';
      return `<article class="product"><div class="product-image">${fotoCatalogo(produto)}</div><div class="product-body">
        <p class="product-name">${texto(produto.nome)} · ${texto(produto.aplicacao)}</p>
        <div class="product-title"><h2>${texto(produto.medida)}</h2></div>
        <p class="product-description">${texto(produto.descricao)}</p>
        <details class="specs"><summary>Ficha técnica</summary><dl>
        <dt>Marca e modelo</dt><dd>${texto(produto.marca)} · ${texto(produto.modelo)}</dd>
        <dt>Índice de carga</dt><dd>${texto(produto.carga)}</dd>
        <dt>Índice de velocidade</dt><dd>${texto(produto.velocidade)}</dd></dl></details>
        <div class="purchase"><strong class="price">${valor(produto.preco)}</strong>
        <span class="${disponivel > 0 ? 'available' : 'unavailable'}">${disponivel > 0 ? `${disponivel} disponíveis` : 'Sem estoque'}</span></div>
        ${vencido ? link('carrinho', 'Ver reserva no carrinho') : botao('adicionar', disponivel ? 'Adicionar ao carrinho' : 'Indisponível', {
          id: produto.id, classe: 'primary', desabilitado: disponivel < 1, acessivel: `Adicionar ${produto.nome} ao carrinho`,
        })}${noCarrinho && !vencido ? `<a class="cart-feedback" href="#carrinho">${noCarrinho.quantidade} no carrinho · Ver reserva</a>` : ''}</div></article>`;
    }).join('')}</div>`;
}

function resumo(pedido, acao = '', nota = '') {
  return `<aside class="panel summary"><h2>Resumo da seleção</h2>
    <p>Retirada na ${lojaAtual().nome}</p><p class="total"><span>Total dos itens</span><strong>${valor(total(pedido))}</strong></p>
    ${nota ? `<p>${nota}</p>` : ''}${acao}</aside>`;
}

function tempoRestante(pedido) {
  if (!pedido.expira) return 'Nenhuma reserva ativa';
  const min = Math.max(0, Math.ceil((pedido.expira - agora(estado)) / 60000));
  return `${Math.floor(min / 60)}h ${min % 60}min restantes`;
}

function carrinho() {
  const pedido = carrinhoDaLoja(estado);
  const topo = cabecalho('Reserva por unidade', 'Seu carrinho', `Retirada na ${lojaAtual().nome}.`, link('catalogo', 'Voltar ao catálogo'));
  if (!pedido?.itens.length) return `<section class="cart-page">${topo}<div class="cart-empty"><h2>Seu próximo jogo de pneus começa aqui.</h2><p>Consulte as medidas e a disponibilidade na ${texto(lojaAtual().nome)}.</p>${link('catalogo', 'Explorar pneus', 'primary')}</div></section>`;
  const vencidos = pedido.itens.some(item => item.reserva === 'vencida');
  const linhas = pedido.itens.map(item => {
    const nome = itemNome(item.produto);
    const ativa = item.reserva === 'ativa';
    const { disponivel } = registro(item.produto);
    const podeReservar = disponivel >= item.quantidade;
    const produto = produtoDoCodigo(item.produto);
    return `<li><div class="cart-item"><div class="cart-photo">${fotoCatalogo(produto)}</div><div><h3>${texto(nome)}</h3><p>${texto(produto.medida)} · ${valor(item.preco)} por unidade</p>
      <p class="${ativa ? 'available' : 'unavailable'}">${ativa ? 'Reservado' : (podeReservar ? 'Reserva vencida' : 'Sem estoque')}</p></div></div>
      <div class="qty">${botao('remover', '−', { id: item.produto, acessivel: `Diminuir quantidade de ${nome}` })}
      <span>${item.quantidade}</span>${botao('adicionar', '+', { id: item.produto, desabilitado: !ativa || !disponivel, acessivel: `Aumentar quantidade de ${nome}` })}</div>
      <div class="cart-subtotal"><span>Subtotal</span><strong>${valor(item.preco * item.quantidade)}</strong></div>
      ${ativa ? '' : `<div class="reserve-again">${botao('renovar', 'Reservar novamente', { id: item.produto, desabilitado: !podeReservar, acessivel: `Reservar novamente ${nome}` })}</div>`}</li>`;
  }).join('');
  return `<section class="cart-page">${topo}<div class="notice"><div><p><strong id="tempo-reserva">${tempoRestante(pedido)}</strong></p>
    <p>As reservas ativas duram 12 horas desde a última interação.</p></div>
    </div>
    <div class="split"><div class="panel"><ul class="cart-list">${linhas}</ul></div>
    ${resumo(pedido, link('identificacao', 'Continuar para contato', 'primary'), vencidos ? 'Confira a disponibilidade dos itens sem reserva ativa antes de pagar.' : '')}</div></section>`;
}

function identificacao() {
  const pedido = carrinhoDaLoja(estado);
  return cabecalho('Identificação e contato', 'Dados para atendimento', 'Informe seu nome e telefone para continuar.', link('carrinho', 'Voltar ao carrinho')) +
    `<div class="split"><form class="panel form" data-form="contato">
      <label>Nome<input name="nome" value="Daniel Paiva" required maxlength="80" autocomplete="off"></label>
      <label>Telefone<input name="telefone" type="tel" value="(00) 90000-0000" required maxlength="20" autocomplete="off"></label>
      <button class="button primary">Continuar para atendimento</button>
    </form>${resumo(pedido)}</div>`;
}

function contato(pedido) {
  return cabecalho('Contato da unidade', `Pedido ${numeroPedido(pedido.id)}`, `Retirada na ${lojaAtual().nome}.`) +
    `<div class="split"><div class="panel"><h2>Atendimento pelo WhatsApp</h2>
      <p>Os itens e preços estão vinculados ao pedido. Neste protótipo, o atendimento fica nesta sessão.</p>
      <p>${texto(SITUACOES[pedido.situacao] ?? 'Carrinho')} · ${pedido.pago ? 'Pagamento registrado' : tempoRestante(pedido)}</p>
      ${pedido.situacao === 'atendimento' ? `<div class="actions">
        ${botao('mensagem', 'Simular mensagem do cliente', { id: pedido.id, classe: 'primary' })}
        ${botao('reabrir', 'Voltar ao carrinho', { id: pedido.id })}
      </div>` : ''}</div>${resumo(pedido, link('funcionario', 'Abrir área interna'))}</div>`;
}

function funcionario() {
  return cabecalho('Área interna', 'Acesso do funcionário', 'Consulte os pedidos e o estoque da unidade.') +
    `<form class="panel form login-form" data-form="entrar">
      <label>Identificação<input name="identificacao" autocomplete="username" required maxlength="80"></label>
      <label>Senha<input name="senha" type="password" autocomplete="current-password" required></label>
      <button class="button primary">Entrar</button>
    </form>`;
}

function pedidos(filtro) {
  const fonte = pedidosBanco.get(estado.loja) ?? estado.pedidos;
  const lista = fonte.filter(pedido => pedido.loja === estado.loja && pedido.situacao in SITUACOES && (!filtro || pedido.situacao === filtro));
  const filtros = [['', 'Todos'], ...Object.entries(SITUACOES)];
  const linhas = lista.map(pedido => `<tr class="order-line"><td data-label="Pedido"><strong>${numeroPedido(pedido.id)}</strong></td><td data-label="Cliente">${texto(pedido.cliente)}</td>
    <td data-label="Pagamento">${pedido.pago ? 'Pago' : 'Pendente'}</td><td data-label="Situação">${SITUACOES[pedido.situacao]}</td>
    <td class="order-action">${link('pedido/' + pedido.id, 'Ver pedido')}</td></tr>`).join('');
  return navegacaoInterna() + cabecalho('Área interna', 'Pedidos da unidade', `Acompanhe os pagamentos e as retiradas na ${lojaAtual().nome}.`) +
    `<div class="filters order-filters" aria-label="Filtrar pedidos">${filtros.map(([id, nome]) =>
      `<a class="button ${filtro === id ? 'primary' : 'outline'}" href="#pedidos${id ? '/' + id : ''}" ${filtro === id ? 'aria-current="true"' : ''}>${nome}</a>`).join('')}</div>` +
    tabela('Pedidos da unidade', ['Pedido', 'Cliente', 'Pagamento', 'Situação', 'Ação'], linhas);
}

function detalhe(pedido) {
  const linhas = pedido.itens.map(item => `<tr class="order-line"><td data-label="Produto"><strong>${texto(itemNome(item.produto))}</strong></td>
    <td data-label="Quantidade">${item.quantidade}</td><td data-label="Preço unitário">${valor(item.preco)}</td>
    <td data-label="Reserva">${{ ativa: 'Ativa', vencida: 'Vencida', encerrada: 'Encerrada' }[item.reserva]}</td></tr>`).join('');
  let operacao = '';
  if (pedido.situacao === 'atendimento') {
    const itensAtivos = pedido.itens.every(item => item.reserva === 'ativa');
    operacao = `<div class="actions">${botao('pagar', 'Registrar pagamento como pago', { id: pedido.id, classe: 'primary', desabilitado: !itensAtivos })}
      ${botao('retirada-bloqueada', 'Confirmar retirada e finalizar', { desabilitado: true })}</div>
      <p>${itensAtivos ? 'A retirada será liberada após o registro do pagamento.' : 'Todos os itens precisam de reserva ativa antes do pagamento.'}</p>`;
  } else if (pedido.situacao === 'retirada') {
    operacao = `<form class="form" data-form="retirada" data-id="${pedido.id}">
      <label>CPF<input name="cpf" value="000.000.000-00" inputmode="numeric" required maxlength="14" autocomplete="off"></label>
      <button class="button primary">Confirmar retirada e finalizar</button></form>`;
  } else if (pedido.retiradaEm) {
    operacao = `<p>Retirada registrada em ${dataHora.format(pedido.retiradaEm)} por ${texto(pedido.funcionarioRetirada)}.</p>`;
  }
  return navegacaoInterna() + cabecalho('Área interna', `Pedido ${numeroPedido(pedido.id)}`, texto(pedido.cliente), link('pedidos', 'Voltar aos pedidos')) +
    `<div class="split"><div>
      ${tabela('Itens do pedido', ['Produto', 'Quantidade', 'Preço unitário', 'Reserva'], linhas)}
      <p class="order-total">Total do pedido · <strong>${valor(total(pedido))}</strong></p></div>
      <div class="panel"><h2>Pagamento e retirada</h2>
      <dl class="order-meta"><div><dt>Pagamento</dt><dd>${pedido.pago ? 'Pago' : 'Pendente'}</dd></div>
      <div><dt>Situação</dt><dd>${SITUACOES[pedido.situacao]}</dd></div></dl>
      ${pedido.situacao === 'retirada' ? '<p>Reserva sem expiração até a retirada.</p>' : ''}
      ${pedido.pagamentoEm ? `<p>Pagamento registrado em ${dataHora.format(pedido.pagamentoEm)} por ${texto(pedido.funcionarioPagamento)}.</p>` : ''}
      ${operacao}</div></div>`;
}

function estoque() {
  const linhas = estado.produtos.map(produto => {
    const { fisico, reservado, disponivel, local } = registro(produto.id);
    const busca = [produto.nome, produto.id, produto.medida, local].join(' ');
    return `<tr data-stock-row data-busca="${texto(busca)}"><td class="stock-product">
      <div class="stock-identity"><div class="stock-photo">${fotoProduto(produto, true)}</div>
      <div><strong>${texto(produto.nome)}</strong><small>${texto(produto.id)} · ${texto(produto.medida)}</small></div></div></td>
      <td data-label="Físico">${fisico}</td><td data-label="Reservado">${reservado}</td>
      <td data-label="Disponível" class="${disponivel ? 'available' : 'unavailable'}"><strong>${disponivel}</strong></td>
      <td data-label="Localização">${texto(local || 'A definir')}</td>
      <td class="row-actions">${link('ajuste/' + encodeURIComponent(produto.id), 'Ajustar estoque', 'text-button')}
      ${link('produto/' + encodeURIComponent(produto.id), 'Editar cadastro', 'text-button')}</td></tr>`;
  }).join('');
  return navegacaoInterna() + cabecalho(lojaAtual().nome, 'Produtos e estoque', 'Consulte os saldos e ajuste a quantidade física por produto.', link('produto', 'Cadastrar produto', 'primary')) +
    `<div class="inventory"><div class="stock-toolbar">
      <label class="stock-search"><span>Buscar produto</span><input type="search" id="busca-estoque" placeholder="Nome, código, medida ou localização" autocomplete="off"></label>
      <span id="stock-count" role="status">${estado.produtos.length} produtos</span></div>
      ${tabela('Estoque por produto', ['Produto', 'Físico', 'Reservado', 'Disponível', 'Localização', 'Ações'], linhas)}
      <p class="stock-empty" id="estoque-vazio" hidden>Nenhum produto corresponde à busca.</p></div>`;
}

function ajuste(produto) {
  const { fisico, reservado, local } = registro(produto.id);
  return navegacaoInterna() + cabecalho('Área interna', 'Ajustar estoque', `${texto(produto.nome)} · ${lojaAtual().nome}`, link('estoque', 'Voltar ao estoque')) +
    `<form class="panel form" data-form="ajuste" data-id="${texto(produto.id)}">
      <label>Quantidade física<input type="number" name="fisico" min="${reservado}" max="999999" step="1" value="${fisico}" required></label>
      <p>${reservado} pneus reservados nesta unidade.</p>
      <label>Localização no depósito<input name="local" value="${texto(local)}" maxlength="80" required></label>
      <button class="button primary">Salvar ajuste</button></form>`;
}

function cadastro(produto) {
  const campos = [
    ['nome', 'Nome'], ['marca', 'Marca'], ['modelo', 'Modelo'], ['medida', 'Medida'],
    ['aplicacao', 'Aplicação'], ['carga', 'Índice de carga'], ['velocidade', 'Índice de velocidade'],
  ];
  return navegacaoInterna() + cabecalho('Área interna', produto ? 'Editar produto' : 'Cadastrar produto', 'Cadastro de pneu novo. Quantidade e localização são informadas no estoque da unidade.', link('estoque', 'Voltar ao estoque')) +
    `<form class="panel form product-form" data-form="produto" data-id="${texto(produto?.id)}">
      <aside class="photo-field"><div class="product-image">${produto ? fotoProduto(produto) : '<span class="photo-placeholder">Selecione a foto do produto</span>'}</div>
      <label>Selecionar foto<input name="foto" type="file" accept="image/jpeg,image/png,image/webp" ${produto ? '' : 'required'} aria-describedby="foto-instrucao"></label>
      <p id="foto-instrucao">JPG, PNG ou WebP de até 1 MB.</p></aside><div class="product-fields">
      <div class="form-columns">
      <label>Código interno<input name="codigo" value="${texto(produto?.id)}" ${produto ? 'readonly' : ''} minlength="2" maxlength="24" required></label>
      ${campos.map(([id, nome]) => `<label>${nome}<input name="${id}" value="${texto(produto?.[id])}" maxlength="80" required></label>`).join('')}
      <label>Preço (R$)<input name="preco" type="number" min="0.01" step="0.01" max="999999" value="${produto ? produto.preco / 100 : ''}" required></label>
      </div>
      <label>Descrição<textarea name="descricao" rows="3" maxlength="400" required>${texto(produto?.descricao)}</textarea></label>
      <button class="button primary">Salvar produto</button></div></form>`;
}

const rotasInternas = new Set(['pedidos', 'pedido', 'estoque', 'produto', 'ajuste']);
const destinosDaUnidade = new Set(['pedidos', 'estoque', 'catalogo', 'carrinho']);

function render(focar = false) {
  expirar(estado);
  const [pagina, rawId] = rotaAtual();
  const loja = lojaAtual();
  if (rotasInternas.has(pagina) && !estado.funcionario) return ir('funcionario');
  if (pagina === 'funcionario' && estado.funcionario) return ir('pedidos');
  if (pagina && !loja && pagina !== 'unidades' && pagina !== 'funcionario') {
    const destino = destinosDaUnidade.has(pagina) ? pagina : 'catalogo';
    return ir('unidades/' + destino);
  }
  if (['pedidos', 'pedido'].includes(pagina) && estado.funcionario && !pedidosTentados.has(loja.id)) {
    void carregarPedidosBanco(loja.id);
    return;
  }
  if (pagina === 'identificacao' && !carrinhoDaLoja(estado)?.itens.length) return ir('carrinho');

  const pedido = pedidoDaRota(rawId);
  if (pagina === 'contato' && (pedido?.origem !== 'demonstracao' || pedido.situacao === 'carrinho')) return ir('carrinho');
  if (pagina === 'pedido' && (!pedido || !(pedido.situacao in SITUACOES))) return ir('pedidos');
  let produto;
  if ((pagina === 'produto' || pagina === 'ajuste') && rawId) {
    const id = rawId.match(/^[0-9A-Za-z_-]+$/)?.[0];
    produto = produtoDoCodigo(id);
    if (!produto) return ir('estoque');
  }
  if (pagina === 'ajuste' && !produto) return ir('estoque');

  const telas = {
    catalogo, carrinho, identificacao, funcionario, estoque, unidades,
    contato: () => contato(pedido),
    pedidos: () => pedidos(Object.hasOwn(SITUACOES, rawId) ? rawId : ''),
    pedido: () => detalhe(pedido),
    ajuste: () => ajuste(produto),
    produto: () => cadastro(produto),
  };
  encerrarCarrossel?.();
  painel.innerHTML = Object.hasOwn(telas, pagina) ? telas[pagina]() : unidades();
  const hero = painel.querySelector('.store-cover');
  encerrarCarrossel = hero ? iniciarCarrossel(hero) : null;
  bar.hidden = !loja || !pagina || pagina === 'unidades' || (estado.funcionario && rotasInternas.has(pagina));
  document.title = painel.querySelector('h1').textContent + ' | Eixo Norte Pneus';
  bar.textContent = loja ? `${loja.nome} · trocar unidade` : 'Escolher unidade';
  const listaInterna = ['estoque', 'produto', 'ajuste'].includes(pagina) ? 'estoque' : 'pedidos';
  const destinoCliente = pagina === 'carrinho' ? 'carrinho' : 'catalogo';
  bar.href = '#unidades/' + (rotasInternas.has(pagina) ? listaInterna : destinoCliente);
  const quantidade = (carrinhoDaLoja(estado)?.itens ?? []).reduce((soma, item) => soma + item.quantidade, 0);
  const contador = document.querySelector('#cart-count');
  contador.textContent = quantidade ? String(quantidade) : '';
  contador.hidden = quantidade === 0;
  contador.setAttribute('aria-hidden', 'true');
  contador.closest('a').setAttribute('aria-label', quantidade
    ? `Carrinho com ${quantidade} ${quantidade === 1 ? 'item' : 'itens'} pendentes`
    : 'Carrinho vazio');
  const navAtual = pagina === 'unidades' ? ''
    : rotasInternas.has(pagina) || pagina === 'funcionario' ? 'interno'
      : ['carrinho', 'identificacao', 'contato'].includes(pagina) ? 'carrinho' : 'catalogo';
  document.querySelectorAll('[data-nav]').forEach(item => {
    if (item.dataset.nav === navAtual) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  guardar();
  if (focar) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    painel.querySelector('h1').focus({ preventScroll: true });
  }
  if (['catalogo', 'estoque'].includes(pagina) && loja) void carregarCatalogoBanco(loja.id);
}

function destacarUnidade(evento) {
  const opcao = evento.target.closest('[data-preview]');
  if (!opcao) return;
  const secao = opcao.closest('.locations');
  secao.dataset.local = opcao.dataset.preview;
  secao.querySelectorAll('[data-preview]').forEach(botao => botao.setAttribute('aria-pressed', String(botao === opcao)));
  secao.querySelectorAll('[data-details]').forEach(detalhe => { detalhe.hidden = detalhe.dataset.details !== opcao.dataset.preview; });
}
painel.addEventListener('pointerover', evento => {
  if (evento.pointerType === 'mouse') destacarUnidade(evento);
});
painel.addEventListener('focusin', destacarUnidade);
painel.addEventListener('click', destacarUnidade);

painel.addEventListener('click', async event => {
  const controle = event.target.closest('[data-action]');
  if (!controle) return;
  const { action, id } = controle.dataset;
  if (action === 'ver-unidades' || action === 'ver-catalogo') {
    if (action === 'ver-catalogo' && lojaAtual()) ir('catalogo');
    else {
      painel.querySelector('#locations-title').focus({ preventScroll: true });
      painel.querySelector('.locations').scrollIntoView();
    }
    return;
  }
  if (action === 'selecionar') {
    estado.loja = id;
    const destino = rotaAtual()[1];
    ir(destinosDaUnidade.has(destino) ? destino : 'catalogo');
    return;
  }
  if (action === 'sair') {
    try {
      await fetch('api/sessao.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acao: 'sair' }),
      });
    } catch {}
    estado.funcionario = false;
    ir('funcionario', 'Você saiu da área interna.');
    return;
  }
  const pedido = pedidoDaRota(id);
  let mensagem;
  if (['adicionar', 'remover', 'renovar'].includes(action)) mensagem = reservar(estado, id, action);
  else if (action === 'pagar' && pedido?.origem === 'banco') {
    controle.disabled = true;
    try {
      mensagem = await atualizarPedidoBanco('pagar', pedido);
    } catch (erro) {
      mensagem = erro.message;
    }
  } else if (action === 'pagar' && pedido) mensagem = registrarPagamento(estado, pedido);
  else if (action === 'mensagem' && pedido) {
    mensagemDoCliente(estado, pedido);
    mensagem = pedido.expira ? 'Mensagem simulada. Prazo das reservas ativas renovado.' : 'Mensagem simulada. Itens vencidos continuam sem reserva.';
  } else if (action === 'reabrir' && pedido) {
    if (voltarAoCarrinho(estado, pedido)) return ir('carrinho');
    mensagem = 'Esvazie o outro carrinho desta unidade antes de reabrir o pedido.';
  } else if (action === 'avancar') {
    estado.relogio += PRAZO_RESERVA;
    expirar(estado);
    mensagem = 'Doze horas simuladas. Os itens vencidos continuam no carrinho.';
  }
  aviso.textContent = mensagem ?? '';
  render();
  const equivalente = [...painel.querySelectorAll('[data-action]')].find(item => item.dataset.action === action && item.dataset.id === id && !item.disabled);
  (equivalente ?? painel.querySelector('h1')).focus({ preventScroll: true });
});

function lerFoto(arquivo) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type) || arquivo.size > 1_000_000) {
    throw new Error('Escolha uma imagem JPG, PNG ou WebP de até 1 MB.');
  }
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = () => reject(new Error('A foto não pôde ser lida.'));
    leitor.readAsDataURL(arquivo);
  });
}

painel.addEventListener('change', async event => {
  const campo = event.target;
  if (!campo.matches('.photo-field input[type=file]') || !campo.files.length) return;
  const arquivo = campo.files[0];
  try {
    const imagem = new Image();
    imagem.src = await lerFoto(arquivo);
    imagem.alt = 'Prévia da foto do produto';
    if (campo.files[0] === arquivo) campo.closest('.photo-field').querySelector('.product-image').replaceChildren(imagem);
  } catch (erro) {
    aviso.textContent = erro.message;
  }
});

painel.addEventListener('submit', async event => {
  const form = event.target;
  if (!form.dataset.form) return;
  event.preventDefault();
  const dados = new FormData(form);
  const id = form.dataset.id;
  if (form.dataset.form === 'contato') {
    const nome = dados.get('nome').trim();
    const telefone = dados.get('telefone').replace(/\D/g, '');
    if (!nome || !/^\d{10,11}$/.test(telefone)) {
      aviso.textContent = 'Informe um nome e um telefone de 10 ou 11 dígitos.';
      return;
    }
    const carrinho = carrinhoDaLoja(estado);
    if (!carrinho?.itens.length) return ir('carrinho');
    const enviar = form.querySelector('button');
    enviar.disabled = true;
    try {
      const idBanco = await criarPedidoBanco(estado.loja, nome, telefone, carrinho.itens);
      const pedido = iniciarAtendimento(estado, nome);
      if (pedido) {
        if (idBanco !== null) pedido.idBanco = idBanco;
        ir('contato/' + pedido.id, idBanco === null
          ? 'Pedido salvo nesta demonstração local.'
          : 'Pedido registrado no banco de dados.');
      }
    } catch (erro) {
      aviso.textContent = erro.message;
    } finally {
      if (enviar.isConnected) enviar.disabled = false;
    }
  } else if (form.dataset.form === 'entrar') {
    const enviar = form.querySelector('button');
    enviar.disabled = true;
    try {
      const sessao = await autenticarFuncionario(dados.get('identificacao').trim(), dados.get('senha'));
      estado.funcionario = true;
      if (sessao) {
        estado.loja = sessao.unidade;
        pedidosTentados.delete(sessao.unidade);
        pedidosBanco.delete(sessao.unidade);
        ir('pedidos', `Acesso autorizado para ${sessao.funcionario}.`);
      } else {
        ir(estado.loja ? 'pedidos' : 'unidades/pedidos', 'Acesso de demonstração local.');
      }
    } catch (erro) {
      aviso.textContent = erro.message;
    } finally {
      if (enviar.isConnected) enviar.disabled = false;
    }
  } else if (form.dataset.form === 'retirada') {
    const pedido = pedidoDaRota(id);
    if (pedido?.origem === 'banco') {
      const enviar = form.querySelector('button');
      enviar.disabled = true;
      try {
        aviso.textContent = await atualizarPedidoBanco('retirada', pedido, dados.get('cpf'));
      } catch (erro) {
        aviso.textContent = erro.message;
      } finally {
        if (enviar.isConnected) enviar.disabled = false;
      }
      render(true);
    } else {
      aviso.textContent = finalizarRetirada(estado, pedido, dados.get('cpf'));
      render(true);
    }
  } else if (form.dataset.form === 'ajuste') {
    const fisico = Number(dados.get('fisico'));
    const local = dados.get('local').trim();
    if (!local || !Number.isInteger(fisico) || fisico < registro(id).reservado || fisico > 999999) {
      aviso.textContent = 'Informe uma localização e um saldo físico igual ou superior ao reservado.';
      return;
    }
    try {
      const mensagemBanco = await salvarEstoqueBanco(id, fisico, local);
      if (mensagemBanco) { ir('estoque', mensagemBanco); return; }
      estado.estoque[estado.loja][id] = { fisico, local };
      ir('estoque', 'Estoque da demonstração atualizado.');
    } catch (erro) { aviso.textContent = erro.message; }
  } else if (form.dataset.form === 'produto') {
    const codigo = id || dados.get('codigo').toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9_-]{1,23}$/.test(codigo)) {
      aviso.textContent = 'Use de 2 a 24 caracteres no código, começando com letra ou número.';
      return;
    }
    if (!id && produtoDoCodigo(codigo)) {
      aviso.textContent = 'Esse código já está em uso.';
      return;
    }
    const arquivo = dados.get('foto');
    const enviar = form.querySelector('button[type="submit"], button:not([type])');
    enviar.disabled = true;
    try {
      const anterior = produtoDoCodigo(id);
      const campos = ['nome', 'marca', 'modelo', 'medida', 'aplicacao', 'carga', 'velocidade', 'descricao'];
      const produto = { id: codigo, preco: Math.round(Number(dados.get('preco')) * 100) };
      for (const campo of campos) {
        produto[campo] = dados.get(campo).trim();
        if (!produto[campo]) throw new Error('Preencha todos os dados do produto.');
      }
      const mensagemBanco = await salvarProdutoBanco(form, dados, codigo, id);
      if (!form.isConnected) return;
      if (mensagemBanco) { ir('estoque', mensagemBanco); return; }
      produto.foto = arquivo.size ? await lerFoto(arquivo) : anterior?.foto;
      const anteriores = estado.produtos;
      estado.produtos = anterior
        ? anteriores.map(item => item === anterior ? produto : item)
        : [...anteriores, produto];
      if (!guardar()) {
        estado.produtos = anteriores;
        throw new Error('O armazenamento da sessão está cheio ou indisponível.');
      }
      ir('estoque', 'Cadastro do produto salvo.');
    } catch (error) {
      aviso.textContent = error.message;
    } finally {
      enviar.disabled = false;
    }
  }
});

document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  document.querySelector('#demo-conteudo').focus();
});

const normalizarBusca = valor => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
painel.addEventListener('input', event => {
  if (event.target.id !== 'busca-estoque') return;
  const busca = normalizarBusca(event.target.value);
  let exibidos = 0;
  for (const linha of painel.querySelectorAll('[data-stock-row]')) {
    linha.hidden = !normalizarBusca(linha.dataset.busca).includes(busca);
    if (!linha.hidden) exibidos++;
  }
  document.querySelector('#stock-count').textContent = exibidos === 1 ? '1 produto' : `${exibidos} produtos`;
  document.querySelector('#estoque-vazio').hidden = exibidos > 0;
});
window.addEventListener('hashchange', () => {
  aviso.textContent = avisoDeNavegacao;
  avisoDeNavegacao = '';
  render(true);
});
window.setInterval(() => {
  if (expirar(estado)) {
    guardar();
    if (['catalogo', 'carrinho', 'pedido'].includes(rotaAtual()[0])) render();
  }
  const tempo = document.querySelector('#tempo-reserva');
  if (tempo) tempo.textContent = tempoRestante(carrinhoDaLoja(estado));
}, 15000);
render();
