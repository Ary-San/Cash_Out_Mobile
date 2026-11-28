import { useState } from "react"
import { View } from "react-native"
import { Repeat } from "lucide-react-native"
import { toApiError, userMessage } from "@/api/errors"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { Screen } from "@/components/ui/Screen"
import { Segmented } from "@/components/ui/Segmented"
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States"
import { Text } from "@/components/ui/Text"
import { useToast } from "@/components/ui/Toast"
import { useApiQuery } from "@/hooks/useApiQuery"
import { formatSoles } from "@/lib/format"
import { subscriptionService } from "@/services/subscriptionService"
import type { Subscription, SubscriptionStatus } from "@/types/subscriptions"

const STATUS: Record<SubscriptionStatus, { label: string; tone: "income" | "destructive" | "warning" | "muted" }> = {
  ACTIVE: { label: "Activa", tone: "income" },
  PAYMENT_FAILED: { label: "Pago rechazado", tone: "destructive" },
  MAYBE_EXPIRED: { label: "Posiblemente vencida", tone: "warning" },
  CANCELLED: { label: "Cancelada", tone: "muted" },
}
const PERIOD = { MONTHLY: "al mes", YEARLY: "al año", WEEKLY: "a la semana", UNKNOWN: "" } as const
const MONTHS: { value: "3" | "6" | "12"; label: string }[] = [
  { value: "3", label: "3 meses" },
  { value: "6", label: "6 meses" },
  { value: "12", label: "12 meses" },
]
const EVENT: Record<NonNullable<Subscription["lastEvent"]>, string> = {
  CHARGE: "cobro",
  RENEWAL_NOTICE: "aviso de renovación",
  TRIAL_END: "fin de la prueba gratis",
  PAYMENT_FAILED: "pago rechazado",
  CANCELLED: "cancelación",
}
const DAY = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "UTC" })
const usd = (n: number) => `US$ ${n.toFixed(2)}`
const money = (s: Subscription) => (s.amount === null ? "Monto sin leer" : s.currency === "USD" ? usd(s.amount) : formatSoles(s.amount))
const day = (iso: string) => DAY.format(new Date(`${iso}T00:00:00Z`))

/** Suscripciones: de los correos (a pedido) y de cobros repetidos en los movimientos. */
export default function SubscriptionsScreen() {
  const toast = useToast()
  const query = useApiQuery(["subscriptions"], (signal) => subscriptionService.list(signal))
  const [months, setMonths] = useState<"3" | "6" | "12">("12")
  const [scanning, setScanning] = useState(false)
  const [busy, setBusy] = useState<number | null>(null)

  const scan = async () => {
    setScanning(true)
    try {
      const result = await subscriptionService.scan(Number(months) as 3 | 6 | 12)
      toast(result.found === 0 ? `Revisamos ${result.mailsRead} correos y no encontramos suscripciones.` : `Revisamos ${result.mailsRead} correos: ${result.found} suscripciones.`)
      query.reload()
    } catch (err) {
      toast(userMessage(toApiError(err)))
    }
    setScanning(false)
  }

  const act = async (s: Subscription, action: () => Promise<unknown>, done: string) => {
    setBusy(s.id)
    try {
      await action()
      toast(done)
      query.reload()
    } catch (err) {
      toast(userMessage(toApiError(err)))
    }
    setBusy(null)
  }

  const data = query.data
  return (
    <Screen title="Suscripciones" subtitle="Cuánto se te va al mes y cuándo te cobran" back onRefresh={query.reload} refreshing={query.isRefreshing}>
      {data && (data.monthlyPen > 0 || data.monthlyUsd > 0) ? (
        <Card className="flex-row gap-4 p-5">
          <View className="flex-1">
            <Text tone="muted" className="text-xs">Al mes</Text>
            <Text weight="semibold" className="text-lg">{formatSoles(data.monthlyPen)}</Text>
            {data.monthlyUsd > 0 ? <Text tone="muted" className="text-xs">+ {usd(data.monthlyUsd)}</Text> : null}
          </View>
          <View className="flex-1">
            <Text tone="muted" className="text-xs">Al año</Text>
            <Text weight="semibold" className="text-lg">{formatSoles(data.yearlyPen)}</Text>
          </View>
        </Card>
      ) : null}

      <Card className="gap-3 p-5">
        <Text weight="semibold" className="text-[15px]">Buscar en tus correos</Text>
        <Text tone="muted" className="text-[13px] leading-5">
          Revisamos en tu Gmail los recibos de los servicios y los avisos de consumo de tu banco, y cruzamos con tus movimientos.
          No guardamos ningún correo: solo el servicio, el monto y las fechas.
        </Text>
        <Segmented label="Cuántos meses revisar" options={MONTHS} value={months} onChange={setMonths} />
        <Button label="Buscar mis suscripciones" loading={scanning} onPress={() => void scan()} />
        <Text tone="muted" className="text-xs">Sin Gmail igual detectamos los cobros que se repiten en tus movimientos.</Text>
      </Card>

      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : null}
      {query.isLoading ? <Skeleton height={160} /> : null}
      {data && data.subscriptions.length === 0 ? (
        <EmptyState icon={Repeat} title="Todavía no encontramos suscripciones" message="Busca en tus correos o sigue anotando tus gastos: cuando un cobro se repita cada mes, aparecerá aquí." />
      ) : null}
      {data?.subscriptions.map((s) => (
        <Card key={s.id} className="gap-2 p-5">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1">
              <Text weight="semibold" className="text-[15px]">{s.service}</Text>
              <Text className="text-sm">{money(s)} <Text tone="muted" className="text-sm">{PERIOD[s.period]}</Text></Text>
            </View>
            <Text tone={STATUS[s.status].tone} weight="semibold" className="text-[13px]">{STATUS[s.status].label}</Text>
          </View>
          <Text tone="muted" className="text-xs">
            {s.lastChargeDate
              ? `Último cobro: ${day(s.lastChargeDate)} · `
              : s.lastEventDate && s.lastEvent
                ? `Último ${s.source === "EMAIL" ? "correo" : "movimiento"}: ${day(s.lastEventDate)} (${EVENT[s.lastEvent]}) · `
                : ""}
            {s.nextExpectedDate ? `Próximo: ${day(s.nextExpectedDate)} · ` : ""}
            {s.source === "EMAIL" ? "De tus correos" : "De tus movimientos"}
          </Text>
          {s.status === "PAYMENT_FAILED" ? <Text tone="destructive" className="text-xs">No pudieron cobrarte: revisa tu tarjeta en ese servicio.</Text> : null}
          <View className="flex-row flex-wrap gap-2">
            {s.status !== "CANCELLED" ? (
              <Button label="Ya la cancelé" variant="outline" loading={busy === s.id} onPress={() => void act(s, () => subscriptionService.markCancelled(s.id), `Anotamos que cancelaste ${s.service}`)} />
            ) : null}
            <Button label="No es suscripción" variant="outline" onPress={() => void act(s, () => subscriptionService.dismiss(s.id), "Listo, no la mostraremos más")} />
          </View>
        </Card>
      ))}
    </Screen>
  )
}
