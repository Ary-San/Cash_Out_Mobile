import { useState } from "react"
import { Alert, Platform, View } from "react-native"
import * as ImagePicker from "expo-image-picker"
import { toApiError, userMessage } from "@/api/errors"
import { DraftList } from "@/components/assistant/DraftCard"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { Field } from "@/components/ui/Field"
import { Notice } from "@/components/ui/Notice"
import { Text } from "@/components/ui/Text"
import { assistantService } from "@/services/assistantService"
import type { Draft } from "@/types/assistant"

/** "Registra con una frase": se escribe como se habla y salen tarjetas para revisar. */
export function PhraseComposer({ onSaved }: { onSaved: () => void }) {
  const [text, setText] = useState("")
  const [reading, setReading] = useState(false)
  const [result, setResult] = useState<{ drafts: Draft[]; id: number; message: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [photoBusy, setPhotoBusy] = useState(false)

  /** Elegir (o tomar) la foto: se achica al elegirla (quality) y va al backend, que no la guarda. */
  const pickPhoto = async () => {
    setError(null)
    const choice = await choosePhotoSource()
    if (!choice) return
    const result =
      choice === "camera"
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.6 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6 })
    if (result.canceled || !result.assets[0]) return
    setPhotoBusy(true)
    try {
      const drafts = await assistantService.photo(result.assets[0])
      setResult({ drafts, id: Date.now(), message: "" })
      if (drafts.length === 0) setError("No encontramos un comprobante en la foto. Prueba con otra más nítida.")
    } catch (err) {
      setError(userMessage(toApiError(err)))
    } finally {
      setPhotoBusy(false)
    }
  }

  const read = async () => {
    const phrase = text.trim()
    if (!phrase || reading) return
    setReading(true)
    setError(null)
    try {
      setResult({ drafts: await assistantService.drafts({ text: phrase }), id: Date.now(), message: phrase })
      setText("")
    } catch (err) {
      setError(userMessage(toApiError(err)))
    } finally {
      setReading(false)
    }
  }

  return (
    <View className="gap-3">
      <Card className="gap-3">
        <Field
          label="Registra con una frase"
          placeholder="ayer taxi 12 y chifa 35 con yape"
          autoCapitalize="none"
          maxLength={500}
          returnKeyType="send"
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => void read()}
        />
        <Button label="Leer frase" loading={reading} disabled={!text.trim()} onPress={() => void read()} />
        <Button label={photoBusy ? "Leyendo la foto…" : "Foto de boleta o captura de Yape"} variant="outline" loading={photoBusy} onPress={() => void pickPhoto()} />
        <Text tone="muted" className="text-xs">Para boletas sin QR, vouchers o capturas: la leemos, la revisas y no la guardamos.</Text>
        {error ? <Notice tone="error">{error}</Notice> : null}
      </Card>
      {result && result.drafts.length === 0 ? (
        <Text role="status" tone="muted" className="text-sm">
          No encontramos ningún gasto ni ingreso en esa frase. Prueba con algo como &quot;almuerzo 15&quot;.
        </Text>
      ) : null}
      {result && result.drafts.length > 0 ? <DraftList key={result.id} drafts={result.drafts} onSaved={onSaved} message={result.message} /> : null}
    </View>
  )
}

/** Camara o galeria. En la web solo hay galeria (el navegador abre el selector de archivos). */
function choosePhotoSource(): Promise<"camera" | "library" | null> {
  if (Platform.OS === "web") return Promise.resolve("library")
  return new Promise((resolve) => {
    Alert.alert("Foto del comprobante", "¿De dónde la sacamos?", [
      { text: "Tomar foto", onPress: () => resolve("camera") },
      { text: "Elegir de la galería", onPress: () => resolve("library") },
      { text: "Cancelar", style: "cancel", onPress: () => resolve(null) },
    ])
  })
}
