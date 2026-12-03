const lista = document.querySelector('#lista-lugares');
const estado = document.querySelector('#estado-lugares');
const nombre = document.querySelector('#buscar-lugar');
const categoria = document.querySelector('#filtrar-categoria');
const ruido = document.querySelector('#filtrar-ruido');
const orden = document.querySelector('#ordenar-lugares');
const soloFavoritos = document.querySelector('#solo-favoritos');
const restablecer = document.querySelector('#limpiar-filtros');
const cochabamba = document.querySelector('#buscar-cochabamba');

function actualizarRestablecer() {
  restablecer.disabled = !(nombre.value || categoria.value || ruido.value || orden.selectedIndex > 0 || soloFavoritos.checked);
}

export const vistaLugares = {
  mostrarEstado(mensaje, error = false) {
    estado.textContent = mensaje;
    estado.classList.toggle('error', error);
  },

  habilitarFiltros(alCambiar) {
    function filtrar() {
      actualizarRestablecer();
      alCambiar({ nombre: nombre.value, categoria: categoria.value, ruido: ruido.value, orden: orden.value, soloFavoritos: soloFavoritos.checked });
    }

    for (const campo of [nombre, categoria, ruido, orden, cochabamba]) {
      campo.disabled = false;
    }
    nombre.addEventListener('input', filtrar);
    categoria.addEventListener('change', filtrar);
    ruido.addEventListener('change', filtrar);
    orden.addEventListener('change', filtrar);
    soloFavoritos.addEventListener('change', filtrar);
    cochabamba.addEventListener('click', () => {
      nombre.value = 'Cochabamba';
      filtrar();
    });
    restablecer.addEventListener('click', () => {
      nombre.value = '';
      categoria.selectedIndex = 0;
      ruido.selectedIndex = 0;
      orden.selectedIndex = 0;
      soloFavoritos.checked = false;
      nombre.focus();
      filtrar();
    });
    actualizarRestablecer();
  },

  mostrarFiltroFavoritos(visible, habilitado) {
    document.querySelector('#filtro-favoritos').hidden = !visible;
    soloFavoritos.disabled = !habilitado;
    if (!visible) soloFavoritos.checked = false;
    actualizarRestablecer();
  },

  mostrar(lugares, alSeleccionar) {
    lista.replaceChildren();
    lista.hidden = !lugares.length;
    if (!lugares.length) {
      this.mostrarEstado('No places match these filters.');
      return;
    }

    this.mostrarEstado(lugares.length === 1 ? '1 place found' : `${lugares.length} places found`);
    for (const lugar of lugares) {
      const item = document.createElement('li');
      const boton = document.createElement('button');
      const titulo = document.createElement('strong');
      const resumen = document.createElement('span');

      boton.type = 'button';
      boton.dataset.lugar = lugar.id;
      boton.setAttribute('aria-pressed', 'false');
      boton.addEventListener('click', () => alSeleccionar(lugar.id));
      titulo.textContent = lugar.nombre;
      resumen.textContent = `${lugar.categoriaNombre} · ${lugar.ruidoResumen} · ${lugar.resumenReportes}`;

      boton.append(titulo, resumen);
      item.append(boton);
      lista.append(item);
    }
  },

  marcarSeleccion(id) {
    for (const boton of lista.querySelectorAll('button')) {
      boton.setAttribute('aria-pressed', String(boton.dataset.lugar === id));
    }
  },
};
