import { longitudMinimaContrasena } from '../models/registro.js';

export function prepararContrasenas(formulario) {
  const { nueva, confirmar } = formulario.elements;
  nueva.minLength = longitudMinimaContrasena;
  const validar = () => {
    nueva.setCustomValidity(nueva.value && !nueva.value.trim() ? 'Enter a password.' : '');
    confirmar.setCustomValidity(confirmar.value && nueva.value !== confirmar.value
      ? 'The passwords do not match.' : '');
  };
  nueva.addEventListener('input', validar);
  confirmar.addEventListener('input', validar);
  return validar;
}

const erroresContrasena = {
  same_password: 'Choose a password different from your current password.',
  weak_password: 'Choose a stronger password.',
  current_password_mismatch: 'Check your current password.',
  over_request_rate_limit: 'Wait a few minutes before trying again.',
};

export function errorAlCambiarContrasena(error) {
  return erroresContrasena[error.code] ?? 'Could not update your password. Try again.';
}
