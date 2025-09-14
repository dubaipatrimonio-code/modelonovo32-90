"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import {
  Copy,
  CheckCircle,
  Clock,
  RefreshCw,
  Check,
  Shield,
  Timer,
  MapPin,
  Package,
  Truck,
  CreditCard,
  Zap,
} from "lucide-react"
import QRCode from "qrcode"

interface PixPaymentProps {
  pixData: {
    id: string
    external_id: string
    status: string
    total_value: number
    pix: {
      payload: string
    }
    customer: {
      name: string
      email: string
    }
  }
  totalAmount: number
}

const PixPayment = ({ pixData, totalAmount }: PixPaymentProps) => {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("")
  const [paymentStatus, setPaymentStatus] = useState(pixData.status)
  const [isChecking, setIsChecking] = useState(false)
  const [copied, setCopied] = useState(false)
  const [timeLeft, setTimeLeft] = useState(15 * 60) // 15 minutes in seconds
  const [currentStep, setCurrentStep] = useState(1) // 1: Confirme o pagamento, 2: Processando, 3: Saindo para entrega
  const [paymentConfirmed, setPaymentConfirmed] = useState(false)
  const [detectedCity, setDetectedCity] = useState("")
  const [detectedState, setDetectedState] = useState("")
  const [detectedNeighborhood, setDetectedNeighborhood] = useState("")
  const { toast } = useToast()
  const qrCodeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const createConfetti = () => {
      const confettiContainer = document.createElement("div")
      confettiContainer.style.position = "fixed"
      confettiContainer.style.top = "0"
      confettiContainer.style.left = "0"
      confettiContainer.style.width = "100%"
      confettiContainer.style.height = "100%"
      confettiContainer.style.pointerEvents = "none"
      confettiContainer.style.zIndex = "9999"
      document.body.appendChild(confettiContainer)

      const colors = ["#c49d5d", "#ff6b6b", "#4ecdc4", "#45b7d1", "#96ceb4", "#feca57"]
      const confettiCount = 50

      for (let i = 0; i < confettiCount; i++) {
        const confetti = document.createElement("div")
        confetti.style.position = "absolute"
        confetti.style.width = "10px"
        confetti.style.height = "10px"
        confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)]
        confetti.style.left = Math.random() * 100 + "%"
        confetti.style.top = "-10px"
        confetti.style.borderRadius = "50%"
        confetti.style.animation = `confettiFall ${2 + Math.random() * 3}s linear forwards`
        confettiContainer.appendChild(confetti)
      }

      // Add CSS animation
      const style = document.createElement("style")
      style.textContent = `
        @keyframes confettiFall {
          to {
            transform: translateY(100vh) rotate(720deg);
            opacity: 0;
          }
        }
      `
      document.head.appendChild(style)

      // Clean up after animation
      setTimeout(() => {
        document.body.removeChild(confettiContainer)
        document.head.removeChild(style)
      }, 5000)
    }

    // Trigger confetti after a short delay
    const confettiTimeout = setTimeout(createConfetti, 500)

    return () => clearTimeout(confettiTimeout)
  }, [])

  useEffect(() => {
    const detectLocation = async () => {
      try {
        const services = ["https://ipapi.co/json/", "https://ipinfo.io/json"]

        for (const service of services) {
          try {
            console.log(`[v0] Trying IP service: ${service}`)
            const response = await fetch(service)
            const data = await response.json()

            console.log(`[v0] Response from ${service}:`, data)

            if (service.includes("ipinfo.io")) {
              // ipinfo.io format
              if (data.city && data.region && data.country === "BR") {
                console.log(`[v0] Successfully detected location:`, { city: data.city, region: data.region })
                setDetectedCity(data.city)
                setDetectedState(data.region)
                setDetectedNeighborhood("Centro")
                return
              }
            } else {
              // ipapi.co format
              if (data.city && data.region && data.country_code === "BR") {
                console.log(`[v0] Successfully detected location:`, { city: data.city, region: data.region_code })
                setDetectedCity(data.city)
                setDetectedState(data.region_code || data.region)
                setDetectedNeighborhood(data.district || "Centro")
                return
              }
            }
          } catch (error) {
            console.log(`[v0] Error with service ${service}:`, error.message)
            continue
          }
        }

        console.log("[v0] No Brazilian location detected, using default")
        setDetectedCity("São Paulo")
        setDetectedState("SP")
        setDetectedNeighborhood("Centro")
      } catch (error) {
        console.error("[v0] Error detecting location:", error)
        setDetectedCity("São Paulo")
        setDetectedState("SP")
        setDetectedNeighborhood("Centro")
      }
    }

    detectLocation()
  }, [])

  useEffect(() => {
    console.log("[v0] PIX payload recebido:", pixData.pix.payload ? "✓ Presente" : "✗ Vazio")

    if (!pixData.pix.payload || pixData.pix.payload.trim() === "") {
      console.error("[v0] Erro: PIX payload está vazio")
      toast({
        title: "Erro no PIX",
        description: "Código PIX não foi gerado corretamente. Tente novamente.",
        variant: "destructive",
      })
      return
    }

    QRCode.toDataURL(pixData.pix.payload, {
      width: 280,
      margin: 2,
      color: {
        dark: "#000000",
        light: "#FFFFFF",
      },
    })
      .then(setQrCodeUrl)
      .catch((error) => {
        console.error("[v0] Erro ao gerar QR code:", error)
        toast({
          title: "Erro no QR Code",
          description: "Não foi possível gerar o QR code. Use o código PIX para copiar e colar.",
          variant: "destructive",
        })
      })

    const interval = setInterval(checkPaymentStatus, 5000)
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)

    return () => {
      clearInterval(interval)
      clearInterval(timer)
    }
  }, [pixData.id])

  useEffect(() => {
    const scrollToQRCode = () => {
      if (qrCodeRef.current) {
        setTimeout(() => {
          qrCodeRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "center",
            inline: "nearest",
          })
        }, 3000) // Increased from 800ms to 3000ms for slower scroll
      }
    }

    scrollToQRCode()
  }, [])

  const checkPaymentStatus = async () => {
    if (paymentStatus === "AUTHORIZED") return

    setIsChecking(true)
    try {
      const response = await fetch(`/api/check-transaction/${pixData.id}`)
      const data = await response.json()

      if (data.status !== paymentStatus) {
        setPaymentStatus(data.status)

        if (data.status === "AUTHORIZED") {
          setPaymentConfirmed(true)
          setCurrentStep(2)
          toast({
            title: "Pagamento aprovado!",
            description: "Seu pagamento foi processado com sucesso.",
          })

          if (typeof window !== "undefined" && window.trackFacebookPurchase) {
            window.trackFacebookPurchase(totalAmount, "BRL", pixData.id)
          }

          setTimeout(() => {
            setCurrentStep(3)
          }, 3000)
        }
      }
    } catch (error) {
      console.error("Erro ao verificar status:", error)
    } finally {
      setIsChecking(false)
    }
  }

  const copyPixCode = async () => {
    try {
      await navigator.clipboard.writeText(pixData.pix.payload)
      setCopied(true)
      toast({
        title: "Chave PIX copiada!",
        description: "Cole no seu app do banco para pagar",
      })
      setTimeout(() => setCopied(false), 3000)
    } catch (error) {
      toast({
        title: "Erro ao copiar",
        description: "Tente selecionar e copiar manualmente",
        variant: "destructive",
      })
    }
  }

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes.toString().padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`
  }

  if (paymentStatus === "AUTHORIZED" && currentStep === 3) {
    return (
      <div className="min-h-screen" style={{ backgroundColor: "#FFFFFF", fontFamily: "Roboto, sans-serif" }}>
        {/* Header matching checkout design */}
        <header className="relative overflow-hidden">
          <div className="bg-black px-6 py-4" style={{ backgroundColor: "#000000" }}>
            <div className="max-w-4xl mx-auto flex items-center justify-center">
              <div className="flex items-center gap-4">
                <div
                  className="w-16 h-16 rounded-xl overflow-hidden shadow-2xl border-2 bg-black"
                  style={{ borderColor: "#c49d5d" }}
                >
                  <img src="/images/burgl-logo.png" alt="Burgl Delivery" className="w-full h-full object-cover" />
                </div>
                <div className="text-white">
                  <h1
                    className="text-2xl font-black tracking-tight text-white"
                    style={{ color: "#ffffff", backgroundColor: "transparent" }}
                  >
                    BURGL
                  </h1>
                  <p
                    className="text-yellow-400 text-sm font-medium"
                    style={{ color: "#c49d5d", backgroundColor: "transparent" }}
                  >
                    DELIVERY URBANO
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="h-1" style={{ backgroundColor: "#D2B48C" }}></div>
        </header>

        <div className="max-w-3xl mx-auto p-6 pt-8">
          <div className="bg-white rounded-xl p-8 shadow-lg border-2 text-center" style={{ borderColor: "#cecece" }}>
            <div className="mx-auto w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6">
              <CheckCircle className="h-12 w-12 text-green-600" />
            </div>
            <h1 className="text-2xl font-bold mb-4" style={{ color: "#403f3f" }}>
              🍔 Pagamento Aprovado!
            </h1>
            <p className="text-gray-600 mb-6 leading-relaxed">
              Seu hambúrguer artesanal de{" "}
              <strong style={{ color: "#c49d5d" }}>R$ {totalAmount.toFixed(2).replace(".", ",")}</strong> foi confirmado
              com sucesso!
            </p>
            <div className="bg-orange-50 p-4 rounded-lg border mb-6" style={{ borderColor: "#cecece" }}>
              <p className="text-sm mb-2 text-gray-700">
                <strong>ID do Pedido:</strong> #{pixData.id.slice(-8).toUpperCase()}
              </p>
              <p className="text-sm text-gray-700">
                <strong>Cliente:</strong> {pixData.customer.name}
              </p>
              <p className="text-sm font-medium mt-2" style={{ color: "#c49d5d" }}>
                🚚 Seu hambúrguer chegará em 30-45 minutos!
              </p>
            </div>
            <Button
              onClick={() => window.location.reload()}
              className="w-full py-3 text-lg font-semibold text-white"
              style={{ backgroundColor: "#c49d5d" }}
            >
              Fazer Novo Pedido
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#FFFFFF", fontFamily: "Roboto, sans-serif" }}>
      <div className="bg-red-500 text-center py-3">
        <p className="text-white font-bold text-sm animate-pulse">
          🎉 Seu pedido foi anotado! Agora, basta confirmar o pagamento 🍔
        </p>
      </div>

      <header className="relative overflow-hidden">
        <div className="bg-black px-6 py-4" style={{ backgroundColor: "#000000" }}>
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-xl overflow-hidden shadow-2xl border-2 bg-black"
                style={{ borderColor: "#c49d5d" }}
              >
                <img src="/images/burgl-logo.png" alt="Burgl Delivery" className="w-full h-full object-cover" />
              </div>
              <div className="text-white">
                <h1
                  className="text-2xl font-black tracking-tight text-white"
                  style={{ color: "#ffffff", backgroundColor: "transparent" }}
                >
                  BURGL
                </h1>
                <p
                  className="text-yellow-400 text-sm font-medium"
                  style={{ color: "#c49d5d", backgroundColor: "transparent" }}
                >
                  DELIVERY
                </p>
              </div>
            </div>
            <div className="hidden md:flex items-center gap-3">
              <div className="bg-green-500 text-white px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
                ONLINE
              </div>
              <div className="bg-yellow-500 text-black px-3 py-1 rounded-full text-xs font-bold">30-45 MIN</div>
            </div>
          </div>
        </div>
        <div className="h-1" style={{ backgroundColor: "#D2B48C" }}></div>
        <div className="bg-gray-100 border-b border-gray-200 py-2">
          <div className="max-w-4xl mx-auto px-6">
            <div className="flex items-center justify-center gap-8 text-xs text-gray-700">
              <div className="flex items-center gap-1">
                <span className="text-orange-600">🚚</span>
                <span className="font-medium">ENTREGA EM 30-45MIN</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-yellow-600">⭐</span>
                <span className="font-medium">4.9★ AVALIAÇÕES</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto p-6 pt-8">
        <div className="mb-5 bg-white rounded-xl p-5 shadow-lg border-2" style={{ borderColor: "#cecece" }}>
          <h2 className="text-lg mb-4 font-semibold flex items-center gap-2" style={{ color: "#403f3f" }}>
            <span className="text-xl">📋</span>
            Status do Pedido
          </h2>

          <div className="relative mb-6">
            <div className="absolute top-8 left-12 right-12 h-1 bg-gray-200 rounded-full">
              <div
                className="h-full rounded-full transition-all duration-1000"
                style={{
                  backgroundColor: "#c49d5d",
                  width: currentStep === 1 ? "0%" : currentStep === 2 ? "50%" : "100%",
                }}
              />
            </div>

            <div className="relative flex justify-between items-start">
              <div className="flex flex-col items-center text-center max-w-[120px]">
                <div
                  className={`w-16 h-16 rounded-xl flex items-center justify-center text-lg font-bold mb-3 transition-all duration-500 shadow-lg border-2 ${
                    currentStep >= 1 ? "text-white border-[#c49d5d]" : "bg-gray-200 text-gray-500 border-gray-300"
                  }`}
                  style={{ backgroundColor: currentStep >= 1 ? "#c49d5d" : undefined }}
                >
                  {currentStep > 1 ? <Check className="h-8 w-8" /> : <CreditCard className="h-8 w-8" />}
                </div>
                <h3 className={`font-bold text-sm mb-2 ${currentStep >= 1 ? "text-[#c49d5d]" : "text-gray-400"}`}>
                  💳 Confirme o pagamento
                </h3>
                <p className="text-xs text-gray-600 leading-tight">Use o Pix abaixo para confirmar</p>
              </div>

              <div className="flex flex-col items-center text-center max-w-[120px]">
                <div
                  className={`w-16 h-16 rounded-xl flex items-center justify-center text-lg font-bold mb-3 transition-all duration-500 shadow-lg border-2 ${
                    currentStep >= 2 ? "text-white border-[#c49d5d]" : "bg-gray-200 text-gray-500 border-gray-300"
                  }`}
                  style={{ backgroundColor: currentStep >= 2 ? "#c49d5d" : undefined }}
                >
                  {currentStep > 2 ? (
                    <Check className="h-8 w-8" />
                  ) : currentStep === 2 ? (
                    <Package className="h-8 w-8 animate-bounce" />
                  ) : (
                    <Package className="h-8 w-8" />
                  )}
                </div>
                <h3 className={`font-bold text-sm mb-2 ${currentStep >= 2 ? "text-[#c49d5d]" : "text-gray-400"}`}>
                  🥡 Pedido em processamento
                </h3>
                <p className="text-xs text-gray-600 leading-tight">Preparando seu hambúrguer</p>
              </div>

              <div className="flex flex-col items-center text-center max-w-[120px]">
                <div
                  className={`w-16 h-16 rounded-xl flex items-center justify-center text-lg font-bold mb-3 transition-all duration-500 shadow-lg border-2 ${
                    currentStep >= 3 ? "text-white border-[#c49d5d]" : "bg-gray-200 text-gray-500 border-gray-300"
                  }`}
                  style={{ backgroundColor: currentStep >= 3 ? "#c49d5d" : undefined }}
                >
                  {currentStep >= 3 ? <Truck className="h-8 w-8 animate-bounce" /> : <Truck className="h-8 w-8" />}
                </div>
                <h3 className={`font-bold text-sm mb-2 ${currentStep >= 3 ? "text-[#c49d5d]" : "text-gray-400"}`}>
                  🛵 Saindo para entrega
                </h3>
                <p className="text-xs text-gray-600 leading-tight">Seu pedido saiu para entrega!</p>
              </div>
            </div>
          </div>

          <div className="bg-orange-50 p-4 rounded-lg border" style={{ borderColor: "#cecece" }}>
            <div className="flex items-center gap-2 text-sm text-gray-700 mb-2">
              <MapPin className="h-4 w-4" style={{ color: "#c49d5d" }} />
              <span className="font-bold">Local de preparo:</span>
            </div>
            <p className="text-sm text-gray-800 font-semibold">
              R. São José, 69 - {detectedNeighborhood || "Centro"}, {detectedCity || "São Paulo"} -{" "}
              {detectedState || "SP"}
            </p>
            <div className="flex items-center gap-4 mt-3 pt-3 border-t border-gray-200">
              <div className="flex items-center gap-1">
                <Timer className="h-4 w-4" style={{ color: "#c49d5d" }} />
                <span className="text-xs font-bold" style={{ color: "#c49d5d" }}>
                  Chegará em até 35 min ⏱️
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Shield className="h-4 w-4 text-green-600" />
                <span className="text-xs font-bold text-green-700">Pagamento Seguro</span>
              </div>
            </div>
          </div>
        </div>

        <div
          ref={qrCodeRef}
          className="mb-5 bg-white rounded-xl p-5 shadow-lg border-2"
          style={{ borderColor: "#cecece" }}
        >
          <h2 className="text-lg mb-4 font-semibold flex items-center gap-2" style={{ color: "#403f3f" }}>
            <span className="text-xl">💳</span>
            Confirme seu Pagamento
          </h2>

          <div className="text-center mb-6">
            <p className="text-gray-600 text-sm leading-relaxed">Escaneie o QR Code ou copie o código PIX para pagar</p>
          </div>

          <div className="bg-orange-50 p-6 rounded-lg border mx-auto w-fit mb-6" style={{ borderColor: "#cecece" }}>
            {qrCodeUrl ? (
              <img src={qrCodeUrl || "/placeholder.svg"} alt="QR Code PIX" className="w-72 h-72" />
            ) : (
              <div className="w-72 h-72 bg-gray-100 animate-pulse rounded-xl flex items-center justify-center">
                <div className="text-center">
                  <Zap className="h-12 w-12 mx-auto mb-2 animate-bounce" style={{ color: "#c49d5d" }} />
                  <span className="text-sm font-bold" style={{ color: "#c49d5d" }}>
                    Gerando QR Code...
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <Button
              onClick={copyPixCode}
              className="w-full py-4 text-lg font-bold transition-all duration-300 text-white shadow-lg hover:shadow-xl transform hover:scale-105 rounded-lg"
              style={{ backgroundColor: "#c49d5d" }}
            >
              {copied ? (
                <>
                  <Check className="h-6 w-6 mr-3" />
                  Código Copiado! 🍔
                </>
              ) : (
                <>
                  <Copy className="h-6 w-6 mr-3" />
                  Copiar Chave Pix
                </>
              )}
            </Button>

            <div className="text-center bg-orange-50 p-4 rounded-lg border" style={{ borderColor: "#cecece" }}>
              <p className="text-2xl font-bold mb-1" style={{ color: "#c49d5d" }}>
                Total: R$ {totalAmount.toFixed(2).replace(".", ",")}
              </p>
              <p className="text-sm font-bold" style={{ color: "#c49d5d" }}>
                Valor exato para pagamento
              </p>
            </div>
          </div>
        </div>

        <div className="mb-5 bg-white rounded-xl p-5 shadow-lg border-2" style={{ borderColor: "#cecece" }}>
          <h2 className="text-lg mb-4 font-semibold flex items-center gap-2" style={{ color: "#403f3f" }}>
            <span className="text-xl">📱</span>
            Como pagar com PIX
          </h2>
          <div className="space-y-4">
            {[
              { step: 1, text: "Abra o app do seu banco ou carteira digital" },
              { step: 2, text: 'Escolha "PIX" e depois "Ler QR Code" ou "Pix Copia e Cola"' },
              { step: 3, text: "Escaneie o código ou cole o código copiado" },
              { step: 4, text: "Confirme o pagamento - Seu hambúrguer entra na produção na hora!" },
            ].map((item) => (
              <div key={item.step} className="flex items-start gap-4">
                <div
                  className="w-8 h-8 text-white rounded-lg flex items-center justify-center text-sm font-bold flex-shrink-0 shadow-lg"
                  style={{ backgroundColor: "#c49d5d" }}
                >
                  {item.step}
                </div>
                <p className="text-sm text-gray-700 leading-relaxed pt-1">
                  {item.step === 4 ? <strong>{item.text}</strong> : item.text}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-5 bg-white rounded-xl p-5 shadow-lg border-2" style={{ borderColor: "#cecece" }}>
          <h2 className="text-lg mb-4 font-semibold flex items-center gap-2" style={{ color: "#403f3f" }}>
            <span className="text-xl">🍔</span>
            Resumo do pedido
          </h2>

          <div
            className="flex gap-4 items-start mb-6 p-4 bg-orange-50 rounded-lg border"
            style={{ borderColor: "#cecece" }}
          >
            <img
              src="/images/burgl-bacon-dobro.png"
              alt="2X Burgl Bacon Em Dobro"
              className="w-20 h-20 object-cover rounded-lg border-2"
              style={{ borderColor: "#c49d5d" }}
            />
            <div className="flex-1">
              <p className="font-bold text-gray-800 text-lg">2X Burgl Bacon Em Dobro</p>
              <p className="text-sm text-gray-600">Inclusos: 2X Fritas E 2 Latas De Coca-Cola</p>
              <p className="text-sm mt-2 font-bold flex items-center gap-1" style={{ color: "#c49d5d" }}>
                <Zap className="h-4 w-4" />
                Feito na hora, entregue quentinho!
              </p>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <div
              className="flex justify-between items-center p-3 bg-orange-50 rounded-lg border"
              style={{ borderColor: "#cecece" }}
            >
              <span className="text-gray-600 font-medium">Cliente:</span>
              <span className="font-bold text-gray-800">{pixData.customer.name}</span>
            </div>
            <div
              className="flex justify-between items-center p-3 bg-orange-50 rounded-lg border"
              style={{ borderColor: "#cecece" }}
            >
              <span className="text-gray-600 font-medium">Pedido:</span>
              <span className="font-mono text-sm text-gray-800 font-bold">#{pixData.id.slice(-8).toUpperCase()}</span>
            </div>
            <div
              className="flex justify-between items-center p-4 bg-orange-100 rounded-lg border-2"
              style={{ borderColor: "#c49d5d" }}
            >
              <span className="text-gray-800 font-bold text-lg">Total:</span>
              <span className="font-bold text-2xl" style={{ color: "#c49d5d" }}>
                R$ {totalAmount.toFixed(2).replace(".", ",")}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-6 mt-6 pt-6 border-t border-gray-200">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-green-600" />
              <span className="text-sm font-bold text-green-600">Pagamento 100% Seguro</span>
            </div>
            <div className="flex items-center gap-2">
              <Timer className="h-5 w-5" style={{ color: "#c49d5d" }} />
              <span className="text-sm font-bold" style={{ color: "#c49d5d" }}>
                Expira em {formatTime(timeLeft)}
              </span>
            </div>
          </div>
        </div>

        {currentStep === 1 && (
          <div className="bg-white rounded-xl p-5 shadow-lg border-2" style={{ borderColor: "#cecece" }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5" style={{ color: "#c49d5d" }} />
                <span className="font-semibold text-gray-800">Aguardando pagamento</span>
              </div>
              <Button
                onClick={checkPaymentStatus}
                variant="outline"
                size="sm"
                disabled={isChecking}
                className="border-gray-300 text-gray-600 hover:bg-gray-50 bg-transparent"
              >
                {isChecking ? <RefreshCw className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              Assim que o pagamento for confirmado, seu hambúrguer entra na produção!
            </p>
            <div className="bg-orange-50 p-4 rounded-lg border" style={{ borderColor: "#cecece" }}>
              <p
                className="text-center text-sm font-medium flex items-center justify-center gap-2"
                style={{ color: "#c49d5d" }}
              >
                <span className="text-lg">🚚</span>
                Entrega em 30-45 minutos após confirmação
              </p>
              <p className="text-center text-xs mt-1" style={{ color: "#c49d5d" }}>
                Acompanhe o preparo pelo WhatsApp após o pagamento
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default PixPayment
