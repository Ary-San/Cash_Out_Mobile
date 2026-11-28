import { useLocalSearchParams } from "expo-router"
import { SocialCardView } from "@/components/social/SocialCardView"
import { Screen } from "@/components/ui/Screen"
import { ErrorState, Skeleton } from "@/components/ui/States"
import { useApiQuery } from "@/hooks/useApiQuery"
import { friendService } from "@/services/friendService"

/** La tarjeta social de un amigo. */
export default function FriendCardScreen() {
  const params = useLocalSearchParams<{ id: string }>()
  const id = Number(params.id)
  const card = useApiQuery(["friend-card", id], (signal) => friendService.card(id, signal))

  return (
    <Screen title={card.data?.name ?? "Amigo"} subtitle="Fichas ganadas, racha, insignias y juegos" back onRefresh={card.reload} refreshing={card.isRefreshing}>
      {card.error ? <ErrorState error={card.error} onRetry={card.reload} /> : null}
      {card.isLoading ? <Skeleton height={320} /> : null}
      {card.data ? <SocialCardView card={card.data} /> : null}
    </Screen>
  )
}
