"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Package,
  Wand2,
  ScanLine,
  BarChart3,
  Store,
  Sparkles,
  LogOut,
  Shield,
  Bell,
  AlertTriangle,
  Layers,
  X,
} from "lucide-react";
import type { DuplicateCandidate, ProductDTO } from "@/lib/types";
import type { SessionUser } from "@/lib/auth";
import { useAppPreferences } from "../AppPreferencesProvider";
import ThemeLangToggle from "../ThemeLangToggle";
import AdminLoginGate from "./AdminLoginGate";
import CaptureTab, { type ExternalMergeEvent } from "./CaptureTab";
import InventoryTab, { type InventoryFilterType } from "./InventoryTab";
import StudioTab from "./StudioTab";
import PosTab from "./PosTab";
import MetricsTab from "./MetricsTab";

type AdminTabId = "capture" | "inventory" | "studio" | "pos" | "metrics";

interface DuplicateNotification {
  id: string;
  incomingTitle: string;
  quantityToAdd: number;
  candidate: DuplicateCandidate;
  createdAt: string;
}

interface AdminDashboardClientProps {
  initialProducts: ProductDTO[];
  initialStoreName: string;
  initialUser: SessionUser | null;
}

export default function AdminDashboardClient({
  initialProducts,
  initialStoreName,
  initialUser,
}: AdminDashboardClientProps) {
  const { t, lang } = useAppPreferences();
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [activeTab, setActiveTab] = useState<AdminTabId>(
    initialUser?.role === "ALMACEN" ? "inventory" : "capture"
  );
  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [storeName, setStoreName] = useState<string>(initialStoreName);
  const [studioTargetId, setStudioTargetId] = useState<string | null>(null);
  const [requestedInventoryFilter, setRequestedInventoryFilter] =
    useState<InventoryFilterType | null>(null);
  const [metricsRefresh, setMetricsRefresh] = useState(0);

  // Campanita de notificaciones (Alertas de Duplicados)
  const [notifications, setNotifications] = useState<DuplicateNotification[]>([]);
  const [bellOpen, setBellOpen] = useState(false);
  const [mergingNotifId, setMergingNotifId] = useState<string | null>(null);
  const [externalMergeResult, setExternalMergeResult] = useState<ExternalMergeEvent | null>(null);
  const bellWrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (bellWrapperRef.current && !bellWrapperRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const refreshInventory = useCallback(async () => {
    const res = await fetch("/api/products", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products);
      setMetricsRefresh((n) => n + 1);
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    const res = await fetch("/api/settings", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data.storeName) setStoreName(data.storeName);
    }
  }, []);

  async function handleAuthenticated(loggedUser: SessionUser) {
    setUser(loggedUser);
    setActiveTab(loggedUser.role === "ALMACEN" ? "inventory" : "capture");
    await refreshInventory();
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setNotifications([]);
    setBellOpen(false);
  }

  function handleOpenInStudio(productId: string) {
    setStudioTargetId(productId);
    setActiveTab("studio");
  }

  const handleDuplicatesDetected = useCallback(
    (payload: { duplicates: DuplicateCandidate[]; quantity: number; incomingTitle: string }) => {
      const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const newItems: DuplicateNotification[] = payload.duplicates.map((cand) => ({
        id: `${cand.id}-${Date.now()}`,
        incomingTitle: payload.incomingTitle,
        quantityToAdd: payload.quantity,
        candidate: cand,
        createdAt: stamp,
      }));
      setNotifications(newItems);
      setBellOpen(true);
    },
    []
  );

  async function handleMergeFromBell(notif: DuplicateNotification) {
    setMergingNotifId(notif.id);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "MERGE_STOCK",
          targetProductId: notif.candidate.id,
          quantity: notif.quantityToAdd,
        }),
      });
      const data = await res.json();
      if (res.ok && data.product) {
        setNotifications([]);
        setBellOpen(false);
        setExternalMergeResult({
          product: data.product,
          qrDataUrl: data.qrDataUrl,
        });
        await refreshInventory();
      }
    } finally {
      setMergingNotifId(null);
    }
  }

  function dismissNotification(id: string) {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }

  if (!user) {
    return (
      <AdminLoginGate
        storeName={storeName}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const isAdmin = user.role === "ADMIN";
  const activeCount = products.filter((p) => p.status === "ACTIVO" && p.stock > 0).length;
  const lowStockProducts = products.filter((p) => p.status === "ACTIVO" && p.stock === 1);
  const totalBellAlerts = notifications.length + lowStockProducts.length;

  const allTabs: Array<{
    id: AdminTabId;
    label: string;
    mobileLabel: string;
    badge?: string;
    icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
  }> = [
    {
      id: "capture",
      label: t("tabCapture"),
      mobileLabel: lang === "en" ? "Capture" : "Captura",
      icon: Camera,
      adminOnly: true,
    },
    {
      id: "inventory",
      label: t("tabInventory"),
      mobileLabel: lang === "en" ? "Stock" : "Stock",
      badge: String(activeCount),
      icon: Package,
    },
    {
      id: "studio",
      label: t("tabStudio"),
      mobileLabel: lang === "en" ? "Studio" : "Estudio",
      icon: Wand2,
    },
    {
      id: "pos",
      label: t("tabPos"),
      mobileLabel: "POS",
      icon: ScanLine,
    },
    {
      id: "metrics",
      label: t("tabMetrics"),
      mobileLabel: lang === "en" ? "Metrics" : "Métricas",
      icon: BarChart3,
      adminOnly: true,
    },
  ];

  const visibleTabs = allTabs.filter((tab) => !tab.adminOnly || isAdmin);

  return (
    <div className="min-h-dvh flex flex-col text-[#141413] dark:text-[#F5F5F4]">
      {/* Compact App Top Bar */}
      <header className="sticky top-0 z-30 bg-gradient-to-r from-[#141413] via-[#1C1F2B] to-[#0F3D3E] dark:from-[#070A12] dark:via-[#111827] dark:to-[#0A2E2F] text-[#FBF9F6] border-b border-white/10 shadow-lg shadow-black/15">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#F59E0B] to-[#0F766E] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="font-serif text-lg sm:text-xl tracking-[0.1em] leading-none truncate">
                  {storeName}
                </p>
                <span
                  className={`md:hidden px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase ${
                    isAdmin
                      ? "bg-amber-400/20 text-amber-200"
                      : "bg-teal-400/20 text-teal-200"
                  }`}
                >
                  {isAdmin ? "Admin" : "Alm."}
                </span>
              </div>
              <p className="hidden sm:block text-[10px] tracking-[0.16em] uppercase text-[#A8A29E] mt-0.5 truncate">
                {t("opsCenter")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <span
              className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border ${
                isAdmin
                  ? "bg-amber-400/15 text-amber-200 border-amber-400/30"
                  : "bg-teal-400/15 text-teal-200 border-teal-400/30"
              }`}
            >
              <Shield className="w-3 h-3" />
              {user.name} · {isAdmin ? t("roleAdmin") : t("roleWarehouse")}
            </span>

            {/* Campanita de Notificaciones (Duplicados + Stock acabándose = 1) */}
            <div ref={bellWrapperRef} className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                title={t("notificationsTitle")}
                aria-label={t("notificationsTitle")}
                className={`relative p-2 rounded-full border transition-all cursor-pointer ${
                  lowStockProducts.length > 0
                    ? "bg-red-500/20 border-red-400/60 text-red-200 hover:bg-red-500/30"
                    : notifications.length > 0
                      ? "bg-amber-400/20 border-amber-400/50 text-amber-200 hover:bg-amber-400/30"
                      : "bg-white/10 border-white/15 text-white hover:bg-white/20"
                }`}
              >
                <Bell className={`w-4 h-4 ${totalBellAlerts > 0 ? "animate-bounce" : ""}`} />
                {totalBellAlerts > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-red-500 text-white font-mono text-[10px] font-bold flex items-center justify-center ring-2 ring-[#141413]">
                    {totalBellAlerts}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2.5 sm:w-[400px] bg-white dark:bg-[#111625] text-[#141413] dark:text-[#F5F5F4] rounded-2xl border border-[#E8E3DC] dark:border-white/15 shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 bg-[#FBF9F6] dark:bg-white/5 border-b border-[#E8E3DC] dark:border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-red-600 dark:text-red-400" />
                      <span className="text-xs font-bold uppercase tracking-wider">
                        {t("notificationsTitle")} ({totalBellAlerts})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBellOpen(false)}
                      className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="max-h-[70dvh] sm:max-h-[440px] overflow-y-auto p-3 space-y-3">
                    {totalBellAlerts === 0 ? (
                      <div className="py-8 text-center space-y-1">
                        <Bell className="w-7 h-7 text-[#A8A29E] mx-auto opacity-60" />
                        <p className="text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
                          {t("noNotifications")}
                        </p>
                        <p className="text-[11px] text-[#78716C] dark:text-[#71717A] px-4">
                          Aquí aparecerán alertas de prendas duplicadas y prendas cuyo stock baje a
                          1 unidad.
                        </p>
                      </div>
                    ) : (
                      <>
                        {/* Alertas rojas de Stock acabándose (stock === 1) */}
                        {lowStockProducts.length > 0 && (
                          <div className="space-y-2">
                            <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                              {lang === "en"
                                ? `Stock running out (${lowStockProducts.length})`
                                : `Stock acabándose · Queda 1 (${lowStockProducts.length})`}
                            </p>
                            {lowStockProducts.map((item) => (
                              <div
                                key={item.id}
                                className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/45 border border-red-300 dark:border-red-500/40 flex items-center gap-3"
                              >
                                <img
                                  src={item.enhancedImageUrl || item.originalImageUrl}
                                  alt={item.title}
                                  className="w-11 h-14 rounded-lg object-cover bg-[#F5EFE6] shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 text-red-700 dark:text-red-300">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 animate-pulse" />
                                    <span className="text-[11px] font-bold">
                                      {lang === "en" ? "Only 1 unit left!" : "¡Queda solo 1 unidad!"}
                                    </span>
                                  </div>
                                  <p className="text-xs font-semibold truncate mt-0.5">
                                    {item.title}
                                  </p>
                                  <p className="font-mono text-[10px] text-[#78716C] dark:text-[#A1A1AA]">
                                    {item.sku} · {t("sizeLabel")} {item.size}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRequestedInventoryFilter("LOW_STOCK");
                                    setActiveTab("inventory");
                                    setBellOpen(false);
                                  }}
                                  className="px-3 py-1.5 rounded-full bg-red-600 text-white hover:bg-red-700 text-[11px] font-semibold shrink-0 cursor-pointer"
                                >
                                  {lang === "en" ? "View" : "Ver Stock"}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Alertas ámbar de Duplicados */}
                        {notifications.length > 0 && (
                          <div className="space-y-2">
                            <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#B45309] dark:text-amber-300">
                              {lang === "en"
                                ? `Possible Duplicates (${notifications.length})`
                                : `Posibles Duplicados (${notifications.length})`}
                            </p>
                            {notifications.map((notif) => (
                              <div
                                key={notif.id}
                                className="p-3.5 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/40 border border-[#FCD34D] dark:border-amber-500/40 space-y-3"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-1.5 text-[#92400E] dark:text-amber-200">
                                    <AlertTriangle className="w-4 h-4 shrink-0" />
                                    <span className="text-xs font-bold">
                                      Posible Duplicado (
                                      {Math.round(notif.candidate.similarityScore * 100)}%)
                                    </span>
                                  </div>
                                  <span className="text-[10px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
                                    {notif.createdAt}
                                  </span>
                                </div>

                                <div className="flex items-center gap-3 bg-white dark:bg-[#111625] p-2.5 rounded-xl border border-[#FDE68A] dark:border-amber-500/20">
                                  <img
                                    src={
                                      notif.candidate.enhancedImageUrl ||
                                      notif.candidate.originalImageUrl
                                    }
                                    alt={notif.candidate.title}
                                    className="w-12 h-14 rounded-lg object-cover shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-semibold truncate">
                                      {notif.candidate.title}
                                    </p>
                                    <p className="font-mono text-[10px] text-[#78716C] dark:text-[#A1A1AA]">
                                      {notif.candidate.sku}
                                    </p>
                                    <p className="text-[11px] text-[#57534E] dark:text-[#D4D4D8] mt-0.5">
                                      {t("sizeLabel")} {notif.candidate.size} ·{" "}
                                      {notif.candidate.color} ·{" "}
                                      <strong>Stock: {notif.candidate.stock}</strong>
                                    </p>
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2 pt-1">
                                  <button
                                    type="button"
                                    disabled={mergingNotifId === notif.id}
                                    onClick={() => handleMergeFromBell(notif)}
                                    className="py-2.5 px-3 rounded-full bg-[#B45309] dark:bg-[#F59E0B] text-white dark:text-[#090B12] hover:opacity-90 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                                  >
                                    <Layers className="w-3.5 h-3.5" />+{notif.quantityToAdd}{" "}
                                    {t("addStockBtn")}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => dismissNotification(notif.id)}
                                    className="py-2.5 px-3 rounded-full border border-[#D6CFC5] dark:border-white/20 bg-white dark:bg-white/5 text-xs font-semibold hover:opacity-80 cursor-pointer"
                                  >
                                    {t("dismissBtn")}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            <ThemeLangToggle compact onDarkHeader />

            <Link
              href="/"
              aria-label={t("viewStoreBtn")}
              className="inline-flex items-center gap-1.5 p-2 sm:px-3.5 sm:py-1.5 rounded-full bg-white text-[#141413] hover:bg-[#F2EDE6] transition-colors text-xs font-semibold shrink-0"
            >
              <Store className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">{t("viewStoreBtn")}</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              title={t("logoutBtn")}
              aria-label={t("logoutBtn")}
              className="inline-flex items-center gap-1 p-2 sm:px-3 sm:py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-medium cursor-pointer"
            >
              <LogOut className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">{t("logoutBtn")}</span>
            </button>
          </div>
        </div>

        {/* Desktop Tabs (md+) */}
        <div className="hidden md:block max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-1.5 pb-2.5">
            {visibleTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#FFFBF5] text-[#141413] shadow-sm"
                      : "text-[#D6D3D1] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <tab.icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                        isActive ? "bg-[#141413] text-white" : "bg-white/15 text-white"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Operational Workspace (with extra bottom padding on mobile for Bottom Tab Bar) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 pb-24 md:pb-8">
        {activeTab === "capture" && isAdmin && (
          <CaptureTab
            storeName={storeName}
            onInventoryUpdated={refreshInventory}
            onOpenInStudio={handleOpenInStudio}
            onDuplicatesDetected={handleDuplicatesDetected}
            onOpenNotifications={() => setBellOpen(true)}
            pendingDuplicateCount={notifications.length}
            externalMergeResult={externalMergeResult}
            onClearExternalMerge={() => setExternalMergeResult(null)}
          />
        )}

        {activeTab === "inventory" && (
          <InventoryTab
            products={products}
            storeName={storeName}
            userRole={user.role}
            requestedFilter={requestedInventoryFilter}
            onConsumeRequestedFilter={() => setRequestedInventoryFilter(null)}
            onInventoryUpdated={refreshInventory}
            onOpenInStudio={handleOpenInStudio}
          />
        )}

        {activeTab === "studio" && (
          <StudioTab
            products={products}
            storeName={storeName}
            initialProductId={studioTargetId}
            onInventoryUpdated={refreshInventory}
          />
        )}

        {activeTab === "pos" && (
          <PosTab products={products} onSaleCompleted={refreshInventory} />
        )}

        {activeTab === "metrics" && isAdmin && (
          <MetricsTab
            refreshTrigger={metricsRefresh}
            onSettingsUpdated={refreshSettings}
            onInventoryUpdated={refreshInventory}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom App Navigation Bar */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0B0F1A]/95 backdrop-blur-xl border-t border-[#E8E0D5] dark:border-white/10 shadow-[0_-6px_24px_rgba(0,0,0,0.08)] pb-safe"
      >
        <div
          className="grid gap-1 px-2 pt-1.5"
          style={{ gridTemplateColumns: `repeat(${visibleTabs.length}, minmax(0, 1fr))` }}
        >
          {visibleTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`relative flex flex-col items-center justify-center py-1.5 rounded-2xl transition-all cursor-pointer active:scale-95 ${
                  isActive
                    ? "bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12]"
                    : "text-[#78716C] dark:text-[#A1A1AA]"
                }`}
              >
                <div className="relative">
                  <tab.icon className="w-5 h-5" />
                  {tab.badge && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full text-[9px] font-mono font-bold flex items-center justify-center ${
                        isActive
                          ? "bg-[#0F766E] text-white dark:bg-[#090B12] dark:text-[#F59E0B]"
                          : "bg-[#141413] text-white dark:bg-white/20"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-semibold mt-0.5 truncate max-w-full px-1">
                  {tab.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
