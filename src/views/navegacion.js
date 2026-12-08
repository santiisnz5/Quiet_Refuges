const etiquetaCuenta = { activa: 'My account', inactiva: 'Sign in' };

export function marcarSesionEnNavegacion(usuario) {
  for (const enlace of document.querySelectorAll('[data-account-link]')) {
    const etiqueta = enlace.querySelector('[data-account-label]');
    if (etiqueta) etiqueta.textContent = usuario ? etiquetaCuenta.activa : etiquetaCuenta.inactiva;
    enlace.toggleAttribute('data-signed-in', Boolean(usuario));
  }
}

export function iniciarNavegacion() {
  const cabecera = document.querySelector('.site-header');
  const menu = document.querySelector('#main-nav');
  const boton = document.querySelector('#menu-toggle');
  const portada = document.querySelector('.hero');
  const progreso = cabecera.querySelector('.scroll-progress');
  const subir = document.querySelector('#volver-arriba');
  const pantallaMovil = window.matchMedia('(max-width: 48rem)');
  const enlaces = [...menu.querySelectorAll('a[href^="#"]')]
    .map((enlace) => ({ enlace, seccion: document.getElementById(enlace.hash.slice(1)) }))
    .filter(({ seccion }) => seccion);

  function cambiarMenu(abierto) {
    boton.setAttribute('aria-expanded', String(abierto));
    menu.hidden = pantallaMovil.matches && !abierto;
  }

  function adaptarMenu() {
    if (pantallaMovil.matches && menu.contains(document.activeElement)) boton.focus();
    if (!pantallaMovil.matches && document.activeElement === boton) menu.querySelector('a')?.focus();
    cambiarMenu(false);
  }

  cabecera.querySelector('.header-inner').dataset.menuReady = '';
  boton.hidden = false;
  adaptarMenu();
  pantallaMovil.addEventListener('change', adaptarMenu);
  boton.addEventListener('click', () => cambiarMenu(menu.hidden));

  menu.addEventListener('click', (evento) => {
    if (!pantallaMovil.matches || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    const destino = enlaces.find(({ enlace }) => enlace.contains(evento.target));
    if (destino) {
      cambiarMenu(false);
      destino.seccion.focus({ preventScroll: true });
    } else if (evento.target.closest('button')) {
      boton.focus({ preventScroll: true });
      cambiarMenu(false);
    }
  }, { capture: true });

  document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape' || boton.getAttribute('aria-expanded') !== 'true') return;
    cambiarMenu(false);
    boton.focus();
  });

  function cerrarFuera(evento) {
    if (!menu.hidden && pantallaMovil.matches && !menu.contains(evento.target) && !boton.contains(evento.target)) {
      cambiarMenu(false);
    }
  }
  document.addEventListener('pointerdown', cerrarFuera);
  document.addEventListener('focusin', cerrarFuera);

  let cuadroPendiente;
  let enlaceActivo;
  function marcarSeccion() {
    cuadroPendiente = undefined;
    const altoCabecera = cabecera.offsetHeight;
    const altoDocumento = document.documentElement.scrollHeight;
    const recorrido = Math.max(1, altoDocumento - window.innerHeight);

    cabecera.toggleAttribute('data-scrolled', window.scrollY > 8);
    if (portada) cabecera.toggleAttribute('data-cover', portada.getBoundingClientRect().bottom > altoCabecera * 1.5);
    progreso?.style.setProperty('--progress', String(Math.min(1, window.scrollY / recorrido)));
    if (subir) {
      const umbral = portada ? portada.offsetHeight * .8 : window.innerHeight * .6;
      subir.toggleAttribute('data-visible', window.scrollY > umbral);
    }

    if (!enlaces.length) return;
    const limite = altoCabecera + Math.min(80, window.innerHeight * .12);
    let actual;
    for (const { enlace, seccion } of enlaces) {
      if (seccion.getBoundingClientRect().top <= limite) actual = enlace;
    }
    if (window.scrollY > 0 && window.scrollY + window.innerHeight >= altoDocumento - 2) {
      actual = enlaces.at(-1).enlace;
    }
    if (actual === enlaceActivo) return;
    enlaceActivo?.removeAttribute('aria-current');
    actual?.setAttribute('aria-current', 'location');
    enlaceActivo = actual;
  }

  function programarSeccion() {
    cuadroPendiente ??= window.requestAnimationFrame(marcarSeccion);
  }
  window.addEventListener('scroll', programarSeccion, { passive: true });
  window.addEventListener('resize', programarSeccion);
  marcarSeccion();

  subir?.addEventListener('click', () => {
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducido ? 'auto' : 'smooth' });
    document.querySelector('main')?.focus({ preventScroll: true });
  });

  if ('IntersectionObserver' in window) {
    const observador = new IntersectionObserver((entradas) => {
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        entrada.target.classList.remove('is-reveal-pending');
        entrada.target.classList.add('is-revealing');
        observador.unobserve(entrada.target);
      }
    }, { rootMargin: '0px 0px -7% 0px' });
    for (const bloque of document.querySelectorAll('[data-reveal]')) {
      if (bloque.getBoundingClientRect().top >= window.innerHeight) {
        bloque.classList.add('is-reveal-pending');
        observador.observe(bloque);
      }
    }
  }
}
