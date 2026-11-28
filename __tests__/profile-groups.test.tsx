import { fireEvent, render, screen } from "@testing-library/react-native"
import { router } from "expo-router"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { appRoute } from "@/lib/notifications"
import { autoRegisterService } from "@/services/autoRegisterService"
import { whatsappService } from "@/services/whatsappService"
import type { User } from "@/types/auth"
import ProfileScreen from "../app/(app)/(tabs)/profile"

jest.mock("expo-router", () => ({ router: { push: jest.fn() }, useFocusEffect: jest.fn() }))
jest.mock("@/services/autoRegisterService", () => ({
  autoRegisterService: { gmailStatus: jest.fn(), tokenStatus: jest.fn() },
}))
jest.mock("@/services/whatsappService", () => ({ whatsappService: { status: jest.fn() } }))
jest.mock("@/theme/themePreference", () => ({ useThemePreference: () => ["system", jest.fn()] }))
// La huella, la foto y la hoja de baja tienen sus propias pruebas; aqui solo importa el orden del perfil.
jest.mock("@/components/profile/BiometricsRow", () => ({ BiometricsRow: () => null }))
jest.mock("@/components/profile/UserAvatar", () => ({ UserAvatar: () => null }))
jest.mock("@/components/profile/DeleteAccountSheet", () => ({ DeleteAccountSheet: () => null }))

const student: User = {
  id: 7, name: "Valeria Quispe", email: "valeria@cashout.test", roles: ["USER"], status: "ACTIVE",
  birthDate: "2005-03-14", createdAt: "2026-09-12T15:00:00",
}
const mockAuth = { user: student, logout: jest.fn(), hasRole: (role: string) => mockAuth.user.roles.includes(role as never) }
jest.mock("@/hooks/useAuth", () => ({ useAuth: () => mockAuth }))

const auto = autoRegisterService as jest.Mocked<typeof autoRegisterService>
const whatsapp = whatsappService as jest.Mocked<typeof whatsappService>
const METRICS = { frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }
// En RNTL 14 render es asincrono.
const renderProfile = () => render(<SafeAreaProvider initialMetrics={METRICS}><ProfileScreen /></SafeAreaProvider>)

beforeEach(() => {
  jest.clearAllMocks()
  mockAuth.user = student
  auto.gmailStatus.mockResolvedValue({ available: true, connected: true, email: "valeria@gmail.com", status: "ACTIVE", lastCheckedAt: null })
  auto.tokenStatus.mockResolvedValue({ active: false, createdAt: null, lastUsedAt: null })
  whatsapp.status.mockResolvedValue({ linked: true, phone: "+51 9•• ••• 777", code: null, codeExpiresAt: null, number: "+14155238886", joinText: null })
})

describe("Perfil por apartados", () => {
  it("separa Cuenta, Seguridad, Registro automático y Zona de riesgo, como en la web", async () => {
    await renderProfile()

    for (const group of ["Cuenta", "Seguridad", "Registro automático", "Zona de riesgo"]) {
      expect(screen.getByText(group)).toBeOnTheScreen()
    }
    expect(screen.getByText("Inactiva")).toBeOnTheScreen()
    expect(await screen.findByText("Conectado")).toBeOnTheScreen()
    expect(await screen.findByText("Anotas escribiendo desde +51 9•• ••• 777")).toBeOnTheScreen()
    expect(await screen.findByText("Sin configurar")).toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Sesiones activas"))
    expect(router.push).toHaveBeenCalledWith("/settings/sessions")
  })

  it("sin el rol de estudiante no aparece el registro automático ni se consulta", async () => {
    mockAuth.user = { ...student, roles: ["ADMIN"] }
    await renderProfile()

    expect(screen.getByText("Seguridad")).toBeOnTheScreen()
    expect(screen.queryByText("Registro automático")).toBeNull()
    expect(auto.gmailStatus).not.toHaveBeenCalled()
  })

  it("los avisos de seguridad abren su ajuste, con el ancla vieja o la ruta nueva de la web", () => {
    expect(appRoute("/perfil#perfil-sesiones")).toBe("/settings/sessions")
    expect(appRoute("/perfil/sesiones")).toBe("/settings/sessions")
    expect(appRoute("/perfil#perfil-2fa")).toBe("/settings/two-factor")
    expect(appRoute("/perfil/correos")).toBe("/settings/gmail")
    expect(appRoute("/perfil")).toBe("/profile")
  })
})
