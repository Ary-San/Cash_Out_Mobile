import { fireEvent, render, screen, waitFor } from "@testing-library/react-native"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { appRoute } from "@/lib/notifications"
import { recapShareText } from "@/lib/recap"
import { recapService } from "@/services/recapService"
import { subscriptionService } from "@/services/subscriptionService"
import type { MonthlyRecap } from "@/types/recap"
import RecapScreen from "../app/(app)/recap"
import SubscriptionsScreen from "../app/(app)/subscriptions"

jest.mock("@/services/recapService", () => ({ recapService: { get: jest.fn(), generate: jest.fn() } }))
jest.mock("@/services/subscriptionService", () => ({ subscriptionService: { list: jest.fn(), scan: jest.fn(), markCancelled: jest.fn(), dismiss: jest.fn() } }))
jest.mock("expo-router", () => ({ router: { push: jest.fn(), back: jest.fn() } }))
const mockToast = jest.fn()
jest.mock("@/components/ui/Toast", () => ({ ...jest.requireActual("@/components/ui/Toast"), useToast: () => mockToast }))

const METRICS = { frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }
const wrap = (node: React.ReactNode) => <SafeAreaProvider initialMetrics={METRICS}>{node}</SafeAreaProvider>
const facts: MonthlyRecap["facts"] = {
  month: "2026-11", income: 1000, expense: 200, net: 800, savedPercent: 80, movements: 3, previousIncome: 2000, previousExpense: 100,
  categories: [{ category: "FOOD", name: "Comida", spent: 150, share: 75, previous: 100, change: 50, budget: null, overBudget: false }],
  goalsCompleted: 0, goalsInProgress: 1, tokensEarned: 40, badges: [],
}

beforeEach(() => jest.clearAllMocks())

describe("Ola 5 (app)", () => {
  it("los avisos de suscripciones y de Tu mes llevan a su pantalla; compartir no lleva montos", () => {
    expect(appRoute("/suscripciones")).toBe("/subscriptions")
    expect(appRoute("/tu-mes")).toBe("/recap")
    expect(recapShareText(facts, "noviembre de 2026")).not.toMatch(/S\/|1000|800/)
  })

  it("Tu mes: muestra las cifras y escribe el resumen al pedirlo", async () => {
    jest.mocked(recapService.get).mockResolvedValue({ month: new Date().toISOString().slice(0, 7), facts, recap: null, canGenerate: true, available: true })
    jest.mocked(recapService.generate).mockImplementation(async (month) => ({
      month, facts, canGenerate: false, available: true,
      recap: { headline: "Ahorraste el 80 %", paragraphs: ["Buen mes."], tip: "Ponle un tope a Comida.", generatedAt: "2026-11-28T10:00:00" },
    }))
    await render(wrap(<RecapScreen />))
    expect(await screen.findByLabelText(/Comida: S\/\s?150\.00, 75 %, \+50 %/)).toBeTruthy()
    await fireEvent.press(screen.getByText("Escribir mi resumen"))
    expect(await screen.findByText("Ahorraste el 80 %")).toBeTruthy()
    expect(screen.getByText("Compartir (sin montos)")).toBeTruthy()
  })

  it("Suscripciones: total, estado y 'Ya la cancelé'", async () => {
    jest.mocked(subscriptionService.list).mockResolvedValue({
      monthlyPen: 44.9, yearlyPen: 538.8, monthlyUsd: 0,
      subscriptions: [{ id: 1, service: "Netflix", amount: 44.9, currency: "PEN", period: "MONTHLY", lastChargeDate: "2026-11-10", nextExpectedDate: "2026-12-10", status: "ACTIVE", source: "MOVEMENTS", evidence: 3, lastEvent: "CHARGE", lastEventDate: "2026-11-10" }],
    })
    jest.mocked(subscriptionService.markCancelled).mockResolvedValue({} as never)
    await render(wrap(<SubscriptionsScreen />))
    expect(await screen.findByText("Netflix")).toBeTruthy()
    expect(screen.getByText("Activa")).toBeTruthy()
    await fireEvent.press(screen.getByText("Ya la cancelé"))
    await waitFor(() => expect(subscriptionService.markCancelled).toHaveBeenCalledWith(1))
    expect(mockToast).toHaveBeenCalledWith("Anotamos que cancelaste Netflix")
  })
})
