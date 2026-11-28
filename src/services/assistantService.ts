import { Platform } from "react-native"
import { http } from "@/api/client"
import type { ConfirmDraftRequest, ConfirmDraftResponse, Draft } from "@/types/assistant"

export const assistantService = {
  /**
   * Tarjetas para confirmar a partir de una frase o del QR de una boleta. El
   * backend no guarda nada todavia.
   */
  async drafts(input: { text: string } | { qr: string }, signal?: AbortSignal): Promise<Draft[]> {
    const { data } = await http.post<{ drafts: Draft[] }>("/assistant/drafts", input, { signal })
    return data.drafts
  },

  /** Tarjetas a partir de la foto de una boleta, un voucher o una captura de Yape. La foto no se guarda. */
  async photo(photo: { uri: string; mimeType?: string | null }): Promise<Draft[]> {
    const type = photo.mimeType ?? "image/jpeg"
    const body = new FormData()
    if (Platform.OS === "web") {
      body.append("image", await (await fetch(photo.uri)).blob(), "comprobante.jpg")
    } else {
      body.append("image", { uri: photo.uri, name: "comprobante.jpg", type } as unknown as Blob)
    }
    const { data } = await http.post<{ drafts: Draft[] }>("/assistant/photo", body, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60_000,
    })
    return data.drafts
  },

  /** Guarda una tarjeta revisada: crea el gasto o el ingreso y, si se pidio, aprende la correccion. */
  async confirm(request: ConfirmDraftRequest): Promise<ConfirmDraftResponse> {
    const { data } = await http.post<ConfirmDraftResponse>("/assistant/confirm", request)
    return data
  },
}
