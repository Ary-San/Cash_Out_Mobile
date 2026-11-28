import { fireEvent, render, screen, waitFor } from "@testing-library/react-native"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { appRoute } from "@/lib/notifications"
import { friendLink } from "@/lib/social"
import { friendService } from "@/services/friendService"
import type { SocialCard } from "@/types/social"
import FriendCardScreen from "../app/(app)/friend/[id]"
import FriendsScreen from "../app/(app)/friends"

jest.mock("@/services/friendService", () => ({
  friendService: {
    me: jest.fn(), setVisible: jest.fn(), list: jest.fn(), ranking: jest.fn(), request: jest.fn(), accept: jest.fn(), reject: jest.fn(),
    card: jest.fn(), remove: jest.fn(), block: jest.fn(),
  },
}))
jest.mock("react-native-qrcode-svg", () => () => null)
const mockParams: { current: Record<string, string> } = { current: {} }
jest.mock("expo-router", () => ({ router: { push: jest.fn(), back: jest.fn() }, useLocalSearchParams: () => mockParams.current }))
const mockToast = jest.fn()
jest.mock("@/components/ui/Toast", () => ({ ...jest.requireActual("@/components/ui/Toast"), useToast: () => mockToast }))

const api = friendService as jest.Mocked<typeof friendService>
const METRICS = { frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }
const wrap = (node: React.ReactNode) => <SafeAreaProvider initialMetrics={METRICS}>{node}</SafeAreaProvider>
const card: SocialCard = {
  userId: 1, name: "Ana Torres", hidden: false, monthEarned: 40, totalEarned: 120,
  sources: { MOVEMENTS: 70, GOALS: 0, GAMES: 30, PODIUMS: 20, RACES: 0 },
  streak: 4, bestStreak: 9, badges: [{ key: "STREAK_7", title: "Una semana seguida", description: "Anotó algo 7 días seguidos.", earnedAt: "2026-11-20T10:00:00" }],
  games: [], raceWins: 1, podiums: 2,
}

beforeEach(() => {
  jest.clearAllMocks()
  mockParams.current = {}
})

describe("Ola 4A (app)", () => {
  it("los avisos sociales llevan a Amigos y el enlace del QR trae el código", () => {
    expect(appRoute("/amigos")).toBe("/friends")
    expect(friendLink("K7M2Q9XA")).toMatch(/\/amigos\?codigo=K7M2Q9XA$/)
  })

  it("muestra el código, el ranking y la tarjeta; agrega por código y acepta solicitudes", async () => {
    mockParams.current = { codigo: "ABCD2345" }
    api.me.mockResolvedValue({ code: "K7M2Q9XA", visible: true, card })
    api.list.mockResolvedValue({ friends: [], incoming: [{ id: 9, userId: 3, name: "Carla", createdAt: "2026-11-28T09:00:00" }], outgoing: [] })
    api.ranking.mockResolvedValue({ weekStart: "2026-11-23", rows: [
      { position: 1, userId: 2, name: "Beto Ruiz", tokens: 50, me: false },
      { position: 2, userId: 1, name: "Ana Torres", tokens: 15, me: true },
    ] })
    api.request.mockResolvedValue({ friends: [], incoming: [], outgoing: [] })
    api.accept.mockResolvedValue({ friends: [], incoming: [], outgoing: [] })
    await render(wrap(<FriendsScreen />))

    expect(await screen.findByText("K7M2Q9XA")).toBeTruthy()
    expect(screen.getByText("Ana Torres (tú)")).toBeTruthy()
    expect(screen.getByText("Así te ven tus amigos")).toBeTruthy()
    expect(screen.getByDisplayValue("ABCD2345")).toBeTruthy()
    await fireEvent.press(screen.getByText("Enviar solicitud"))
    await waitFor(() => expect(api.request).toHaveBeenCalledWith("ABCD2345"))
    await fireEvent.press(screen.getByText("Aceptar"))
    await waitFor(() => expect(api.accept).toHaveBeenCalledWith(9))
    expect(mockToast).toHaveBeenCalledWith("Carla ya es tu amigo")
  })

  it("la tarjeta de un amigo, o el aviso si la escondió", async () => {
    mockParams.current = { id: "1" }
    api.card.mockResolvedValueOnce(card)
    const view = await render(wrap(<FriendCardScreen />))
    expect(await screen.findByText("Una semana seguida")).toBeTruthy()
    expect(screen.getByLabelText("Minijuegos: 30.00 fichas")).toBeTruthy()
    view.unmount()

    api.card.mockResolvedValueOnce({ ...card, hidden: true, sources: null, badges: [] })
    await render(wrap(<FriendCardScreen />))
    expect(await screen.findByText("Ana Torres prefirió no mostrar su tarjeta.")).toBeTruthy()
  })
})
