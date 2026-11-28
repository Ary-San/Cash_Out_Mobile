import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { challengeService } from "@/services/challengeService"
import { splitService } from "@/services/splitService"
import type { UpDownChallenge } from "@/types/social"
import ChallengeScreen from "../app/(app)/challenge/[id]"
import SavingsChallengesScreen from "../app/(app)/savings-challenges"
import SplitBillsScreen from "../app/(app)/split-bills"

jest.mock("@/services/challengeService", () => ({
  challengeService: { list: jest.fn(), get: jest.fn(), create: jest.fn(), answer: jest.fn(), decline: jest.fn(), savings: jest.fn(), createSavings: jest.fn(), respondSavings: jest.fn() },
}))
jest.mock("@/services/friendService", () => ({ friendService: { list: jest.fn(() => Promise.resolve({ friends: [], incoming: [], outgoing: [] })) } }))
jest.mock("@/services/splitService", () => ({
  splitService: { list: jest.fn(), balances: jest.fn(), owed: jest.fn(), nudge: jest.fn(), setPaid: jest.fn(), setSettled: jest.fn(), remove: jest.fn() },
}))
const mockParams: { current: Record<string, string> } = { current: {} }
jest.mock("expo-router", () => ({ router: { push: jest.fn(), back: jest.fn() }, useFocusEffect: jest.fn(), useLocalSearchParams: () => mockParams.current }))
const mockToast = jest.fn()
jest.mock("@/components/ui/Toast", () => ({ ...jest.requireActual("@/components/ui/Toast"), useToast: () => mockToast }))

const METRICS = { frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }
const wrap = (node: React.ReactNode) => <SafeAreaProvider initialMetrics={METRICS}>{node}</SafeAreaProvider>
const cases = [1, 2, 3, 4, 5].map((id) => ({ id, name: `Caso ${id}`, sector: "Tecnología", date: "2025-03-10", context: "Contexto", outcome: null, changePercent: null, lesson: null }))
const pending: UpDownChallenge = {
  id: 7, opponentName: "Beto Ruiz", sentByMe: false, status: "PENDING", myTurn: true, myScore: null, theirScore: null, result: null,
  expiresAt: "2026-12-05T10:00:00", cases, myAnswers: null, theirAnswers: null,
}

beforeEach(() => {
  jest.clearAllMocks()
  mockParams.current = {}
})

describe("Ola 4B (app)", () => {
  it("el desafío pide las 5 respuestas y manda las elegidas", async () => {
    mockParams.current = { id: "7" }
    jest.mocked(challengeService.get).mockResolvedValue(pending)
    jest.mocked(challengeService.answer).mockResolvedValue({ ...pending, myTurn: false, myScore: 3, cases: cases.map((c) => ({ ...c, outcome: "UP", changePercent: 5, lesson: "Lección" })), myAnswers: ["UP", "UP", "UP", "DOWN", "DOWN"] })
    await render(wrap(<ChallengeScreen />))

    for (let i = 1; i <= 5; i++) {
      await fireEvent.press(within(await screen.findByLabelText(`Tu respuesta para el caso ${i}`)).getByText(i <= 3 ? "Sube" : "Baja"))
    }
    await fireEvent.press(screen.getByText("Enviar mis respuestas"))
    await waitFor(() => expect(challengeService.answer).toHaveBeenCalledWith(7, ["UP", "UP", "UP", "DOWN", "DOWN"]))
    expect(mockToast).toHaveBeenCalledWith("Acertaste 3 de 5")
    expect(await screen.findAllByText("Lección")).toHaveLength(5)
  })

  it("en los retos de ahorro veo el % de los demás y puedo unirme", async () => {
    jest.mocked(challengeService.savings).mockResolvedValue([{
      id: 3, title: "S/ 200 en diciembre", target: 200, startsOn: "2026-12-01", endsOn: "2026-12-31", finished: false, daysLeft: 20, myStatus: "INVITED",
      members: [
        { userId: 1, name: "Ana", me: false, status: "ACCEPTED", saved: null, percent: 60, completed: false },
        { userId: 2, name: "Yo", me: true, status: "INVITED", saved: 0, percent: 0, completed: false },
      ],
    }])
    jest.mocked(challengeService.respondSavings).mockResolvedValue({} as never)
    await render(wrap(<SavingsChallengesScreen />))

    expect(await screen.findByLabelText("Ana: 60 %")).toBeTruthy()
    await fireEvent.press(screen.getByText("Unirme"))
    await waitFor(() => expect(challengeService.respondSavings).toHaveBeenCalledWith(3, true))
  })

  it("lo que le debo a un amigo se avisa con 'Ya le pagué'", async () => {
    jest.mocked(splitService.list).mockResolvedValue([])
    jest.mocked(splitService.balances).mockResolvedValue([])
    jest.mocked(splitService.owed).mockResolvedValue([
      { partId: 9, billId: 2, title: "Cena", date: "2026-11-27", ownerName: "Ana Torres", amount: 30, kind: "I_OWE", settled: false, canNudge: true },
    ])
    jest.mocked(splitService.nudge).mockResolvedValue({} as never)
    await render(wrap(<SplitBillsScreen />))

    expect(await screen.findByText(/Le debes S\/\s?30\.00 a Ana Torres/)).toBeTruthy()
    await fireEvent.press(screen.getByText("Ya le pagué"))
    await waitFor(() => expect(splitService.nudge).toHaveBeenCalledWith(9))
    expect(mockToast).toHaveBeenCalledWith("Le avisamos a Ana Torres")
  })
})
