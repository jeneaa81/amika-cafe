import { useState, useEffect } from 'react';
import { Header, type AppViewMode } from './components/Header';
import { CategoryFilter } from './components/CategoryFilter';
import { ProductCard } from './components/ProductCard';
import { ProductCustomizerModal } from './components/ProductCustomizerModal';
import { LoyaltyModal } from './components/LoyaltyModal';
import { CartModal } from './components/CartModal';
import { BaristaScreen } from './components/BaristaScreen';
import { AdminBuilder } from './components/AdminBuilder';
import { TvMenuBoard } from './components/TvMenuBoard';
import { BottomNav } from './components/BottomNav';
import { PRODUCTS } from './data/products';
import { TRANSLATIONS } from './data/translations';
import { sendTvCommand } from './utils/tvSync';
import { loadTvConfig } from './utils/menuStore';
import {
  fetchMenuConfigFromSupabase,
  createOrderInSupabase,
  fetchActiveOrdersFromSupabase,
  updateOrderStatusInSupabase,
  fetchLoyaltyCardByTelegramId,
  saveLoyaltyCardToSupabase,
} from './utils/supabaseClient';
import { adaptCloudMenuToProducts } from './utils/menuAdapter';
import type {
  Language,
  Category,
  Product,
  CartItem,
  CartItemOption,
  LoyaltyCard,
  Order,
  OrderStatus,
  PaymentMethod,
} from './types';
import { Search, Sparkles, Clock, HeartHandshake } from 'lucide-react';

