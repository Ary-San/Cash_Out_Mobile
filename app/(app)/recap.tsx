import { useState } from "react"
import { Pressable, Share, View } from "react-native"
import { toApiError, userMessage } from "@/api/errors"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { Screen } from "@/components/ui/Screen"
import { ErrorState, Skeleton } from "@/components/ui/States"
import { Text } from "@/components/ui/Text"
import { useToast } from "@/components/ui/Toast"
import { useApiQuery } from "@/hooks/useApiQuery"
import { todayIso } from "@/lib/dates"
import { formatSoles } from "@/lib/format"
import { formatTokens } from "@/lib/market"
import { recapShareText } from "@/lib/recap"
import { recapService } from "@/services/recapService"
import { usePalette } from "@/theme/palette"
import type { MonthlyRecap } from "@/types/recap"

const MONTH = new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric", timeZone: "UTC" })

function shift(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7)
}

/** "Tu mes en Cash-Out": las cifras del mes y el resumen escrito por Claude, con un consejo. */
export default function RecapScreen() {
  const toast = useToast()
  const colors = usePalette()
  const current = todayIso().slice(0, 7)
  const [month, setMonth] = useState(current)
  const query = useApiQuery(["recap", month], (signal) => recapService.get(month, signal))
  const [written, setWritten] = useState<MonthlyRecap | null>(null)
  const [busy, setBusy] = useState(false)
  const data = written?.month === month ? written : query.data
  const monthName = MONTH.format(new Date(`${month}-01T00:00:00Z`))
  const oldest = shift(current, -11)

  const generate = async () => {
    setBusy(true)
    try {
      setWritten(await recapService.generate(month))
    } catch (err) {
      toast(userMessage(toApiError(err)))
    }
    setBusy(false)
  }

  const f = data?.facts
  return (
    <Screen title="Tu mes en Cash-Out" subtitle={monthName.replace(/^./, (c) => c.toUpperCase())} back onRefresh={query.reload} refreshing={query.isRefreshing}>
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button label="Mes anterior" variant="outline" disabled={month <= oldest} onPress={() => setMonth(shift(month, -1))} />
        </View>
        <View className="flex-1">
          <Button label="Mes siguiente" variant="outline" disabled={month >= current} onPress={() => setMonth(shift(month, 1))} />
        </View>
      </View>
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : null}
      {query.isLoading ? <Skeleton height={240} /> : null}
      {f && f.movements === 0 ? <Text tone="muted" className="text-sm">No hay movimientos en este mes. Anota algunos y vuelve.</Text> : null}
      {f && f.movements > 0 && data ? (
        <>
          <View className="flex-row flex-wrap gap-3">
            <Stat label="Entró" value={formatSoles(f.income)} />
            <Stat label="Gastaste" value={formatSoles(f.expense)} />
            <Stat label={f.net >= 0 ? "Ahorraste" : "Gastaste de más"} value={`${formatSoles(Math.abs(f.net))}${f.savedPercent !== null && f.net >= 0 ? ` · ${f.savedPercent} %` : ""}`} />
            <Stat label="Fichas ganadas" value={formatTokens(f.tokensEarned)} />
          </View>

          <Card className="gap-3 p-5" aria-live="polite">
            <Text weight="semibold" className="text-[15px]">Tu resumen</Text>
            {data.recap ? (
              <>
                <Text weight="semibold" className="text-xl">{data.recap.headline}</Text>
                {data.recap.paragraphs.map((p, i) => (
                  <Text key={i} className="text-sm leading-6">{p}</Text>
                ))}
                <View className="rounded-xl bg-accent p-3">
                  <Text className="text-sm">
                    <Text weight="semibold" className="text-sm">Para el próximo mes: </Text>
                    {data.recap.tip}
                  </Text>
                </View>
                <Button label="Compartir (sin montos)" variant="outline" onPress={() => void Share.share({ message: recapShareText(f, monthName) })} />
              </>
            ) : (
              <Text tone="muted" className="text-sm">
                {data.available ? "Toca «Escribir mi resumen» y en unos segundos lo tienes." : "El resumen escrito no está disponible ahora. Tus cifras sí."}
              </Text>
            )}
            {data.canGenerate ? (
              <Button label={data.recap ? "Escribir de nuevo" : "Escribir mi resumen"} variant={data.recap ? "outline" : "primary"} loading={busy} onPress={() => void generate()} />
            ) : null}
          </Card>

          {f.categories.length > 0 ? (
            <Card className="gap-3 p-5">
              <Text weight="semibold" className="text-[15px]">En qué se te fue</Text>
              {f.categories.map((c) => (
                <View key={c.category} className="gap-1" accessible accessibilityLabel={`${c.name}: ${formatSoles(c.spent)}, ${c.share} %${c.change !== null ? `, ${c.change > 0 ? "+" : ""}${c.change} % frente al mes anterior` : ""}`}>
                  <View className="flex-row justify-between gap-2">
                    <Text className="text-sm">{c.name}{c.overBudget ? " · pasó su presupuesto" : ""}</Text>
                    <Text tone="muted" className="text-[13px]">
                      {c.share} %{c.change !== null ? ` (${c.change > 0 ? "+" : ""}${c.change} %)` : ""}
                    </Text>
                  </View>
                  <View className="h-2 overflow-hidden rounded-full bg-muted">
                    <View className="h-full rounded-full" style={{ width: `${c.share}%`, backgroundColor: colors.accentInk }} />
                  </View>
                </View>
              ))}
              <Text tone="muted" className="text-xs">Entre paréntesis, el cambio frente al mes anterior.</Text>
            </Card>
          ) : null}
        </>
      ) : null}
    </Screen>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Pressable accessible accessibilityLabel={`${label}: ${value}`} className="min-w-[45%] flex-1 rounded-xl border border-border p-3">
      <Text tone="muted" className="text-xs">{label}</Text>
      <Text weight="semibold" className="text-base">{value}</Text>
    </Pressable>
  )
}
