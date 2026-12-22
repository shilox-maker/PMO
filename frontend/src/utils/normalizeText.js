// Minúsculas y sin acentos/diacríticos, para búsquedas insensibles a tildes ("garcia" encuentra "García")
export const normalizeText = (value) =>
  String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
