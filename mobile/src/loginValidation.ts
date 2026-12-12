type LoginErrors = { email?: string; password?: string; username?: string };

export const registrationPasswordHint = 'Gunakan 15–128 karakter.';

export function validateRegistration(username: string, email: string, password: string) {
  const errors = validateLogin(email, password);
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username.trim())) {
    errors.username = 'Gunakan 3–32 huruf, angka, titik, garis bawah, atau tanda hubung.';
  }
  if (!errors.password && Array.from(password).length < 15) {
    errors.password = registrationPasswordHint;
  }
  return errors;
}

export function validateLogin(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  const address = email.trim();

  if (!address) {
    errors.email = 'Masukkan email.';
  } else if (Array.from(address).length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    errors.email = 'Masukkan alamat email yang valid.';
  }

  if (!password) {
    errors.password = 'Masukkan kata sandi.';
  } else if (Array.from(password).length > 128) {
    errors.password = 'Kata sandi maksimal 128 karakter.';
  }

  return errors;
}
