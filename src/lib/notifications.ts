import type { Href } from "expo-router"

/**
 * Los avisos traen la ruta de la web ("/metas", "/perfil#perfil-sesiones",
 * "/carrera/K7M2QX"): aqui se traduce a la pantalla de la app. Lo que no se
 * reconoce no lleva a ningun lado.
 */
const ROUTES: [RegExp, (match: RegExpMatchArray) => Href][] = [
  [/^\/resumen/, () => "/"],
  [/^\/metas/, () => "/goals"],
  [/^\/portafolio/, () => "/portfolio"],
  [/^\/movimientos/, () => "/movements"],
  [/^\/cuentas-compartidas/, () => "/split-bills"],
  [/^\/suscripciones/, () => "/subscriptions"],
  [/^\/tu-mes/, () => "/recap"],
  [/^\/carrera\/([A-Z0-9]{6})$/, (m) => ({ pathname: "/games/race/[code]", params: { code: m[1] } })],
  [/^\/minijuegos\/sube-o-baja\/([A-Z0-9]{6})$/, (m) => ({ pathname: "/games/updown/[code]", params: { code: m[1] } })],
  [/^\/minijuegos\/arma-tu-portafolio\/([A-Z0-9]{6})$/, (m) => ({ pathname: "/games/portfolio/[code]", params: { code: m[1] } })],
  [/^\/amigos\/desafios\/(\d+)$/, (m) => ({ pathname: "/challenge/[id]", params: { id: m[1] } })],
  [/^\/amigos\/desafios/, () => "/challenges"],
  [/^\/amigos\/retos/, () => "/savings-challenges"],
  [/^\/amigos/, () => "/friends"],
  // Los avisos de seguridad abren su ajuste; vale el ancla vieja y la ruta nueva de la web (/perfil/sesiones).
  [/^\/perfil(#perfil-sesiones|\/sesiones)/, () => "/settings/sessions"],
  [/^\/perfil(#perfil-2fa|\/dos-pasos)/, () => "/settings/two-factor"],
  [/^\/perfil(#perfil-gmail|\/correos)/, () => "/settings/gmail"],
  [/^\/perfil(#perfil-whatsapp|\/whatsapp)/, () => "/settings/whatsapp"],
  [/^\/perfil/, () => "/profile"],
]

export function appRoute(link: string | null): Href | null {
  if (!link) return null
  for (const [pattern, route] of ROUTES) {
    const match = link.match(pattern)
    if (match) return route(match)
  }
  return null
}
