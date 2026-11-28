import { View } from "react-native"
import { EyeOff, Flame } from "lucide-react-native"
import { Card } from "@/components/ui/Card"
import { Text } from "@/components/ui/Text"
import { initials } from "@/lib/format"
import { formatTokens } from "@/lib/market"
import { usePalette } from "@/theme/palette"
import type { SocialCard, TokenSource } from "@/types/social"

const SOURCES: { key: TokenSource; label: string }[] = [
  { key: "MOVEMENTS", label: "Anotando movimientos" },
  { key: "GOALS", label: "Metas cumplidas" },
  { key: "GAMES", label: "Minijuegos" },
  { key: "PODIUMS", label: "Podios en salas" },
  { key: "RACES", label: "Carreras" },
]

const days = (n: number) => `${n} ${n === 1 ? "día" : "días"}`

/** La tarjeta social: fichas ganadas, racha, insignias y juegos. Nunca saldo ni movimientos. */
export function SocialCardView({ card, mine = false }: { card: SocialCard; mine?: boolean }) {
  const colors = usePalette()
  if (card.hidden) {
    return (
      <Card className="flex-row items-center gap-3 p-5">
        <EyeOff size={20} color={colors.mutedForeground} />
        <Text tone="muted" className="flex-1 text-sm">{card.name} prefirió no mostrar su tarjeta.</Text>
      </Card>
    )
  }
  const sources = card.sources ?? ({} as Record<TokenSource, number>)
  const top = Math.max(1, ...SOURCES.map((s) => sources[s.key] ?? 0))

  return (
    <Card className="gap-5 p-5">
      <View className="flex-row items-center gap-3">
        <View className="size-12 items-center justify-center rounded-full bg-accent">
          <Text weight="semibold" tone="accent">{initials(card.name)}</Text>
        </View>
        <View className="flex-1">
          <Text weight="semibold" className="text-[15px]">{mine ? "Así te ven tus amigos" : card.name}</Text>
          <Text tone="muted" className="text-xs">Solo fichas ganadas, racha, insignias y juegos.</Text>
        </View>
      </View>

      <View className="flex-row flex-wrap gap-3">
        <Stat label="Fichas este mes" value={formatTokens(card.monthEarned)} />
        <Stat label="Fichas en total" value={formatTokens(card.totalEarned)} />
        <Stat label="Racha" value={days(card.streak)} icon />
        <Stat label="Mejor racha" value={days(card.bestStreak)} />
      </View>

      <View className="gap-2">
        <Text weight="semibold" className="text-sm">De dónde salieron las fichas</Text>
        {SOURCES.map((s) => {
          const value = sources[s.key] ?? 0
          return (
            <View key={s.key} className="gap-1" accessible accessibilityLabel={`${s.label}: ${formatTokens(value)}`}>
              <View className="flex-row justify-between">
                <Text tone="muted" className="text-[13px]">{s.label}</Text>
                <Text className="text-[13px]">{formatTokens(value)}</Text>
              </View>
              <View className="h-2 overflow-hidden rounded-full bg-muted">
                <View className="h-full rounded-full" style={{ width: `${(value / top) * 100}%`, backgroundColor: colors.accentInk }} />
              </View>
            </View>
          )
        })}
      </View>

      <View className="gap-2">
        <Text weight="semibold" className="text-sm">Insignias ({card.badges.length})</Text>
        {card.badges.length === 0 ? (
          <Text tone="muted" className="text-sm">{mine ? "Todavía no ganas ninguna: anota tu primer movimiento." : "Todavía no gana ninguna."}</Text>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {card.badges.map((badge) => (
              <View key={badge.key} accessible accessibilityLabel={`${badge.title}: ${badge.description}`} className="rounded-full border border-border px-3 py-1">
                <Text className="text-[13px]">{badge.title}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <View className="gap-1.5">
        <Text weight="semibold" className="text-sm">Juegos</Text>
        <Text tone="muted" className="text-[13px]">
          {card.raceWins} {card.raceWins === 1 ? "carrera ganada" : "carreras ganadas"} · {card.podiums} {card.podiums === 1 ? "podio" : "podios"} en salas
        </Text>
        {card.games.map((game) => (
          <View key={game.title} className="flex-row justify-between gap-3">
            <Text className="flex-1 text-[13px]">{game.title}</Text>
            <Text tone="muted" className="text-[13px]">Mejor {game.bestScore} · {game.plays} {game.plays === 1 ? "partida" : "partidas"}</Text>
          </View>
        ))}
      </View>
    </Card>
  )
}

function Stat({ label, value, icon = false }: { label: string; value: string; icon?: boolean }) {
  const colors = usePalette()
  return (
    <View className="min-w-[45%] flex-1 rounded-xl border border-border p-3" accessible accessibilityLabel={`${label}: ${value}`}>
      <Text tone="muted" className="text-xs">{label}</Text>
      <View className="flex-row items-center gap-1">
        {icon ? <Flame size={15} color={colors.accentInk} /> : null}
        <Text weight="semibold" className="text-base">{value}</Text>
      </View>
    </View>
  )
}
