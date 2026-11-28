import type { UpDownChallenge } from "@/types/social"
import { API_URL } from "@/config"

/** El enlace del QR abre "Amigos" en la web con el codigo listo. */
export function friendLink(code: string): string {
  return `${API_URL.replace(/\/api\/v1$/, "")}/amigos?codigo=${code}`
}
/** En que va un desafio, en pocas palabras. */
export function challengeStatus(c: UpDownChallenge): string {
  if (c.status === "DONE") return c.result === "WON" ? `Ganaste ${c.myScore} a ${c.theirScore}` : c.result === "LOST" ? `Perdiste ${c.myScore} a ${c.theirScore}` : `Empataron ${c.myScore} a ${c.theirScore}`
  if (c.status === "DECLINED") return "Lo rechazó"
  if (c.status === "EXPIRED") return "Venció sin terminar"
  return c.myTurn ? "Te toca jugar" : `Esperando a ${c.opponentName}`
}
