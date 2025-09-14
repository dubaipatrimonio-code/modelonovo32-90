import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    console.log("Webhook IronPay recebido:", body)

    // IronPay webhook payload structure:
    // {
    //   "transaction_hash": "abc123def456",
    //   "status": "paid",
    //   "amount": 15000,
    //   "payment_method": "pix",
    //   "paid_at": "2025-01-20T10:15:00Z"
    // }

    const { transaction_hash, status, amount, payment_method, paid_at } = body

    switch (status) {
      case "paid":
        console.log(`Pagamento aprovado para transação ${transaction_hash}`)
        // Processar aprovação do pagamento
        break
      case "pending":
        console.log(`Pagamento pendente para transação ${transaction_hash}`)
        // Processar status pendente
        break
      case "canceled":
        console.log(`Pagamento cancelado para transação ${transaction_hash}`)
        // Processar cancelamento
        break
      case "refunded":
        console.log(`Pagamento reembolsado para transação ${transaction_hash}`)
        // Processar reembolso
        break
      default:
        console.log(`Status ${status} para transação ${transaction_hash}`)
    }

    if (paid_at) {
      console.log(`Data do pagamento: ${paid_at}`)
    }
    if (amount) {
      console.log(`Valor: R$ ${(amount / 100).toFixed(2)}`) // IronPay sends amount in cents
    }
    if (payment_method) {
      console.log(`Método de pagamento: ${payment_method}`)
    }

    // Sempre retornar 200 para confirmar recebimento
    return NextResponse.json({ received: true }, { status: 200 })
  } catch (error) {
    console.error("Erro ao processar webhook IronPay:", error)
    return NextResponse.json({ error: "Erro ao processar webhook" }, { status: 500 })
  }
}
