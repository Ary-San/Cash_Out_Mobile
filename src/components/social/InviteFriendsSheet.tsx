import { useState } from "react"
import { Pressable, View } from "react-native"
import { Check } from "lucide-react-native"
import { toApiError, userMessage } from "@/api/errors"
import { Button } from "@/components/ui/Button"
import { Sheet } from "@/components/ui/Sheet"
import { Text } from "@/components/ui/Text"
import { useToast } from "@/components/ui/Toast"
import { useApiQuery } from "@/hooks/useApiQuery"
import { friendService } from "@/services/friendService"
import { usePalette } from "@/theme/palette"
import type { RoomGame } from "@/types/social"

/** "Invitar amigos" a la sala: les llega un aviso con el enlace para entrar. */
export function InviteFriendsButton({ game, code }: { game: RoomGame; code: string }) {
  const toast = useToast()
  const colors = usePalette()
  const [open, setOpen] = useState(false)
  const friends = useApiQuery(["friends", open], (signal) => (open ? friendService.list(signal) : Promise.resolve(null)))
  const [chosen, setChosen] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const people = friends.data?.friends ?? []

  const send = async () => {
    setBusy(true)
    try {
      const invited = await friendService.inviteToRoom(game, code, chosen)
      toast(invited === 1 ? "Invitación enviada" : `Invitaste a ${invited} amigos`)
      setChosen([])
      setOpen(false)
    } catch (err) {
      toast(userMessage(toApiError(err)))
    }
    setBusy(false)
  }

  return (
    <>
      <Button label="Invitar amigos" variant="outline" onPress={() => setOpen(true)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={`Invitar a la sala ${code}`} locked={busy}>
        {friends.data && people.length === 0 ? <Text tone="muted" className="text-sm">Todavía no tienes amigos en Cash-Out.</Text> : null}
        <View className="gap-1">
          {people.map((p) => {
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
        </View>
        <Button label="Enviar invitación" disabled={chosen.length === 0} loading={busy} onPress={() => void send()} />
      </Sheet>
    </>
  )
}
