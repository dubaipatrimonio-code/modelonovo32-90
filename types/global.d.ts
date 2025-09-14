declare global {
  interface Window {
    trackFacebookPurchase?: (value: number, currency?: string, transactionId?: string) => void
    fbq?: (...args: any[]) => void
  }
}

export {}
