"use client"

import { useEffect, useMemo, useState } from "react"

export default function Home() {
  const [account, setAccount] = useState<string | null>(null)
  const [chainId, setChainId] = useState<string | null>(null)
  const [productId, setProductId] = useState("")
  const [product, setProduct] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  const shortenAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`
  }

  const isSepolia = (value: string | null) => {
    if (!value) return false
    const normalized = value.toLowerCase()
    return normalized === "0xaa36a7" || normalized === "11155111"
  }

  const syncWalletState = async () => {
    if (typeof window === "undefined" || !(window as any).ethereum) return

    try {
      const ethereum = (window as any).ethereum

      const accounts = await ethereum.request({
        method: "eth_accounts",
      })

      const currentChainId = await ethereum.request({
        method: "eth_chainId",
      })

      setChainId(String(currentChainId))

      if (accounts.length > 0) {
        setAccount(accounts[0])
      } else {
        setAccount(null)
      }
    } catch (err) {
      console.error("Failed to sync wallet state:", err)
    }
  }

  const connectWallet = async () => {
    if (typeof window !== "undefined" && (window as any).ethereum) {
      try {
        const ethereum = (window as any).ethereum

        const accounts = await ethereum.request({
          method: "eth_requestAccounts",
        })

        const currentChainId = await ethereum.request({
          method: "eth_chainId",
        })

        if (accounts.length > 0) {
          setAccount(accounts[0])
        }

        setChainId(String(currentChainId))
      } catch (err) {
        console.error(err)
        alert("Wallet connection failed")
      }
    } else {
      alert("Please install MetaMask!")
    }
  }

  const fetchProduct = async () => {
    if (!productId.trim()) {
      alert("Please enter a Product ID")
      return
    }

    setLoading(true)
    setProduct(null)

    setTimeout(() => {
      setProduct({
        productId,
        manufacturer: "0xABC123...",
        status: "Registered",
        metadataURI: "ipfs://example",
        verified: false,
        traceCount: 2,
        auditor: "0x9FA812...",
        verificationNote: "Awaiting compliance review",
        assetClass: "Consumer Asset",
      })
      setLoading(false)
    }, 1000)
  }

  useEffect(() => {
    syncWalletState()

    if (typeof window === "undefined" || !(window as any).ethereum) return

    const ethereum = (window as any).ethereum

    const handleAccountsChanged = (accounts: string[]) => {
      if (accounts.length > 0) {
        setAccount(accounts[0])
      } else {
        setAccount(null)
      }
    }

    const handleChainChanged = (newChainId: string) => {
      setChainId(String(newChainId))
    }

    ethereum.on("accountsChanged", handleAccountsChanged)
    ethereum.on("chainChanged", handleChainChanged)

    return () => {
      if (ethereum.removeListener) {
        ethereum.removeListener("accountsChanged", handleAccountsChanged)
        ethereum.removeListener("chainChanged", handleChainChanged)
      }
    }
  }, [])

  const financeView = useMemo(() => {
    if (!product) return null

    const trustScore = product.verified ? 88 : 62
    const riskLevel = product.verified ? "Low" : "Medium"
    const collateralReadiness = product.verified ? "Eligible" : "Pending Review"

    return {
      trustScore,
      riskLevel,
      collateralReadiness,
      assetClass: product.assetClass ?? "Registered Asset",
      estimatedValueBand: product.verified ? "Medium Confidence" : "Unverified",
    }
  }, [product])

  const timeline = useMemo(() => {
    if (!product) return []

    return [
      {
        title: "Asset Registered",
        subtitle: "Product passport created on-chain",
        time: "T0",
        color: "bg-cyan-400",
      },
      {
        title: "Metadata Anchored",
        subtitle: "Metadata URI and hash linked for integrity",
        time: "T1",
        color: "bg-violet-400",
      },
      {
        title: "Trace Chain Updated",
        subtitle: `${product.traceCount} trace record(s) committed`,
        time: "T2",
        color: "bg-amber-300",
      },
      {
        title: product.verified ? "Compliance Verified" : "Compliance Pending",
        subtitle: product.verified
          ? "Auditor verification available"
          : "Waiting for auditor confirmation",
        time: "T3",
        color: product.verified ? "bg-emerald-400" : "bg-rose-400",
      },
    ]
  }, [product])

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#020617] via-[#0b1120] to-[#1e1b4b] py-10 px-4 text-white">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="rounded-2xl border border-white/10 bg-white/8 backdrop-blur-md shadow-2xl shadow-indigo-950/40 p-6 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(56,189,248,0.25)]">
              Product Passport
            </h1>
            <p className="text-sm text-slate-300 mt-2">
              Trusted asset identity and compliance registry for Sepolia demo
            </p>
          </div>

          {!account ? (
            <button
              onClick={connectWallet}
              className="relative overflow-hidden rounded-xl border border-cyan-200/20 bg-gradient-to-r from-sky-400/70 via-cyan-300/65 to-blue-400/70 hover:from-sky-300/75 hover:via-cyan-200/70 hover:to-blue-300/75 text-white px-5 py-2.5 font-medium shadow-[0_0_24px_rgba(56,189,248,0.18)] transition duration-200 before:absolute before:inset-x-0 before:top-0 before:h-1/2 before:bg-white/20 before:blur-md"
            >
              <span className="relative z-10">🦊 Connect Wallet</span>
            </button>
          ) : (
            <div className="text-sm space-y-2">
              <div className="rounded-xl border border-emerald-300/25 bg-gradient-to-r from-emerald-400/12 to-teal-400/12 text-emerald-200 px-4 py-2 shadow-md">
                Connected: {shortenAddress(account)}
              </div>

              <div
                className={`px-4 py-2 rounded-xl border shadow-md ${
                  isSepolia(chainId)
                    ? "bg-gradient-to-r from-cyan-400/12 to-sky-400/12 text-cyan-200 border-cyan-300/25"
                    : "bg-gradient-to-r from-rose-400/12 to-pink-400/12 text-rose-200 border-rose-300/25"
                }`}
              >
                Network: {isSepolia(chainId) ? "Sepolia ✅" : "Wrong Network ❌"}
              </div>

              <div className="text-xs text-slate-400">
                chainId: {chainId ?? "not detected"}
              </div>
            </div>
          )}
        </div>

        {/* Search */}
        <div className="rounded-2xl border border-white/10 bg-white/8 backdrop-blur-md shadow-2xl shadow-indigo-950/40 p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4 bg-gradient-to-r from-cyan-200 to-sky-300 bg-clip-text text-transparent">
            Search Asset Record
          </h2>

          <input
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            placeholder="Enter Product ID"
            className="border border-white/15 bg-slate-900/60 text-white placeholder:text-slate-400 p-3 w-full mb-3 rounded-xl outline-none focus:ring-2 focus:ring-cyan-400"
          />

          <button
            onClick={fetchProduct}
            className="relative overflow-hidden bg-gradient-to-r from-emerald-300/70 via-teal-300/65 to-cyan-300/70 hover:from-emerald-200/75 hover:via-teal-200/70 hover:to-cyan-200/75 text-slate-950 font-semibold px-4 py-3 rounded-xl w-full shadow-[0_0_24px_rgba(94,234,212,0.14)] transition duration-200 before:absolute before:inset-x-0 before:top-0 before:h-1/2 before:bg-white/18 before:blur-md"
          >
            <span className="relative z-10">🔎 Search Product</span>
          </button>

          {loading && (
            <p className="text-cyan-300 mt-3 text-sm">Loading product...</p>
          )}
        </div>

        {/* Financialized Overview */}
        {product && financeView && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="rounded-2xl border border-white/10 bg-white/8 backdrop-blur-md p-5 shadow-2xl shadow-indigo-950/40">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                Trust Score
              </p>
              <p className="mt-2 text-3xl font-bold text-cyan-200">
                {financeView.trustScore}
              </p>
              <p className="mt-1 text-sm text-slate-300">Out of 100</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/8 backdrop-blur-md p-5 shadow-2xl shadow-indigo-950/40">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                Risk Level
              </p>
              <p className="mt-2 text-3xl font-bold text-amber-200">
                {financeView.riskLevel}
              </p>
              <p className="mt-1 text-sm text-slate-300">Based on verification state</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/8 backdrop-blur-md p-5 shadow-2xl shadow-indigo-950/40">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                Collateral Readiness
              </p>
              <p className="mt-2 text-2xl font-bold text-emerald-200">
                {financeView.collateralReadiness}
              </p>
              <p className="mt-1 text-sm text-slate-300">Prototype financial label</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/8 backdrop-blur-md p-5 shadow-2xl shadow-indigo-950/40">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                Asset Class
              </p>
              <p className="mt-2 text-2xl font-bold text-fuchsia-200">
                {financeView.assetClass}
              </p>
              <p className="mt-1 text-sm text-slate-300">
                {financeView.estimatedValueBand}
              </p>
            </div>
          </div>
        )}

        {/* Product Detail + Compliance */}
        {product && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="rounded-2xl border border-white/10 bg-white/8 backdrop-blur-md shadow-2xl shadow-indigo-950/40 p-6">
              <h2 className="font-bold mb-4 text-lg bg-gradient-to-r from-violet-200 to-fuchsia-200 bg-clip-text text-transparent">
                Asset Detail
              </h2>

              <div className="space-y-2 text-slate-200">
                <p>
                  <b className="text-slate-100">ID:</b> {product.productId}
                </p>
                <p>
                  <b className="text-slate-100">Manufacturer:</b> {product.manufacturer}
                </p>
                <p>
                  <b className="text-slate-100">Status:</b> {product.status}
                </p>
                <p>
                  <b className="text-slate-100">Metadata URI:</b> {product.metadataURI}
                </p>
                <p>
                  <b className="text-slate-100">Trace Count:</b> {product.traceCount}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/8 backdrop-blur-md shadow-2xl shadow-indigo-950/40 p-6">
              <h2 className="font-bold mb-4 text-lg bg-gradient-to-r from-emerald-200 to-cyan-200 bg-clip-text text-transparent">
                Compliance & Verification
              </h2>

              <div className="space-y-3 text-slate-200">
                <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                  <p className="text-sm text-slate-400">Verification Status</p>
                  <p className="text-lg font-semibold">
                    {product.verified ? "✅ Verified" : "⏳ Pending Review"}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                  <p className="text-sm text-slate-400">Auditor</p>
                  <p className="text-base">{product.auditor}</p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                  <p className="text-sm text-slate-400">Verification Note</p>
                  <p className="text-base">{product.verificationNote}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Timeline */}
        {product && (
          <div className="rounded-2xl border border-white/10 bg-white/8 backdrop-blur-md shadow-2xl shadow-indigo-950/40 p-6 mb-6">
            <h2 className="text-lg font-semibold mb-5 bg-gradient-to-r from-cyan-200 via-violet-200 to-fuchsia-200 bg-clip-text text-transparent">
              Asset Lifecycle Timeline
            </h2>

            <div className="space-y-5">
              {timeline.map((item, index) => (
                <div key={index} className="flex items-start gap-4">
                  <div className="flex flex-col items-center">
                    <div className={`h-4 w-4 rounded-full ${item.color} shadow-md`} />
                    {index !== timeline.length - 1 && (
                      <div className="w-px h-14 bg-white/15 mt-2" />
                    )}
                  </div>

                  <div className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold text-white">{item.title}</p>
                      <span className="text-xs text-slate-400">{item.time}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-300">{item.subtitle}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="rounded-2xl border border-white/10 bg-white/8 backdrop-blur-md shadow-2xl shadow-indigo-950/40 p-6">
          <h2 className="text-lg font-semibold mb-4 bg-gradient-to-r from-fuchsia-200 via-pink-200 to-violet-200 bg-clip-text text-transparent">
            Actions
          </h2>

          <div className="space-y-3">
            <button
              onClick={() => alert("Register clicked")}
              className="relative overflow-hidden bg-gradient-to-r from-fuchsia-400/65 via-violet-400/60 to-indigo-400/65 hover:from-fuchsia-300/70 hover:via-violet-300/65 hover:to-indigo-300/70 text-white px-4 py-3 w-full rounded-xl shadow-[0_0_24px_rgba(168,85,247,0.14)] transition duration-200 before:absolute before:inset-x-0 before:top-0 before:h-1/2 before:bg-white/18 before:blur-md"
            >
              <span className="relative z-10">📦 Register Product</span>
            </button>

            <button
              onClick={() => alert("Trace clicked")}
              className="relative overflow-hidden bg-gradient-to-r from-amber-200/65 via-orange-200/60 to-rose-200/65 hover:from-amber-100/70 hover:via-orange-100/65 hover:to-rose-100/70 text-slate-900 font-semibold px-4 py-3 w-full rounded-xl shadow-[0_0_24px_rgba(251,191,36,0.12)] transition duration-200 before:absolute before:inset-x-0 before:top-0 before:h-1/2 before:bg-white/18 before:blur-md"
            >
              <span className="relative z-10">🧾 Add Trace Record</span>
            </button>

            <button
              onClick={() => alert("Verify clicked")}
              className="relative overflow-hidden bg-gradient-to-r from-rose-400/65 via-pink-400/60 to-fuchsia-400/65 hover:from-rose-300/70 hover:via-pink-300/65 hover:to-fuchsia-300/70 text-white px-4 py-3 w-full rounded-xl shadow-[0_0_24px_rgba(244,114,182,0.14)] transition duration-200 before:absolute before:inset-x-0 before:top-0 before:h-1/2 before:bg-white/18 before:blur-md"
            >
              <span className="relative z-10">🌸 Verify Product</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  )
}