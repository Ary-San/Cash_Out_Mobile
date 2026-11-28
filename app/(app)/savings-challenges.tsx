import { useState } from "react"
import { Pressable, View } from "react-native"
import { Check, PiggyBank } from "lucide-react-native"
import { toApiError, userMessage } from "@/api/errors"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { DatePickerField } from "@/components/ui/DatePickerField"
import { Field } from "@/components/ui/Field"
import { Screen } from "@/components/ui/Screen"
import { Sheet } from "@/components/ui/Sheet"
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States"
import { Text } from "@/components/ui/Text"
import { useToast } from "@/components/ui/Toast"
import { useApiQuery } from "@/hooks/useApiQuery"
import { todayIso } from "@/lib/dates"
import { formatSoles } from "@/lib/format"
import { challengeService } from "@/services/challengeService"
import { friendService } from "@/services/friendService"
import { usePalette } from "@/theme/palette"
import type { SavingsChallenge } from "@/types/social"

/**
 * Retos de ahorro con amigos: cada uno cumple la meta con lo suyo (lo que entra menos
 * lo que sale en esas fechas). De los demas solo se ve el porcentaje.
 */
export default function SavingsChallengesScreen() {
  const toast = useToast()
  const colors = usePalette()
  const list = useApiQuery(["savings-challenges"], (signal) => challengeService.savings(signal))
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState<number | null>(null)

  const respond = async (c: SavingsChallenge, accept: boolean) => {
    setBusy(c.id)
    try {
      await challengeService.respondSavings(c.id, accept)
      toast(accept ? "¡Te uniste al reto!" : "Reto rechazado")
      list.reload()
    } catch (err) {
      toast(userMessage(toApiError(err)))
    }
    setBusy(null)
  }

  const visible = (list.data ?? []).filter((c) => c.myStatus !== "DECLINED")

  return (
    <Screen title="Retos de ahorro" subtitle="Tus amigos ven tu porcentaje, nunca tu monto" back onRefresh={list.reload} refreshing={list.isRefreshing}>
      <Button label="Nuevo reto" onPress={() => setCreating(true)} />
      {list.error ? <ErrorState error={list.error} onRetry={list.reload} /> : null}
      {list.isLoading ? <Skeleton height={160} /> : null}
      {list.data && visible.length === 0 ? (
        <EmptyState icon={PiggyBank} title="Todavía no tienes retos" message="Crea uno e invita a tus amigos: «Ahorrar S/ 200 en diciembre»." />
      ) : null}
      {visible.map((c) => (
        <Card key={c.id} className="gap-3 p-5">
          <View>
            <Text weight="semibold" className="text-[15px]">{c.title}</Text>
            <Text tone="muted" className="text-xs">
              Meta {formatSoles(c.target)} · {c.finished ? "Terminó" : c.daysLeft === 0 ? "Termina hoy" : `Quedan ${c.daysLeft} días`}
            </Text>
          </View>
          {c.myStatus === "INVITED" ? (
            <View className="flex-row gap-2">
              <Button label="Unirme" loading={busy === c.id} onPress={() => void respond(c, true)} />
              <Button label="No, gracias" variant="outline" onPress={() => void respond(c, false)} />
            </View>
          ) : null}
          {c.members.map((m) => (
            <View key={m.userId} className="gap-1" accessible accessibilityLabel={`${m.me ? "Tú" : m.name}: ${m.percent} %${m.completed ? ", cumplió" : ""}`}>
              <View className="flex-row justify-between gap-2">
                <Text weight={m.me ? "semibold" : "regular"} className="text-sm">
                  {m.me ? "Tú" : m.name}
                  {m.status === "INVITED" ? " (invitado)" : ""}
                  {m.completed ? " 🏆" : ""}
                </Text>
                <Text tone="muted" className="text-[13px]">
                  {m.me && m.saved !== null ? `${formatSoles(m.saved)} · ` : ""}
                  {m.percent} %
                </Text>
              </View>
              <View className="h-2 overflow-hidden rounded-full bg-muted">
                <View className="h-full rounded-full" style={{ width: `${Math.min(m.percent, 100)}%`, backgroundColor: m.completed ? colors.income : colors.accentInk }} />
              </View>
            </View>
          ))}
        </Card>
      ))}
      <NewChallengeSheet
        visible={creating}
        onClose={() => setCreating(false)}
        onSaved={() => {
          setCreating(false)
          list.reload()
        }}
      />
    </Screen>
  )
}

function NewChallengeSheet({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const colors = usePalette()
  const friends = useApiQuery(["friends", visible], (signal) => (visible ? friendService.list(signal) : Promise.resolve(null)))
  const [title, setTitle] = useState("")
  const [target, setTarget] = useState("")
  const [endsOn, setEndsOn] = useState(todayIso())
  const [chosen, setChosen] = useState<number[]>([])
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      await challengeService.createSavings({ title: title.trim(), target: Number(target.replace(",", ".")), endsOn, friendIds: chosen })
      toast("Reto creado: les avisamos a tus amigos")
      setTitle("")
      setTarget("")
      setChosen([])
      onSaved()
    } catch (err) {
      toast(userMessage(toApiError(err)))
    }
    setSaving(false)
  }

  return (
    <Sheet visible={visible} onClose={onClose} title="Nuevo reto de ahorro" locked={saving}>
      <Field label="Nombre del reto" placeholder="Ej.: Ahorrar S/ 200 en diciembre" maxLength={80} value={title} onChangeText={setTitle} />
      <Field label="Meta de cada uno (S/)" keyboardType="decimal-pad" value={target} onChangeText={setTarget} />
      <DatePickerField label="Hasta" value={endsOn} onChange={setEndsOn} fallback={todayIso()} min={todayIso()} />
      <Text weight="semibold" className="text-sm">Invita a</Text>
      {friends.data && friends.data.friends.length === 0 ? <Text tone="muted" className="text-sm">Primero agrega amigos.</Text> : null}
      {friends.data?.friends.map((p) => {
        const on = chosen.includes(p.userId)
        return (
          <Pressable
            key={p.userId}
            role="checkbox"
            aria-checked={on}
            onPress={() => setChosen((list) => (on ? list.filter((x) => x !== p.userId) : [...list, p.userId]))}
            className="min-h-11 flex-row items-center gap-3"
          >
            <View className={`size-5 items-center justify-center rounded border-2 ${on ? "border-primary bg-primary" : "border-border"}`}>
              {on ? <Check size={14} color={colors.background} /> : null}
            </View>
            <Text className="text-sm">{p.name}</Text>
          </Pressable>
        )
      })}
      <Button label="Crear reto" disabled={chosen.length === 0 || !title.trim()} loading={saving} onPress={() => void save()} />
    </Sheet>
  )
}
