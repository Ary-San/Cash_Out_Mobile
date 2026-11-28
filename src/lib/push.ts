import { Platform } from "react-native"
import Constants, { ExecutionEnvironment } from "expo-constants"
import * as Device from "expo-device"
import * as Notifications from "expo-notifications"
import { AndroidImportance } from "expo-notifications"
import * as SecureStore from "expo-secure-store"
import { http } from "@/api/client"

const STORED = "cashout.push-token"

/**
 * Las notificaciones push solo existen en la app instalada (APK o build de iOS):
 * Expo Go ya no las recibe y la web no las tiene. En esos casos no se hace nada.
 */
export function pushAvailable(): boolean {
  return Platform.OS !== "web" && Device.isDevice && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
}

// Con la app abierta, el aviso tambien se muestra arriba (si no, solo sonaria la campanita).
if (pushAvailable()) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  })
}

/**
 * Pide permiso (la primera vez) y registra el token de este celular en el backend,
 * atado a la sesion abierta. Si la persona dice que no, la campanita sigue igual.
 */
export async function registerPush(): Promise<string | null> {
  if (!pushAvailable()) return null
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", { name: "Avisos de Cash-Out", importance: AndroidImportance.DEFAULT })
    }
    let { status } = await Notifications.getPermissionsAsync()
    if (status !== "granted") {
      status = (await Notifications.requestPermissionsAsync()).status
    }
    if (status !== "granted") return null
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)
    await http.post("/users/me/push-tokens", { token, platform: Platform.OS })
    await SecureStore.setItemAsync(STORED, token)
    return token
  } catch {
    // Sin push no se rompe nada: los avisos siguen en la campanita.
    return null
  }
}

/** Al cerrar sesion: este celular deja de recibir los avisos de la cuenta. */
export async function unregisterPush(): Promise<void> {
  if (!pushAvailable()) return
  try {
    const token = await SecureStore.getItemAsync(STORED)
    if (token) {
      await http.post("/users/me/push-tokens/remove", { token })
      await SecureStore.deleteItemAsync(STORED)
    }
  } catch {
    // Si falla, igual se cierra la sesion: el backend no le manda nada a una sesion cerrada.
  }
}
