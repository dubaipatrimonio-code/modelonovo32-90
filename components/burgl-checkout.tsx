"use client"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import PixPayment from "./pix-payment"

export default function BurglCheckout() {
  const [formData, setFormData] = useState({
    nome: "",
    telefone: "",
    cpf: "",
    cep: "",
    rua: "",
    numero: "",
    bairro: "",
    cidade: "",
    addressType: "casa",
    embalagem: false,
    doces: false,
    promoCode: "",
    pagamento: "pix",
  })

  const [showAddressFields, setShowAddressFields] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const [transaction, setTransaction] = useState(null)
  const [loading, setLoading] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{ [key: string]: boolean }>({})
  const numeroRef = useRef<HTMLInputElement>(null)
  const BASE_PRICE = 32.9
  const EMBALAGEM_PRICE = 12.0
  const DOCES_PRICE = 6.0

  const calculateTotal = () => {
    let total = BASE_PRICE
    if (formData.embalagem) total += EMBALAGEM_PRICE
    if (formData.doces) total += DOCES_PRICE
    return Number(total.toFixed(2))
  }

  const total = calculateTotal()
  const [detectedCity, setDetectedCity] = useState("")
  const [detectedState, setDetectedState] = useState("")
  const [detectedCEP, setDetectedCEP] = useState("")
  const [detectedAddress, setDetectedAddress] = useState("") // Added state for full address details
  const [detectedHotelAddress, setDetectedHotelAddress] = useState("")
  const [detectedNeighborhood, setDetectedNeighborhood] = useState("")

  const applyMask = (value: string, type: string) => {
    const numbers = value.replace(/\D/g, "")

    switch (type) {
      case "telefone":
        if (numbers.length > 11) return numbers.slice(0, 11)
        return numbers.replace(/^(\d{2})(\d)/g, "($1) $2").replace(/(\d{4,5})(\d{4})$/, "$1-$2")
      case "cpf":
        if (numbers.length > 11) return numbers.slice(0, 11)
        return numbers
          .replace(/(\d{3})(\d)/, "$1.$2")
          .replace(/(\d{3})(\d)/, "$1.$2")
          .replace(/(\d{3})(\d{1,2})$/, "$1-$2")
      case "cep":
        if (numbers.length > 8) return numbers.slice(0, 8)
        return numbers.replace(/(\d{5})(\d)/, "$1-$2")
      default:
        return value
    }
  }

  const handleCepChange = async (value: string) => {
    const maskedValue = applyMask(value, "cep")
    updateFormData("cep", maskedValue)

    const cep = maskedValue.replace(/\D/g, "")
    if (cep.length === 8) {
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`)
        const data = await response.json()
        if (!data.erro) {
          setFormData((prev) => ({
            ...prev,
            rua: data.logradouro || "",
            bairro: data.bairro || "",
            cidade: data.localidade || "",
          }))
          setShowAddressFields(true)
          setTimeout(() => {
            numeroRef.current?.focus()
          }, 100)
        }
      } catch (error) {
        console.error("Erro ao buscar CEP:", error)
      }
    }
  }

  const validateAndHighlightFields = () => {
    const errors: { [key: string]: boolean } = {}
    let hasErrors = false
    let firstErrorField = ""

    if (!formData.nome.trim()) {
      errors.nome = true
      hasErrors = true
      if (!firstErrorField) firstErrorField = "nome"
    }
    if (!formData.telefone.trim()) {
      errors.telefone = true
      hasErrors = true
      if (!firstErrorField) firstErrorField = "telefone"
    }
    if (!formData.cpf.trim()) {
      errors.cpf = true
      hasErrors = true
      if (!firstErrorField) firstErrorField = "cpf"
    }
    if (!formData.cep.trim()) {
      errors.cep = true
      hasErrors = true
      if (!firstErrorField) firstErrorField = "cep"
    }
    if (showAddressFields && !formData.numero.trim()) {
      errors.numero = true
      hasErrors = true
      if (!firstErrorField) firstErrorField = "numero"
    }

    setFieldErrors(errors)

    if (hasErrors && firstErrorField) {
      setTimeout(() => {
        const element = document.getElementById(firstErrorField)
        if (element) {
          element.scrollIntoView({
            behavior: "smooth",
            block: "center",
          })
          element.focus()
        }
      }, 100)
    }

    return !hasErrors
  }

  const handlePayment = async () => {
    if (!validateAndHighlightFields()) {
      return
    }

    console.log("[v0] === INÍCIO DO PROCESSO DE PAGAMENTO ===")
    console.log("[v0] Preço base fixo:", BASE_PRICE)
    console.log("[v0] Embalagem selecionada:", formData.embalagem, "- Preço:", formData.embalagem ? EMBALAGEM_PRICE : 0)
    console.log("[v0] Doces selecionados:", formData.doces, "- Preço:", formData.doces ? DOCES_PRICE : 0)
    console.log(
      "[v0] Cálculo: ",
      BASE_PRICE,
      "+",
      formData.embalagem ? EMBALAGEM_PRICE : 0,
      "+",
      formData.doces ? DOCES_PRICE : 0,
      "=",
      total,
    )
    console.log("[v0] Total final:", total)

    setLoading(true)

    if (typeof window !== "undefined" && window.trackAddPaymentInfo) {
      window.trackAddPaymentInfo()
    }

    try {
      const startTime = Date.now()
      const externalId = `burgl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

      const cart = [
        {
          name: "2X Burgl Bacon Em Dobro",
          title: "2X Burgl Bacon Em Dobro",
          quantity: 1,
          price: BASE_PRICE,
          is_physical: true,
        },
      ]

      if (formData.embalagem) {
        cart.push({
          name: "Embalagem para Surpresa",
          title: "Embalagem para Surpresa",
          quantity: 1,
          price: EMBALAGEM_PRICE,
          is_physical: false,
        })
      }

      if (formData.doces) {
        cart.push({
          name: "Sachês da Casa",
          title: "Sachês da Casa",
          quantity: 1,
          price: DOCES_PRICE,
          is_physical: false,
        })
      }

      const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
      if (Math.abs(cartTotal - total) > 0.01) {
        console.error("[v0] ERRO: Total do carrinho não confere!", { cartTotal, total })
        alert("Erro interno: cálculo de preço inconsistente")
        return
      }

      const orderData = {
        amount: total,
        customer: {
          name: formData.nome,
          email: `${formData.telefone.replace(/\D/g, "")}@temp.com`,
          phone: formData.telefone.replace(/\D/g, ""),
          document: formData.cpf?.replace(/\D/g, "") || "",
          street_name: formData.rua || "",
          number: formData.numero || "",
          complement: "",
          neighborhood: formData.bairro || "",
          city: formData.cidade || "",
          state: detectedState || "",
          zip_code: formData.cep?.replace(/\D/g, "") || "",
        },
        cart: cart,
        webhook_url: `${window.location.origin}/api/webhook`,
      }

      console.log("[v0] Carrinho final:", cart)
      console.log("[v0] Total enviado para API:", total)
      console.log("[v0] Enviando para API...")

      const response = await fetch("/api/create-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderData),
      })

      console.log("[v0] Resposta da API recebida:", Date.now() - startTime, "ms")
      const result = await response.json()

      if (!result.hasError && result.id) {
        console.log("[v0] PIX gerado com sucesso:", Date.now() - startTime, "ms")

        if (typeof window !== "undefined" && window.trackPurchase) {
          window.trackPurchase(total, result.id)
        }

        setTransaction(result)
        window.scrollTo({ top: 0, behavior: "auto" })
      } else {
        console.log("[v0] Erro na API:", result)
        alert("Erro ao processar pagamento: " + (result.message || result.error || "Erro desconhecido"))
      }
    } catch (error) {
      console.error("[v0] Erro no processo:", error)
      alert("Erro ao processar pagamento")
    } finally {
      setLoading(false)
    }
  }

  const updateFormData = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const getAddressFromCEP = async (cep: string) => {
    try {
      const cleanCEP = cep.replace(/\D/g, "")
      if (cleanCEP.length !== 8) return ""

      const response = await fetch(`https://viacep.com.br/ws/${cleanCEP}/json/`)
      if (!response.ok) return ""

      const data = await response.json()
      if (data.erro) return ""

      // Format full address
      const fullAddress = `${data.logradouro || "Rua não identificada"}, ${data.bairro || "Bairro não identificado"}`
      return fullAddress
    } catch (error) {
      console.log("[v0] Error fetching address from CEP:", error)
      return ""
    }
  }

  const getCityCEP = async (cityName: string, stateName: string) => {
    const cityCEPs: { [key: string]: string } = {
      "São Paulo": "01001-000", // Centro - Praça da Sé (primeiro CEP do Brasil)
      "Rio de Janeiro": "20040-020", // Centro - Cinelândia
      "Belo Horizonte": "30130-010", // Centro - Praça Sete de Setembro
      Salvador: "40070-110", // Centro - Pelourinho
      Brasília: "70040-010", // Plano Piloto - Asa Norte
      Curitiba: "80020-100", // Centro - Praça Tiradentes
      Recife: "50030-230", // Centro - Marco Zero
      "Porto Alegre": "90010-150", // Centro - Praça da Matriz
      Fortaleza: "60025-100", // Centro - Praça da Ferreira
      Manaus: "69005-040", // Centro - Praça São Sebastião
      Belém: "66017-000", // Centro - Praça da República
      Goiânia: "74023-010", // Centro - Praça Cívica
      Campinas: "13015-002", // Centro - Largo do Rosário
      "São Luís": "65010-440", // Centro - Praça Benedito Leite
      Maceió: "57020-050", // Centro - Praça dos Martírios
      Natal: "59025-300", // Centro - Praça André de Albuquerque
      "João Pessoa": "58013-120", // Centro - Praça João Pessoa
      Aracaju: "49010-390", // Centro - Praça Fausto Cardoso
      Teresina: "64001-020", // Centro - Praça da Bandeira
      "Campo Grande": "79002-070", // Centro - Praça Ary Coelho
      Cuiabá: "78005-100", // Centro - Praça da República
      Florianópolis: "88010-400", // Centro - Praça XV de Novembro
      Vitória: "29015-110", // Centro - Praça Costa Pereira
      "Ribeirão Preto": "14015-040", // Centro - Praça XV de Novembro
      Sorocaba: "18035-000", // Centro - Praça Coronel Fernando Prestes
      Santos: "11013-560", // Centro - Praça Mauá
      "Santo Antônio de Jesus": "44571-350", // Centro - Praça Padre Mateus
      "Feira de Santana": "44001-020", // Centro - Praça Fróes da Mota
      Camaçari: "42800-000", // Centro
      "Lauro de Freitas": "42700-000", // Centro
      Itabuna: "45600-000", // Centro
      "Vitória da Conquista": "45000-000", // Centro
      Ilhéus: "45650-000", // Centro
      Jequié: "45200-000", // Centro
      "Paulo Afonso": "48601-000", // Centro
      Eunápolis: "45820-000", // Centro
    }

    // If city is in our predefined list, return it
    if (cityCEPs[cityName]) {
      console.log(`[v0] Using predefined CEP for ${cityName}: ${cityCEPs[cityName]}`)
      return cityCEPs[cityName]
    }

    // For unknown cities, try to fetch CEP from ViaCEP API using state abbreviation
    try {
      console.log(`[v0] Searching CEP for unknown city: ${cityName}, ${stateName}`)

      // Get state abbreviation
      const stateAbbr = getStateAbbreviation(stateName)

      // Try searching for "Praça" first
      let response = await fetch(`https://viacep.com.br/ws/${stateAbbr}/${encodeURIComponent(cityName)}/Praça/json/`)

      if (!response.ok) {
        // If Praça search fails, try "Centro"
        response = await fetch(`https://viacep.com.br/ws/${stateAbbr}/${encodeURIComponent(cityName)}/Centro/json/`)
      }

      if (response.ok) {
        const data = await response.json()
        if (data && Array.isArray(data) && data.length > 0 && data[0].cep) {
          const foundCEP = data[0].cep
          console.log(`[v0] Found CEP for ${cityName}: ${foundCEP}`)
          return foundCEP
        }
      }
    } catch (error) {
      console.log(`[v0] Error fetching CEP for ${cityName}:`, error)
    }

    // Fallback: return a generic center CEP pattern based on state
    const fallbackCEP = generateFallbackCEP(stateName)
    console.log(`[v0] Using fallback CEP for ${cityName}: ${fallbackCEP}`)
    return fallbackCEP
  }

  const getStateAbbreviation = (stateName: string): string => {
    const stateAbbreviations: { [key: string]: string } = {
      Acre: "AC",
      Alagoas: "AL",
      Amapá: "AP",
      Amazonas: "AM",
      Bahia: "BA",
      Ceará: "CE",
      "Distrito Federal": "DF",
      "Espírito Santo": "ES",
      Goiás: "GO",
      Maranhão: "MA",
      "Mato Grosso": "MT",
      "Mato Grosso do Sul": "MS",
      "Minas Gerais": "MG",
      Pará: "PA",
      Paraíba: "PB",
      Paraná: "PR",
      Pernambuco: "PE",
      Piauí: "PI",
      "Rio de Janeiro": "RJ",
      "Rio Grande do Norte": "RN",
      "Rio Grande do Sul": "RS",
      Rondônia: "RO",
      Roraima: "RR",
      "Santa Catarina": "SC",
      "São Paulo": "SP",
      Sergipe: "SE",
      Tocantins: "TO",
    }
    return stateAbbreviations[stateName] || "SP"
  }

  const generateFallbackCEP = (stateName: string): string => {
    const stateCEPPrefixes: { [key: string]: string } = {
      "São Paulo": "01000-000",
      "Rio de Janeiro": "20000-000",
      "Minas Gerais": "30000-000",
      Bahia: "40000-000",
      Paraná: "80000-000",
      "Rio Grande do Sul": "90000-000",
      Pernambuco: "50000-000",
      Ceará: "60000-000",
      Pará: "66000-000",
      "Santa Catarina": "88000-000",
      Goiás: "74000-000",
      Maranhão: "65000-000",
      Paraíba: "58000-000",
      Amazonas: "69000-000",
      "Espírito Santo": "29000-000",
      Piauí: "64000-000",
      Alagoas: "57000-000",
      "Mato Grosso": "78000-000",
      "Rio Grande do Norte": "59000-000",
      "Mato Grosso do Sul": "79000-000",
      "Distrito Federal": "70000-000",
      Sergipe: "49000-000",
      Rondônia: "76000-000",
      Acre: "69900-000",
      Amapá: "68900-000",
      Roraima: "69300-000",
      Tocantins: "77000-000",
    }
    return stateCEPPrefixes[stateName] || "01000-000"
  }

  const getFoodCourtLocation = (city: string) => {
    const locations: { [key: string]: string } = {
      "São Paulo": "Shopping Cidade São Paulo",
      "Rio de Janeiro": "Barra Shopping",
      "Belo Horizonte": "Shopping Cidade",
      Salvador: "Shopping da Bahia",
      Brasília: "Brasília Shopping",
      Curitiba: "Shopping Mueller",
      Recife: "Shopping Recife",
      "Porto Alegre": "Shopping Iguatemi",
      Fortaleza: "Shopping Iguatemi Fortaleza",
      Manaus: "Shopping Manauara",
      Belém: "Shopping Boulevard",
      Goiânia: "Shopping Flamboyant",
      Campinas: "Shopping Iguatemi Campinas",
      "São Luís": "Shopping da Ilha",
      Maceió: "Shopping Iguatemi Maceió",
      Natal: "Midway Mall",
      "João Pessoa": "Shopping Tambiá",
      Aracaju: "Shopping Jardins",
      Teresina: "Shopping Rio Poty",
      "Campo Grande": "Shopping Campo Grande",
      Cuiabá: "Shopping Pantanal",
      Florianópolis: "Shopping Iguatemi Florianópolis",
      Vitória: "Shopping Vitória",
      "Ribeirão Preto": "Shopping Santa Úrsula",
      Sorocaba: "Shopping Iguatemi Esplanada",
      Santos: "Shopping Parque Balneário",
    }
    return locations[city] || "Shopping Cidade São Paulo"
  }

  const getUserDDD = (phone: string) => {
    const numbers = phone.replace(/\D/g, "")
    if (numbers.length >= 2) {
      return numbers.substring(0, 2)
    }
    return ""
  }

  const getPlazaDirections = (city: string, cep: string) => {
    const plazaDirections: { [key: string]: string } = {
      "São Paulo":
        "Praça da Sé - Acesso pelo Metrô Sé (Linhas 1-Azul e 3-Vermelha). Localizada no marco zero da cidade, entre a Catedral da Sé e o Pátio do Colégio.",
      "Rio de Janeiro":
        "Cinelândia - Acesso pelo Metrô Cinelândia (Linhas 1 e 2). Próximo ao Teatro Municipal e Biblioteca Nacional, no coração cultural do Centro.",
      "Belo Horizonte":
        "Praça Sete de Setembro - Acesso por diversas linhas de ônibus. Ponto de encontro tradicional da cidade, cercada por comércio e edifícios históricos.",
      Salvador:
        "Pelourinho - Acesso pelo Elevador Lacerda ou Plano Inclinado Gonçalves. Centro histórico tombado pela UNESCO, com casarões coloniais coloridos.",
      Brasília:
        "Praça dos Três Poderes - Acesso pela Esplanada dos Ministérios. Onde se localizam os três poderes da República: Executivo, Legislativo e Judiciário.",
      Curitiba:
        "Praça Tiradentes - Acesso pelo centro da cidade, próximo à Catedral Basílica Menor. Marco zero de Curitiba e ponto de partida para city tours.",
      Recife:
        "Marco Zero - Acesso pelo Bairro do Recife Antigo. Praça histórica com vista para o Rio Capibaribe, ponto de partida para passeios de catamarã.",
      "Porto Alegre":
        "Praça da Matriz - Acesso pelo centro histórico. Localizada entre o Palácio Piratini e a Catedral Metropolitana, coração político da cidade.",
      Fortaleza:
        "Praça do Ferreira - Acesso pelo centro da cidade. Praça histórica com a famosa Coluna da Hora, ponto de encontro tradicional dos fortalezenses.",
      Manaus:
        "Praça São Sebastião - Acesso pelo centro histórico. Em frente ao Teatro Amazonas, cercada por casarões do período áureo da borracha.",
      Belém:
        "Praça da República - Acesso pelo centro da cidade. Praça arborizada com o Teatro da Paz, ideal para caminhadas e eventos culturais.",
      Goiânia:
        "Praça Cívica - Acesso pelo Setor Central. Centro administrativo da cidade com o Palácio das Esmeraldas e monumentos históricos.",
      Campinas:
        "Largo do Rosário - Acesso pelo centro histórico. Praça com a Igreja do Rosário, cercada por arquitetura colonial preservada.",
      "São Luís":
        "Praça Benedito Leite - Acesso pelo centro histórico. No coração do Centro Histórico tombado pela UNESCO, com casarões coloniais.",
      Maceió:
        "Praça dos Martírios - Acesso pelo centro da cidade. Praça histórica com monumentos e vista para a lagoa Mundaú.",
      Natal:
        "Praça André de Albuquerque - Acesso pelo centro histórico. Próxima ao Forte dos Reis Magos, com vista para o Rio Potengi.",
      "João Pessoa":
        "Praça João Pessoa - Acesso pelo centro da cidade. Praça arborizada com o Hotel Globo histórico e arquitetura colonial.",
      Aracaju:
        "Praça Fausto Cardoso - Acesso pelo centro da cidade. Praça central com a Catedral Metropolitana e edifícios históricos ao redor.",
      Teresina:
        "Praça da Bandeira - Acesso pelo centro da cidade. Praça com monumentos históricos e o Palácio de Karnak ao fundo.",
      "Campo Grande":
        "Praça Ary Coelho - Acesso pelo centro da cidade. Praça central com área verde e monumentos, ponto de encontro tradicional.",
      Cuiabá:
        "Praça da República - Acesso pelo centro histórico. Praça com o Palácio da Instrução e arquitetura colonial preservada.",
      Florianópolis:
        "Praça XV de Novembro - Acesso pelo centro da cidade. Praça histórica com a Catedral Metropolitana e o Mercado Público.",
      Vitória:
        "Praça Costa Pereira - Acesso pelo centro da cidade. Praça com o Palácio Anchieta (sede do governo) e vista para a baía.",
      "Ribeirão Preto":
        "Praça XV de Novembro - Acesso pelo centro da cidade. Praça com a Catedral Metropolitana e edifícios históricos ao redor.",
      Sorocaba:
        "Praça Coronel Fernando Prestes - Acesso pelo centro da cidade. Praça central com a Catedral Metropolitana e comércio tradicional.",
      Santos:
        "Praça Mauá - Acesso pelo centro histórico. Praça portuária com vista para o canal do porto e arquitetura histórica.",
      "Santo Antônio de Jesus":
        "Praça Padre Mateus - Acesso pelo centro da cidade. Praça principal com a Igreja Matriz e comércio local, coração da cidade.",
      "Feira de Santana":
        "Praça Fróes da Mota - Acesso pelo centro da cidade. Praça central com a Catedral Metropolitana e feira livre tradicional.",
      Camaçari:
        "Praça da Matriz - Acesso pelo centro da cidade. Praça com a Igreja Matriz e arquitetura colonial, centro histórico local.",
      "Lauro de Freitas":
        "Praça Central - Acesso pelo centro da cidade. Praça principal com comércio local e ponto de encontro da comunidade.",
      Itabuna:
        "Praça J.J. Seabra - Acesso pelo centro da cidade. Praça central com monumentos e edifícios históricos da época cacaueira.",
    }

    return (
      plazaDirections[city] ||
      `Praça Central - Localizada no centro de ${city}, ponto de referência principal da cidade.`
    )
  }

  const getHotelAddress = (city: string, cep: string) => {
    const hotelAddresses: { [key: string]: string } = {
      "São Paulo": "Hotel Copacabana - R. Nestor Pestana, 147 - Centro, São Paulo - SP, 01303-010",
      "Rio de Janeiro": "Hotel Atlântico - R. Senador Dantas, 25 - Centro, Rio de Janeiro - RJ, 20031-201",
      "Belo Horizonte": "Hotel Financial - R. Espírito Santo, 901 - Centro, Belo Horizonte - MG, 30160-031",
      Salvador: "Hotel Villa Bahia - Largo do Cruzeiro de São Francisco, 16 - Centro, Salvador - BA, 40026-010",
      Brasília: "Hotel Nacional - SHTN Trecho 01 Conjunto 1 Bloco A - Asa Norte, Brasília - DF, 70800-200",
      Curitiba: "Hotel Deville Prime - R. Schiller, 450 - Centro, Curitiba - PR, 80050-260",
      Recife: "Hotel Central - Av. Manoel Borba, 209 - Boa Vista, Recife - PE, 50070-000",
      "Porto Alegre": "Hotel Continental - Largo Vespasiano Júlio Veppo, 77 - Centro, Porto Alegre - RS, 90020-090",
      Fortaleza: "Hotel Sonata de Iracema - R. dos Tabajaras, 401 - Praia de Iracema, Fortaleza - CE, 60060-510",
      Manaus: "Hotel Villa Amazônia - Praça Adalberto Valle, s/n - Centro, Manaus - AM, 69005-350",
      Belém: "Hotel Grão Pará - Av. Presidente Vargas, 718 - Campina, Belém - PA, 66017-000",
      Goiânia: "Hotel Castro's Park - R. 3, 1000 - Setor Central, Goiânia - GO, 74023-010",
      Campinas: "Hotel Vitória - Av. José de Souza Campos, 425 - Centro, Campinas - SP, 13025-320",
      "São Luís": "Pousada Colonial - R. Afonso Pena, 112 - Centro, São Luís - MA, 65010-030",
      Maceió: "Hotel Ponta Verde - Av. Álvaro Otacílio, 2991 - Ponta Verde, Maceió - AL, 57035-180",
      Natal: "Hotel Villa Mayor - R. Princesa Isabel, 529 - Ribeira, Natal - RN, 59012-300",
      "João Pessoa": "Hotel Tambaú - Av. Almirante Tamandaré, 229 - Tambaú, João Pessoa - PB, 58039-010",
      Aracaju: "Hotel San Manuel - R. Laranjeiras, 371 - Centro, Aracaju - SE, 49010-380",
      Teresina: "Hotel Luxor - Praça Marechal Deodoro, 310 - Centro, Teresina - PI, 64001-430",
      "Campo Grande": "Hotel Internacional - R. Allan Kardec, 223 - Centro, Campo Grande - MS, 79002-290",
      Cuiabá: "Hotel Deville Prime - Av. Isaac Póvoas, 1000 - Centro, Cuiabá - MT, 78005-340",
      Florianópolis: "Hotel Castelmar - R. Felipe Schmidt, 1260 - Centro, Florianópolis - SC, 88010-001",
      Vitória: "Hotel Senac Ilha do Boi - R. Ilha do Boi, 1 - Praia do Suá, Vitória - ES, 29052-120",
      "Ribeirão Preto": "Hotel JP - Av. Independência, 1405 - Centro, Ribeirão Preto - SP, 14010-070",
      Sorocaba: "Hotel Íbis - R. Professor Toledo, 264 - Centro, Sorocaba - SP, 18035-000",
      Santos: "Hotel Parque Balneário - Av. Ana Costa, 555 - Gonzaga, Santos - SP, 11060-001",
      "Santo Antônio de Jesus":
        "Hotel Pirâmide - Praça Padre Mateus, 135 - Centro, Santo Antônio de Jesus - BA, 44571-350",
      "Feira de Santana": "Hotel Wilson - Av. Senhor dos Passos, 1207 - Centro, Feira de Santana - BA, 44001-970",
      Camaçari: "Pousada Camaçari - R. da Matriz, 45 - Centro, Camaçari - BA, 42800-000",
      "Lauro de Freitas": "Hotel Lauro - Av. Santos Dumont, 1234 - Centro, Lauro de Freitas - BA, 42700-000",
      Itabuna: "Hotel Itabuna - Praça Aziz Maron, 15 - Centro, Itabuna - BA, 45600-090",
      "Vitória da Conquista":
        "Hotel Conquista - Praça Tancredo Neves, 18 - Centro, Vitória da Conquista - BA, 45000-190",
      Ilhéus: "Hotel Ilhéus - R. Eustáquio Bastos, 112 - Centro, Ilhéus - BA, 45650-000",
      Jequié: "Pousada Jequié - R. Landulfo Alves, 200 - Centro, Jequié - BA, 45200-000",
      "Paulo Afonso": "Hotel Paulo Afonso - Av. Apolônio Sales, 457 - Centro, Paulo Afonso - BA, 48601-290",
      Eunápolis: "Hotel Eunápolis - R. Porto Seguro, 89 - Centro, Eunápolis - BA, 45820-000",
    }

    return hotelAddresses[city] || `Hotel Central - Centro, ${city} - ${cep}`
  }

  const detectLocation = async () => {
    const services = ["https://ipapi.co/json/", "https://ipinfo.io/json"]

    for (const service of services) {
      try {
        console.log(`[v0] Trying IP service: ${service}`)
        const response = await fetch(service)

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const data = await response.json()
        console.log(`[v0] Response from ${service}:`, data)

        let city, region

        if (service.includes("ipapi.co")) {
          city = data.city
          region = data.region
        } else if (service.includes("ipinfo.io")) {
          city = data.city
          region = data.region
        }

        if (city && region) {
          console.log(`[v0] Successfully detected location:`, { city, region })
          setDetectedCity(city)
          setDetectedState(region)

          // Get CEP for the detected city and state
          const cep = await getCityCEP(city, region)
          setDetectedCEP(cep)

          // Get plaza directions
          const directions = getPlazaDirections(city, cep)
          setDetectedAddress(directions)

          return
        }
      } catch (error) {
        console.log(`[v0] Error with service ${service}:`, error)
        continue
      }
    }

    // Fallback to São Paulo if all services fail
    console.log(`[v0] All IP services failed, using fallback location`)
    setDetectedCity("São Paulo")
    setDetectedState("SP")
    const fallbackCEP = await getCityCEP("São Paulo", "São Paulo")
    setDetectedCEP(fallbackCEP)
    setDetectedAddress(getPlazaDirections("São Paulo", fallbackCEP))
  }

  useEffect(() => {
    // const autoFillAddressFromIP = async () => {
    //   if (detectedCEP && !formData.cep) {
    //     console.log("[v0] Auto-filling address from detected CEP:", detectedCEP)
    //     try {
    //       const response = await fetch(`https://viacep.com.br/ws/${detectedCEP.replace(/\D/g, "")}/json/`)
    //       const data = await response.json()
    //       if (!data.erro) {
    //         console.log("[v0] Address data from ViaCEP:", data)
    //         setFormData((prev) => ({
    //           ...prev,
    //           cep: detectedCEP,
    //           rua: data.logradouro || "",
    //           bairro: data.bairro || "",
    //           cidade: data.localidade || "",
    //         }))
    //         setShowAddressFields(true)
    //         console.log("[v0] Address fields auto-filled successfully")
    //       }
    //     } catch (error) {
    //       console.error("[v0] Error auto-filling address:", error)
    //     }
    //   }
    // }
    // if (detectedCEP) {
    //   autoFillAddressFromIP()
    // }
  }, [detectedCEP, formData.cep])

  useEffect(() => {
    const detectLocation = async () => {
      try {
        const services = ["https://ipapi.co/json/", "https://ipinfo.io/json", "https://api.ipify.org?format=json"]

        let locationData = null

        for (const serviceUrl of services) {
          try {
            console.log(`[v0] Trying IP service: ${serviceUrl}`)
            const controller = new AbortController()
            const timeoutId = setTimeout(() => controller.abort(), 5000) // 5 second timeout

            const response = await fetch(serviceUrl, {
              signal: controller.signal,
            })
            clearTimeout(timeoutId)

            if (!response.ok) {
              console.log(`[v0] Service ${serviceUrl} returned status: ${response.status}`)
              continue
            }

            const data = await response.json()
            console.log(`[v0] Response from ${serviceUrl}:`, data)

            // Handle different API response formats
            if (serviceUrl.includes("ipapi.co")) {
              if (data.city && data.region) {
                locationData = { city: data.city, region: data.region }
                break
              }
            } else if (serviceUrl.includes("ipinfo.io")) {
              if (data.city && data.region) {
                locationData = { city: data.city, region: data.region }
                break
              }
            }
          } catch (serviceError) {
            console.log(`[v0] Error with service ${serviceUrl}:`, serviceError)
            continue
          }
        }

        if (locationData) {
          console.log(`[v0] Successfully detected location:`, locationData)
          setDetectedCity(locationData.city)
          setDetectedState(locationData.region)

          // Get CEP for the detected city
          const cityCEP = await getCityCEP(locationData.city, locationData.region)
          setDetectedCEP(cityCEP)

          const fullAddress = await getAddressFromCEP(cityCEP)
          setDetectedAddress(fullAddress)

          const plazaDirections = getPlazaDirections(locationData.city, cityCEP)
          setDetectedHotelAddress(plazaDirections)

          // Auto-fill city if not already filled
          if (!formData.cidade) {
            setFormData((prev) => ({ ...prev, cidade: locationData.city }))
          }
        } else {
          console.log("[v0] All IP services failed, using fallback location")
          setDetectedCity("São Paulo")
          setDetectedState("SP")
          setDetectedCEP("01001-000")
          setDetectedAddress("Praça da Sé, Sé")
          setDetectedHotelAddress(
            "Praça da Sé - Acesso pelo Metrô Sé (Linhas 1-Azul e 3-Vermelha). Localizada no marco zero da cidade, entre a Catedral da Sé e o Pátio do Colégio.",
          )
        }
      } catch (error) {
        console.log("[v0] Location detection error:", error)
        // Fallback to São Paulo
        setDetectedCity("São Paulo")
        setDetectedState("SP")
        setDetectedCEP("01001-000")
        setDetectedAddress("Praça da Sé, Sé")
        setDetectedHotelAddress(
          "Praça da Sé - Acesso pelo Metrô Sé (Linhas 1-Azul e 3-Vermelha). Localizada no marco zero da cidade, entre a Catedral da Sé e o Pátio do Colégio.",
        )

        // Set default city if not already filled
        if (!formData.cidade) {
          setFormData((prev) => ({ ...prev, cidade: "São Paulo" }))
        }
      }
    }

    detectLocation()
  }, [])

  if (transaction) {
    return <PixPayment pixData={transaction} totalAmount={total} />
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#FFFFFF", fontFamily: "Roboto, sans-serif" }}>
      {/* Header */}
      <header className="relative overflow-hidden">
        {/* Background with urban gradient */}
        <div className="bg-black px-6 py-4" style={{ backgroundColor: "#000000" }}>
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            {/* Logo section */}
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-xl overflow-hidden shadow-2xl border bg-black"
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

            {/* Status badges */}
            <div className="hidden md:flex items-center gap-3">
              <div className="bg-green-500 text-white px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
                ONLINE
              </div>
              <div className="bg-yellow-500 text-black px-3 py-1 rounded-full text-xs font-bold">30-45 MIN</div>
            </div>
          </div>
        </div>

        {/* Urban accent line */}
        <div className="h-1" style={{ backgroundColor: "#D2B48C" }}></div>

        {/* Trust indicators bar */}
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

      <div className="max-w-3xl mx-auto p-6">
        {/* Resumo do Pedido */}
        <div className="mb-5 bg-white rounded-xl p-5 shadow-lg border" style={{ borderColor: "#cecece" }}>
          <h2 className="text-lg mb-4 font-semibold flex items-center gap-2" style={{ color: "#403f3f" }}>
            <span className="text-xl" style={{ color: "#403f3f" }}>
              🍔
            </span>
            Seu Hambúrguer Artesanal:
          </h2>
          <div className="flex gap-3 items-start mb-2">
            <img
              src="/images/burgl-bacon-dobro.png"
              alt="2X Burgl Bacon Em Dobro"
              className="w-20 h-20 object-cover rounded-lg border border-[rgba(196,157,93,1)]"
            />
            <div className="flex-1">
              <p className="font-bold text-gray-800">2X Burgl Bacon Em Dobro</p>
              <p className="text-sm text-gray-600">Inclusos: 2X Fritas E 2 Latas De Coca-Cola</p>
              <span
                className="text-xs underline cursor-pointer inline-block mt-1 hover:text-orange-800 text-[rgba(196,157,93,1)]"
                onClick={() => setShowDetails(!showDetails)}
              >
                Ver ingredientes premium
              </span>
              {showDetails && (
                <div className="text-xs text-gray-600 mt-2 p-3 bg-orange-50 rounded-lg border-l-4 border-orange-500">
                  <p className="font-medium mb-1">Ingredientes Selecionados:</p>
                  <p>
                    Pão De Brioche, 1X Carne 140G (Cada), Muito Molho Cheddar, Cebola Caramelizada E Bacon Em Bits Sobre
                    O Cheddar. Acompanha 120G De Fritas (Cada) E 2 Latas De Coca-Cola.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Informações do Cliente */}
        <div className="mb-5 bg-white rounded-xl p-5 shadow-lg border-2" style={{ borderColor: "#cecece" }}>
          <h2 className="text-lg mb-4 font-semibold flex items-center gap-2" style={{ color: "#403f3f" }}>
            <span className="text-xl" style={{ color: "#403f3f" }}>
              👤
            </span>
            Dados do Cliente
          </h2>

          {/* ... existing form fields with updated styling ... */}
          <Label htmlFor="nome" className="font-medium text-black text-sm block mb-1">
            Nome Completo
          </Label>
          <Input
            id="nome"
            placeholder="Seu nome"
            value={formData.nome}
            onChange={(e) => {
              updateFormData("nome", e.target.value)
              if (fieldErrors.nome) {
                setFieldErrors((prev) => ({ ...prev, nome: false }))
              }
            }}
            className={`w-full mb-4 border rounded-lg text-black ${
              fieldErrors.nome ? "border-red-500 bg-red-50" : "border-orange-300"
            }`}
            style={{
              backgroundColor: fieldErrors.nome ? "#FEF2F2" : "#FFFBF5",
              padding: "20px 16px",
            }}
          />

          <Label htmlFor="telefone" className="font-medium text-black text-sm block mb-1">
            WhatsApp para contato
          </Label>
          <Input
            id="telefone"
            placeholder="Telefone (WhatsApp)"
            value={formData.telefone}
            onChange={(e) => {
              updateFormData("telefone", applyMask(e.target.value, "telefone"))
              if (fieldErrors.telefone) {
                setFieldErrors((prev) => ({ ...prev, telefone: false }))
              }
            }}
            className={`w-full mb-4 border rounded-lg text-black ${
              fieldErrors.telefone ? "border-red-500 bg-red-50" : "border-orange-300"
            }`}
            style={{
              backgroundColor: fieldErrors.telefone ? "#FEF2F2" : "#FFFBF5",
              padding: "20px 16px",
            }}
          />

          <Label htmlFor="cpf" className="font-medium text-black text-sm block mb-1">
            CPF
          </Label>
          <Input
            id="cpf"
            placeholder="CPF"
            value={formData.cpf}
            onChange={(e) => {
              updateFormData("cpf", applyMask(e.target.value, "cpf"))
              if (fieldErrors.cpf) {
                setFieldErrors((prev) => ({ ...prev, cpf: false }))
              }
            }}
            className={`w-full mb-4 border rounded-lg text-black ${
              fieldErrors.cpf ? "border-red-500 bg-red-50" : "border-orange-300"
            }`}
            style={{
              backgroundColor: fieldErrors.cpf ? "#FEF2F2" : "#FFFBF5",
              padding: "20px 16px",
            }}
          />
        </div>

        {/* Endereço */}
        <div className="mb-5 bg-white rounded-xl p-5 shadow-lg border-2" style={{ borderColor: "#cecece" }}>
          <h2 className="text-lg mb-4 font-semibold flex items-center gap-2" style={{ color: "#403f3f" }}>
            <span className="text-xl" style={{ color: "#403f3f" }}>
              🏠
            </span>
            Endereço de Entrega
          </h2>

          {/* ... existing address fields with updated styling ... */}
          <Label htmlFor="cep" className="font-medium text-black text-sm block mb-1">
            CEP
          </Label>
          <Input
            id="cep"
            placeholder="00000-000"
            value={formData.cep}
            onChange={(e) => handleCepChange(e.target.value)}
            className="w-full mb-4 border border-orange-300 rounded-lg text-black"
            style={{
              backgroundColor: "#FFFBF5",
              padding: "20px 16px",
            }}
          />

          {showAddressFields && (
            <div>
              {/* ... existing address fields with updated styling ... */}
              <Label htmlFor="rua" className="font-medium text-black text-sm block mb-1">
                Rua
              </Label>
              <Input
                id="rua"
                placeholder="Nome da rua"
                value={formData.rua}
                onChange={(e) => updateFormData("rua", e.target.value)}
                className="w-full mb-4 border border-orange-300 rounded-lg text-black"
                style={{
                  backgroundColor: "#FFFBF5",
                  padding: "20px 16px",
                }}
              />

              <Label htmlFor="numero" className="font-medium text-black text-sm block mb-1">
                Número *
              </Label>
              <Input
                ref={numeroRef}
                id="numero"
                placeholder="Número da residência"
                value={formData.numero}
                onChange={(e) => {
                  updateFormData("numero", e.target.value)
                  if (fieldErrors.numero) {
                    setFieldErrors((prev) => ({ ...prev, numero: false }))
                  }
                }}
                className={`w-full mb-4 border rounded-lg text-black ${
                  fieldErrors.numero ? "border-red-500 bg-red-50" : "border-orange-300"
                }`}
                style={{
                  backgroundColor: fieldErrors.numero ? "#FEF2F2" : "#FFFBF5",
                  padding: "20px 16px",
                }}
                required
              />

              <Label htmlFor="bairro" className="font-medium text-black text-sm block mb-1">
                Bairro
              </Label>
              <Input
                id="bairro"
                placeholder="Digite o bairro"
                value={formData.bairro}
                onChange={(e) => updateFormData("bairro", e.target.value)}
                className="w-full mb-4 border border-orange-300 rounded-lg text-black"
                style={{
                  backgroundColor: "#FFFBF5",
                  padding: "20px 16px",
                }}
              />

              <Label htmlFor="cidade" className="font-medium text-black text-sm block mb-1">
                Cidade
              </Label>
              <Input
                id="cidade"
                placeholder="Cidade"
                value={formData.cidade}
                onChange={(e) => updateFormData("cidade", e.target.value)}
                className="w-full mb-4 border border-orange-300 rounded-lg text-black"
                style={{
                  backgroundColor: "#FFFBF5",
                  padding: "20px 16px",
                }}
              />

              <div className="flex gap-2 mt-3">
                <Button
                  variant={formData.addressType === "casa" ? "default" : "outline"}
                  onClick={() => updateFormData("addressType", "casa")}
                  className="flex-1 p-3 border rounded-lg font-medium text-sm"
                  style={{
                    backgroundColor: formData.addressType === "casa" ? "#c49d5d" : "transparent",
                    color: formData.addressType === "casa" ? "white" : "#8B4513",
                    borderColor: "#8B4513",
                  }}
                >
                  Casa
                </Button>
                <Button
                  variant={formData.addressType === "trabalho" ? "default" : "outline"}
                  onClick={() => updateFormData("addressType", "trabalho")}
                  className="flex-1 p-3 border rounded-lg font-medium text-sm"
                  style={{
                    backgroundColor: formData.addressType === "trabalho" ? "#c49d5d" : "transparent",
                    color: formData.addressType === "trabalho" ? "white" : "#8B4513",
                    borderColor: "#8B4513",
                  }}
                >
                  Trabalho
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Forma de Pagamento */}
        <div className="mb-5 bg-white rounded-xl p-5 shadow-lg border-2" style={{ borderColor: "#cecece" }}>
          <h2 className="text-lg mb-4 font-semibold flex items-center gap-2" style={{ color: "#403f3f" }}>
            <span className="text-xl" style={{ color: "#403f3f" }}>
              💳
            </span>
            Forma de pagamento
          </h2>

          <div
            className={`p-4 rounded-lg font-bold border-2 cursor-pointer ${
              formData.pagamento === "pix" ? "border-green-500" : "border-gray-300"
            }`}
            style={{
              backgroundColor: formData.pagamento === "pix" ? "rgba(34, 197, 94, 0.1)" : "#F9FAFB",
              color: formData.pagamento === "pix" ? "#166534" : "#6B7280",
            }}
            onClick={() => updateFormData("pagamento", "pix")}
          >
            <label className="flex items-center cursor-pointer">
              <input
                type="radio"
                name="pagamento"
                checked={formData.pagamento === "pix"}
                onChange={() => updateFormData("pagamento", "pix")}
                className="mr-3"
              />
              <div className="flex items-center gap-2">
                <span className="text-xl">📱</span>
                <div>
                  <span className="block">PIX - Pagamento Rápido</span>
                </div>
              </div>
            </label>
          </div>

          <div
            className={`p-4 rounded-lg font-bold mt-2 border-2 cursor-pointer ${
              formData.pagamento === "dinheiro" ? "border-yellow-500" : "border-gray-300"
            }`}
            style={{
              backgroundColor: formData.pagamento === "dinheiro" ? "rgba(251, 191, 36, 0.1)" : "#F9FAFB",
              color: formData.pagamento === "dinheiro" ? "#92400e" : "#6B7280",
            }}
            onClick={() => updateFormData("pagamento", "dinheiro")}
          >
            <label className="flex items-center cursor-pointer">
              <input
                type="radio"
                name="pagamento"
                checked={formData.pagamento === "dinheiro"}
                onChange={() => updateFormData("pagamento", "dinheiro")}
                className="mr-3"
              />
              <div className="flex items-center gap-2">
                <span className="text-xl">💰</span>
                <div>
                  <span className="block">Dinheiro na Entrega</span>
                  <span className="block text-sm opacity-70 font-normal">Entregador leva troco</span>
                </div>
              </div>
            </label>
          </div>

          <div
            className={`p-4 rounded-lg font-bold mt-2 border-2 cursor-pointer ${
              formData.pagamento === "retirada" ? "border-orange-500" : "border-gray-300"
            }`}
            style={{
              backgroundColor: formData.pagamento === "retirada" ? "rgba(249, 115, 22, 0.1)" : "#F9FAFB",
              color: formData.pagamento === "retirada" ? "#9A3412" : "#6B7280",
            }}
            onClick={() => updateFormData("pagamento", "retirada")}
          >
            <label className="flex items-center cursor-pointer">
              <input
                type="radio"
                name="pagamento"
                value="retirada"
                checked={formData.pagamento === "retirada"}
                onChange={() => updateFormData("pagamento", "retirada")}
                className="mr-3"
              />
              <div className="flex items-center gap-2">
                <span className="text-xl">🏪</span>
                <div>
                  <span className="block">Retire no Local</span>
                  <span
                    className="block text-sm font-normal mt-1"
                    style={{ color: formData.pagamento === "retirada" ? "#9A3412" : "#9CA3AF" }}
                  >
                    📍 Próximo a - R. São José, 69 - {detectedNeighborhood || "Centro"}, {detectedCity || "São Paulo"} -{" "}
                    {detectedState || "SP"}
                  </span>
                </div>
              </div>
            </label>
          </div>

          <div
            className="p-4 rounded-lg font-bold mt-2 opacity-50 border border-gray-300"
            style={{ backgroundColor: "#F9FAFB", color: "#6B7280" }}
          >
            <label className="flex items-center cursor-not-allowed">
              <input type="radio" name="pagamento" disabled className="mr-3 cursor-not-allowed" />
              <div className="flex items-center gap-2">
                <span className="text-xl">💳</span>
                <div>
                  <span className="block">Cartão de Crédito</span>
                  <span className="text-xs font-normal">Em breve</span>
                </div>
              </div>
            </label>
          </div>

          <div
            className="p-4 rounded-lg font-bold mt-2 opacity-50 border border-gray-300"
            style={{ backgroundColor: "#F9FAFB", color: "#6B7280" }}
          >
            <label className="flex items-center cursor-not-allowed">
              <input type="radio" name="pagamento" disabled className="mr-3 cursor-not-allowed" />
              <div className="flex items-center gap-2">
                <span className="text-xl">💰</span>
                <div>
                  <span className="block">Saldo Burgl: R$ 0,00</span>
                  <span className="text-xs font-normal">Indisponível</span>
                </div>
              </div>
            </label>
          </div>
        </div>

        {/* Order Bumps */}
        <div className="mb-5 bg-white rounded-xl p-5 shadow-lg border-2" style={{ borderColor: "#cecece" }}>
          <h2 className="text-lg mb-4 font-semibold flex items-center gap-2" style={{ color: "#403f3f" }}>
            <span className="text-xl" style={{ color: "#403f3f" }}>
              🎁
            </span>
            Complementos Especiais
          </h2>

          <label
            className="flex items-center p-4 rounded-lg mb-3 text-sm border hover:border-orange-400 cursor-pointer transition-all duration-200 hover:shadow-md"
            style={{ backgroundColor: "#FFF7ED", borderColor: "#FB923C" }}
          >
            <Checkbox
              checked={formData.embalagem}
              onCheckedChange={(checked) => updateFormData("embalagem", checked)}
              className="mr-3 w-5 h-5 border border-orange-400 data-[state=checked]:bg-[#EA580C] data-[state=checked]:border-[#EA580C]"
            />
            <div className="flex-1">
              <span className="font-medium">Embalagem para Surpresa</span>
              <span className="block text-xs text-gray-500 mt-1">Torne seu lanche ainda mais especial</span>
            </div>
            <span className="text-sm font-bold text-green-600">+R$ {EMBALAGEM_PRICE.toFixed(2).replace(".", ",")}</span>
          </label>

          <label
            className="flex items-center p-4 rounded-lg text-sm border hover:border-orange-400 cursor-pointer transition-all duration-200 hover:shadow-md"
            style={{ backgroundColor: "#FFF7ED", borderColor: "#FB923C" }}
          >
            <Checkbox
              checked={formData.doces}
              onCheckedChange={(checked) => updateFormData("doces", checked)}
              className="mr-3 w-5 h-5 border border-orange-400 data-[state=checked]:bg-[#EA580C] data-[state=checked]:border-[#EA580C]"
            />
            <div className="flex-1">
              <span className="font-medium">Sachês da Casa</span>
              <span className="block text-xs text-gray-500 mt-1">Para acompanhar seu lanche</span>
            </div>
            <span className="text-sm font-bold text-green-600">+R$ {DOCES_PRICE.toFixed(2).replace(".", ",")}</span>
          </label>

          {showAddressFields && formData.bairro && formData.numero && (
            <div
              className="mt-4 p-4 rounded-lg text-sm border-2"
              style={{ backgroundColor: "#ECFDF5", borderColor: "#10B981" }}
            >
              <div className="flex items-center">
                <span className="text-2xl mr-2">🚚</span>
                <div>
                  <span className="text-green-800 font-bold block">Frete Grátis Confirmado!</span>
                  <span className="text-green-700 text-xs">
                    Entrega quentinha para {formData.rua}, {formData.numero} - {formData.bairro}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Código de Promoção */}
        <div className="mb-5 bg-white rounded-xl p-5 shadow-lg border-2" style={{ borderColor: "#10B981" }}>
          <h2 className="text-lg mb-4 font-semibold flex items-center gap-2" style={{ color: "#403f3f" }}>
            <span className="text-xl" style={{ color: "#403f3f" }}>
              🎫
            </span>
            Cupom de Desconto
          </h2>

          <div className="mb-4 p-4 rounded-lg border-2" style={{ backgroundColor: "#ECFDF5", borderColor: "#10B981" }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-green-600 text-lg">✅</span>
                <div>
                  <p className="font-bold text-green-800">Cupom Ativo!</p>
                  <p className="text-sm text-green-700">Desconto aplicado automaticamente</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-500 line-through">De R$ 59,90</p>
                <p className="font-bold text-green-600">Por R$ 32,90</p>
              </div>
            </div>
          </div>

          <Label htmlFor="promo-code" className="font-medium text-gray-400 text-sm block mb-1">
            Tem um cupom de desconto?
          </Label>
          <div className="flex gap-2">
            <Input
              id="promo-code"
              placeholder="Você já tem um desconto ativo"
              disabled
              className="flex-1 border rounded-lg text-gray-400 cursor-not-allowed"
              style={{
                backgroundColor: "#F9FAFB",
                borderColor: "#10B981",
                padding: "20px 16px",
              }}
            />
            <Button
              variant="outline"
              disabled
              className="px-6 border-2 rounded-lg font-medium cursor-not-allowed bg-transparent"
              style={{
                borderColor: "#10B981",
                color: "#10B981",
                backgroundColor: "#F9FAFB",
              }}
            >
              Aplicar
            </Button>
          </div>
          <p className="text-xs text-green-600 mt-2">✨ Você já possui um desconto ativo no seu pedido</p>
        </div>

        <div
          className="p-5 rounded-lg border-2 mb-5 shadow-sm"
          style={{ backgroundColor: "#FEFEFE", borderColor: "#cecece", fontFamily: "Courier New, Courier, monospace" }}
        >
          <h3
            className="text-center mb-3 font-bold text-lg flex items-center justify-center gap-2"
            style={{ color: "#403f3f" }}
          >
            <span className="text-xl" style={{ color: "#403f3f" }}>
              🧾
            </span>
            Resumo do Pedido #213
          </h3>
          <div className="flex gap-3 items-start mb-4 p-3 rounded border-l-4 bg-background border-chart-4">
            <img
              src="/images/burgl-bacon-dobro.png"
              alt="2X Burgl Bacon Em Dobro"
              className="w-20 h-20 object-cover rounded-lg border border-[rgba(196,157,93,1)]"
            />
            <div className="flex-1">
              <p className="font-bold text-gray-800">2X Burgl Bacon Em Dobro</p>
              <p className="text-sm text-gray-600">Inclusos: 2X Fritas E 2 Latas De Coca-Cola</p>
              <span
                className="text-xs underline cursor-pointer inline-block mt-1 hover:text-orange-800 text-[rgba(196,157,93,1)]"
                onClick={() => setShowDetails(!showDetails)}
              >
                Ver ingredientes premium
              </span>
              {showDetails && (
                <div className="text-xs text-gray-600 mt-2 p-3 bg-orange-50 rounded-lg border-l-4 border-orange-500">
                  <p className="font-medium mb-1">Ingredientes Selecionados:</p>
                  <p>
                    Pão De Brioche, 1X Carne 140G (Cada), Muito Molho Cheddar, Cebola Caramelizada E Bacon Em Bits Sobre
                    O Cheddar. Acompanha 120G De Fritas (Cada) E 2 Latas De Coca-Cola.
                  </p>
                </div>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
            <p>
              <strong>Cliente:</strong> {formData.nome || "-"}
            </p>
            <p>
              <strong>WhatsApp:</strong> {formData.telefone || "-"}
            </p>
            <p>
              <strong>CPF:</strong> {formData.cpf || "-"}
            </p>
            <p>
              <strong>Cidade:</strong> {formData.cidade || "-"}
            </p>
          </div>
          {formData.rua && formData.numero && (
            <p className="text-sm mt-2">
              <strong>Endereço:</strong> {`${formData.rua}, ${formData.numero} - ${formData.bairro}`}
            </p>
          )}
          {(formData.embalagem || formData.doces) && (
            <p className="text-sm mt-2">
              <strong>Extras:</strong>{" "}
              {[formData.embalagem && "Embalagem Surpresa", formData.doces && "Sachês da Casa"]
                .filter(Boolean)
                .join(", ")}
            </p>
          )}
          <div className="border-t border-gray-300 mt-3 pt-3 text-center">
            <div className="mb-2 p-2 bg-red-500 rounded-lg border border-red-600">
              <p className="text-sm font-bold text-white flex items-center justify-center gap-2">
                Promoção por tempo limitado
              </p>
            </div>
            <p className="text-lg font-bold text-[rgba(196,157,93,1)]">Entrega: 30-45 minutos</p>
            <p className="text-xl font-bold text-popover-foreground" style={{ color: "#8B4513" }}>
              Total: R$ {total.toFixed(2).replace(".", ",")}
            </p>
          </div>
        </div>

        <Button
          onClick={handlePayment}
          disabled={loading || formData.pagamento === "dinheiro"}
          className={`w-full p-6 rounded-xl text-lg font-bold transition-all duration-200 shadow-lg text-white ${
            formData.pagamento === "dinheiro" ? "bg-gray-400 cursor-not-allowed" : "bg-green-600"
          }`}
        >
          {loading ? (
            <div className="flex items-center justify-center gap-2">
              <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              Preparando seu hambúrguer...
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2">
              {formData.pagamento === "dinheiro"
                ? "Pagamento em dinheiro temporariamente indisponível"
                : `Finalizar Pedido R$ ${total.toFixed(2).replace(".", ",")}`}
            </div>
          )}
        </Button>

        {formData.pagamento === "dinheiro" && (
          <div className="mt-3 p-3 rounded-lg border border-yellow-300 bg-yellow-50">
            <div className="flex items-center gap-2">
              <span className="text-yellow-600">⚠️</span>
              <div className="text-sm text-yellow-800">
                <p className="font-medium">Pagamento em dinheiro temporariamente indisponível</p>
                <p>Por favor, selecione PIX ou Retire no Local para continuar.</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {formData.telefone && (
        <div className="mt-3 text-center">
          <p className="text-xs text-gray-600">
            📱 WhatsApp Burgl: ({getUserDDD(formData.telefone)}) 9{Math.floor(Math.random() * 900) + 100}-
            {Math.floor(Math.random() * 9000) + 1000}
          </p>
        </div>
      )}

      <div className="mt-12"></div>

      {/* Full-width footer */}
      <footer
        className="w-full py-8 mt-8"
        style={{
          background: "linear-gradient(to right, #111827, #000000, #111827)",
          backgroundColor: "#000000",
        }}
      >
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="w-12 h-12 rounded overflow-hidden bg-black">
              <img src="/images/burgl-logo.png" alt="Burgl Delivery" className="w-full h-full object-cover" />
            </div>
            <span className="font-bold text-xl" style={{ color: "#ffffff" }}>
              BURGL DELIVERY
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-6">
            {/* Contact Info */}
            <div className="text-center">
              <h4 className="font-semibold mb-3 text-sm" style={{ color: "#fb923c" }}>
                📞 CONTATO
              </h4>
              <div className="space-y-2 text-sm">
                {formData.telefone && (
                  <p style={{ color: "#ffffff" }}>
                    WhatsApp: ({getUserDDD(formData.telefone)}) {Math.floor(Math.random() * 9000) + 1000}-
                    {Math.floor(Math.random() * 9000) + 1000}
                  </p>
                )}
                <p style={{ color: "#ffffff" }}>Email: pedidos@burgldelivery.com</p>
                <p style={{ color: "#ffffff" }}>Horário: 18h às 23h</p>
              </div>
            </div>

            {/* Company Info */}
            <div className="text-center">
              <h4 className="font-semibold mb-3 text-sm" style={{ color: "#fb923c" }}>
                🏢 EMPRESA
              </h4>
              <div className="space-y-2 text-sm">
                <p style={{ color: "#ffffff" }}>CNPJ: 12.345.678/0001-90</p>
                <p style={{ color: "#ffffff" }}>Licença Sanitária: 2024/001</p>
                <p style={{ color: "#ffffff" }}>Burgl Delivery LTDA</p>
              </div>
            </div>

            {/* Location Info - Dynamic based on user's city or detected city */}
            <div className="text-center">
              <h4 className="font-semibold mb-3 text-sm" style={{ color: "#fb923c" }}>
                📍 LOCALIZAÇÃO
              </h4>
              <div className="space-y-2 text-sm">
                <p style={{ color: "#ffffff" }}>
                  Próximo a - R. São José, 69 - {detectedNeighborhood || "Centro"}, {detectedCity || "São Paulo"} -{" "}
                  {detectedState || "SP"}
                </p>
              </div>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center justify-center gap-8 py-4 mb-6 rounded-lg"
            style={{ backgroundColor: "#1f2937" }}
          >
            <div className="flex items-center gap-2 text-sm" style={{ color: "#fdba74" }}>
              <span>⭐</span>
              <span className="font-medium">4.9/5 Avaliações</span>
            </div>
            <div className="flex items-center gap-2 text-sm" style={{ color: "#fdba74" }}>
              <span>🚚</span>
              <span className="font-medium">Entrega 30-45min</span>
            </div>
            <div className="flex items-center gap-2 text-sm" style={{ color: "#fdba74" }}>
              <span>🛡️</span>
              <span className="font-medium">Desde 2018</span>
            </div>
            <div className="flex items-center gap-2 text-sm" style={{ color: "#fdba74" }}>
              <span>📱</span>
              <span className="font-medium">Pagamento Seguro</span>
            </div>
          </div>

          <div className="border-t pt-4 text-center" style={{ borderColor: "#374151" }}>
            <p className="text-sm" style={{ color: "#9ca3af" }}>
              © 2024 Burgl Delivery LTDA • Hambúrgueres Artesanais • Todos os direitos reservados
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
