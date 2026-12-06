// Teléfonos de El Salvador: 8 dígitos que se muestran como "2290-1234".

// Deja solo dígitos (máx. 8) y pone el guion después del 4.º. Quita el +503 si lo pegan.
export function conMascara(valor = '') {
  let digitos = String(valor ?? '').replace(/\D/g, '')
  if (digitos.length > 8 && digitos.startsWith('503')) digitos = digitos.slice(3)
  digitos = digitos.slice(0, 8)
  return digitos.length > 4 ? `${digitos.slice(0, 4)}-${digitos.slice(4)}` : digitos
}

// Para <Form.Item> de Ant Design: aplica la máscara mientras se escribe.
export const valorConMascara = (e) => conMascara(e.target.value)

export const REGLA_TELEFONO = { pattern: /^\d{4}-\d{4}$/, message: 'Usa el formato ####-####.' }
