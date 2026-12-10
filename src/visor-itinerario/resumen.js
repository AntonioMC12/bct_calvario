export const segundosResumen = 20;

export function crearResumen(actualizar) {
  const duracion = segundosResumen * 1000;
  let progreso = 0;
  let estado = 'inactivo';
  let fotograma;
  let inicio;
  let ultimo;
  let generacion = 0;

  function emitir() {
    actualizar({ estado, progreso });
  }

  function animar(ahora, turno) {
    if (ahora - ultimo >= 28 || ahora - inicio >= duracion) {
      progreso = Math.min(1, (ahora - inicio) / duracion);
      ultimo = ahora;
      if (progreso === 1) estado = 'completado';
      emitir();
    }
    if (estado === 'reproduciendo' && turno === generacion) {
      fotograma = requestAnimationFrame(tiempo => animar(tiempo, turno));
    }
  }

  return {
    alternar() {
      const turno = ++generacion;
      const ahora = performance.now();
      if (estado === 'reproduciendo') {
        cancelAnimationFrame(fotograma);
        progreso = Math.min(1, (ahora - inicio) / duracion);
        estado = progreso === 1 ? 'completado' : 'pausado';
        emitir();
        return;
      }
      if (estado !== 'pausado') progreso = 0;
      estado = 'reproduciendo';
      ultimo = ahora;
      inicio = ahora - progreso * duracion;
      emitir();
      if (estado === 'reproduciendo' && turno === generacion) {
        fotograma = requestAnimationFrame(tiempo => animar(tiempo, turno));
      }
    },
    cancelar(notificar = true) {
      generacion++;
      cancelAnimationFrame(fotograma);
      if (estado === 'inactivo') return;
      estado = 'inactivo';
      progreso = 0;
      if (notificar) emitir();
    },
  };
}
