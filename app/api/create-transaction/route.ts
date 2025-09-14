import { type NextRequest, NextResponse } from "next/server"

const IRONPAY_API_TOKEN = process.env.IRONPAY_API_TOKEN
const IRONPAY_BASE_URL = "https://api.ironpayapp.com.br/api/public/v1"

export async function POST(request: NextRequest) {
  try {
    console.log("[v0] API: === INÍCIO DO PROCESSAMENTO ===")
    const startTime = Date.now()

    if (!IRONPAY_API_TOKEN) {
      return NextResponse.json({ hasError: true, message: "API Token não configurado" }, { status: 500 })
    }

    const body = await request.json()
    console.log("[v0] API: Dados recebidos:", Date.now() - startTime, "ms")

    const requiredFields = ["amount", "customer", "cart"]
    for (const field of requiredFields) {
      if (!body[field]) {
        return NextResponse.json({ hasError: true, message: `Campo obrigatório: ${field}` }, { status: 400 })
      }
    }

    const frontendTotal = Number(body.amount)
    const calculatedTotal = body.cart.reduce((sum: number, item: any) => {
      return sum + (Number(item.price) || 0) * (Number(item.quantity) || 1)
    }, 0)

    console.log("[v0] API: Total enviado pelo frontend:", frontendTotal)
    console.log("[v0] API: Total calculado do carrinho:", calculatedTotal)
    console.log("[v0] API: Diferença:", Math.abs(frontendTotal - calculatedTotal))

    if (Math.abs(frontendTotal - calculatedTotal) > 0.01) {
      console.error("[v0] API: ERRO - Totais não conferem!")
      return NextResponse.json(
        {
          hasError: true,
          message: `Erro de cálculo: frontend=${frontendTotal}, carrinho=${calculatedTotal}`,
        },
        { status: 400 },
      )
    }

    console.log("[v0] API: Itens do carrinho:")
    body.cart.forEach((item: any, index: number) => {
      console.log(`[v0] API:   ${index + 1}. ${item.name}: R$ ${item.price} x ${item.quantity || 1}`)
    })

    const finalAmount = calculatedTotal

    const customerData: any = {
      name: body.customer.name,
      email: body.customer.email,
      phone_number: body.customer.phone,
      street_name: body.customer.street_name || "Rua Principal",
      number: body.customer.number || "123",
      complement: body.customer.complement || "",
      neighborhood: body.customer.neighborhood || "Centro",
      city: body.customer.city || "São Paulo",
      state: body.customer.state || "SP",
      zip_code: body.customer.zip_code || "01000000",
    }

    if (body.customer.document && body.customer.document.trim()) {
      const cleanDocument = body.customer.document.replace(/[^\d]/g, "")
      if (cleanDocument.length > 0) {
        customerData.document = cleanDocument
      }
    }

    const consolidatedTitle =
      body.cart.length === 1
        ? body.cart[0].name || body.cart[0].title
        : `Pedido com ${body.cart.length} itens: ${body.cart.map((item) => item.name || item.title).join(", ")}`

    const transformedData = {
      offer_hash: `offer_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      payment_method: "pix",
      amount: Math.round(finalAmount * 100), // Convert to cents
      customer: customerData,
      cart: [
        {
          product_hash: `product_${Date.now()}_consolidated`,
          title: consolidatedTitle,
          cover: null,
          price: Math.round(finalAmount * 100), // Total amount in cents
          quantity: 1,
          operation_type: 1,
          tangible: body.cart.some((item: any) => item.is_physical) || false,
        },
      ],
      installments: 1,
      expire_in_days: 1,
      transaction_origin: "api",
      tracking: {
        src: "",
        utm_source: "",
        utm_medium: "",
        utm_campaign: "",
        utm_term: "",
        utm_content: "",
      },
      postback_url: `${body.webhook_url || `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/api/webhook`}`,
    }

    console.log("[v0] API: === DADOS PARA IRONPAY ===")
    console.log(
      "[v0] API: Amount total:",
      transformedData.amount,
      "centavos (R$",
      (transformedData.amount / 100).toFixed(2),
      ")",
    )
    console.log("[v0] API: Item consolidado:")
    console.log(
      `[v0] API:   1. ${transformedData.cart[0].title}: ${transformedData.cart[0].price} centavos (R$ ${(transformedData.cart[0].price / 100).toFixed(2)}) x ${transformedData.cart[0].quantity}`,
    )

    const cartTotalCents = transformedData.cart[0].price * transformedData.cart[0].quantity
    console.log("[v0] API: Total do carrinho (centavos):", cartTotalCents)
    console.log("[v0] API: Conferência:", cartTotalCents === transformedData.amount ? "✓ OK" : "✗ ERRO")

    console.log("[v0] API: Enviando para IronPay...")

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 10000) // 10 segundos timeout

    const response = await fetch(`${IRONPAY_BASE_URL}/transactions?api_token=${IRONPAY_API_TOKEN}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(transformedData),
      signal: controller.signal,
    })

    clearTimeout(timeoutId)
    console.log("[v0] API: Resposta IronPay recebida:", Date.now() - startTime, "ms")

    const data = await response.json()

    console.log("[v0] API: === RESPOSTA DO IRONPAY ===")
    console.log("[v0] API: Status:", response.status)
    console.log("[v0] API: Dados completos:", JSON.stringify(data, null, 2))

    if (!response.ok || data.hasError) {
      console.log("[v0] API: Erro na resposta:", data)
      let errorMessage = "Erro ao processar pagamento"

      if (data.errorFields && data.errorFields.length > 0) {
        const fieldErrors = data.errorFields.join(", ")
        errorMessage = `Campos obrigatórios: ${fieldErrors}`
      } else if (data.error) {
        errorMessage = data.error
      } else if (data.message) {
        errorMessage = data.message
      }

      return NextResponse.json(
        { hasError: true, message: errorMessage, details: data },
        { status: response.status || 400 },
      )
    }

    const transformedResponse = {
      id: data.hash || data.id,
      external_id: data.external_id || `ironpay_${Date.now()}`,
      status: data.status === "pending" ? "PENDING" : data.status?.toUpperCase(),
      total_value: finalAmount, // Use our calculated total, not IronPay's
      pix: {
        payload: data.pix?.pix_qr_code || data.pix?.qr_code || data.pix?.payload || data.qr_code || data.pix_code || "",
      },
      customer: {
        name: customerData.name,
        email: customerData.email,
      },
    }

    console.log("[v0] API: === RESPOSTA FINAL ===")
    console.log("[v0] API: Total value:", transformedResponse.total_value)
    console.log("[v0] API: PIX payload:", transformedResponse.pix.payload ? "✓ Presente" : "✗ Vazio")
    console.log("[v0] API: Processamento concluído:", Date.now() - startTime, "ms")

    return NextResponse.json(transformedResponse)
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      console.error("[v0] API: Timeout na chamada IronPay")
      return NextResponse.json(
        { hasError: true, message: "Timeout na comunicação com o servidor de pagamentos" },
        { status: 408 },
      )
    }

    console.error("[v0] API: Erro:", error)
    return NextResponse.json(
      {
        hasError: true,
        message: "Erro interno do servidor",
        error: error instanceof Error ? error.message : "Erro desconhecido",
      },
      { status: 500 },
    )
  }
}
