import { useCallback, useState } from "react"
import { Pressable, Share, Switch, View } from "react-native"
import QRCode from "react-native-qrcode-svg"
import { router, useLocalSearchParams } from "expo-router"
import { ChevronRight } from "lucide-react-native"
import { toApiError, userMessage } from "@/api/errors"
import { SocialCardView } from "@/components/social/SocialCardView"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { Field } from "@/components/ui/Field"
import { Screen } from "@/components/ui/Screen"
import { ErrorState, Skeleton } from "@/components/ui/States"
import { Text } from "@/components/ui/Text"
import { useToast } from "@/components/ui/Toast"
import { useApiQuery } from "@/hooks/useApiQuery"
import { confirmAction } from "@/lib/confirm"
import { formatTokens } from "@/lib/market"
import { friendLink } from "@/lib/social"
import { friendService } from "@/services/friendService"
import { usePalette } from "@/theme/palette"
import type { FriendPerson } from "@/types/social"

/** Amigos: tu codigo y su QR, agregar por codigo, solicitudes, ranking semanal y tu tarjeta. */
export default function FriendsScreen() {
  const params = useLocalSearchParams<{ codigo?: string }>()
  const toast = useToast()
  const colors = usePalette()
  const me = useApiQuery(["social-me"], (signal) => friendService.me(signal))
  const friends = useApiQuery(["friends"], (signal) => friendService.list(signal))
  const ranking = useApiQuery(["friends-ranking"], (signal) => friendService.ranking(signal))
  const [code, setCode] = useState(params.codigo ?? "")
  const [busy, setBusy] = useState<string | null>(null)
  const reload = useCallback(() => {
    me.reload()
    friends.reload()
    ranking.reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const act = async (key: string, action: () => Promise<unknown>, done: string) => {
    setBusy(key)
    try {
      await action()
      toast(done)
      reload()
      return true
    } catch (err) {
      toast(userMessage(toApiError(err)))
      return false
    } finally {
      setBusy(null)
    }
  }

  const ask = async (person: FriendPerson, block: boolean) => {
    const ok = await confirmAction({
      title: block ? `¿Bloquear a ${person.name}?` : `¿Eliminar a ${person.name}?`,
      message: block ? "Deja de ser tu amigo y ya no podrá mandarte solicitudes. No le avisamos." : "Dejan de ver sus tarjetas. Pueden volver a agregarse con el código.",
      confirmLabel: block ? "Bloquear" : "Eliminar",
      destructive: true,
    })
    if (ok) {
      await act(`f-${person.userId}`, () => (block ? friendService.block(person.userId) : friendService.remove(person.userId)), block ? `Bloqueaste a ${person.name}` : `Eliminaste a ${person.name}`)
    }
  }

  const list = friends.data

  return (
    <Screen title="Amigos" subtitle="Compara fichas ganadas jugando y mira sus insignias" back onRefresh={reload} refreshing={me.isRefreshing}>
      {me.error ? <ErrorState error={me.error} onRetry={reload} /> : null}
      {me.isLoading ? <Skeleton height={200} /> : null}
      {me.data ? (
        <Card className="items-center gap-3 p-5">
          <Text weight="semibold" className="self-start text-[15px]">Tu código</Text>
          <View className="rounded-2xl bg-white p-3" accessible accessibilityLabel="Código QR para agregarte como amigo">
            <QRCode value={friendLink(me.data.code)} size={150} color="#181928" backgroundColor="#ffffff" />
          </View>
          <Text weight="semibold" className="text-2xl tracking-[4px]" accessibilityLabel={`Tu código es ${me.data.code.split("").join(" ")}`}>
            {me.data.code}
          </Text>
          <Button
            label="Compartir mi código"
            variant="outline"
            onPress={() => void Share.share({ message: `Agrégame en Cash-Out con mi código ${me.data?.code}: ${friendLink(me.data?.code ?? "")}` })}
          />
          <View className="min-h-11 w-full flex-row items-center justify-between">
            <Text className="flex-1 text-sm">Mis amigos pueden ver mi tarjeta</Text>
            <Switch
              value={me.data.visible}
              disabled={busy === "visible"}
              accessibilityLabel="Mis amigos pueden ver mi tarjeta"
              trackColor={{ true: colors.primary, false: colors.border }}
              onValueChange={(visible) => void act("visible", () => friendService.setVisible(visible), visible ? "Tus amigos ya ven tu tarjeta" : "Escondiste tu tarjeta")}
            />
          </View>
        </Card>
      ) : null}

      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button label="Desafíos" variant="outline" onPress={() => router.push("/challenges")} />
        </View>
        <View className="flex-1">
          <Button label="Retos de ahorro" variant="outline" onPress={() => router.push("/savings-challenges")} />
        </View>
      </View>

      <Card className="gap-3 p-5">
        <Text weight="semibold" className="text-[15px]">Agregar un amigo</Text>
        <Field
          label="Código de tu amigo"
          placeholder="Ej.: K7M2Q9XA"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          value={code}
          onChangeText={setCode}
        />
        <Button
          label="Enviar solicitud"
          disabled={!code.trim()}
          loading={busy === "request"}
          onPress={() => void act("request", () => friendService.request(code), "Solicitud enviada").then((ok) => ok && setCode(""))}
        />
        {list && list.incoming.length > 0 ? (
          <View className="gap-2 pt-1">
            <Text weight="semibold" className="text-sm">Te quieren agregar</Text>
            {list.incoming.map((r) => (
              <View key={r.id} className="gap-2 rounded-xl border border-border p-3">
                <Text weight="semibold" className="text-sm">{r.name}</Text>
                <View className="flex-row gap-2">
                  <Button label="Aceptar" loading={busy === `in-${r.id}`} onPress={() => void act(`in-${r.id}`, () => friendService.accept(r.id), `${r.name} ya es tu amigo`)} />
                  <Button label="Rechazar" variant="outline" onPress={() => void act(`in-${r.id}`, () => friendService.reject(r.id), "Solicitud rechazada")} />
                </View>
              </View>
            ))}
          </View>
        ) : null}
        {list && list.outgoing.length > 0 ? (
          <View className="gap-1 pt-1">
            <Text tone="muted" className="text-sm">Esperando respuesta</Text>
            {list.outgoing.map((r) => (
              <View key={r.id} className="min-h-11 flex-row items-center justify-between">
                <Text className="text-sm">{r.name}</Text>
                <Pressable role="button" onPress={() => void act(`out-${r.id}`, () => friendService.remove(r.userId), "Solicitud cancelada")} className="min-h-11 justify-center">
                  <Text tone="accent" className="text-[13px]">Cancelar</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      <Card className="gap-2 p-5">
        <Text weight="semibold" className="text-[15px]">Ranking de la semana</Text>
        <Text tone="muted" className="text-xs">Fichas ganadas jugando desde el lunes: minijuegos, salas y carreras.</Text>
        {ranking.data && ranking.data.rows.length > 1 ? (
          ranking.data.rows.map((row) => (
            <View key={row.userId} className={`min-h-10 flex-row items-center gap-3 rounded-lg px-2 ${row.me ? "bg-accent/50" : ""}`}>
              <Text tone="muted" className="w-5 text-right text-sm">{row.position}</Text>
              <Text weight={row.me ? "semibold" : "regular"} className="flex-1 text-sm">{row.me ? `${row.name} (tú)` : row.name}</Text>
              <Text className="text-sm">{formatTokens(row.tokens)}</Text>
            </View>
          ))
        ) : ranking.data ? (
          <Text tone="muted" className="text-sm">Agrega amigos para competir. Por ahora llevas {formatTokens(ranking.data.rows[0]?.tokens ?? 0)}.</Text>
        ) : null}
      </Card>

      <Card className="gap-1 p-5">
        <Text weight="semibold" className="text-[15px]">Tus amigos ({list?.friends.length ?? 0})</Text>
        {list && list.friends.length === 0 ? <Text tone="muted" className="text-sm">Comparte tu código para empezar.</Text> : null}
        {list?.friends.map((person) => (
          <View key={person.userId} className="gap-1 border-t border-border py-2">
            <Pressable
              role="link"
              aria-label={`Ver la tarjeta de ${person.name}`}
              onPress={() => router.push({ pathname: "/friend/[id]", params: { id: person.userId } })}
              className="min-h-11 flex-row items-center gap-2"
            >
              <Text weight="semibold" className="flex-1 text-sm">{person.name}</Text>
              <ChevronRight size={18} color={colors.mutedForeground} />
            </Pressable>
            <View className="flex-row gap-4">
              <Pressable role="button" onPress={() => void ask(person, false)} className="min-h-9 justify-center">
                <Text tone="muted" className="text-[13px]">Eliminar</Text>
              </Pressable>
              <Pressable role="button" onPress={() => void ask(person, true)} className="min-h-9 justify-center">
                <Text tone="destructive" className="text-[13px]">Bloquear</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </Card>

      {me.data ? <SocialCardView card={me.data.card} mine /> : null}
    </Screen>
  )
}
