import { useState } from "react"
import { View } from "react-native"
import { useLocalSearchParams } from "expo-router"
import { toApiError, userMessage } from "@/api/errors"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { Screen } from "@/components/ui/Screen"
import { Segmented } from "@/components/ui/Segmented"
import { ErrorState, Skeleton } from "@/components/ui/States"
import { Text } from "@/components/ui/Text"
import { useToast } from "@/components/ui/Toast"
import { useApiQuery } from "@/hooks/useApiQuery"
import { challengeStatus } from "@/lib/social"
import { challengeService } from "@/services/challengeService"
import type { UpDownChallenge, UpDownChoice } from "@/types/social"

const CHOICES: { value: UpDownChoice; label: string }[] = [
  { value: "UP", label: "Sube" },
  { value: "FLAT", label: "Igual" },
  { value: "DOWN", label: "Baja" },
]
const LABEL: Record<UpDownChoice, string> = { UP: "Subió", FLAT: "Se quedó igual", DOWN: "Bajó" }
const DAY = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })

/** Jugar un desafio (una respuesta por caso) o ver como quedo. */
export default function ChallengeScreen() {
  const params = useLocalSearchParams<{ id: string }>()
  const id = Number(params.id)
  const toast = useToast()
  const query = useApiQuery(["challenge", id], (signal) => challengeService.get(id, signal))
  const [answers, setAnswers] = useState<Partial<Record<number, UpDownChoice>>>({})
  const [result, setResult] = useState<UpDownChallenge | null>(null)
  const [busy, setBusy] = useState(false)

  const challenge = result ?? query.data
  const run = async (action: () => Promise<UpDownChallenge>, done?: (c: UpDownChallenge) => string) => {
    setBusy(true)
    try {
      const saved = await action()
      setResult(saved)
      if (done) toast(done(saved))
    } catch (err) {
      toast(userMessage(toApiError(err)))
    }
    setBusy(false)
  }

  return (
    <Screen
      title={challenge ? (challenge.sentByMe ? `Contra ${challenge.opponentName}` : `${challenge.opponentName} te retó`) : "Desafío"}
      subtitle={challenge ? (challenge.myTurn ? "¿Subió, se quedó igual (±2 %) o bajó el mes siguiente?" : challengeStatus(challenge)) : undefined}
      back
    >
      {query.error ? <ErrorState error={query.error} onRetry={query.reload} /> : null}
      {query.isLoading ? <Skeleton height={320} /> : null}
      {challenge?.cases.map((c, i) => {
        const mine = challenge.myAnswers?.[i]
        const theirs = challenge.theirAnswers?.[i]
        return (
          <Card key={c.id} className="gap-3 p-5">
            <View>
              <Text tone="muted" className="text-xs">Caso {i + 1} · {c.sector} · {DAY.format(new Date(`${c.date}T00:00:00Z`))}</Text>
              <Text weight="semibold" className="text-[15px]">{c.name.replace(/^./, (ch) => ch.toUpperCase())}</Text>
              <Text tone="muted" className="mt-1 text-sm leading-5">{c.context}</Text>
            </View>
            {challenge.myTurn ? (
              <Segmented
                label={`Tu respuesta para el caso ${i + 1}`}
                options={CHOICES}
                value={answers[c.id] ?? ("" as UpDownChoice)}
                onChange={(value) => setAnswers((prev) => ({ ...prev, [c.id]: value }))}
              />
            ) : c.outcome ? (
              <View className="gap-1">
                <Text className="text-sm">
                  <Text weight="semibold" className="text-sm">{LABEL[c.outcome]}</Text> ({c.changePercent !== null && c.changePercent > 0 ? "+" : ""}
                  {c.changePercent?.toFixed(1)} %)
                </Text>
                {mine ? (
                  <Text tone={mine === c.outcome ? "income" : "destructive"} className="text-[13px]">
                    Tú: {CHOICES.find((x) => x.value === mine)?.label}
                    {theirs ? ` · ${challenge.opponentName}: ${CHOICES.find((x) => x.value === theirs)?.label}` : ""}
                  </Text>
                ) : null}
                {c.lesson ? <Text tone="muted" className="text-[13px] leading-5">{c.lesson}</Text> : null}
              </View>
            ) : null}
          </Card>
        )
      })}
      {challenge?.myTurn ? (
        <>
          <Button
            label="Enviar mis respuestas"
            disabled={!challenge.cases.every((c) => answers[c.id])}
            loading={busy}
            onPress={() =>
              void run(
                () => challengeService.answer(challenge.id, challenge.cases.map((c) => answers[c.id] as UpDownChoice)),
                (saved) => `Acertaste ${saved.myScore} de ${saved.cases.length}`,
              )
            }
          />
          {!challenge.sentByMe ? (
            <Button label="Rechazar el desafío" variant="outline" onPress={() => void run(() => challengeService.decline(challenge.id))} />
          ) : null}
        </>
      ) : null}
    </Screen>
  )
}