// Soft audio chime using Web Audio API for interactive demos
function playChime(freq = 587.33) {
  try {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch (e) {
    // Audio context may be blocked by browser policy until interaction
  }
}

export function App() {
  const [language, setLanguage] = useState<Language>('ro');
  const [activeCategory, setActiveCategory] = useState<Category>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<AppViewMode>(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    if (mode === 'admin' || window.location.hash === '#admin') return 'admin';
    if (mode === 'barista' || window.location.hash === '#barista') return 'barista';
    return 'client';
  });

  const handleChangeViewMode = (nextMode: AppViewMode) => {
    setViewMode(nextMode);
    const url = new URL(window.location.href);
    if (nextMode === 'client') {
      url.searchParams.delete('mode');
    } else {
      url.searchParams.set('mode', nextMode);
    }
    window.history.pushState(null, '', url.pathname + (url.search ? url.search : ''));
  };

  const [isTvMode, setIsTvMode] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'tv' || window.location.hash === '#tv';
  });

  const handleOpenTvMode = () => {
    setIsTvMode(true);
    const url = new URL(window.location.href);
    url.searchParams.set('mode', 'tv');
    window.history.pushState(null, '', url.toString());
  };

  const handleExitTvMode = () => {
    setIsTvMode(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('mode');
    window.history.pushState(null, '', url.pathname + (url.search ? url.search : ''));
  };

  // Modals
  const [customizingProduct, setCustomizingProduct] = useState<Product | null>(null);
  const [isLoyaltyModalOpen, setIsLoyaltyModalOpen] = useState<boolean>(false);
  const [isCartModalOpen, setIsCartModalOpen] = useState<boolean>(false);

  // Cart
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  // Loyalty Card (Real 5+1 digital card, starts with 0 stamps)
  const [loyaltyCard, setLoyaltyCard] = useState<LoyaltyCard>({
    cardNumber: 'AMIKA-8492',
    currentStamps: 0,
    totalFreeCoffeesEarned: 0,
    lastUpdated: new Date().toISOString(),
  });

  // Orders queue (synced with Supabase public.orders in real time)
  const [orders, setOrders] = useState<Order[]>([]);

  // Live polling & SSE for active pre-orders from Supabase
  useEffect(() => {
    let isMounted = true;

    const syncOrders = async () => {
      // Do not burn Supabase egress for hidden tabs / sleeping tablets
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const cloudOrders = await fetchActiveOrdersFromSupabase();
        if (isMounted && Array.isArray(cloudOrders)) {
          setOrders((prev) => {
            // Play sound if a brand new unhandled order arrived
            const prevIds = new Set(prev.map((o) => o.id));
            const hasNewIncoming = cloudOrders.some(
              (o) => !prevIds.has(o.id) && o.status === 'new'
            );
            if (hasNewIncoming) {
              playChime(659.25);
            }
            return cloudOrders;
          });
        }
      } catch (err) {
        console.warn('Orders sync error:', err);
      }
    };

    // Initial sync
    syncOrders();
    // 5-second interval poll to keep barista tablet up to date
    const interval = setInterval(syncOrders, 5000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Sync Loyalty Card with Supabase by Telegram User ID
  useEffect(() => {
    let isMounted = true;
    const tgUser = (window as unknown as {
      Telegram?: {
        WebApp?: {
          initDataUnsafe?: {
            user?: { id?: number; first_name?: string; last_name?: string; username?: string };
          };
        };
      };
    }).Telegram?.WebApp?.initDataUnsafe?.user;

    const storedTgId = localStorage.getItem('amika_tg_user_id');
    const tgId = tgUser?.id || (storedTgId ? Number(storedTgId) : 410572268);
    if (tgUser?.id) {
      localStorage.setItem('amika_tg_user_id', String(tgUser.id));
    }
    const customerName = tgUser?.first_name
      ? `${tgUser.first_name} ${tgUser.last_name || ''}`.trim()
      : 'Oaspete VIP';

    const syncCard = async () => {
      try {
        const card = await fetchLoyaltyCardByTelegramId(tgId);
        if (!isMounted) return;
        if (card) {
          setLoyaltyCard(card);
        } else {
          // Initialize fresh real card in Supabase with 0 stamps
          const freshCard: LoyaltyCard = {
            cardNumber: `AMIKA-${String(tgId).slice(-4)}`,
            telegramUserId: tgId,
            customerName,
            currentStamps: 0,
            totalFreeCoffeesEarned: 0,
            lastUpdated: new Date().toISOString(),
          };
          saveLoyaltyCardToSupabase(freshCard).catch(() => {});
          setLoyaltyCard(freshCard);
        }
      } catch (err) {
        console.warn('Loyalty fetch fallback:', err);
      }
    };

    syncCard();
    // 5-second poll interval so when barista adds stamp on tablet, guest's screen lights up!
    const interval = setInterval(syncCard, 5000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const t = TRANSLATIONS[language];

  // Cloud Unified Menu State (Supabase + Local Cache Fallback)
  const [productsList, setProductsList] = useState<Product[]>(() => {
    const localCfg = loadTvConfig();
    return adaptCloudMenuToProducts(localCfg, PRODUCTS);
  });

  // Auto-fetch latest menu from Supabase Cloud on mount & listen to live updates
  useEffect(() => {
    let isMounted = true;
    fetchMenuConfigFromSupabase()
      .then((cloudCfg) => {
        if (cloudCfg && isMounted) {
          setProductsList(adaptCloudMenuToProducts(cloudCfg, PRODUCTS));
        }
      })
      .catch((err) => {
        console.warn('TWA Cloud menu fetch fallback:', err);
      });

    // Instant local synchronization between AdminBuilder and TWA tabs
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('amika_tv_bus');
      channel.onmessage = (ev) => {
        if (ev.data?.type === 'CONFIG_SYNC' && ev.data?.config && isMounted) {
          setProductsList(adaptCloudMenuToProducts(ev.data.config, PRODUCTS));
        }
      };
    } catch {}

    return () => {
      isMounted = false;
      if (channel) channel.close();
    };
  }, []);

  // Initialize Telegram WebApp SDK if running inside Telegram
  useEffect(() => {
    const tg = (window as unknown as { Telegram?: { WebApp?: { ready: () => void; expand: () => void } } }).Telegram?.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
    }
  }, []);

  // Filter products using cloud unified menu
  const filteredProducts = productsList.filter((product) => {
    const matchesCategory =
      activeCategory === 'all' || product.category === activeCategory;
    const matchesSearch =
      searchQuery.trim() === '' ||
      product.name[language].toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.description[language].toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Cart operations
  const handleAddToCart = (product: Product, options: CartItemOption, unitPrice: number) => {
    playChime(659.25);
    const cartItemId = `${product.id}-${options.dose || 'single'}-${options.milk || 'def'}-${options.syrup || 'def'}-${options.temperature || 'def'}`;

    setCartItems((prev) => {
      const existing = prev.find((item) => item.cartItemId === cartItemId);
      if (existing) {
        return prev.map((item) =>
          item.cartItemId === cartItemId
            ? {
                ...item,
                quantity: item.quantity + 1,
                totalPrice: (item.quantity + 1) * item.unitPrice,
              }
            : item
        );
      }
      return [
        ...prev,
        {
          cartItemId,
          product,
          quantity: 1,
          options,
          unitPrice,
          totalPrice: unitPrice,
        },
      ];
    });
  };

  const handleUpdateQuantity = (cartItemId: string, newQty: number) => {
    if (newQty <= 0) {
      setCartItems((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
    } else {
      setCartItems((prev) =>
        prev.map((item) =>
          item.cartItemId === cartItemId
            ? { ...item, quantity: newQty, totalPrice: newQty * item.unitPrice }
            : item
        )
      );
    }
  };

  const handleClearCart = () => setCartItems([]);

  // Loyalty Card operations
  const handleAddStamp = () => {
    playChime(880);
    setLoyaltyCard((prev) => {
      const nextStamps = prev.currentStamps >= 6 ? 1 : prev.currentStamps + 1;
      const freeCoffees =
        prev.currentStamps + 1 === 6
          ? prev.totalFreeCoffeesEarned + 1
          : prev.totalFreeCoffeesEarned;
      return {
        ...prev,
        currentStamps: nextStamps,
        totalFreeCoffeesEarned: freeCoffees,
        lastUpdated: new Date().toISOString(),
      };
    });
  };

  const handleResetCard = () => {
    setLoyaltyCard((prev) => ({
      ...prev,
      currentStamps: 0,
      lastUpdated: new Date().toISOString(),
    }));
  };

  // Submit new order from Cart
  const handleSubmitOrder = (orderData: {
    pickupTime: string;
    paymentMethod: PaymentMethod;
    customerName: string;
    customerPhone: string;
    notes?: string;
  }): Order => {
    playChime(783.99);

    // Sequential human-friendly order numbering starting from #101
    const orderNums = orders
      .map((o) => parseInt(o.id.replace(/\D/g, ''), 10))
      .filter((n) => !isNaN(n) && n >= 100);
    const maxNum = orderNums.length > 0 ? Math.max(...orderNums) : 100;
    const newOrderId = `#${maxNum + 1}`;

    const tgUser = (window as unknown as {
      Telegram?: {
        WebApp?: {
          initDataUnsafe?: {
            user?: { id?: number; first_name?: string; last_name?: string; username?: string };
          };
        };
      };
    }).Telegram?.WebApp?.initDataUnsafe?.user;

    const storedTgId = localStorage.getItem('amika_tg_user_id');
    const tgUserId = tgUser?.id || (storedTgId ? Number(storedTgId) : 410572268);
    if (tgUser?.id) {
      localStorage.setItem('amika_tg_user_id', String(tgUser.id));
    }

    const customerName =
      orderData.customerName.trim() ||
      (tgUser?.first_name
        ? `${tgUser.first_name} ${tgUser.last_name || ''}`.trim()
        : language === 'ro'
        ? 'Oaspete'
        : 'Гость');

    const newOrder: Order = {
      id: newOrderId,
      telegramUserId: tgUserId,
      items: [...cartItems],
      totalAmount: cartItems.reduce((sum, item) => sum + item.totalPrice, 0),
      pickupTime: orderData.pickupTime,
      paymentMethod: orderData.paymentMethod,
      customerName,
      customerPhone: orderData.customerPhone,
      notes: orderData.notes,
      status: 'new',
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setOrders((prev) => [newOrder, ...prev]);
    sendTvCommand({ type: 'NEW_ORDER', order: newOrder });

    // Save to persistent Supabase cloud database with collision auto-retry
    createOrderInSupabase(newOrder)
      .then((res) => {
        if (res.success && res.id !== newOrder.id) {
          setOrders((prev) =>
            prev.map((o) => (o.id === newOrder.id ? { ...o, id: res.id } : o))
          );
        }
      })
      .catch((err) => console.warn('Supabase order creation error:', err));

    return newOrder;
  };

  // Update order status in Barista Screen
  const handleUpdateOrderStatus = (orderId: string, nextStatus: OrderStatus) => {
    playChime(523.25);
    setOrders((prev) => {
      const next = prev.map((order) => (order.id === orderId ? { ...order, status: nextStatus } : order));
      sendTvCommand({ type: 'ORDER_STATUS_UPDATE', orderId, status: nextStatus });
      return next;
    });

    // Update in Supabase (triggers server push notification via pg_net if nextStatus is 'ready')
    updateOrderStatusInSupabase(orderId, nextStatus).catch((err) =>
      console.warn('Supabase order status update error:', err)
    );
  };

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.totalPrice, 0);

  if (isTvMode) {
    return (
      <TvMenuBoard
        language={language}
        onLanguageChange={setLanguage}
        orders={orders}
        onExitTvMode={handleExitTvMode}
      />
    );
  }

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col font-sans pb-24 selection:bg-amber-600 selection:text-white">
      {/* Sticky Header */}
      <Header
        language={language}
        onLanguageChange={setLanguage}
        viewMode={viewMode}
        onChangeViewMode={handleChangeViewMode}
        onOpenLoyalty={() => setIsLoyaltyModalOpen(true)}
        onOpenTvMode={handleOpenTvMode}
        stampsCount={loyaltyCard.currentStamps}
      />

      {/* VIEW: ADMIN CABINET (Tablet / PC) vs BARISTA TERMINAL vs CLIENT VIEW */}
      {viewMode === 'admin' ? (
        <main className="flex-1 w-full">
          <AdminBuilder
            language={language}
            onExitAdminMode={() => handleChangeViewMode('client')}
            onOpenTvMode={handleOpenTvMode}
            onOpenBaristaMode={() => handleChangeViewMode('barista')}
          />
        </main>
      ) : viewMode === 'barista' ? (
        <main className="flex-1">
          <BaristaScreen
            language={language}
            orders={orders}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onExitBaristaMode={() => handleChangeViewMode('client')}
            onOpenTvMode={handleOpenTvMode}
          />
        </main>
      ) : (
        <main className="flex-1 max-w-md mx-auto w-full px-4 pt-3 space-y-4">
          {/* CLIENT PRE-ORDER READY NOTIFICATION BANNER */}
          {orders.filter((o) => o.status === 'ready').map((readyOrd) => (
            <div
              key={readyOrd.id}
              className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xl border border-emerald-300 flex items-center justify-between gap-3 animate-pulse"
            >
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-emerald-100">
                  {language === 'ro' ? '🔔 Comandă Gata!' : '🔔 Ваш предзаказ готов!'}
                </div>
                <div className="text-xs font-extrabold">
                  {language === 'ro'
                    ? `${readyOrd.id} (${readyOrd.customerName}) vă așteaptă la bar fără coadă! ☕`
                    : `Заказ ${readyOrd.id} (${readyOrd.customerName}) ждёт вас на баре без очереди! ☕`}
                </div>
              </div>
            </div>
          ))}

          {/* HERO PROMO CARD */}
          <div className="relative rounded-3xl p-5 overflow-hidden bg-gradient-to-br from-amber-950/80 via-stone-900 to-stone-900 border border-amber-500/30 shadow-2xl">
            {/* Background glow & elements */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-amber-600/10 rounded-full blur-3xl pointer-events-none"></div>

            <div className="relative z-10 space-y-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-600 text-white shadow-sm flex items-center gap-1">
                  <HeartHandshake className="w-3 h-3" />
                  <span>{t.badgePartner}</span>
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Cricova
                </span>
              </div>

              <div>
                <h2 className="text-xl font-black text-white font-serif leading-tight">
                  {t.heroTitle}
                </h2>
                <p className="text-xs text-stone-300 mt-1 leading-relaxed">
                  {t.heroSubtitle}
                </p>
              </div>

              {/* Action Buttons in Hero */}
              <div className="pt-1 flex items-center gap-2">
                <button
                  onClick={() => setIsLoyaltyModalOpen(true)}
                  className="flex-1 py-2.5 px-3 rounded-2xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-950/40 transition active:scale-95"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t.btnLoyalty} ({loyaltyCard.currentStamps}/6)</span>
                </button>

                <button
                  onClick={() => setIsCartModalOpen(true)}
                  className="py-2.5 px-3.5 rounded-2xl bg-stone-800/90 hover:bg-stone-800 text-stone-200 border border-stone-700 text-xs font-semibold flex items-center gap-1.5 transition active:scale-95"
                >
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t.btnOrderFast}</span>
                </button>
              </div>
            </div>
          </div>

          {/* SEARCH BAR */}
          <div className="relative">
            <Search className="w-4 h-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-10 pr-4 py-2.5 bg-stone-900 border border-stone-800 rounded-2xl text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500 transition"
            />
          </div>

          {/* CATEGORIES HORIZONTAL SWIPER */}
          <div className="-mx-4">
            <CategoryFilter
              activeCategory={activeCategory}
              onSelectCategory={setActiveCategory}
              language={language}
            />
          </div>

          {/* PRODUCT GRID */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-stone-400 px-1">
              <span>
                {language === 'ro' ? 'Meniu Amika Cafe' : 'Меню Amika Cafe'} (
                {filteredProducts.length})
              </span>
              {activeCategory === 'foodberry' && (
                <span className="text-[11px] text-rose-400 font-semibold flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  <span>Livrări proaspete zilnic</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {filteredProducts.map((product) => {
                const quantityInCart = cartItems
                  .filter((item) => item.product.id === product.id)
                  .reduce((sum, item) => sum + item.quantity, 0);

                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    language={language}
                    onSelect={(p) => setCustomizingProduct(p)}
                    quantityInCart={quantityInCart}
                  />
                );
              })}
            </div>
          </div>
        </main>
      )}

      {/* MODALS */}
      {/* 1. Product Customizer */}
      {customizingProduct && (
        <ProductCustomizerModal
          product={customizingProduct}
          language={language}
          onClose={() => setCustomizingProduct(null)}
          onAddToCart={handleAddToCart}
        />
      )}

      {/* 2. Digital Loyalty Stamp Card */}
      {isLoyaltyModalOpen && (
        <LoyaltyModal
          language={language}
          loyaltyCard={loyaltyCard}
          onClose={() => setIsLoyaltyModalOpen(false)}
          onAddStamp={handleAddStamp}
          onResetCard={handleResetCard}
        />
      )}

      {/* 3. Cart & Pre-Order */}
      {isCartModalOpen && (
        <CartModal
          language={language}
          cartItems={cartItems}
          onClose={() => setIsCartModalOpen(false)}
          onUpdateQuantity={handleUpdateQuantity}
          onClearCart={handleClearCart}
          onSubmitOrder={handleSubmitOrder}
        />
      )}

      {/* BOTTOM MOBILE NAVIGATION BAR (For Client view only) */}
      {viewMode === 'client' && (
        <BottomNav
          activeTab={
            isCartModalOpen
              ? 'cart'
              : isLoyaltyModalOpen
              ? 'loyalty'
              : 'menu'
          }
          onChangeTab={(tab) => {
            if (tab === 'menu') {
              setIsCartModalOpen(false);
              setIsLoyaltyModalOpen(false);
            } else if (tab === 'loyalty') {
              setIsCartModalOpen(false);
              setIsLoyaltyModalOpen(true);
            } else if (tab === 'cart') {
              setIsLoyaltyModalOpen(false);
              setIsCartModalOpen(true);
            }
          }}
          language={language}
          cartCount={cartCount}
          cartTotal={cartTotal}
          stampsCount={loyaltyCard.currentStamps}
        />
      )}
    </div>
  );
}
export default App;
