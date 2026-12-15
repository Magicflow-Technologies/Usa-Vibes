"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Shield, Package, ArrowLeft, Lock, Sparkles } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { useAppPreferences } from "../AppPreferencesProvider";
import ThemeLangToggle from "../ThemeLangToggle";

interface AdminLoginGateProps {
  storeName: string;
  onAuthenticated: (user: SessionUser) => Promise<void>;
}

export default function AdminLoginGate({
  storeName,
  onAuthenticated,
}: AdminLoginGateProps) {
  const { t } = useAppPreferences();
  const [email, setEmail] = useState("admin@usavibes.com");
  const [password, setPassword] = useState("admin123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function doLogin(targetEmail: string, targetPassword: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Credenciales inválidas");
        return;
      }
      await onAuthenticated(data.user);
    } catch {
      setError("Error de conexión");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    doLogin(email, password);
  }

  return (
    <div className="min-h-dvh flex flex-col justify-between p-4 sm:p-8 pb-safe">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/85 dark:bg-white/10 backdrop-blur-md border border-[#E2DBD1] dark:border-white/15 text-xs font-semibold hover:border-[#141413] dark:hover:border-[#F59E0B] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {t("viewStoreBtn")}
        </Link>
        <ThemeLangToggle compact />
      </div>

      <div className="max-w-4xl w-full mx-auto my-5 sm:my-8 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        {/* Login Form */}
        <div className="lg:col-span-6 bg-white/88 dark:bg-[#111625]/90 backdrop-blur-xl rounded-3xl border border-white/90 dark:border-white/15 p-6 sm:p-8 shadow-xl shadow-black/10 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F0FDFA] dark:bg-[#0F766E]/25 text-[#0F766E] dark:text-[#2DD4BF] text-[11px] font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              {storeName} · Beta MVP
            </div>
            <h1 className="font-serif text-3xl font-semibold">{t("loginTitle")}</h1>
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
              {t("loginSubtitle")}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#57534E] dark:text-[#D4D4D8] mb-1">
                {t("emailField")}
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-sm focus:outline-none focus:border-[#141413] dark:focus:border-[#F59E0B]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#57534E] dark:text-[#D4D4D8] mb-1">
                {t("passwordField")}
              </label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-sm focus:outline-none focus:border-[#141413] dark:focus:border-[#F59E0B]"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#141413] to-[#0F766E] dark:from-[#F59E0B] dark:to-[#EA580C] text-white dark:text-[#090B12] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {loading ? t("processingBtn") : t("signInBtn")}
            </button>
          </form>
        </div>

        {/* 1-Click Role Cards for Beta Testing */}
        <div className="lg:col-span-6 flex flex-col justify-center gap-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#57534E] dark:text-[#A1A1AA] px-1">
            {t("quickDemoAccess")}
          </p>

          <button
            type="button"
            disabled={loading}
            onClick={() => doLogin("admin@usavibes.com", "admin123")}
            className="group text-left p-6 rounded-3xl bg-white/88 dark:bg-[#111625]/90 backdrop-blur-xl border-2 border-[#141413]/15 dark:border-white/15 hover:border-[#0F766E] dark:hover:border-[#F59E0B] transition-all shadow-lg shadow-black/5 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] flex items-center justify-center">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-serif text-xl font-semibold">{t("enterAsAdmin")}</h2>
                  <p className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                    admin@usavibes.com · admin123
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#F0FDFA] dark:bg-[#0F766E]/30 text-[#0F766E] dark:text-[#2DD4BF] text-[10px] font-bold uppercase tracking-wider">
                ADMIN
              </span>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-3 leading-relaxed">
              {t("adminRoleDesc")}
            </p>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => doLogin("almacen@usavibes.com", "almacen123")}
            className="group text-left p-6 rounded-3xl bg-white/88 dark:bg-[#111625]/90 backdrop-blur-xl border-2 border-[#141413]/15 dark:border-white/15 hover:border-[#0F766E] dark:hover:border-[#2DD4BF] transition-all shadow-lg shadow-black/5 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#0F766E] text-white flex items-center justify-center">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-serif text-xl font-semibold">{t("enterAsWarehouse")}</h2>
                  <p className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                    almacen@usavibes.com · almacen123
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#FEF3C7] dark:bg-amber-500/20 text-[#92400E] dark:text-amber-300 text-[10px] font-bold uppercase tracking-wider">
                ALMACÉN
              </span>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] mt-3 leading-relaxed">
              {t("warehouseRoleDesc")}
            </p>
          </button>
        </div>
      </div>

      <div className="text-center text-[11px] text-[#78716C] dark:text-[#71717A]">
        {storeName} · Sistema de Inventario IA (Beta MVP)
      </div>
    </div>
  );
}
