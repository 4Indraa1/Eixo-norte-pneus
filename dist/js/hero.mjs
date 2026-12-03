export function iniciarCarrossel(hero) {
  const slides = [...hero.querySelectorAll('.hero-slide')];
  const movimento = matchMedia('(prefers-reduced-motion: reduce)');
  let indice = 0;
  let timer;

  function mostrar(proximo) {
    indice = (proximo + slides.length) % slides.length;
    slides.forEach((slide, i) => { slide.hidden = i !== indice; });
  }

  function agendar() {
    clearInterval(timer);
    if (!movimento.matches && !document.hidden && !hero.matches(':hover, :focus-within')) {
      timer = setInterval(() => mostrar(indice + 1), 6500);
    }
  }

  hero.querySelectorAll('[data-passo]').forEach(botao => {
    botao.addEventListener('click', () => {
      mostrar(indice + Number(botao.dataset.passo));
    });
  });
  hero.addEventListener('keydown', evento => {
    if (!['ArrowLeft', 'ArrowRight'].includes(evento.key)) return;
    evento.preventDefault();
    mostrar(indice + (evento.key === 'ArrowRight' ? 1 : -1));
  });
  hero.addEventListener('focusin', () => clearInterval(timer));
  hero.addEventListener('focusout', () => queueMicrotask(agendar));
  hero.addEventListener('mouseenter', () => clearInterval(timer));
  hero.addEventListener('mouseleave', agendar);
  document.addEventListener('visibilitychange', agendar);
  movimento.addEventListener('change', agendar);
  agendar();
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', agendar);
    movimento.removeEventListener('change', agendar);
  };
}
