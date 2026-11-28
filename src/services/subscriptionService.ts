import { http } from "@/api/client"
import type { Subscription, SubscriptionList, SubscriptionScan } from "@/types/subscriptions"

/** Las suscripciones: de los correos (a pedido) y de cobros repetidos en los movimientos. */
export const subscriptionService = {
  async list(signal?: AbortSignal): Promise<SubscriptionList> {
    const { data } = await http.get<SubscriptionList>("/subscriptions", { signal })
    return data
  },

  /** Busca en Gmail los ultimos 3, 6 o 12 meses. Tarda: lee y clasifica varios correos. */
  async scan(months: 3 | 6 | 12): Promise<SubscriptionScan> {
    const { data } = await http.post<SubscriptionScan>("/subscriptions/scan", null, { params: { months }, timeout: 120_000 })
    return data
  },

  async markCancelled(id: number): Promise<Subscription> {
    const { data } = await http.post<Subscription>(`/subscriptions/${id}/cancelled`)
    return data
  },

  async dismiss(id: number): Promise<void> {
    await http.post(`/subscriptions/${id}/dismiss`)
  },
}
