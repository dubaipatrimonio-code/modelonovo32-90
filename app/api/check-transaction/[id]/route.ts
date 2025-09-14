import { type NextRequest, NextResponse } from "next/server"

const IRONPAY_API_TOKEN = process.env.IRONPAY_API_TOKEN
const IRONPAY_BASE_URL = "https://api.ironpayapp.com.br/api/public/v1"

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    if (!IRONPAY_API_TOKEN) {
      return NextResponse.json({ hasError: true, message: "API Token não configurado" }, { status: 500 })
    }

    const { id } = params

    const response = await fetch(`${IRONPAY_BASE_URL}/transactions/${id}?api_token=${IRONPAY_API_TOKEN}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    })

    const data = await response.json()

    if (!response.ok) {
      return NextResponse.json(
        { hasError: true, message: data.message || "Erro ao consultar transação" },
        { status: response.status },
      )
    }

    const transformedResponse = {
      id: data.hash || data.id,
      external_id: data.external_id,
      status: data.status === "paid" ? "AUTHORIZED" : data.status?.toUpperCase(),
      total_value: data.amount ? data.amount / 100 : 0,
      customer: data.customer || {},
    }

    return NextResponse.json(transformedResponse)
  } catch (error) {
    console.error("Erro ao consultar transação:", error)
    return NextResponse.json({ hasError: true, message: "Erro interno do servidor" }, { status: 500 })
  }
}
