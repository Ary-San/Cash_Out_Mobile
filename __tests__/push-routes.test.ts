import { appRoute } from "@/lib/notifications"

describe("Tocar una notificación lleva a su pantalla", () => {
  it("traduce los enlaces de la web a las pantallas de la app", () => {
    expect(appRoute("/carrera/K7M2QX")).toEqual({ pathname: "/games/race/[code]", params: { code: "K7M2QX" } })
    expect(appRoute("/minijuegos/sube-o-baja/AB12CD")).toEqual({ pathname: "/games/updown/[code]", params: { code: "AB12CD" } })
    expect(appRoute("/amigos/desafios/12")).toEqual({ pathname: "/challenge/[id]", params: { id: "12" } })
    expect(appRoute("/amigos/retos")).toBe("/savings-challenges")
    expect(appRoute("/amigos")).toBe("/friends")
    expect(appRoute("/cuentas-compartidas")).toBe("/split-bills")
    expect(appRoute("/resumen")).toBe("/")
    expect(appRoute("/otra-cosa")).toBeNull()
  })
})
