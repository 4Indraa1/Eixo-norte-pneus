const telas = [
  ['Escolha da unidade', 'Cliente', 'O cliente seleciona a loja de retirada antes de reservar pneus.'],
  ['Catálogo de pneus', 'Cliente', 'Cada pneu novo tem uma foto, medida, preço e disponibilidade na unidade escolhida.'],
  ['Carrinho e reservas', 'Cliente', 'Itens vencidos continuam no carrinho. A nova reserva depende do estoque e de uma ação do cliente.'],
  ['Identificação e contato', 'Cliente', 'Nome e telefone iniciam o cadastro para o atendimento pelo WhatsApp.'],
  ['Acesso à área interna', 'Funcionário', 'A tela indica a entrada dos funcionários na área de pedidos e estoque.'],
  ['Pedidos da unidade', 'Funcionário', 'A situação do pedido aparece separadamente do status do pagamento.'],
  ['Pagamento e retirada', 'Funcionário', 'O funcionário registra o pagamento e finaliza somente na entrega, com o CPF do cliente.'],
  ['Produtos e estoque', 'Funcionário', 'A unidade consulta as quantidades física, reservada e disponível, além da localização no depósito.'],
  ['Cadastro de produto', 'Funcionário', 'O cadastro reúne a foto principal, os dados técnicos e o preço do pneu.'],
].map(([titulo, perfil, descricao], index) => ({
  id: String(index + 1), titulo, perfil, descricao,
  imagem: `assets/wireframes/${String(index + 1).padStart(2, '0')}.webp`,
}));

const galeria = document.querySelector('#galeria');
const total = document.querySelector('#total-telas');
const filtros = [...document.querySelectorAll('[data-filter]')];
const dialogo = document.querySelector('.lightbox');
const seletor = document.querySelector('#selecao-tela');
const botaoPrevia = document.querySelector('#preview-open');
const imagemPrevia = document.querySelector('#preview-image');
const tituloPrevia = document.querySelector('#preview-title');
const descricaoPrevia = document.querySelector('#preview-description');
const perfilPrevia = document.querySelector('#preview-role');
let telaAtual = telas[0];

function ampliar({ titulo, imagem, descricao }) {
  dialogo.querySelector('h2').textContent = titulo;
  dialogo.querySelector('p').textContent = descricao;
  const visual = dialogo.querySelector('img');
  visual.src = imagem;
  visual.alt = titulo;
  dialogo.showModal();
}

function selecionar(tela) {
  telaAtual = tela;
  tituloPrevia.textContent = tela.titulo;
  descricaoPrevia.textContent = tela.descricao;
  perfilPrevia.textContent = tela.perfil;
  imagemPrevia.src = tela.imagem;
  imagemPrevia.alt = `Wireframe da tela ${tela.titulo}`;
  botaoPrevia.setAttribute('aria-label', `Ampliar ${tela.titulo}`);
  seletor.value = tela.id;
  for (const botao of galeria.children) {
    botao.setAttribute('aria-pressed', String(botao.dataset.tela === tela.id));
  }
}

function exibir(filtro) {
  const visiveis = filtro === 'todos' ? telas : telas.filter(tela => tela.perfil === filtro);
  galeria.replaceChildren(...visiveis.map(tela => {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'screen-option';
    botao.dataset.tela = tela.id;
    botao.textContent = tela.titulo;
    botao.addEventListener('click', () => selecionar(tela));
    return botao;
  }));
  seletor.replaceChildren(...visiveis.map(tela => new Option(tela.titulo, tela.id)));
  selecionar(visiveis.includes(telaAtual) ? telaAtual : visiveis[0]);
  total.textContent = `${visiveis.length} telas`;
  filtros.forEach(botao => botao.setAttribute('aria-pressed', String(botao.dataset.filter === filtro)));
}

filtros.forEach(botao => botao.addEventListener('click', () => exibir(botao.dataset.filter)));
seletor.addEventListener('change', () => selecionar(telas.find(tela => tela.id === seletor.value)));
botaoPrevia.addEventListener('click', () => ampliar(telaAtual));

document.querySelector('[data-close]').addEventListener('click', () => dialogo.close());
document.querySelector('[data-diagram]').addEventListener('click', event => {
  event.preventDefault();
  ampliar({
    titulo: 'Diagrama de relacionamentos',
    imagem: event.currentTarget.href,
    descricao: 'Modelo lógico da Sprint 2. PK identifica a chave primária e FK, a chave estrangeira.',
  });
});
exibir('todos');
