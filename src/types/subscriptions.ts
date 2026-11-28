export type SubscriptionStatus = "ACTIVE" | "MAYBE_EXPIRED" | "CANCELLED" | "PAYMENT_FAILED"
export type SubscriptionPeriod = "MONTHLY" | "YEARLY" | "WEEKLY" | "UNKNOWN"

export interface Subscription {
  id: number
  service: string
  amount: number | null
  currency: "PEN" | "USD"
  period: SubscriptionPeriod
  lastChargeDate: string | null
  nextExpectedDate: string | null
  status: SubscriptionStatus
  /** De donde salio: los correos o cobros repetidos en los movimientos. */
  source: "EMAIL" | "MOVEMENTS"
  evidence: number
  /** El ultimo correo o movimiento, aunque no sea un cobro. */
  lastEvent: "CHARGE" | "RENEWAL_NOTICE" | "TRIAL_END" | "PAYMENT_FAILED" | "CANCELLED" | null
  lastEventDate: string | null
}

export interface SubscriptionList {
  subscriptions: Subscription[]
  /** Lo que se va al mes en soles (las anuales divididas entre 12). */
  monthlyPen: number
  yearlyPen: number
  monthlyUsd: number
}

export interface SubscriptionScan {
  mailsRead: number
  found: number
}
