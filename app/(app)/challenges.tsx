import { useCallback, useRef, useState } from "react"
import { Pressable, View } from "react-native"
import { router, useFocusEffect } from "expo-router"
import { ChevronRight, Swords } from "lucide-react-native"
import { toApiError, userMessage } from "@/api/errors"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { Screen } from "@/components/ui/Screen"
import { EmptyState, ErrorState } from "@/components/ui/States"
import { Text } from "@/components/ui/Text"
import { useToast } from "@/components/ui/Toast"
import { useApiQuery } from "@/hooks/useApiQuery"
import { challengeStatus } from "@/lib/social"
import { challengeService } from "@/services/challengeService"
import { friendService } from "@/services/friendService"
import { usePalette } from "@/theme/palette"

/** Desafios de ¿Sube o baja? entre amigos: los mismos 5 casos, cada uno cuando pueda. */
export default function ChallengesScreen() {
  const toast = useToast()
  const colors = usePalette()
  const list = useApiQuery(["challenges"], (signal) => challengeService.list(signal))
  const friends = useApiQuery(["friends"], (signal) => friendService.list(signal))
  const [friendId, setFriendId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)

  // Al volver de jugar, la lista tiene que mostrar el resultado.
  const firstFocus = useRef(true)
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) firstFocus.current = false
      else list.reload()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  )

  const create = async () => {
    if (friendId === null) return
    setBusy(true)
    try {
      const challenge = await challengeService.create(friendId)
      toast(`Desafío enviado a ${challenge.opponentName}. Juega tu parte.`)
      router.push({ pathname: "/challenge/[id]", params: { id: challenge.id } })
    } catch (err) {
      toast(userMessage(toApiError(err)))
    }
    setBusy(false)
  }

  const people = friends.data?.friends ?? []

  return (
    <Screen title="Desafíos" subtitle="¿Sube o baja? con los mismos 5 casos" back onRefresh={list.reload} refreshing={list.isRefreshing}>
      <Card className="gap-3 p-5">
        <Text weight="semibold" className="text-[15px]">¿A quién retas?</Text>
        {friends.data && people.length === 0 ? <Text tone="muted" className="text-sm">Primero agrega amigos.</Text> : null}
        <View role="radiogroup" aria-label="Amigo a desafiar" className="flex-row flex-wrap gap-2">
          {people.map((p) => (
            <Pressable
              key={p.userId}
              role="radio"
              aria-checked={friendId === p.userId}
              onPress={() => setFriendId(p.userId)}
              className={`min-h-10 justify-center rounded-full border px-3.5 ${friendId === p.userId ? "border-primary bg-primary" : "border-border"}`}
            >
              <Text tone={friendId === p.userId ? "inverse" : "default"} className="text-sm">{p.name}</Text>
            </Pressable>
          ))}
        </View>
        <Button label="Desafiar" disabled={friendId === null} loading={busy} onPress={() => void create()} />
      </Card>

      {list.error ? <ErrorState error={list.error} onRetry={list.reload} /> : null}
      {list.data && list.data.length === 0 ? (
        <EmptyState icon={Swords} title="Todavía no hay desafíos" message="Elige un amigo arriba y lánzale el primero." />
      ) : null}
      {list.data?.map((c) => (
        <Pressable
          key={c.id}
          role="link"
          aria-label={`${c.sentByMe ? `Retaste a ${c.opponentName}` : `${c.opponentName} te retó`}. ${challengeStatus(c)}`}
          onPress={() => router.push({ pathname: "/challenge/[id]", params: { id: c.id } })}
          className="active:opacity-80"
        >
          <Card className="min-h-14 flex-row items-center gap-3 py-3">
            <View className="flex-1">
              <Text weight="semibold" className="text-sm">{c.sentByMe ? `Retaste a ${c.opponentName}` : `${c.opponentName} te retó`}</Text>
              <Text tone={c.status === "PENDING" && c.myTurn ? "accent" : "muted"} className="text-xs">{challengeStatus(c)}</Text>
            </View>
            <ChevronRight size={18} color={colors.mutedForeground} />
          </Card>
        </Pressable>
      ))}
    </Screen>
  )
}
