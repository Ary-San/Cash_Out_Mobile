import { useEffect } from "react"
import { router } from "expo-router"
import * as Notifications from "expo-notifications"
import { appRoute } from "@/lib/notifications"
import { pushAvailable, registerPush } from "@/lib/push"

/**
 * Con la sesion abierta: registra este celular para las notificaciones y, al tocar
 * una, lleva a su pantalla (tambien si la app estaba cerrada y se abrio con ella).
 */
export function usePushNotifications(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn || !pushAvailable()) return
    void registerPush()

    const open = (response: Notifications.NotificationResponse | null) => {
      const link = response?.notification.request.content.data?.link
      const route = typeof link === "string" ? appRoute(link) : null
      if (route) router.push(route)
    }
    void Notifications.getLastNotificationResponseAsync().then(open)
    const subscription = Notifications.addNotificationResponseReceivedListener(open)
    return () => subscription.remove()
  }, [signedIn])
}
