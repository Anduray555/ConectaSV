import { useEffect, useState } from 'react'

// Hora actual (ms), al día mientras la pantalla está abierta: para textos como "En 25 min".
export default function useAhora(cadaMs = 30000) {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), cadaMs)
    return () => clearInterval(reloj)
  }, [cadaMs])
  return ahora
}
