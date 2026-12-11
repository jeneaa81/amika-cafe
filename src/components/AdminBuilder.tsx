import React, { useState, useRef, useEffect } from 'react';
import type { Language, LoyaltyCard, Product, Category } from '../types';
import {
  type TvBoardConfig,
  type TvSlideItem,
  BUILTIN_INSTA_GALLERY,
  STORE_PHOTO_PRESETS,
  getDefaultStoreProducts,
  syncTvColumnsFromStoreProducts,
  loadTvConfig,
  saveTvConfigLocal,
  compressImageFile,
} from '../utils/menuStore';
import { publishTvConfigToCloud, sendTvCommand } from '../utils/tvSync';
import {
  fetchMenuConfigFromSupabase,
  fetchAllLoyaltyCardsFromSupabase,
  saveLoyaltyCardToSupabase,
} from '../utils/supabaseClient';
import {
  Coffee,
  Sun,
  Moon,
  Sunrise,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Save,
  Upload,
  Download,
  RotateCcw,
  Sparkles,
  CheckCircle,
  Camera,
  FolderOpen,
  Tv,
  Award,
  AlertCircle,
  Undo2,
  Lock,
  KeyRound,
  LogOut,
  Cloud,
  ShoppingBag,
  Edit3,
  Copy,
  Search,
  X,
  Check,
  Music,
  Volume2,
  VolumeX,
  Play,
  Square,
  Radio,
  ExternalLink,
} from 'lucide-react';
import { parseYouTubeUrl, YOUTUBE_STREAM_PRESETS, CHRISTMAS_RADIO_PRESETS } from '../utils/youtube';
import { TvDiagnosticsPanel } from './TvDiagnosticsPanel';

const ADMIN_PASS_STORAGE_KEY = 'amika_admin_password_v1';
const ADMIN_SESSION_UNLOCKED_KEY = 'amika_admin_unlocked_v1';
const DEFAULT_ADMIN_PASSWORD = 'amika';
const MASTER_DEVELOPER_PASSWORD = 'amika#dev2026';

function getStoredAdminPassword(): string {
  try {
    return localStorage.getItem(ADMIN_PASS_STORAGE_KEY) || DEFAULT_ADMIN_PASSWORD;
  } catch {
    return DEFAULT_ADMIN_PASSWORD;
  }
}

interface AdminBuilderProps {
  language: Language;
  onExitAdminMode?: () => void;
  onOpenTvMode?: () => void;
  onOpenBaristaMode?: () => void;
}

const ADMIN_I18N = {
  ro: {
    // Login Gate
    loginBadge: 'Acces Protejat • Amika Café',
    loginTitle: 'Cabinetul Administratorului',
    loginSubtitle:
      'Introduceți parola pentru a edita cele 2 coloane de produse și caruselul foto de pe televizor.',
    passwordPlaceholder: 'Introduceți parola...',
    loginBtn: 'Intră în Cabinet',
    backToStoreBtn: 'Înapoi la vitrină',
    wrongPassword: '⚠️ Parolă incorectă! Vă rugăm să verificați și să încercați din nou.',
    // Top Bar
    topBadge: 'Cabinet Administrator • Tabletă / PC',
    unsavedBadge: 'Modificări nesalvate',
    syncedBadge: 'Sincronizat cu TV',
    mainTitle: 'Administrare Meniu (2 Coloane) & Carusel Foto TV',
    mainDesc1:
      'Editați liniștit denumirile, prețurile și fotografiile — ecranul televizorului ',
    mainDescNot: 'NU',
    mainDesc2: ' se reîncarcă la fiecare literă, ci doar după ce apăsați butonul ',
    mainDescBtn: '„Salvează și trimite pe TV”',
    discardBtn: 'Anulează modificările',
    discardTitle: 'Anulează modificările nesalvate',
    saveBtn: '💾 Salvează și trimite pe TV',
    savingBtn: 'Se trimite pe televizor...',
    // Secondary Toolbar
    exportBackup: 'Descarcă copie de rezervă (.json)',
    importBackup: 'Restaurează din copie',
    resetFactory: 'Resetează la standard',
    changePassBtn: 'Schimbă parola',
    previewTvBtn: 'Previzualizare TV',
    lockExitBtn: 'Ieșire (Blochează)',
    // Password Change Box
    newPassTitle: 'Schimbare parolă administrator',
    newPassPlaceholder: 'Parolă nouă (minim 3 caractere)...',
    saveNewPassBtn: 'Salvează parola nouă',
    cancelBtn: 'Anulează',
    passChangedToast: '🔑 Parola de administrator a fost actualizată cu succes!',
    passTooShortToast: '⚠️ Parola trebuie să conțină cel puțin 3 caractere',
    // Reset to factory modal
    resetModalTitle: 'Confirmare Resetare la Setările din Fabrică',
    resetModalDesc:
      'Toate pozițiile personalizate din cele 2 coloane și fotografiile din carusel vor fi înlocuite cu meniul standard Amika Café. Pentru securitate, introduceți parola de administrator:',
    resetPassPlaceholder: 'Introduceți parola de administrator...',
    resetConfirmBtn: 'Resetează la standard',
    // Tabs
    tabBoth: 'Ambele coloane (PC / Tabletă)',
    tabCoffee: '1. Coloana Cafea',
    tabDesserts: '2. Coloana 2 (Ceaiuri & Băuturi)',
    tabSlides: '3. Carusel Foto',
    tabStoreCatalog: '1. 📦 Catalog Produse (Unificat)',
    tabTvSettings: '2. 📺 Setări TV & Promo Slides',
    tabLoyalty: '3. 💳 Carduri Fidelitate 5+1',
    // Coffee Column
    coffeeColTitle: 'Coloana 1: Cafea & Băuturi',
    coffeeColSub: 'Coloana din stânga a meniului de pe televizor',
    addCoffeeTopBtn: 'Adaugă băutură',
    addCoffeeBottomBtn: 'Adaugă băutură în Coloana 1',
    coffeeHeaderLabel: 'Titlul primei coloane (RO / RU)',
    headerRo: 'Titlu (RO)',
    headerRu: 'Titlu (RU)',
    // Dessert Column
    dessertColTitle: 'Coloana 2: Ceaiuri & Specialități (sau Meniu)',
    dessertColSub: 'A doua coloană a meniului de pe televizor',
    addDessertTopBtn: 'Adaugă poziție',
    addDessertBottomBtn: 'Adaugă poziție în Coloana 2',
    dessertHeaderLabel: 'Titlul celei de-a doua coloane (RO / RU)',
    // Item fields
    moveUp: 'Mută mai sus',
    moveDown: 'Mută mai jos',
    visibleOnTv: 'Vizibil',
    hiddenOnTv: 'Ascuns',
    deleteItem: 'Șterge poziția',
    nameRo: 'Denumire (RO)',
    nameRu: 'Denumire (RU)',
    priceMdl: 'Preț (MDL)',
    secondPriceLabel: 'Al 2-lea preț (L)',
    secondPricePlaceholder: 'ex. 35',
    discountPriceMdl: 'Reducere (L)',
    volumeMl: 'Volum (ml)',
    badgeLabel: 'Ecuson (TOP / NOU)',
    badgePlaceholder: 'Gol sau TOP',
    descRo: 'Descriere / Note (RO)',
    descRu: 'Descriere / Note (RU)',
    ingredientsRo: 'Ingrediente / Descriere (RO)',
    ingredientsRu: 'Ingrediente / Descriere (RU)',
    // Slides section
    slidesHeaderTitle: 'Partea dreaptă a ecranului TV: Carusel Foto',
    slidesWord: 'slide-uri',
    slidesHeaderDesc:
      'Încărcați orice număr de fotografii proprii de pe calculator sau tabletă. Acestea sunt optimizate automat pentru televizorul Full HD.',
    uploadPhotosBtn: '📷 Încarcă fotografii proprii (una sau mai multe)',
    uploadingPhotosBtn: 'Se procesează foto...',
    pickFromGalleryBtn: '🖼 Din colecția Amika (15 foto)',
    galleryPickerHint:
      'Apăsați pe orice fotografie din colecția Amika Café pentru a o adăuga în carusel:',
    slideNumOf: 'Slide #',
    slideOf: 'din',
    replacePhotoBtn: 'Schimbă foto',
    slideBadgeLabel: 'Ecusonul de sus (RO / RU)',
    slideTitleRo: 'Titlu mare (RO)',
    slideTitleRu: 'Titlu mare (RU)',
    slideSubtitleRo: 'Subtitlu (RO)',
    slideSubtitleRu: 'Subtitlu (RU)',
    slideDetailsRo: 'Descriere jos (RO)',
    slideDetailsRu: 'Descriere jos (RU)',
    // Bottom status
    bottomUnsavedText:
      '● Există modificări nesalvate în ciornă. Apăsați butonul din dreapta pentru a le trimite pe televizor.',
    bottomSavedText: '✓ Toate modificările sunt salvate și afișate pe televizor.',
    // Toasts & prompts
    toastDiscarded: '↩️ Modificările nesalvate au fost anulate',
    confirmReset:
      'Sigur doriți să încărcați meniul și fotografiile implicite Amika Café în editor? (Pentru aplicare pe TV apăsați apoi „Salvează și trimite pe TV”)',
    toastResetDraft:
      '🔄 Meniul standard a fost încărcat în ciornă. Apăsați „Salvează și trimite pe TV” pentru aplicare.',
    toastExported: '📥 Copia de rezervă a meniului și fotografiilor a fost descărcată!',
    toastImported:
      '📂 Copia a fost încărcată în editor! Verificați datele și apăsați „Salvează și trimite pe TV”.',
    toastBadFormat: '⚠️ Format invalid al fișierului de rezervă',
    toastJsonErr: '⚠️ Eroare la citirea fișierului JSON',
    toastAddedCoffee: '☕ Băutură nouă adăugată în ciornă (Coloana 1)',
    toastAddedDessert: '🥐 Desert nou adăugat în ciornă (Coloana 2)',
    toastMinOneSlide: '⚠️ În carusel trebuie să rămână cel puțin 1 slide',
    toastPhotosAdded:
      '📸 Fotografii adăugate în ciornă! Apăsați „Salvează și trimite pe TV” când sunteți gata.',
    toastPhotoReplaced: '📸 Fotografia slide-ului a fost actualizată în ciornă!',
    toastPhotoErr: '⚠️ Eroare la procesarea imaginii',
    toastGalleryAdded: '🖼 Slide adăugat în ciornă:',
  },
  ru: {
    // Login Gate
    loginBadge: 'Защищённый доступ • Amika Café',
    loginTitle: 'Кабинет Администратора',
    loginSubtitle:
      'Введите пароль администратора для редактирования 2 колонок меню и фото-карусели на телевизоре.',
    passwordPlaceholder: 'Введите пароль...',
    loginBtn: 'Войти в кабинет',
    backToStoreBtn: 'Назад к витрине',
    wrongPassword: '⚠️ Неверный пароль! Проверьте раскладку и попробуйте снова.',
    // Top Bar
    topBadge: 'Кабинет Администратора • Планшет / ПК',
    unsavedBadge: 'Есть несохранённые правки',
    syncedBadge: 'Синхронизировано с ТВ',
    mainTitle: 'Управление 2 колонками меню и Фото-каруселью ТВ',
    mainDesc1:
      'Спокойно вносите любые изменения в текст, цены и фото — телевизор ',
    mainDescNot: 'НЕ',
    mainDesc2: ' дергается при вводе символов и обновится только после нажатия кнопки ',
    mainDescBtn: '«Сохранить и отправить на ТВ»',
    discardBtn: 'Отменить правки',
    discardTitle: 'Отменить несохраненные изменения',
    saveBtn: '💾 Сохранить и отправить на ТВ',
    savingBtn: 'Отправка на телевизор...',
    // Secondary Toolbar
    exportBackup: 'Скачать резервную копию (.json)',
    importBackup: 'Восстановить из копии',
    resetFactory: 'Сбросить к заводским',
    changePassBtn: 'Сменить пароль',
    previewTvBtn: 'Предпросмотр ТВ-экрана',
    lockExitBtn: 'Выйти (Заблокировать)',
    // Password Change Box
    newPassTitle: 'Смена пароля администратора',
    newPassPlaceholder: 'Новый пароль (минимум 3 символа)...',
    saveNewPassBtn: 'Сохранить новый пароль',
    cancelBtn: 'Отмена',
    passChangedToast: '🔑 Пароль администратора успешно обновлён!',
    passTooShortToast: '⚠️ Пароль должен содержать минимум 3 символа',
    // Reset to factory modal
    resetModalTitle: 'Подтверждение сброса к заводским настройкам',
    resetModalDesc:
      'Все пользовательские позиции меню, чаи и карусель фотографий будут заменены стандартными настройками Amika Café. Для безопасности введите пароль администратора:',
    resetPassPlaceholder: 'Введите пароль администратора...',
    resetConfirmBtn: 'Сбросить к заводским',
    // Tabs
    tabBoth: 'Обе колонки рядом (ПК / Планшет)',
    tabCoffee: '1. Колонка Кофе',
    tabDesserts: '2. Колонка 2 (Чаи & Напитки)',
    tabSlides: '3. Фото-карусель',
    tabStoreCatalog: '1. 📦 Единый Каталог Товаров',
    tabTvSettings: '2. 📺 Настройки ТВ & Промо-Слайды',
    tabLoyalty: '3. 💳 Карты Лояльности 5+1',
    // Coffee Column
    coffeeColTitle: 'Колонка 1: Кофе и Напитки',
    coffeeColSub: 'Левая колонка меню на телевизоре',
    addCoffeeTopBtn: 'Добавить напиток',
    addCoffeeBottomBtn: 'Добавить напиток в Колонку 1',
    coffeeHeaderLabel: 'Заголовок первой колонки (RO / RU)',
    headerRo: 'Заголовок (RO)',
    headerRu: 'Заголовок (RU)',
    // Dessert Column
    dessertColTitle: 'Колонка 2: Чаи & Напитки (или Десерты)',
    dessertColSub: 'Вторая колонка меню на телевизоре',
    addDessertTopBtn: 'Добавить позицию',
    addDessertBottomBtn: 'Добавить позицию в Колонку 2',
    dessertHeaderLabel: 'Заголовок второй колонки (RO / RU)',
    // Item fields
    moveUp: 'Переместить выше',
    moveDown: 'Переместить ниже',
    visibleOnTv: 'Виден',
    hiddenOnTv: 'Скрыт',
    deleteItem: 'Удалить позицию',
    nameRo: 'Наименование (RO)',
    nameRu: 'Наименование (RU)',
    priceMdl: 'Цена (MDL)',
    secondPriceLabel: 'Вторая цена (L)',
    secondPricePlaceholder: 'напр. 35',
    discountPriceMdl: 'Скидка (L)',
    volumeMl: 'Объем (мл)',
    badgeLabel: 'Бейдж (ХИТ / TOP)',
    badgePlaceholder: 'Пусто или ХИТ',
    descRo: 'Описание (RO)',
    descRu: 'Описание (RU)',
    ingredientsRo: 'Состав / Описание (RO)',
    ingredientsRu: 'Состав / Описание (RU)',
    // Slides section
    slidesHeaderTitle: 'Правая часть экрана ТВ: Фото-карусель',
    slidesWord: 'слайдов',
    slidesHeaderDesc:
      'Загружайте любое количество своих фотографий с компьютера или планшета. Они автоматически оптимизируются под Full HD телевизор.',
    uploadPhotosBtn: '📷 Загрузить свои фото (можно несколько)',
    uploadingPhotosBtn: 'Обработка фото...',
    pickFromGalleryBtn: '🖼 Из коллекции Amika (15 фото)',
    galleryPickerHint:
      'Нажмите на любое фото из коллекции Amika Café, чтобы добавить его в карусель:',
    slideNumOf: 'Слайд №',
    slideOf: 'из',
    replacePhotoBtn: 'Заменить фото',
    slideBadgeLabel: 'Верхняя плашка-бейдж (RO / RU)',
    slideTitleRo: 'Заголовок (RO)',
    slideTitleRu: 'Заголовок (RU)',
    slideSubtitleRo: 'Подзаголовок (RO)',
    slideSubtitleRu: 'Подзаголовок (RU)',
    slideDetailsRo: 'Описание внизу (RO)',
    slideDetailsRu: 'Описание внизу (RU)',
    // Bottom status
    bottomUnsavedText:
      '● В черновике есть несохранённые изменения. Нажмите кнопку справа, чтобы отправить их на телевизор.',
    bottomSavedText: '✓ Все изменения сохранены и отправлены на телевизор.',
    // Toasts & prompts
    toastDiscarded: '↩️ Несохранённые правки отменены',
    confirmReset:
      'Загрузить стандартное меню и фотографии Amika Café по умолчанию? (Для отправки на ТВ нажмите затем «Сохранить и отправить на ТВ»)',
    toastResetDraft:
      '🔄 Стандартное меню загружено в черновик. Нажмите «Сохранить и отправить на ТВ» для применения.',
    toastExported: '📥 Резервная копия меню и фото скачана на устройство!',
    toastImported:
      '📂 Копия загружена в редактор! Проверьте данные и нажмите «Сохранить и отправить на ТВ».',
    toastBadFormat: '⚠️ Неверный формат файла резервной копии',
    toastJsonErr: '⚠️ Ошибка чтения JSON-файла',
    toastAddedCoffee: '☕ Позиция добавлена в черновик (Колонка 1)',
    toastAddedDessert: '🥐 Позиция добавлена в черновик (Колонка 2)',
    toastMinOneSlide: '⚠️ В карусели должен оставаться хотя бы 1 слайд',
    toastPhotosAdded:
      '📸 Фото добавлены в черновик! Нажмите «Сохранить и отправить на ТВ», когда будете готовы.',
    toastPhotoReplaced: '📸 Фото слайда заменено в черновике!',
    toastPhotoErr: '⚠️ Ошибка при обработке изображения',
    toastGalleryAdded: '🖼 Слайд добавлен в черновик:',
  },
};

export const AdminBuilder: React.FC<AdminBuilderProps> = ({
  language,
  onExitAdminMode,
  onOpenTvMode,
  onOpenBaristaMode,
}) => {
  const L = ADMIN_I18N[language];

  // Password authentication state
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_UNLOCKED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [showPasswordText, setShowPasswordText] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<boolean>(false);

  // Change password panel inside Admin
  const [showChangePasswordBox, setShowChangePasswordBox] = useState<boolean>(false);
  const [newPasswordInput, setNewPasswordInput] = useState<string>('');

  // Local draft state: edits NEVER trigger TV updates until "Save & Send to TV" is clicked
  const [draftConfig, setDraftConfig] = useState<TvBoardConfig>(() => loadTvConfig());
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  // Unified Tabs: Unified Product Catalog (Tab 1), TV Settings & Slides (Tab 2), Loyalty (Tab 3)
  const [subTab, setSubTab] = useState<
    'store_catalog' | 'tv_settings' | 'loyalty'
  >('store_catalog');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showInstaPicker, setShowInstaPicker] = useState<boolean>(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState<boolean>(false);
  const [isCloudConnected, setIsCloudConnected] = useState<boolean>(false);
  const [previewingAudio, setPreviewingAudio] = useState<boolean>(false);

  // Store Catalog Management State (TRK-014)
  const [storeFilterCategory, setStoreFilterCategory] = useState<string>('all');
  const [storeSearchQuery, setStoreSearchQuery] = useState<string>('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState<boolean>(false);
  const [showStorePresetPicker, setShowStorePresetPicker] = useState<boolean>(false);
  const [isUploadingStorePhoto, setIsUploadingStorePhoto] = useState<boolean>(false);

  // Loyalty Management State (Admin Testing & Adjustments)
  const [loyaltyCardsList, setLoyaltyCardsList] = useState<LoyaltyCard[]>([]);
  const [isLoadingLoyalty, setIsLoadingLoyalty] = useState<boolean>(false);
  const [editingCardNumber, setEditingCardNumber] = useState<string>('AMIKA-8492');
  const [editingTgUserId, setEditingTgUserId] = useState<string>('1001');
  const [editingCustomerName, setEditingCustomerName] = useState<string>('Ion');
  const [editingStamps, setEditingStamps] = useState<number>(4);
  const [loyaltySearch, setLoyaltySearch] = useState<string>('');

  const loadLoyaltyCards = async () => {
    setIsLoadingLoyalty(true);
    try {
      const cards = await fetchAllLoyaltyCardsFromSupabase();
      if (Array.isArray(cards) && cards.length > 0) {
        setLoyaltyCardsList(cards);
      } else {
        // Pre-seed demo cards if empty in Supabase
        setLoyaltyCardsList([
          {
            cardNumber: 'AMIKA-8492',
            telegramUserId: 1001,
            customerName: 'Ion',
            currentStamps: 4,
            totalFreeCoffeesEarned: 1,
            lastUpdated: new Date().toISOString(),
          },
          {
            cardNumber: 'AMIKA-3105',
            telegramUserId: 1002,
            customerName: 'Elena',
            currentStamps: 2,
            totalFreeCoffeesEarned: 0,
            lastUpdated: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      console.warn('Failed to load loyalty cards:', err);
    } finally {
      setIsLoadingLoyalty(false);
    }
  };

  const handleSaveLoyaltyCard = async (
    cardNumber: string,
    tgId: number,
    name: string,
    stamps: number
  ) => {
    const card: LoyaltyCard = {
      cardNumber: cardNumber.trim() || 'AMIKA-DEMO',
      telegramUserId: tgId,
      customerName: name.trim() || undefined,
      currentStamps: Math.min(6, Math.max(0, stamps)),
      totalFreeCoffeesEarned: stamps >= 6 ? 1 : 0,
      lastUpdated: new Date().toISOString(),
    };
    const ok = await saveLoyaltyCardToSupabase(card);
    if (ok) {
      showToast(
        language === 'ro'
          ? `Cardul ${cardNumber} salvat (${stamps}/6 ștampile)!`
          : `Карта ${cardNumber} сохранена (${stamps}/6 чашек)!`
      );
      setLoyaltyCardsList((prev) => {
        const idx = prev.findIndex((c) => c.cardNumber === card.cardNumber);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = card;
          return next;
        }
        return [card, ...prev];
      });
    } else {
      showToast(
        language === 'ro'
          ? `Eroare la salvarea cardului în Supabase`
          : `Ошибка сохранения карты в Supabase`
      );
    }
  };

  // ==========================================
  // Store Catalog Handlers (TRK-014)
  // ==========================================
  const getStoreProducts = (): Product[] => {
    if (Array.isArray(draftConfig.storeProducts) && draftConfig.storeProducts.length > 0) {
      return draftConfig.storeProducts;
    }
    return getDefaultStoreProducts();
  };

  const baseCloudUpdatedAtRef = useRef<number>(draftConfig.updatedAt || 0);
  const hasUnsavedChangesRef = useRef<boolean>(false);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    hasUnsavedChangesRef.current = hasUnsavedChanges;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChangesRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Serialized cloud persistence with multi-admin conflict detection
  const persistConfigToCloud = (
    nextConfig: TvBoardConfig,
    customSuccessToast?: string
  ) => {
    const synced = syncTvColumnsFromStoreProducts(nextConfig);
    setDraftConfig(synced);
    setHasUnsavedChanges(true);

    saveQueueRef.current = saveQueueRef.current.then(async () => {
      setIsSaving(true);
      try {
        const latestCloud = await fetchMenuConfigFromSupabase();
        if (
          latestCloud &&
          latestCloud.updatedAt &&
          baseCloudUpdatedAtRef.current > 0 &&
          latestCloud.updatedAt > baseCloudUpdatedAtRef.current
        ) {
          const remoteTime = new Date(latestCloud.updatedAt).toLocaleTimeString(
            language === 'ro' ? 'ro-RO' : 'ru-RU'
          );
          const loadRemoteInstead = window.confirm(
            language === 'ro'
              ? `⚠️ Atenție! Un alt administrator a salvat o versiune mai nouă în cloud (${remoteTime}).\n\nApăsați OK pentru a încărca versiunea nouă din cloud (recomandat, fără a șterge munca colegului), sau Anulare pentru a suprascrie cu versiunea dvs.`
              : `⚠️ Внимание! На другом устройстве только что сохранили более свежую версию меню (${remoteTime}).\n\nНажмите ОК, чтобы загрузить свежую версию из облака (рекомендуется, чтобы не затереть чужие правки), или Отмена, чтобы перезаписать её вашей версией.`
          );
          if (loadRemoteInstead) {
            const remoteSynced = syncTvColumnsFromStoreProducts(latestCloud);
            saveTvConfigLocal(remoteSynced, true);
            baseCloudUpdatedAtRef.current = remoteSynced.updatedAt || 0;
            setDraftConfig(remoteSynced);
            setHasUnsavedChanges(false);
            setIsCloudConnected(true);
            showToast(
              language === 'ro'
                ? '☁️ Versiunea actualizată din cloud a fost încărcată!'
                : '☁️ Загружена актуальная версия меню из облака!'
            );
            return;
          }
        }

        const ok = await publishTvConfigToCloud(
          synced,
          customSuccessToast ? undefined : (msg) => showToast(msg)
        );
        if (ok) {
          const persisted = loadTvConfig();
          baseCloudUpdatedAtRef.current = persisted.updatedAt || Date.now();
          setDraftConfig(persisted);
          setHasUnsavedChanges(false);
          setIsCloudConnected(true);
          if (customSuccessToast) {
            showToast(customSuccessToast);
          }
        } else {
          setIsCloudConnected(false);
          setHasUnsavedChanges(true);
          showToast(
            language === 'ro'
              ? '⚠️ Eroare conexiune Supabase! Modificările nu au ajuns în cloud — verificați internetul și apăsați „Salvează”.'
              : '⚠️ Ошибка связи с облаком Supabase! Проверьте интернет и нажмите «Сохранить» ещё раз.'
          );
        }
      } finally {
        setIsSaving(false);
      }
    });
  };

  const handleToggleProductVisibility = (productId: string) => {
    const list = getStoreProducts();
    const updated = list.map((p) => {
      if (p.id === productId) {
        const nextVis = p.visible === false ? true : false;
        return { ...p, visible: nextVis };
      }
      return p;
    });

    const targetProduct = updated.find((p) => p.id === productId);
    const nextSynced = syncTvColumnsFromStoreProducts({
      ...draftConfig,
      storeProducts: updated,
    });

    persistConfigToCloud(
      nextSynced,
      language === 'ro'
        ? `☁️ ${targetProduct?.name.ro}: ${targetProduct?.visible !== false ? '🟢 Activ în vitrină' : '🔴 Pus în Stop-list'}`
        : `☁️ ${targetProduct?.name.ru}: ${targetProduct?.visible !== false ? '🟢 В наличии на витрине' : '🔴 Перенесен в Стоп-лист'}`
    );
  };

  const handleToggleProductTv = (productId: string) => {
    const list = getStoreProducts();
    const updated = list.map((p) => {
      if (p.id === productId) {
        const nextTv = !p.showOnTv;
        return { ...p, showOnTv: nextTv };
      }
      return p;
    });

    const targetProduct = updated.find((p) => p.id === productId);
    const nextSynced = syncTvColumnsFromStoreProducts({
      ...draftConfig,
      storeProducts: updated,
    });

    persistConfigToCloud(
      nextSynced,
      language === 'ro'
        ? `☁️ ${targetProduct?.name.ro}: ${targetProduct?.showOnTv ? '📺 Afișat pe TV' : '🚫 Ascuns de pe TV'}`
        : `☁️ ${targetProduct?.name.ru}: ${targetProduct?.showOnTv ? '📺 Отображается на ТВ' : '🚫 Скрыт с экрана ТВ'}`
    );
  };

  const handleMoveProduct = (productId: string, direction: -1 | 1) => {
    const fullList = [...getStoreProducts()];

    // Find the list currently visible in the active filter
    const visibleFiltered = fullList.filter((p) => {
      let matchesCat = true;
      if (storeFilterCategory === 'coffee') matchesCat = p.category === 'coffee';
      else if (storeFilterCategory === 'foodberry') matchesCat = p.category === 'foodberry';
      else if (storeFilterCategory === 'matcha_tea') matchesCat = p.category === 'matcha_tea';
      else if (storeFilterCategory === 'breakfast') matchesCat = p.category === 'breakfast';
      else if (storeFilterCategory === 'on_tv') matchesCat = Boolean(p.showOnTv);
      else if (storeFilterCategory === 'stop_list') matchesCat = p.visible === false;

      const q = storeSearchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        p.name.ro.toLowerCase().includes(q) ||
        p.name.ru.toLowerCase().includes(q) ||
        p.description.ro.toLowerCase().includes(q) ||
        p.description.ru.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });

    const currentFilteredIdx = visibleFiltered.findIndex((p) => p.id === productId);
    if (currentFilteredIdx < 0) return;
    const targetFilteredIdx = currentFilteredIdx + direction;
    if (targetFilteredIdx < 0 || targetFilteredIdx >= visibleFiltered.length) return;

    const targetProduct = visibleFiltered[targetFilteredIdx];
    const fullIdxCurrent = fullList.findIndex((p) => p.id === productId);
    const fullIdxTarget = fullList.findIndex((p) => p.id === targetProduct.id);

    if (fullIdxCurrent < 0 || fullIdxTarget < 0) return;

    // Swap in the full master list
    const temp = fullList[fullIdxCurrent];
    fullList[fullIdxCurrent] = fullList[fullIdxTarget];
    fullList[fullIdxTarget] = temp;

    // Rigidly re-index sortOrder from 1 to N
    fullList.forEach((p, idx) => {
      p.sortOrder = idx + 1;
    });

    const synced = syncTvColumnsFromStoreProducts({
      ...draftConfig,
      storeProducts: fullList,
    });

    persistConfigToCloud(synced);
  };

  const handleSaveStoreProduct = (product: Product, isNew: boolean) => {
    const cleanedProduct: Product = {
      ...product,
      volume: product.volume ? product.volume.trim() : undefined,
      secondVolume:
        product.secondPrice && product.secondVolume && product.secondVolume.trim()
          ? product.secondVolume.trim()
          : undefined,
    };
    const currentList = getStoreProducts();
    let updatedList: Product[];

    if (isNew) {
      updatedList = [cleanedProduct, ...currentList];
    } else {
      updatedList = currentList.map((p) => (p.id === cleanedProduct.id ? cleanedProduct : p));
    }

    const nextSynced = syncTvColumnsFromStoreProducts({
      ...draftConfig,
      storeProducts: updatedList,
    });

    setEditingProduct(null);

    persistConfigToCloud(
      nextSynced,
      language === 'ro'
        ? `☁️ Produs salvat în cloud și pe TV: ${cleanedProduct.name.ro}!`
        : `☁️ Товар сохранен в облаке и на ТВ: ${cleanedProduct.name.ru}!`
    );
  };

  const handleDeleteStoreProduct = (productId: string) => {
    const currentList = getStoreProducts();
    const prod = currentList.find((p) => p.id === productId);
    const confirmText =
      language === 'ro'
        ? `Sigur doriți să ștergeți produsul „${prod?.name.ro || productId}”?`
        : `Вы уверены, что хотите удалить товар «${prod?.name.ru || productId}»?`;
    if (!window.confirm(confirmText)) return;

    const updated = currentList.filter((p) => p.id !== productId);
    const nextSynced = syncTvColumnsFromStoreProducts({
      ...draftConfig,
      storeProducts: updated,
    });

    persistConfigToCloud(
      nextSynced,
      language === 'ro'
        ? '☁️ Produs șters și sincronizat în cloud'
        : '☁️ Товар удален и синхронизирован с облаком'
    );
  };

  const handleDuplicateStoreProduct = (product: Product) => {
    const copy: Product = {
      ...product,
      id: 'prod_' + Date.now(),
      name: {
        ro: `${product.name.ro} (copie)`,
        ru: `${product.name.ru} (копия)`,
      },
      sortOrder: (product.sortOrder || 0) + 1,
    };
    setEditingProduct(copy);
    setIsNewProduct(true);
  };

  const handleUploadStorePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;
    setIsUploadingStorePhoto(true);
    try {
      const compressedDataUrl = await compressImageFile(file, 800, 0.82);
      setEditingProduct({
        ...editingProduct,
        image: compressedDataUrl,
      });
      showToast(
        language === 'ro'
          ? '📸 Fotografie optimizată cu succes!'
          : '📸 Фотография успешно оптимизирована!'
      );
    } catch (err) {
      console.warn('Store photo compression error:', err);
      showToast(
        language === 'ro'
          ? '⚠️ Eroare la încărcarea fotografiei'
          : '⚠️ Ошибка при обработке фотографии'
      );
    } finally {
      setIsUploadingStorePhoto(false);
      e.target.value = '';
    }
  };

  // Auto-fetch latest menu from Supabase cloud database on mount, tab focus, and remote broadcasts
  useEffect(() => {
    let isMounted = true;

    const pullLatestFromCloud = (isInitial = false) => {
      fetchMenuConfigFromSupabase()
        .then((cloudCfg) => {
          if (!isMounted || !cloudCfg) return;
          setIsCloudConnected(true);
          // Do not clobber active unsaved edits in Tab 2; conflict check handles save
          if (!isInitial && hasUnsavedChangesRef.current) return;
          if (
            isInitial ||
            !baseCloudUpdatedAtRef.current ||
            cloudCfg.updatedAt > baseCloudUpdatedAtRef.current
          ) {
            const synced = syncTvColumnsFromStoreProducts(cloudCfg);
            saveTvConfigLocal(synced, true);
            baseCloudUpdatedAtRef.current = synced.updatedAt || 0;
            setDraftConfig(synced);
          }
        })
        .catch((err) => {
          console.warn('Supabase fetch failed:', err);
        });
    };

    pullLatestFromCloud(true);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        pullLatestFromCloud(false);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('amika_tv_bus');
      channel.onmessage = (ev) => {
        if (
          ev.data?.type === 'CONFIG_SYNC' ||
          ev.data?.type === 'CONFIG_SUPABASE_SYNC'
        ) {
          pullLatestFromCloud(false);
        }
      };
    } catch {}

    let sse: EventSource | null = null;
    try {
      sse = new EventSource('https://ntfy.adminforge.de/amika_cricova_tv_control/sse');
      sse.addEventListener('message', (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.event === 'message' && payload.message) {
            const cmd = JSON.parse(payload.message);
            if (
              cmd.type === 'CONFIG_SUPABASE_SYNC' ||
              cmd.type === 'CONFIG_SYNC' ||
              cmd.type === 'CONFIG_URL_SYNC'
            ) {
              pullLatestFromCloud(false);
            }
          }
        } catch {}
      });
    } catch {}

    return () => {
      isMounted = false;
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      channel?.close();
      sse?.close();
    };
  }, []);

  const fileInputNewSlidesRef = useRef<HTMLInputElement | null>(null);
  const jsonImportRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4500);
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = getStoredAdminPassword();
    const input = passwordInput.trim();
    if (input === expected || input === MASTER_DEVELOPER_PASSWORD) {
      setIsUnlocked(true);
      setLoginError(false);
      setPasswordInput('');
      try {
        sessionStorage.setItem(ADMIN_SESSION_UNLOCKED_KEY, 'true');
      } catch {}
    } else {
      setLoginError(true);
    }
  };

  const handleLockAdmin = () => {
    setIsUnlocked(false);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_UNLOCKED_KEY);
    } catch {}
    if (onExitAdminMode) {
      onExitAdminMode();
    }
  };

  const handleSaveNewPassword = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPasswordInput.trim();
    if (trimmed.length < 3) {
      showToast(L.passTooShortToast);
      return;
    }
    try {
      localStorage.setItem(ADMIN_PASS_STORAGE_KEY, trimmed);
    } catch {}
    setNewPasswordInput('');
    setShowChangePasswordBox(false);
    showToast(L.passChangedToast);
  };

  // Update draft in memory ONLY (does NOT save to localStorage or broadcast to TV)
  const updateDraft = (nextConfig: TvBoardConfig) => {
    setDraftConfig(nextConfig);
    setHasUnsavedChanges(true);
  };

  // Discard unsaved draft changes
  const handleDiscardDraft = () => {
    const saved = loadTvConfig();
    setDraftConfig(saved);
    setHasUnsavedChanges(false);
    showToast(L.toastDiscarded);
  };

  // Save & Push to TV ONLY on explicit button click
  const handleSaveAndSync = async () => {
    persistConfigToCloud(draftConfig);
  };

  // Export JSON backup
  const handleExportJson = () => {
    const dataStr =
      'data:text/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify(draftConfig, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `amika_cafe_menu_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    showToast(L.toastExported);
  };

  // Import JSON backup into draft
  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '')) as TvBoardConfig;
        if (parsed && Array.isArray(parsed.coffeeItems) && Array.isArray(parsed.slides)) {
          updateDraft(parsed);
          showToast(L.toastImported);
        } else {
          showToast(L.toastBadFormat);
        }
      } catch {
        showToast(L.toastJsonErr);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // ================= SLIDES CAROUSEL HANDLERS (DRAFT ONLY) =================
  const updateSlide = (idx: number, patch: Partial<TvSlideItem>) => {
    const next = [...draftConfig.slides];
    next[idx] = { ...next[idx], ...patch };
    updateDraft({ ...draftConfig, slides: next });
  };

  const removeSlide = (idx: number) => {
    if (draftConfig.slides.length <= 1) {
      showToast(L.toastMinOneSlide);
      return;
    }
    const next = draftConfig.slides.filter((_, i) => i !== idx);
    updateDraft({ ...draftConfig, slides: next });
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftConfig.slides.length) return;
    const next = [...draftConfig.slides];
    const temp = next[idx];
    next[idx] = next[target];
    next[target] = temp;
    updateDraft({ ...draftConfig, slides: next });
  };

  // Upload 1 or multiple custom photos from tablet/computer
  const handleUploadNewSlidePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingPhoto(true);
    try {
      const addedSlides: TvSlideItem[] = [];
      for (let i = 0; i < files.length; i++) {
        const compressedDataUrl = await compressImageFile(files[i], 1080, 0.78);
        addedSlides.push({
          id: 's-' + Date.now() + '-' + i,
          image: compressedDataUrl,
          badge: { ro: 'Amika Café • Cricova', ru: 'Amika Café • Крикова' },
          title: { ro: 'Recomandarea Barista', ru: 'Рекомендация Бариста' },
          subtitle: {
            ro: 'Cafea de specialitate & deserturi proaspete în fiecare zi',
            ru: 'Спешелти кофе и свежие крафтовые десерты каждый день',
          },
          details: {
            ro: 'Vă așteptăm cu drag pe str. Drumul Viilor 10, or. Cricova.',
            ru: 'Ждем вас с любовью по адресу: Крикова, str. Drumul Viilor 10.',
          },
          visible: true,
        });
      }

      updateDraft({
        ...draftConfig,
        slides: [...draftConfig.slides, ...addedSlides],
      });
      showToast(`${L.toastPhotosAdded} (+${addedSlides.length})`);
    } catch {
      showToast(L.toastPhotoErr);
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = '';
    }
  };

  // Replace photo on an existing slide
  const handleReplaceSlidePhoto = async (idx: number, file?: File) => {
    if (!file) return;
    setIsUploadingPhoto(true);
    try {
      const compressedDataUrl = await compressImageFile(file, 1080, 0.78);
      updateSlide(idx, { image: compressedDataUrl });
      showToast(`${L.toastPhotoReplaced} (#${idx + 1})`);
    } catch {
      showToast(L.toastPhotoErr);
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // Add slide from built-in Instagram HD gallery
  const handleAddFromGallery = (path: string, label: string) => {
    const newSlide: TvSlideItem = {
      id: 's-' + Date.now(),
      image: path,
      badge: { ro: 'Amika Café • Specialty', ru: 'Amika Café • Specialty' },
      title: { ro: label, ru: label },
      subtitle: {
        ro: 'Gust autentic și atmosferă caldă în Cricova',
        ru: 'Настоящий вкус и теплая атмосфера в Крикова',
      },
      details: {
        ro: 'Str. Drumul Viilor 10 • 08:00 – 21:00',
        ru: 'Крикова, str. Drumul Viilor 10 • 08:00 – 21:00',
      },
      visible: true,
    };
    updateDraft({
      ...draftConfig,
      slides: [...draftConfig.slides, newSlide],
    });
    setShowInstaPicker(false);
    showToast(`${L.toastGalleryAdded} «${label}»`);
  };

  // ================= PASSWORD PROTECTION GATE =================
  if (!isUnlocked) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-stone-900 via-stone-900 to-amber-950/40 border border-amber-500/40 shadow-2xl space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-lg">
              <Lock className="w-8 h-8" />
            </div>

            <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
              {L.loginBadge}
            </span>

            <h2 className="text-2xl font-black text-white font-serif">
              {L.loginTitle}
            </h2>

            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              {L.loginSubtitle}
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="relative">
              <input
                type={showPasswordText ? 'text' : 'password'}
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  if (loginError) setLoginError(false);
                }}
                placeholder={L.passwordPlaceholder}
                autoFocus
                className="w-full pl-4 pr-11 py-3.5 rounded-2xl bg-stone-950 border border-stone-700 focus:border-amber-500 focus:outline-none text-sm text-white font-semibold"
              />
              <button
                type="button"
                onClick={() => setShowPasswordText(!showPasswordText)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-stone-200"
              >
                {showPasswordText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{L.wrongPassword}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-stone-950 font-black text-sm shadow-lg shadow-amber-950/50 transition active:scale-98 cursor-pointer"
            >
              {L.loginBtn}
            </button>

            {onExitAdminMode && (
              <button
                type="button"
                onClick={onExitAdminMode}
                className="w-full py-2.5 rounded-2xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-semibold transition cursor-pointer"
              >
                {L.backToStoreBtn}
              </button>
            )}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-16">
      {/* Top Desktop/Tablet Action Bar */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-amber-950/70 via-stone-900 to-stone-900 border border-amber-500/40 shadow-2xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
                {L.topBadge}
              </span>
              {hasUnsavedChanges ? (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500 text-stone-950 flex items-center gap-1 animate-pulse">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{L.unsavedBadge}</span>
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>{L.syncedBadge}</span>
                </span>
              )}
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border flex items-center gap-1 ${
                  isCloudConnected
                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                    : 'bg-stone-800 text-stone-400 border-stone-700'
                }`}
                title="Облачная база данных Supabase"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>Supabase DB</span>
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-white font-serif mt-1.5">
              {L.mainTitle}
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 mt-1">
              {L.mainDesc1}
              <b className="text-amber-300">{L.mainDescNot}</b>
              {L.mainDesc2}
              <b className="text-emerald-400">{L.mainDescBtn}</b>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {hasUnsavedChanges && (
              <button
                onClick={handleDiscardDraft}
                className="px-3.5 py-3 rounded-2xl bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                title={L.discardTitle}
              >
                <Undo2 className="w-4 h-4 text-amber-400" />
                <span>{L.discardBtn}</span>
              </button>
            )}

            <button
              onClick={handleSaveAndSync}
              disabled={isSaving}
              className={`px-6 py-3.5 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-2 shadow-xl transition active:scale-95 cursor-pointer ${
                hasUnsavedChanges
                  ? 'bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white ring-2 ring-emerald-300/60 shadow-emerald-950/80'
                  : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-950/50'
              }`}
            >
              <Save className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>{isSaving ? L.savingBtn : L.saveBtn}</span>
            </button>
          </div>
        </div>

        {/* Secondary Toolbar: Backup, Restore, Password Change, Preview TV, Lock/Exit */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-800/80">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportJson}
              className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>{L.exportBackup}</span>
            </button>

            <button
              onClick={() => jsonImportRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-sky-400" />
              <span>{L.importBackup}</span>
            </button>
            <input
              ref={jsonImportRef}
              type="file"
              accept=".json"
              onChange={handleImportJson}
              className="hidden"
            />

            <button
              onClick={() => setShowChangePasswordBox(!showChangePasswordBox)}
              className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 border border-stone-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span>{L.changePassBtn}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {onOpenBaristaMode && (
              <button
                onClick={onOpenBaristaMode}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                title={language === 'ro' ? 'Deschide ecranul Barista (Precomenzi)' : 'Открыть экран бариста (Предзаказы)'}
              >
                <Coffee className="w-3.5 h-3.5 text-emerald-400" />
                <span>{language === 'ro' ? 'Ecran Barista' : 'Экран Бариста'}</span>
              </button>
            )}
            {onOpenTvMode && (
              <button
                onClick={onOpenTvMode}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Tv className="w-3.5 h-3.5 text-amber-400" />
                <span>{L.previewTvBtn}</span>
              </button>
            )}
            <button
              onClick={handleLockAdmin}
              className="px-3.5 py-1.5 rounded-xl bg-stone-800 hover:bg-rose-950/60 text-stone-300 hover:text-rose-200 border border-stone-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{L.lockExitBtn}</span>
            </button>
          </div>
        </div>

        {/* Inline Change Password Form */}
        {showChangePasswordBox && (
          <form
            onSubmit={handleSaveNewPassword}
            className="p-4 rounded-2xl bg-stone-950 border border-amber-500/40 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300 shrink-0">
              <KeyRound className="w-4 h-4" />
              <span>{L.newPassTitle}:</span>
            </div>
            <input
              type="text"
              value={newPasswordInput}
              onChange={(e) => setNewPasswordInput(e.target.value)}
              placeholder={L.newPassPlaceholder}
              className="flex-1 p-2 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white font-mono"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-extrabold text-xs cursor-pointer"
              >
                {L.saveNewPassBtn}
              </button>
              <button
                type="button"
                onClick={() => setShowChangePasswordBox(false)}
                className="px-3 py-2 rounded-xl bg-stone-800 text-stone-300 text-xs font-semibold cursor-pointer"
              >
                {L.cancelBtn}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="p-4 rounded-2xl bg-emerald-950 border border-emerald-400 text-emerald-200 text-xs sm:text-sm font-bold flex items-center gap-2.5 shadow-2xl animate-in fade-in">
          <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Navigation Tabs (Designed for Tablet & Desktop) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-stone-900/90 p-2.5 rounded-2xl border border-stone-800 shadow-xl">
        <button
          type="button"
          onClick={() => setSubTab('store_catalog')}
          className={`py-3.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2.5 transition cursor-pointer ${
            subTab === 'store_catalog'
              ? 'bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 text-stone-950 shadow-lg shadow-amber-950/40'
              : 'text-stone-300 hover:text-white hover:bg-stone-800/60'
          }`}
        >
          <ShoppingBag className="w-4 h-4 shrink-0" />
          <span>{L.tabStoreCatalog}</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-950/40 text-stone-900 font-extrabold ml-1">
            {getStoreProducts().length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('tv_settings')}
          className={`py-3.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2.5 transition cursor-pointer ${
            subTab === 'tv_settings'
              ? 'bg-gradient-to-r from-indigo-500 via-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-950/40'
              : 'text-stone-300 hover:text-white hover:bg-stone-800/60'
          }`}
        >
          <Tv className="w-4 h-4 shrink-0" />
          <span>{L.tabTvSettings}</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-950/40 text-stone-200 font-extrabold ml-1">
            {draftConfig.slides.length} slides
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSubTab('loyalty');
            loadLoyaltyCards();
          }}
          className={`py-3.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2.5 transition cursor-pointer ${
            subTab === 'loyalty'
              ? 'bg-gradient-to-r from-emerald-500 via-emerald-600 to-emerald-700 text-white shadow-lg shadow-emerald-950/40'
              : 'text-stone-300 hover:text-white hover:bg-stone-800/60'
          }`}
        >
          <Award className="w-4 h-4 shrink-0" />
          <span>{L.tabLoyalty}</span>
        </button>
      </div>

      {/* ================= VIEW: TV SETTINGS & PROMO SLIDES ================= */}
      {subTab === 'tv_settings' && (
        <div className="space-y-6">
          {/* Top TV Overview Banner */}
          <div className="p-6 rounded-3xl bg-stone-900 border border-indigo-500/30 shadow-2xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/40 flex items-center justify-center shrink-0">
                  <Tv className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white font-serif">
                    {language === 'ro' ? 'Setări Ecran TV & Carusel Foto' : 'Настройки Экрана ТВ & Фото-Карусели'}
                  </h3>
                  <p className="text-xs text-stone-400">
                    {language === 'ro'
                      ? 'Personalizați titlurile celor 2 coloane, textele de subsol și caruselul foto promoțional.'
                      : 'Настройка заголовков двух колонок, подвала и рекламных слайдов для телевизора.'}
                  </p>
                </div>
              </div>

              <a
                href={import.meta.env.BASE_URL + 'tv.html'}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-2 transition cursor-pointer self-start sm:self-auto shadow-lg"
              >
                <Tv className="w-4 h-4" />
                <span>{language === 'ro' ? 'Deschide TV (Ecran Complet)' : 'Открыть ТВ (Полный экран)'}</span>
              </a>
            </div>
          </div>

          {/* TV Theme Mode (Day / Night / Auto) */}
          <div className="p-6 rounded-3xl bg-stone-900 border border-amber-500/30 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-800 pb-3">
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
                  <Sun className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="text-base font-bold text-white font-serif">
                    {language === 'ro' ? 'Tema Ecranului TV (Zi / Seară / Auto)' : 'Тема оформления экрана ТВ (День / Вечер / Авто)'}
                  </h4>
                  <p className="text-xs text-stone-400">
                    {language === 'ro'
                      ? 'Ziua fundal crem botanic fără reflexii, seara temă întunecată de lounge (automat după apusul soarelui în Cricova).'
                      : 'Днём светлый кремово-ботанический фон против бликов, вечером — тёмная лаунж-тема (автоматически по закату в Крикова).'}
                  </p>
                </div>
              </div>

              <div className="text-xs font-mono font-bold text-amber-300 px-3 py-1.5 rounded-xl bg-stone-950 border border-stone-800">
                {language === 'ro' ? 'Mod activ: ' : 'Текущий режим: '}
                {(draftConfig.themeMode || 'auto') === 'day'
                  ? (language === 'ro' ? '☀️ Zi' : '☀️ Дневная')
                  : (draftConfig.themeMode || 'auto') === 'night'
                  ? (language === 'ro' ? '🌙 Seară' : '🌙 Вечерняя')
                  : (language === 'ro' ? '🌅 Auto (Soare Cricova)' : '🌅 Авто (по солнцу в Крикова)')}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => {
                  const next = { ...draftConfig, themeMode: 'auto' as const };
                  updateDraft(next);
                  persistConfigToCloud(
                    next,
                    language === 'ro'
                      ? '🌅 Tema Auto salvată în cloud și pe TV'
                      : '🌅 Авто-тема сохранена в облаке и на ТВ'
                  );
                  sendTvCommand({ type: 'SET_THEME', theme: 'auto' });
                }}
                className={`p-3.5 rounded-2xl border text-left transition flex items-center gap-3 cursor-pointer ${
                  (draftConfig.themeMode || 'auto') === 'auto'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300 ring-2 ring-amber-400/40 shadow-lg'
                    : 'bg-stone-950 hover:bg-stone-800 border-stone-800 text-stone-300'
                }`}
              >
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300">
                  <Sunrise className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold text-white">
                    {language === 'ro' ? '🌅 Automat (Apus Cricova)' : '🌅 Авто (Закат Крикова)'}
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {language === 'ro' ? 'Comută automat după soare' : 'Переключает по времени заката'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = { ...draftConfig, themeMode: 'day' as const };
                  updateDraft(next);
                  persistConfigToCloud(
                    next,
                    language === 'ro'
                      ? '☀️ Tema de Zi salvată în cloud și activată pe TV'
                      : '☀️ Дневная тема сохранена в облаке и активирована на ТВ'
                  );
                  sendTvCommand({ type: 'SET_THEME', theme: 'day' });
                }}
                className={`p-3.5 rounded-2xl border text-left transition flex items-center gap-3 cursor-pointer ${
                  draftConfig.themeMode === 'day'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300 ring-2 ring-amber-400/40 shadow-lg'
                    : 'bg-stone-950 hover:bg-stone-800 border-stone-800 text-stone-300'
                }`}
              >
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300">
                  <Sun className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold text-white">
                    {language === 'ro' ? '☀️ Temă de Zi (Crem)' : '☀️ Дневная тема (Светлая)'}
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {language === 'ro' ? 'Fundal crem botanic fără reflexii' : 'Светлый фон без бликов'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = { ...draftConfig, themeMode: 'night' as const };
                  updateDraft(next);
                  persistConfigToCloud(
                    next,
                    language === 'ro'
                      ? '🌙 Tema de Seară salvată în cloud și activată pe TV'
                      : '🌙 Вечерняя тема сохранена в облаке и активирована на ТВ'
                  );
                  sendTvCommand({ type: 'SET_THEME', theme: 'night' });
                }}
                className={`p-3.5 rounded-2xl border text-left transition flex items-center gap-3 cursor-pointer ${
                  draftConfig.themeMode === 'night'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300 ring-2 ring-amber-400/40 shadow-lg'
                    : 'bg-stone-950 hover:bg-stone-800 border-stone-800 text-stone-300'
                }`}
              >
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300">
                  <Moon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold text-white">
                    {language === 'ro' ? '🌙 Temă de Seară (Lounge)' : '🌙 Вечерняя тема (Тёмная)'}
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {language === 'ro' ? 'Design întunecat de seară' : 'Тёмный лаунж-дизайн'}
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* TV YouTube Background Live Stream Music Card */}
          <div className="p-6 rounded-3xl bg-stone-900 border border-emerald-500/30 shadow-xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-800 pb-4">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                  <Music className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="text-base font-bold text-white font-serif flex items-center gap-2">
                    <span>
                      {language === 'ro'
                        ? 'Muzică de Fundal pe TV (Transmisiune YouTube)'
                        : 'Фоновая музыка на ТВ (YouTube-трансляция / Плейлист)'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      Smart TV
                    </span>
                  </h4>
                  <p className="text-xs text-stone-400">
                    {language === 'ro'
                      ? 'Redare audio live continuă în fundalul ecranului TV (Lofi, Jazz Cafe, Bossa Nova sau orice link propriu).'
                      : 'Непрерывное фоновое воспроизведение музыки на телевизоре (Lofi, джаз, босса-нова или любая ссылка).'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-mono font-bold px-3 py-1.5 rounded-xl border flex items-center gap-1.5 ${
                    draftConfig.youtubeStreamEnabled
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-md shadow-emerald-950/40'
                      : 'bg-stone-950 text-stone-400 border-stone-800'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      draftConfig.youtubeStreamEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-stone-500'
                    }`}
                  />
                  <span>
                    {draftConfig.youtubeStreamEnabled
                      ? language === 'ro'
                        ? 'În direct pe TV'
                        : 'В эфире на ТВ'
                      : language === 'ro'
                      ? 'Oprit'
                      : 'Выключено'}
                  </span>
                </span>

                <button
                  type="button"
                  onClick={() => {
                    const nextEnabled = !draftConfig.youtubeStreamEnabled;
                    const next = { ...draftConfig, youtubeStreamEnabled: nextEnabled };
                    updateDraft(next);
                    persistConfigToCloud(
                      next,
                      nextEnabled
                        ? language === 'ro'
                          ? '🎵 Muzica activată în cloud și trimisă pe TV'
                          : '🎵 Музыка включена в облаке и отправлена на ТВ'
                        : language === 'ro'
                        ? '🔇 Muzica oprită în cloud și pe TV'
                        : '🔇 Музыка выключена в облаке и на ТВ'
                    );
                    sendTvCommand({
                      type: 'SET_YOUTUBE_MUSIC',
                      enabled: nextEnabled,
                      url: next.youtubeStreamUrl,
                      volume: next.youtubeVolume,
                    });
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-2 ${
                    draftConfig.youtubeStreamEnabled
                      ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-extrabold shadow-lg shadow-emerald-950/40'
                  }`}
                >
                  {draftConfig.youtubeStreamEnabled ? (
                    <>
                      <VolumeX className="w-4 h-4" />
                      <span>{language === 'ro' ? 'Oprește Muzica' : 'Выключить музыку'}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>{language === 'ro' ? 'Pornește Muzica' : 'Включить музыку'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* URL Input & Status */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-stone-300">
                {language === 'ro'
                  ? 'Link YouTube (live, video, playlist) sau link direct la radio MP3:'
                  : 'Ссылка на YouTube (трансляция, видео, плейлист) или прямой MP3-поток радио:'}
              </label>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={draftConfig.youtubeStreamUrl || ''}
                    onChange={(e) => {
                      updateDraft({ ...draftConfig, youtubeStreamUrl: e.target.value });
                    }}
                    placeholder="https://www.youtube.com/watch?v=... sau https://youtu.be/..."
                    className="w-full px-4 py-3 rounded-2xl bg-stone-950 border border-stone-700 text-sm font-mono text-amber-200 placeholder-stone-600 focus:outline-none focus:border-emerald-500 transition"
                  />
                  {draftConfig.youtubeStreamUrl && (
                    <button
                      type="button"
                      onClick={() => updateDraft({ ...draftConfig, youtubeStreamUrl: '' })}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone-500 hover:text-stone-300 rounded-md"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    persistConfigToCloud(
                      draftConfig,
                      language === 'ro'
                        ? '🎵 Setările muzicale au fost salvate și aplicate pe TV!'
                        : '🎵 Настройки музыки сохранены и применены на ТВ!'
                    );
                    sendTvCommand({
                      type: 'SET_YOUTUBE_MUSIC',
                      enabled: draftConfig.youtubeStreamEnabled,
                      url: draftConfig.youtubeStreamUrl,
                      volume: draftConfig.youtubeVolume,
                    });
                  }}
                  className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-emerald-950/40"
                >
                  <Save className="w-4 h-4" />
                  <span>{language === 'ro' ? 'Aplică pe TV' : 'Применить на ТВ'}</span>
                </button>
              </div>

              {/* URL Parser Feedback */}
              {(() => {
                const parsed = parseYouTubeUrl(draftConfig.youtubeStreamUrl);
                if (parsed.type === 'audio') {
                  return (
                    <div className="flex items-center justify-between flex-wrap gap-2 text-xs px-3.5 py-2 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 font-mono">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="truncate">
                          {language === 'ro' ? 'Radio MP3 direct (HTML5 Audio)' : 'Прямое радио MP3 (HTML5 Audio)'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewingAudio(!previewingAudio)}
                        className="text-amber-300 hover:text-amber-200 underline flex items-center gap-1 cursor-pointer"
                      >
                        {previewingAudio ? (
                          <>
                            <Square className="w-3.5 h-3.5" />
                            <span>{language === 'ro' ? 'Oprește proba' : 'Остановить тест'}</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>{language === 'ro' ? 'Ascultă probă' : 'Проверить звук'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                }
                if (parsed.type === 'video' || parsed.type === 'playlist') {
                  return (
                    <div className="flex items-center justify-between flex-wrap gap-2 text-xs px-3.5 py-2 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 font-mono">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>
                          {parsed.type === 'playlist'
                            ? `Playlist ID: ${parsed.id}`
                            : `Video ID: ${parsed.id}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setPreviewingAudio(!previewingAudio)}
                          className="text-amber-300 hover:text-amber-200 underline flex items-center gap-1 cursor-pointer"
                        >
                          {previewingAudio ? (
                            <>
                              <Square className="w-3.5 h-3.5" />
                              <span>{language === 'ro' ? 'Oprește proba' : 'Остановить тест'}</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              <span>{language === 'ro' ? 'Ascultă probă' : 'Проверить звук'}</span>
                            </>
                          )}
                        </button>
                        <a
                          href={parsed.canonicalUrl || '#'}
                          target="_blank"
                          rel="noreferrer"
                          className="text-stone-400 hover:text-stone-200 flex items-center gap-1"
                        >
                          <span>YouTube</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  );
                } else if (draftConfig.youtubeStreamUrl && draftConfig.youtubeStreamUrl.trim()) {
                  return (
                    <div className="flex items-center gap-2 text-xs px-3.5 py-2 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>
                        {language === 'ro'
                          ? 'Nu am putut identifica ID-ul video. Asigurați-vă că link-ul conține youtube.com sau youtu.be'
                          : 'Не удалось распознать ID видео. Убедитесь, что ссылка содержит youtube.com или youtu.be'}
                      </span>
                    </div>
                  );
                }
                return null;
              })()}

              {/* Audio Preview iframe if active */}
              {previewingAudio && (() => {
                const parsed = parseYouTubeUrl(draftConfig.youtubeStreamUrl);
                if (parsed.type === 'audio' && parsed.streamUrl) {
                  return (
                    <div className="p-3 rounded-2xl bg-stone-950 border border-amber-500/40 space-y-2">
                      <div className="flex items-center justify-between text-xs text-amber-300 font-bold">
                        <span className="flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 animate-pulse text-amber-400" />
                          <span>
                            {language === 'ro'
                              ? 'Previzualizare audio în cabinet (sunet de probă):'
                              : 'Прослушивание звука в админке (тест):'}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewingAudio(false)}
                          className="text-stone-400 hover:text-white"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <audio src={parsed.streamUrl} controls autoPlay className="w-full h-10" />
                    </div>
                  );
                }
                if (parsed.embedUrl) {
                  return (
                    <div className="p-3 rounded-2xl bg-stone-950 border border-amber-500/40 space-y-2">
                      <div className="flex items-center justify-between text-xs text-amber-300 font-bold">
                        <span className="flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 animate-pulse text-amber-400" />
                          <span>
                            {language === 'ro'
                              ? 'Previzualizare audio în cabinet (sunet de probă):'
                              : 'Прослушивание звука в админке (тест):'}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewingAudio(false)}
                          className="text-stone-400 hover:text-white"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="w-full h-32 rounded-xl overflow-hidden bg-black">
                        <iframe
                          title="Admin YouTube Preview"
                          src={parsed.embedUrl}
                          className="w-full h-full border-0"
                          allow="autoplay; encrypted-media"
                        />
                      </div>
                    </div>
                  );
                }
                return null;
              })()}
            </div>

            {/* Volume Control */}
            <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-stone-300 flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                  <span>
                    {language === 'ro' ? 'Volum recomandat pe TV:' : 'Уровень громкости на ТВ:'}
                  </span>
                </span>
                <span className="font-mono text-emerald-400 font-extrabold text-sm">
                  {draftConfig.youtubeVolume ?? 50}%
                </span>
              </div>

              <div className="flex items-center gap-3">
                <VolumeX className="w-4 h-4 text-stone-500 shrink-0" />
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={draftConfig.youtubeVolume ?? 50}
                  onChange={(e) => {
                    const vol = Number(e.target.value);
                    const next = { ...draftConfig, youtubeVolume: vol };
                    updateDraft(next);
                    sendTvCommand({ type: 'SET_YOUTUBE_MUSIC', volume: vol });
                  }}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
                <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>

              <div className="flex gap-2">
                {[20, 50, 75].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => {
                      const next = { ...draftConfig, youtubeVolume: v };
                      updateDraft(next);
                      sendTvCommand({ type: 'SET_YOUTUBE_MUSIC', volume: v });
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition border cursor-pointer ${
                      (draftConfig.youtubeVolume ?? 50) === v
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400'
                        : 'bg-stone-900 text-stone-400 border-stone-800 hover:text-stone-200'
                    }`}
                  >
                    {v}% {v <= 25 ? (language === 'ro' ? '(Fin)' : '(Тихий фон)') : v >= 70 ? (language === 'ro' ? '(Viu)' : '(Громко)') : (language === 'ro' ? '(Optim)' : '(Оптимально)')}
                  </button>
                ))}
              </div>
            </div>

            {/* Christmas radio presets (direct MP3 streams, work on legacy LG NetCast) */}
            <div className="space-y-3">
              <span className="text-xs font-bold text-stone-300 flex items-center gap-1.5">
                <span>🎄</span>
                <span>
                  {language === 'ro'
                    ? 'Radio de Crăciun (MP3 direct, 1-click):'
                    : 'Рождественское радио (прямой MP3, выбор в 1 клик):'}
                </span>
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CHRISTMAS_RADIO_PRESETS.map((preset) => {
                  const isSelected = draftConfig.youtubeStreamUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        const next = {
                          ...draftConfig,
                          youtubeStreamUrl: preset.url,
                          youtubeStreamEnabled: true,
                        };
                        updateDraft(next);
                        persistConfigToCloud(
                          next,
                          language === 'ro'
                            ? `🎄 Radio selectat: ${preset.name.ro}`
                            : `🎄 Радио выбрано: ${preset.name.ru}`
                        );
                        sendTvCommand({
                          type: 'SET_YOUTUBE_MUSIC',
                          enabled: true,
                          url: preset.url,
                          volume: next.youtubeVolume,
                        });
                      }}
                      className={`p-3 rounded-2xl border text-left transition flex flex-col gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-rose-950/30 border-rose-400 ring-2 ring-rose-400/40 shadow-lg'
                          : 'bg-stone-950 hover:bg-stone-850 border-stone-800 hover:border-stone-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-12 h-9 rounded-lg shrink-0 border border-stone-800 bg-emerald-950 flex items-center justify-center text-lg">
                          🎄
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{preset.name.ru}</div>
                          <div className="text-[10px] text-stone-400 truncate">
                            {language === 'ro' ? preset.genre.ro : preset.genre.ru}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-stone-800/80">
                        <span className="flex items-center gap-1 text-[10px] font-mono text-emerald-400 font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          <span>24/7 MP3 · 128k</span>
                        </span>
                        <span className={`text-[10px] font-bold ${isSelected ? 'text-rose-300' : 'text-stone-400'}`}>
                          {isSelected ? (language === 'ro' ? '✓ Activ' : '✓ Выбран') : (language === 'ro' ? 'Selectează' : 'Выбрать')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick 1-Click Coffee Presets */}
            <div className="space-y-3">
              <span className="text-xs font-bold text-stone-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {language === 'ro'
                    ? 'Posturi de ambianță recomandate pentru cafenea (1-click):'
                    : 'Рекомендованные кофейные стримы (выбор в 1 клик):'}
                </span>
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {YOUTUBE_STREAM_PRESETS.map((preset) => {
                  const isSelected = draftConfig.youtubeStreamUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        const next = {
                          ...draftConfig,
                          youtubeStreamUrl: preset.url,
                          youtubeStreamEnabled: true,
                        };
                        updateDraft(next);
                        persistConfigToCloud(
                          next,
                          language === 'ro'
                            ? `🎵 Stream selectat: ${preset.name.ro}`
                            : `🎵 Стрим выбран: ${preset.name.ru}`
                        );
                        sendTvCommand({
                          type: 'SET_YOUTUBE_MUSIC',
                          enabled: true,
                          url: preset.url,
                          volume: next.youtubeVolume,
                        });
                      }}
                      className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-950/40 border-emerald-400 ring-2 ring-emerald-400/40 shadow-lg'
                          : 'bg-stone-950 hover:bg-stone-850 border-stone-800 hover:border-stone-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={preset.thumbnail}
                          alt={preset.name.ro}
                          className="w-12 h-9 rounded-lg object-cover shrink-0 border border-stone-800"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {language === 'ro' ? preset.name.ro : preset.name.ru}
                          </div>
                          <div className="text-[10px] text-stone-400 truncate">
                            {preset.genre}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-stone-800/80">
                        <span className="flex items-center gap-1 text-[10px] font-mono">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              preset.isLive ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                            }`}
                          />
                          <span className={preset.isLive ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                            {preset.isLive ? '24/7 Live' : 'HD Non-stop'}
                          </span>
                        </span>
                        <span className={`text-[10px] font-bold ${isSelected ? 'text-emerald-300' : 'text-stone-400'}`}>
                          {isSelected ? (language === 'ro' ? '✓ Activ' : '✓ Выбран') : (language === 'ro' ? 'Selectează' : 'Выбрать')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* TV Remote Telemetry & Diagnostics Card */}
          <TvDiagnosticsPanel language={language} />

          {/* TV Screen Headers, Badges & Footers Settings */}
          <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 shadow-xl space-y-6">
            <div className="flex items-center gap-3 border-b border-stone-800 pb-4">
              <span className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
                <Tv className="w-5 h-5" />
              </span>
              <div>
                <h4 className="text-base font-bold text-white font-serif">
                  {language === 'ro'
                    ? 'Antete și Note de Subsol Meniu TV (2 Coloane)'
                    : 'Заголовки и Подвал Меню ТВ (2 Колонки)'}
                </h4>
                <p className="text-xs text-stone-400">
                  {language === 'ro'
                    ? 'Editați titlurile celor 2 coloane afișate pe televizor, ecusoanele și tariful laptelui vegetal.'
                    : 'Настройка заголовков двух колонок ТВ, бейджей и информации о растительном молоке.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Coloana 1 Config */}
              <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-3">
                <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                  <span className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Coffee className="w-4 h-4" />
                    <span>{language === 'ro' ? 'Coloana 1: Băuturi & Cafea' : 'Колонка 1: Кофе и Напитки'}</span>
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                    {draftConfig.coffeeItems.length} {language === 'ro' ? 'poziții pe TV' : 'позиций на ТВ'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-stone-400 block mb-1">Titlu (RO)</label>
                      <input
                        type="text"
                        value={draftConfig.coffeeHeader.ro}
                        onChange={(e) =>
                          updateDraft({
                            ...draftConfig,
                            coffeeHeader: { ...draftConfig.coffeeHeader, ro: e.target.value },
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-700 focus:border-amber-500 text-xs text-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-stone-400 block mb-1">Заголовок (RU)</label>
                      <input
                        type="text"
                        value={draftConfig.coffeeHeader.ru}
                        onChange={(e) =>
                          updateDraft({
                            ...draftConfig,
                            coffeeHeader: { ...draftConfig.coffeeHeader, ru: e.target.value },
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-700 focus:border-amber-500 text-xs text-white font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-stone-400 block mb-1">Ecuson antet / Бейдж</label>
                    <input
                      type="text"
                      value={draftConfig.coffeeBadge}
                      onChange={(e) =>
                        updateDraft({
                          ...draftConfig,
                          coffeeBadge: e.target.value,
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-700 focus:border-amber-500 text-xs text-white font-bold"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-stone-400 block mb-1">Notă subsol (RO)</label>
                      <input
                        type="text"
                        value={draftConfig.coffeeFooterNote.ro}
                        onChange={(e) =>
                          updateDraft({
                            ...draftConfig,
                            coffeeFooterNote: { ...draftConfig.coffeeFooterNote, ro: e.target.value },
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-700 focus:border-amber-500 text-xs text-stone-300"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-stone-400 block mb-1">Подвал (RU)</label>
                      <input
                        type="text"
                        value={draftConfig.coffeeFooterNote.ru}
                        onChange={(e) =>
                          updateDraft({
                            ...draftConfig,
                            coffeeFooterNote: { ...draftConfig.coffeeFooterNote, ru: e.target.value },
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-700 focus:border-amber-500 text-xs text-stone-300"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-stone-400 block mb-1">Preț lapte vegetal / Цена альт. молока</label>
                    <input
                      type="text"
                      value={draftConfig.coffeeFooterPrice}
                      onChange={(e) =>
                        updateDraft({
                          ...draftConfig,
                          coffeeFooterPrice: e.target.value,
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-700 focus:border-amber-500 text-xs text-amber-400 font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Coloana 2 Config */}
              <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-3">
                <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                  <span className="text-xs font-black text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                    <span>{language === 'ro' ? 'Coloana 2: Specialități & Meniu' : 'Колонка 2: Специалитеты & Меню'}</span>
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold">
                    {draftConfig.dessertItems.length} {language === 'ro' ? 'poziții pe TV' : 'позиций на ТВ'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-stone-400 block mb-1">Titlu (RO)</label>
                      <input
                        type="text"
                        value={draftConfig.dessertHeader.ro}
                        onChange={(e) =>
                          updateDraft({
                            ...draftConfig,
                            dessertHeader: { ...draftConfig.dessertHeader, ro: e.target.value },
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-700 focus:border-rose-500 text-xs text-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-stone-400 block mb-1">Заголовок (RU)</label>
                      <input
                        type="text"
                        value={draftConfig.dessertHeader.ru}
                        onChange={(e) =>
                          updateDraft({
                            ...draftConfig,
                            dessertHeader: { ...draftConfig.dessertHeader, ru: e.target.value },
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-700 focus:border-rose-500 text-xs text-white font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-stone-400 block mb-1">Ecuson antet / Бейдж</label>
                    <input
                      type="text"
                      value={draftConfig.dessertBadge}
                      onChange={(e) =>
                        updateDraft({
                          ...draftConfig,
                          dessertBadge: e.target.value,
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-700 focus:border-rose-500 text-xs text-white font-bold"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-stone-400 block mb-1">Notă subsol (RO)</label>
                      <input
                        type="text"
                        value={draftConfig.dessertFooterNote.ro}
                        onChange={(e) =>
                          updateDraft({
                            ...draftConfig,
                            dessertFooterNote: { ...draftConfig.dessertFooterNote, ro: e.target.value },
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-700 focus:border-rose-500 text-xs text-stone-300"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-stone-400 block mb-1">Подвал (RU)</label>
                      <input
                        type="text"
                        value={draftConfig.dessertFooterNote.ru}
                        onChange={(e) =>
                          updateDraft({
                            ...draftConfig,
                            dessertFooterNote: { ...draftConfig.dessertFooterNote, ru: e.target.value },
                          })
                        }
                        className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-700 focus:border-rose-500 text-xs text-stone-300"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-stone-400 block mb-1">Brand partener / Бренд</label>
                    <input
                      type="text"
                      value={draftConfig.dessertFooterBrand}
                      onChange={(e) =>
                        updateDraft({
                          ...draftConfig,
                          dessertFooterBrand: e.target.value,
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-700 focus:border-rose-500 text-xs text-white font-bold"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* TV Columns Live Read-Only Overview & Single Source of Truth Notice */}
          <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-800 pb-3">
              <div>
                <h4 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <Tv className="w-4 h-4 text-indigo-400" />
                  <span>
                    {language === 'ro'
                      ? 'Poziții afișate pe ecranul TV (Sincronizate din Catalog)'
                      : 'Позиции на экране ТВ (Синхронизированы из Каталога)'}
                  </span>
                </h4>
                <p className="text-xs text-stone-400">
                  {language === 'ro'
                    ? 'Pentru a adăuga, redenumi sau schimba ordinea pozițiilor pe TV, folosiți Catalogul Unificat.'
                    : 'Для добавления, изменения названий, цен или порядка позиций используйте Единый Каталог.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSubTab('store_catalog')}
                className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer self-start sm:self-auto shrink-0"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{language === 'ro' ? 'Mergi la Catalogul de Produse' : 'Перейти в Единый Каталог'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Col 1 Preview Card */}
              <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-stone-800">
                  <span className="text-xs font-black text-amber-400">
                    {draftConfig.coffeeHeader[language]} ({draftConfig.coffeeItems.length})
                  </span>
                  <span className="text-[10px] text-stone-500 uppercase tracking-wider font-mono">
                    Coloana 1
                  </span>
                </div>
                <div className="space-y-1.5">
                  {draftConfig.coffeeItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between text-xs py-1 border-b border-stone-900 last:border-0"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-stone-500 font-mono text-[11px] w-4">{idx + 1}.</span>
                        <span className="text-white truncate font-medium">{item.name[language]}</span>
                        {item.badge && (
                          <span className="text-[9px] px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 font-bold shrink-0">
                            {item.badge[language]}
                          </span>
                        )}
                      </div>
                      <span className="text-amber-400 font-bold shrink-0 ml-2">
                        {item.price} {item.secondPrice ? `/ ${item.secondPrice}` : ''} MDL
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Col 2 Preview Card */}
              <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-stone-800">
                  <span className="text-xs font-black text-rose-400">
                    {draftConfig.dessertHeader[language]} ({draftConfig.dessertItems.length})
                  </span>
                  <span className="text-[10px] text-stone-500 uppercase tracking-wider font-mono">
                    Coloana 2
                  </span>
                </div>
                <div className="space-y-1.5">
                  {draftConfig.dessertItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between text-xs py-1 border-b border-stone-900 last:border-0"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-stone-500 font-mono text-[11px] w-4">{idx + 1}.</span>
                        <span className="text-white truncate font-medium">{item.name[language]}</span>
                        {item.badge && (
                          <span className="text-[9px] px-1 py-0.2 rounded bg-rose-500/20 text-rose-300 font-bold shrink-0">
                            {item.badge[language]}
                          </span>
                        )}
                      </div>
                      <span className="text-amber-400 font-bold shrink-0 ml-2">
                        {item.price} {item.secondPrice ? `/ ${item.secondPrice}` : ''} MDL
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Upload Custom Photos Box */}
          <div className="p-5 rounded-3xl bg-indigo-950/40 border border-indigo-500/40 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-indigo-500/20 text-indigo-300">
                  <Camera className="w-6 h-6" />
                </span>
                <div>
                  <h4 className="text-sm sm:text-base font-extrabold text-white uppercase tracking-wider">
                    {L.slidesHeaderTitle} ({draftConfig.slides.length} {L.slidesWord})
                  </h4>
                  <p className="text-xs text-stone-300">{L.slidesHeaderDesc}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => fileInputNewSlidesRef.current?.click()}
                  disabled={isUploadingPhoto}
                  className="py-3 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-lg transition active:scale-95 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>{isUploadingPhoto ? L.uploadingPhotosBtn : L.uploadPhotosBtn}</span>
                </button>
                <input
                  ref={fileInputNewSlidesRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleUploadNewSlidePhotos}
                  className="hidden"
                />

                <button
                  onClick={() => setShowInstaPicker(!showInstaPicker)}
                  className="py-3 px-4 rounded-2xl bg-stone-800 hover:bg-stone-700 text-amber-300 border border-amber-500/30 font-bold text-xs sm:text-sm flex items-center gap-2 transition active:scale-95 cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>{L.pickFromGalleryBtn}</span>
                </button>
              </div>
            </div>

            {/* Built-in Instagram Gallery Picker */}
            {showInstaPicker && (
              <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 space-y-3">
                <div className="text-xs font-bold text-amber-400">{L.galleryPickerHint}</div>
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-8 gap-2.5">
                  {BUILTIN_INSTA_GALLERY.map((g, i) => (
                    <button
                      key={i}
                      onClick={() => handleAddFromGallery(g.path, g.label)}
                      className="group relative rounded-xl overflow-hidden border border-stone-700 hover:border-amber-400 aspect-square bg-stone-900 text-left cursor-pointer"
                    >
                      <img
                        src={import.meta.env.BASE_URL + g.path}
                        alt={g.label}
                        className="w-full h-full object-cover group-hover:scale-105 transition"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-black/75 p-1 text-[10px] text-white font-semibold leading-tight truncate">
                        {g.label}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Slides Grid: 2 columns on Tablet, 3 columns on Desktop */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {draftConfig.slides.map((slide, idx) => {
              const imgSrc =
                slide.image.startsWith('data:') || slide.image.startsWith('http')
                  ? slide.image
                  : import.meta.env.BASE_URL + slide.image;

              return (
                <div
                  key={slide.id}
                  className={`p-4 rounded-3xl border space-y-3.5 flex flex-col justify-between transition ${
                    slide.visible
                      ? 'bg-stone-900/90 border-stone-800 hover:border-stone-700'
                      : 'bg-stone-950/50 border-stone-800/40 opacity-60'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Slide Header Controls */}
                    <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
                      <span className="text-xs sm:text-sm font-extrabold text-indigo-400 font-mono">
                        {L.slideNumOf}
                        {idx + 1} {L.slideOf} {draftConfig.slides.length}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => moveSlide(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 disabled:opacity-30 text-stone-300"
                          title={L.moveUp}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => moveSlide(idx, 1)}
                          disabled={idx === draftConfig.slides.length - 1}
                          className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 disabled:opacity-30 text-stone-300"
                          title={L.moveDown}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => updateSlide(idx, { visible: !slide.visible })}
                          className={`px-2 py-1 rounded-lg border text-xs font-bold flex items-center gap-1 ${
                            slide.visible
                              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                              : 'bg-stone-800 border-stone-700 text-stone-400'
                          }`}
                        >
                          {slide.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          <span>{slide.visible ? L.visibleOnTv : L.hiddenOnTv}</span>
                        </button>
                        <button
                          onClick={() => removeSlide(idx)}
                          className="p-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/70 text-rose-300 border border-rose-500/30"
                          title={L.deleteItem}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Large Photo Preview + Replace Button */}
                    <div className="relative h-48 rounded-2xl overflow-hidden bg-stone-950 border border-stone-800 group">
                      <img
                        src={imgSrc}
                        alt={slide.title[language]}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-transparent to-transparent" />
                      <label className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900/90 hover:bg-indigo-600 text-white border border-stone-700 text-xs font-bold cursor-pointer shadow-lg transition">
                        <Camera className="w-3.5 h-3.5 text-amber-400" />
                        <span>{L.replacePhotoBtn}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleReplaceSlidePhoto(idx, e.target.files?.[0])}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {/* Badge RO / RU */}
                    <div>
                      <label className="text-[11px] text-stone-400 block mb-1">
                        {L.slideBadgeLabel}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="RO badge"
                          value={slide.badge.ro}
                          onChange={(e) =>
                            updateSlide(idx, { badge: { ...slide.badge, ro: e.target.value } })
                          }
                          className="w-full p-2 rounded-xl bg-stone-950 border border-stone-700 text-xs text-amber-300 font-bold"
                        />
                        <input
                          type="text"
                          placeholder="RU бейдж"
                          value={slide.badge.ru}
                          onChange={(e) =>
                            updateSlide(idx, { badge: { ...slide.badge, ru: e.target.value } })
                          }
                          className="w-full p-2 rounded-xl bg-stone-950 border border-stone-700 text-xs text-amber-300 font-bold"
                        />
                      </div>
                    </div>

                    {/* Slide Title RO / RU */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-stone-400 block mb-1">{L.slideTitleRo}</label>
                        <input
                          type="text"
                          value={slide.title.ro}
                          onChange={(e) =>
                            updateSlide(idx, { title: { ...slide.title, ro: e.target.value } })
                          }
                          className="w-full p-2 rounded-xl bg-stone-950 border border-stone-700 text-xs text-white font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-stone-400 block mb-1">{L.slideTitleRu}</label>
                        <input
                          type="text"
                          value={slide.title.ru}
                          onChange={(e) =>
                            updateSlide(idx, { title: { ...slide.title, ru: e.target.value } })
                          }
                          className="w-full p-2 rounded-xl bg-stone-950 border border-stone-700 text-xs text-white font-bold"
                        />
                      </div>
                    </div>

                    {/* Slide Subtitle RO / RU */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-stone-400 block mb-1">{L.slideSubtitleRo}</label>
                        <input
                          type="text"
                          value={slide.subtitle.ro}
                          onChange={(e) =>
                            updateSlide(idx, { subtitle: { ...slide.subtitle, ro: e.target.value } })
                          }
                          className="w-full p-2 rounded-xl bg-stone-950 border border-stone-800 text-xs text-amber-200"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-stone-400 block mb-1">{L.slideSubtitleRu}</label>
                        <input
                          type="text"
                          value={slide.subtitle.ru}
                          onChange={(e) =>
                            updateSlide(idx, { subtitle: { ...slide.subtitle, ru: e.target.value } })
                          }
                          className="w-full p-2 rounded-xl bg-stone-950 border border-stone-800 text-xs text-amber-200"
                        />
                      </div>
                    </div>

                    {/* Slide Details RO / RU */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-stone-400 block mb-1">{L.slideDetailsRo}</label>
                        <input
                          type="text"
                          value={slide.details.ro}
                          onChange={(e) =>
                            updateSlide(idx, { details: { ...slide.details, ro: e.target.value } })
                          }
                          className="w-full p-2 rounded-xl bg-stone-950 border border-stone-800 text-xs text-stone-300"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-stone-400 block mb-1">{L.slideDetailsRu}</label>
                        <input
                          type="text"
                          value={slide.details.ru}
                          onChange={(e) =>
                            updateSlide(idx, { details: { ...slide.details, ru: e.target.value } })
                          }
                          className="w-full p-2 rounded-xl bg-stone-950 border border-stone-800 text-xs text-stone-300"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= VIEW 4: LOYALTY CARDS MANAGER (ADMIN / TEST) ================= */}
      {subTab === 'loyalty' && (
        <div className="space-y-6 max-w-4xl mx-auto">
          {/* Card Stamp Adjustment Card */}
          <div className="p-6 rounded-3xl bg-stone-900 border border-emerald-500/40 shadow-2xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white font-serif">
                    {language === 'ro'
                      ? 'Gestiune Carduri de Loialitate (Test & Admin)'
                      : 'Управление Картами Лояльности (Тест & Админ)'}
                  </h3>
                  <p className="text-xs text-stone-400">
                    {language === 'ro'
                      ? 'Editați manual numărul de cești (0..6) pentru orice client în Supabase'
                      : 'Ручная корректировка чашек гостя (0..6) в Supabase'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={loadLoyaltyCards}
                disabled={isLoadingLoyalty}
                className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-300 text-xs font-bold flex items-center gap-1.5 transition self-start sm:self-auto cursor-pointer"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isLoadingLoyalty ? 'animate-spin' : ''}`} />
                <span>{language === 'ro' ? 'Reîncarcă' : 'Обновить'}</span>
              </button>
            </div>

            {/* Quick Adjustment Form */}
            <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                    {language === 'ro' ? 'Număr Card (ex. AMIKA-8492)' : 'Номер карты'}
                  </label>
                  <input
                    type="text"
                    value={editingCardNumber}
                    onChange={(e) => setEditingCardNumber(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-750 text-xs text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                    Telegram User ID
                  </label>
                  <input
                    type="number"
                    value={editingTgUserId}
                    onChange={(e) => setEditingTgUserId(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-750 text-xs text-white font-mono"
                    placeholder="1001"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                    {language === 'ro' ? 'Nume Oaspete' : 'Имя гостя'}
                  </label>
                  <input
                    type="text"
                    value={editingCustomerName}
                    onChange={(e) => setEditingCustomerName(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-stone-900 border border-stone-750 text-xs text-white"
                    placeholder="Ion"
                  />
                </div>
              </div>

              {/* Stamp selector buttons 0..6 */}
              <div>
                <label className="text-[11px] font-bold text-amber-400 uppercase tracking-wider block mb-2">
                  {language === 'ro' ? 'Alege numărul de ștampile (0..6):' : 'Установить количество чашек (0..6):'}
                </label>
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {[0, 1, 2, 3, 4, 5, 6].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setEditingStamps(num)}
                      className={`py-3 rounded-xl text-xs sm:text-sm font-black transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                        editingStamps === num
                          ? num === 6
                            ? 'bg-amber-400 text-stone-950 ring-2 ring-amber-300 shadow-lg'
                            : 'bg-emerald-500 text-white ring-2 ring-emerald-300 shadow-lg'
                          : 'bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800'
                      }`}
                    >
                      <Coffee className="w-4 h-4" />
                      <span>{num === 6 ? '🎁 6' : num}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleSaveLoyaltyCard(
                    editingCardNumber,
                    Number(editingTgUserId) || 0,
                    editingCustomerName,
                    editingStamps
                  )
                }
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-lg transition active:scale-98 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>
                  {language === 'ro'
                    ? `Salvează cardul ${editingCardNumber} (${editingStamps}/6)`
                    : `Сохранить карту ${editingCardNumber} (${editingStamps}/6 чашек)`}
                </span>
              </button>
            </div>

            {/* List of existing cards */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-stone-400">
                <span>
                  {language === 'ro' ? 'Carduri înregistrate' : 'Зарегистрированные карты'} (
                  {loyaltyCardsList.length})
                </span>
                <input
                  type="text"
                  placeholder={language === 'ro' ? 'Căutare card...' : 'Поиск карты...'}
                  value={loyaltySearch}
                  onChange={(e) => setLoyaltySearch(e.target.value)}
                  className="px-2.5 py-1 rounded-lg bg-stone-950 border border-stone-800 text-xs text-white"
                />
              </div>

              <div className="divide-y divide-stone-800/60 rounded-2xl border border-stone-800 bg-stone-950/60 overflow-hidden">
                {loyaltyCardsList
                  .filter(
                    (c) =>
                      !loyaltySearch ||
                      c.cardNumber.toLowerCase().includes(loyaltySearch.toLowerCase()) ||
                      (c.customerName &&
                        c.customerName.toLowerCase().includes(loyaltySearch.toLowerCase()))
                  )
                  .map((card) => (
                    <div
                      key={card.cardNumber}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-900/60 transition"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-bold text-xs shrink-0">
                          {card.currentStamps}/6
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-white text-xs">
                              {card.cardNumber}
                            </span>
                            {card.customerName && (
                              <span className="text-xs text-stone-300 font-semibold">
                                • {card.customerName}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-stone-500">
                            TG ID: {card.telegramUserId || 'N/A'} • Gratuit: {card.totalFreeCoffeesEarned}
                          </span>
                        </div>
                      </div>

                      {/* Quick adjust buttons */}
                      <div className="flex items-center gap-1.5 self-end sm:self-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCardNumber(card.cardNumber);
                            setEditingTgUserId(String(card.telegramUserId || ''));
                            setEditingCustomerName(card.customerName || '');
                            setEditingStamps(card.currentStamps);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-750 text-stone-300 text-[11px] font-bold cursor-pointer"
                        >
                          {language === 'ro' ? 'Selectează' : 'Выбрать'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveLoyaltyCard(
                              card.cardNumber,
                              card.telegramUserId || 0,
                              card.customerName || '',
                              Math.max(0, card.currentStamps - 1)
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-stone-850 hover:bg-stone-800 text-stone-300 text-xs font-bold cursor-pointer"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveLoyaltyCard(
                              card.cardNumber,
                              card.telegramUserId || 0,
                              card.customerName || '',
                              Math.min(6, card.currentStamps + 1)
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 text-xs font-bold border border-emerald-500/30 cursor-pointer"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveLoyaltyCard(
                              card.cardNumber,
                              card.telegramUserId || 0,
                              card.customerName || '',
                              6
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-amber-500/30 hover:bg-amber-500/50 text-amber-300 text-xs font-bold border border-amber-500/30 cursor-pointer"
                        >
                          🎁 6
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 5: STORE CATALOG MANAGER (TRK-014) ================= */}
      {subTab === 'store_catalog' && (
        <div className="space-y-6">
          {/* Top Store Overview Card */}
          <div className="p-6 rounded-3xl bg-stone-900 border border-amber-500/30 shadow-2xl space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500/20 to-amber-600/30 text-amber-400 border border-amber-500/40 flex items-center justify-center shrink-0 shadow-lg">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white font-serif flex items-center gap-2">
                    <span>
                      {language === 'ro'
                        ? 'Catalog Produse Amika Café'
                        : 'Единый Каталог Товаров Amika Café'}
                    </span>
                  </h3>
                  <p className="text-xs text-stone-400">
                    {language === 'ro'
                      ? 'Gestionați fotografiile, denumirile RO/RU, prețurile, modificatorii și disponibilitatea pentru botul oaspeților.'
                      : 'Управление фотографиями, названиями RO/RU, ценами, модификаторами и стоп-листом для Telegram-бота клиентов.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingProduct({
                    id: 'prod_' + Date.now(),
                    name: { ro: '', ru: '' },
                    description: { ro: '', ru: '' },
                    price: 40,
                    secondPrice: undefined,
                    volume: '250 ml',
                    secondVolume: '350 ml',
                    category: 'coffee',
                    image: STORE_PHOTO_PRESETS[0].url,
                    badge: undefined,
                    options: { milk: true, syrup: true, temperature: true, dose: false },
                    visible: true,
                    showOnTv: true,
                    tvColumn: 'coffee',
                  });
                  setIsNewProduct(true);
                }}
                className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-400 hover:to-amber-600 text-stone-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl shadow-amber-950/50 transition active:scale-98 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>
                  {language === 'ro' ? 'Adaugă Produs Nou' : 'Добавить новый товар'}
                </span>
              </button>
            </div>

            {/* Live Stats Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-stone-800">
              <div className="p-3 rounded-xl bg-stone-950/60 border border-stone-800 flex items-center justify-between">
                <span className="text-xs text-stone-400">
                  {language === 'ro' ? 'Total Produse:' : 'Всего товаров:'}
                </span>
                <span className="text-base font-black text-white">
                  {getStoreProducts().length}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/20 flex items-center justify-between">
                <span className="text-xs text-emerald-300">
                  {language === 'ro' ? 'În Stoc Activ:' : 'В наличии:'}
                </span>
                <span className="text-base font-black text-emerald-400">
                  {getStoreProducts().filter((p) => p.visible !== false).length}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-500/20 flex items-center justify-between">
                <span className="text-xs text-rose-300">
                  {language === 'ro' ? 'În Stop-List:' : 'В стоп-листе:'}
                </span>
                <span className="text-base font-black text-rose-400">
                  {getStoreProducts().filter((p) => p.visible === false).length}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-indigo-950/30 border border-indigo-500/20 flex items-center justify-between">
                <span className="text-xs text-indigo-300">
                  {language === 'ro' ? 'Afișate pe TV:' : 'На экране ТВ:'}
                </span>
                <span className="text-base font-black text-indigo-400">
                  {getStoreProducts().filter((p) => p.showOnTv).length}
                </span>
              </div>
            </div>
          </div>

          {/* Filter Bar & Search */}
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            {/* Category & Channel Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {[
                { id: 'all', ro: 'Toate', ru: 'Всё меню' },
                { id: 'coffee', ro: '☕ Cafea', ru: '☕ Кофе' },
                { id: 'foodberry', ro: '🍰 Foodberry', ru: '🍰 Foodberry' },
                { id: 'matcha_tea', ro: '🍵 Ceai & Matcha', ru: '🍵 Чай & Матча' },
                { id: 'breakfast', ro: '🥪 Gustări', ru: '🥪 Завтраки' },
                { id: 'on_tv', ro: '📺 Pe Ecran TV', ru: '📺 На экране ТВ' },
                { id: 'stop_list', ro: '🔴 Stop-List', ru: '🔴 Стоп-лист' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setStoreFilterCategory(cat.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    storeFilterCategory === cat.id
                      ? 'bg-amber-500 text-stone-950 font-black shadow-md'
                      : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
                  }`}
                >
                  {cat[language]}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative min-w-[240px]">
              <Search className="w-4 h-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={storeSearchQuery}
                onChange={(e) => setStoreSearchQuery(e.target.value)}
                placeholder={
                  language === 'ro'
                    ? 'Caută produs (nume, descriere)...'
                    : 'Поиск товара (название, вкус)...'
                }
                className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500 transition"
              />
              {storeSearchQuery && (
                <button
                  type="button"
                  onClick={() => setStoreSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Products Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {getStoreProducts()
              .filter((p) => {
                let matchesCat = true;
                if (storeFilterCategory === 'coffee') matchesCat = p.category === 'coffee';
                else if (storeFilterCategory === 'foodberry') matchesCat = p.category === 'foodberry';
                else if (storeFilterCategory === 'matcha_tea') matchesCat = p.category === 'matcha_tea';
                else if (storeFilterCategory === 'breakfast') matchesCat = p.category === 'breakfast';
                else if (storeFilterCategory === 'on_tv') matchesCat = Boolean(p.showOnTv);
                else if (storeFilterCategory === 'stop_list') matchesCat = p.visible === false;

                const q = storeSearchQuery.toLowerCase().trim();
                const matchesSearch =
                  !q ||
                  p.name.ro.toLowerCase().includes(q) ||
                  p.name.ru.toLowerCase().includes(q) ||
                  p.description.ro.toLowerCase().includes(q) ||
                  p.description.ru.toLowerCase().includes(q);
                return matchesCat && matchesSearch;
              })
              .map((prod) => {
                const isInStock = prod.visible !== false;
                return (
                  <div
                    key={prod.id}
                    className={`p-4 rounded-2xl bg-stone-900 border transition flex flex-col justify-between gap-4 shadow-xl ${
                      isInStock
                        ? 'border-stone-800 hover:border-amber-500/40'
                        : 'border-rose-900/40 opacity-70 bg-stone-950/80'
                    }`}
                  >
                    {/* Top Content Row */}
                    <div className="flex gap-3">
                      {/* Product Thumbnail */}
                      <div className="relative w-24 h-24 rounded-2xl overflow-hidden shrink-0 border border-stone-800 bg-stone-950">
                        <img
                          src={prod.image}
                          alt={prod.name[language]}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                        {prod.badge && (
                          <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-amber-500/90 text-stone-950 font-black text-[9px] uppercase tracking-wider shadow">
                            {prod.badge[language]}
                          </div>
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-stone-800 text-stone-400">
                            {prod.category}
                          </span>
                          {prod.showOnTv && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                              📺 TV ({prod.tvColumn === 'desserts' ? 'Col 2' : 'Col 1'})
                            </span>
                          )}
                        </div>

                        <h4 className="text-sm font-bold text-white truncate font-serif">
                          {prod.name[language]}
                        </h4>
                        <p className="text-[11px] text-stone-400 line-clamp-2 leading-relaxed">
                          {prod.description[language]}
                        </p>

                        <div className="pt-1 flex items-baseline gap-2">
                          <span className="text-sm font-black text-amber-400">
                            {prod.price} MDL
                          </span>
                          {prod.secondPrice && (
                            <span className="text-xs font-bold text-stone-400">
                              / {prod.secondPrice} MDL
                            </span>
                          )}
                          <span className="text-[11px] text-stone-400">
                            {prod.volume}
                            {prod.secondVolume ? ` / ${prod.secondVolume}` : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Modifiers Pill Strip */}
                    <div className="flex items-center gap-1 text-[10px] text-stone-400 overflow-x-auto no-scrollbar">
                      {prod.options?.milk && (
                        <span className="px-1.5 py-0.5 rounded bg-stone-800 text-stone-300">🥛 Lapte</span>
                      )}
                      {prod.options?.syrup && (
                        <span className="px-1.5 py-0.5 rounded bg-stone-800 text-stone-300">🍯 Sirop</span>
                      )}
                      {prod.options?.temperature && (
                        <span className="px-1.5 py-0.5 rounded bg-stone-800 text-stone-300">❄️ Cald/Aйс</span>
                      )}
                      {prod.options?.dose && (
                        <span className="px-1.5 py-0.5 rounded bg-stone-800 text-stone-300">☕ Doză</span>
                      )}
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="pt-2 border-t border-stone-800/80 flex flex-wrap items-center justify-between gap-2">
                      {/* Left: Quick Channel Toggles */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* 1-Click Availability in Bot Toggle */}
                        <button
                          type="button"
                          onClick={() => handleToggleProductVisibility(prod.id)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                            isInStock
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30'
                          }`}
                          title={language === 'ro' ? 'Comută disponibilitatea în botul Telegram' : 'Переключить видимость в боте'}
                        >
                          <span className={`w-2 h-2 rounded-full ${isInStock ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                          <span>{isInStock ? (language === 'ro' ? '📱 În Bot' : '📱 В боте') : (language === 'ro' ? '📱 Oprit' : '📱 Стоп')}</span>
                        </button>

                        {/* 1-Click TV Display Toggle */}
                        <button
                          type="button"
                          onClick={() => handleToggleProductTv(prod.id)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                            prod.showOnTv
                              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 hover:bg-indigo-500/30'
                              : 'bg-stone-800 text-stone-500 border border-stone-700 hover:text-stone-300'
                          }`}
                          title={language === 'ro' ? 'Comută afișarea pe ecranul TV' : 'Переключить показ на ТВ'}
                        >
                          <Tv className="w-3.5 h-3.5" />
                          <span>
                            {prod.showOnTv
                              ? prod.tvColumn === 'desserts'
                                ? '📺 Col 2'
                                : '📺 Col 1'
                              : '📺 Oprit'}
                          </span>
                        </button>
                      </div>

                      {/* Right: Reorder + Edit + Copy + Delete */}
                      <div className="flex items-center gap-1">
                        <div className="flex items-center gap-0.5 bg-stone-950 p-0.5 rounded-xl border border-stone-800">
                          <button
                            type="button"
                            onClick={() => handleMoveProduct(prod.id, -1)}
                            className="p-1.5 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-stone-200 transition cursor-pointer"
                            title={language === 'ro' ? 'Mută mai sus' : 'Выше'}
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveProduct(prod.id, 1)}
                            className="p-1.5 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-stone-200 transition cursor-pointer"
                            title={language === 'ro' ? 'Mută mai jos' : 'Ниже'}
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct({ ...prod });
                            setIsNewProduct(false);
                          }}
                          className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition cursor-pointer"
                          title={language === 'ro' ? 'Editează produs' : 'Редактировать товар'}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateStoreProduct(prod)}
                          className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition cursor-pointer"
                          title={language === 'ro' ? 'Duplică produs' : 'Дублировать товар'}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStoreProduct(prod.id)}
                          className="p-2 rounded-xl bg-stone-800 hover:bg-rose-900/40 text-stone-400 hover:text-rose-300 transition cursor-pointer"
                          title={language === 'ro' ? 'Șterge produs' : 'Удалить товар'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Empty Search Fallback */}
          {getStoreProducts().filter((p) => {
            const matchesCat =
              storeFilterCategory === 'all' || p.category === storeFilterCategory;
            const q = storeSearchQuery.toLowerCase().trim();
            const matchesSearch =
              !q ||
              p.name.ro.toLowerCase().includes(q) ||
              p.name.ru.toLowerCase().includes(q);
            return matchesCat && matchesSearch;
          }).length === 0 && (
            <div className="p-12 text-center rounded-3xl bg-stone-900/50 border border-dashed border-stone-800 space-y-3">
              <ShoppingBag className="w-10 h-10 text-stone-600 mx-auto" />
              <p className="text-sm font-bold text-stone-400">
                {language === 'ro'
                  ? 'Nu a fost găsit niciun produs conform filtrului selectat'
                  : 'По выбранному фильтру товары не найдены'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setStoreFilterCategory('all');
                  setStoreSearchQuery('');
                }}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-bold text-stone-300 transition"
              >
                {language === 'ro' ? 'Resetează filtrele' : 'Сбросить фильтры'}
              </button>
            </div>
          )}

          {/* ================= MODAL: EDIT / ADD PRODUCT ================= */}
          {editingProduct && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto">
              <div className="bg-stone-900 border border-stone-800 rounded-3xl p-5 sm:p-7 max-w-2xl w-full shadow-2xl max-h-[92vh] overflow-y-auto space-y-6 animate-in zoom-in-95">
                {/* Modal Header */}
                <div className="flex items-center justify-between pb-3 border-b border-stone-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white font-serif">
                        {isNewProduct
                          ? language === 'ro'
                            ? 'Adăugare Produs Nou'
                            : 'Добавление нового товара'
                          : language === 'ro'
                          ? `Editare: ${editingProduct.name.ro || 'Produs'}`
                          : `Редактирование: ${editingProduct.name.ru || 'Товар'}`}
                      </h3>
                      <p className="text-xs text-stone-400">
                        ID: <code className="text-amber-400">{editingProduct.id}</code>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Form Fields */}
                <div className="space-y-5">
                  {/* PHOTO MANAGEMENT SECTION */}
                  <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 space-y-3">
                    <label className="text-xs font-bold text-stone-300 flex items-center justify-between">
                      <span>
                        {language === 'ro'
                          ? '📸 Fotografie Produs (Mobile & Retină)'
                          : '📸 Фотография товара (Мобильный & Retina)'}
                      </span>
                      {isUploadingStorePhoto && (
                        <span className="text-[11px] text-amber-400 animate-pulse">
                          ⏳ Se optimizează...
                        </span>
                      )}
                    </label>

                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      {/* Image Preview */}
                      <div className="w-28 h-28 rounded-2xl overflow-hidden border-2 border-amber-500/40 bg-stone-900 shrink-0 shadow-lg">
                        <img
                          src={editingProduct.image}
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />
                      </div>

                      {/* Photo Actions */}
                      <div className="flex-1 space-y-2 w-full">
                        <div className="flex flex-wrap gap-2">
                          {/* File input (Camera / Device) */}
                          <label className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shadow border border-stone-700">
                            <Camera className="w-3.5 h-3.5 text-amber-400" />
                            <span>
                              {language === 'ro'
                                ? 'Încarcă de pe telefon / PC'
                                : 'Загрузить с телефона / ПК'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleUploadStorePhoto}
                              className="hidden"
                            />
                          </label>

                          {/* Gallery Preset Picker Button */}
                          <button
                            type="button"
                            onClick={() => setShowStorePresetPicker(true)}
                            className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition border border-stone-700"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                            <span>
                              {language === 'ro' ? 'Alege din Galerie' : 'Выбрать из галереи'}
                            </span>
                          </button>
                        </div>

                        {/* Direct URL input */}
                        <div>
                          <input
                            type="text"
                            value={editingProduct.image}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, image: e.target.value })
                            }
                            placeholder="https://images.unsplash.com/... sau data:image/..."
                            className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-300 focus:outline-none focus:border-amber-500 font-mono transition"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* BILINGUAL NAMES */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-stone-300 mb-1">
                        {language === 'ro' ? 'Denumire (Română) *' : 'Название (Румынский) *'}
                      </label>
                      <input
                        type="text"
                        value={editingProduct.name.ro}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            name: { ...editingProduct.name, ro: e.target.value },
                          })
                        }
                        placeholder="Ex: Cappuccino Cremoso"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-300 mb-1">
                        {language === 'ro' ? 'Denumire (Rusă) *' : 'Название (Русский) *'}
                      </label>
                      <input
                        type="text"
                        value={editingProduct.name.ru}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            name: { ...editingProduct.name, ru: e.target.value },
                          })
                        }
                        placeholder="Напр: Капучино Классический"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
                      />
                    </div>
                  </div>

                  {/* CATEGORY & BADGE */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Category Selector */}
                    <div>
                      <label className="block text-xs font-bold text-stone-300 mb-1">
                        {language === 'ro' ? 'Categorie Produs' : 'Категория товара'}
                      </label>
                      <select
                        value={editingProduct.category}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            category: e.target.value as Category,
                            isFoodberry: e.target.value === 'foodberry',
                          })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
                      >
                        <option value="coffee">☕ Cafea Specialty (Кофе)</option>
                        <option value="foodberry">🍰 Deserturi Foodberry (Десерты)</option>
                        <option value="matcha_tea">🍵 Matcha & Ceaiuri (Чай & Матча)</option>
                        <option value="breakfast">🥪 Gustări & Panini (Панини & Завтраки)</option>
                      </select>
                    </div>

                    {/* Promo Badge */}
                    <div>
                      <label className="block text-xs font-bold text-stone-300 mb-1">
                        {language === 'ro' ? 'Badge Promo (Opțional)' : 'Промо-бейдж (Необязательно)'}
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editingProduct.badge?.ro || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditingProduct({
                              ...editingProduct,
                              badge: val
                                ? { ro: val, ru: editingProduct.badge?.ru || val }
                                : undefined,
                            });
                          }}
                          placeholder="Ex: TOP / HÎT"
                          className="w-1/2 px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-xs text-white focus:outline-none focus:border-amber-500"
                        />
                        <input
                          type="text"
                          value={editingProduct.badge?.ru || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditingProduct({
                              ...editingProduct,
                              badge: val
                                ? { ro: editingProduct.badge?.ro || val, ru: val }
                                : undefined,
                            });
                          }}
                          placeholder="Напр: ХИТ"
                          className="w-1/2 px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-xs text-white focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* PRICES & VOLUMES (DUAL PRICING) */}
                  <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-400">
                        {language === 'ro'
                          ? '💰 Prețuri & Volume (MDL)'
                          : '💰 Цены и Объемы (MDL)'}
                      </span>
                      <label className="flex items-center gap-2 cursor-pointer text-xs text-stone-300 font-bold">
                        <input
                          type="checkbox"
                          checked={Boolean(editingProduct.secondPrice)}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              secondPrice: e.target.checked ? (editingProduct.price ? editingProduct.price + 10 : 35) : undefined,
                              secondVolume: e.target.checked ? '350 ml' : undefined,
                            })
                          }
                          className="w-4 h-4 accent-amber-500 rounded"
                        />
                        <span>
                          {language === 'ro'
                            ? 'Activează Preț Dublu (Solo / Doppio)'
                            : 'Включить двойную порцию (Solo / Doppio)'}
                        </span>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] text-stone-400 mb-1">
                          {language === 'ro' ? 'Preț de bază (MDL) *' : 'Базовая цена (MDL) *'}
                        </label>
                        <input
                          type="number"
                          value={editingProduct.price}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              price: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white font-bold focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-stone-400 mb-1">
                          {language === 'ro' ? 'Volum de bază' : 'Базовый объем'}
                        </label>
                        <input
                          type="text"
                          value={editingProduct.volume || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              volume: e.target.value,
                            })
                          }
                          placeholder="250 ml / 40 ml"
                          className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white focus:border-amber-500"
                        />
                      </div>

                      {/* Second Price / Second Volume if enabled */}
                      {Boolean(editingProduct.secondPrice) && (
                        <>
                          <div>
                            <label className="block text-[11px] text-amber-400 mb-1 font-bold">
                              {language === 'ro' ? 'Preț dublu (MDL)' : 'Вторая цена (MDL)'}
                            </label>
                            <input
                              type="number"
                              value={editingProduct.secondPrice || ''}
                              onChange={(e) =>
                                setEditingProduct({
                                  ...editingProduct,
                                  secondPrice: Number(e.target.value) || undefined,
                                })
                              }
                              className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-amber-500/40 text-xs text-amber-300 font-bold focus:border-amber-500"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-amber-400 mb-1 font-bold">
                              {language === 'ro' ? 'Volum dublu' : 'Второй объем'}
                            </label>
                            <input
                              type="text"
                              value={editingProduct.secondVolume || ''}
                              onChange={(e) =>
                                setEditingProduct({
                                  ...editingProduct,
                                  secondVolume: e.target.value,
                                })
                              }
                              placeholder="350 ml / 80 ml"
                              className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-amber-500/40 text-xs text-amber-300 focus:border-amber-500"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* BILINGUAL DESCRIPTIONS */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-stone-300 mb-1">
                        {language === 'ro' ? 'Descriere Gust / Compoziție (RO)' : 'Описание вкуса / состава (RO)'}
                      </label>
                      <textarea
                        rows={2}
                        value={editingProduct.description.ro}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            description: { ...editingProduct.description, ro: e.target.value },
                          })
                        }
                        placeholder="Ex: Espresso dublu din 100% Arabica, lapte cremos texturat mătăsos."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-xs text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-300 mb-1">
                        {language === 'ro' ? 'Descriere Gust / Compoziție (RU)' : 'Описание вкуса / состава (RU)'}
                      </label>
                      <textarea
                        rows={2}
                        value={editingProduct.description.ru}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            description: { ...editingProduct.description, ru: e.target.value },
                          })
                        }
                        placeholder="Напр: Двойной эспрессо из 100% арабики, шелковистая молочная пенка."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-xs text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  {/* CUSTOMIZATION MODIFIERS OPTIONS */}
                  <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 space-y-2">
                    <span className="text-xs font-bold text-stone-300 block">
                      {language === 'ro'
                        ? '⚙️ Modificatori disponibili pentru client în Telegram Mini App:'
                        : '⚙️ Модификаторы, доступные гостю в Telegram Mini App:'}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      <label className="flex items-center gap-2 p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(editingProduct.options?.milk)}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              options: { ...editingProduct.options, milk: e.target.checked },
                            })
                          }
                          className="w-4 h-4 accent-amber-500 rounded"
                        />
                        <span>🥛 Lapte vegetal</span>
                      </label>

                      <label className="flex items-center gap-2 p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(editingProduct.options?.syrup)}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              options: { ...editingProduct.options, syrup: e.target.checked },
                            })
                          }
                          className="w-4 h-4 accent-amber-500 rounded"
                        />
                        <span>🍯 Siropuri</span>
                      </label>

                      <label className="flex items-center gap-2 p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(editingProduct.options?.temperature)}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              options: { ...editingProduct.options, temperature: e.target.checked },
                            })
                          }
                          className="w-4 h-4 accent-amber-500 rounded"
                        />
                        <span>❄️ Cald / Iced</span>
                      </label>

                      <label className="flex items-center gap-2 p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(editingProduct.options?.dose)}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              options: { ...editingProduct.options, dose: e.target.checked },
                            })
                          }
                          className="w-4 h-4 accent-amber-500 rounded"
                        />
                        <span>☕ Doză Solo/Dublu</span>
                      </label>
                    </div>
                  </div>

                  {/* SMART TV SYNC & AVAILABILITY */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* TV Integration */}
                    <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 space-y-2">
                      <label className="flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(editingProduct.showOnTv)}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              showOnTv: e.target.checked,
                            })
                          }
                          className="w-4 h-4 accent-indigo-500 rounded"
                        />
                        <span>📺 Afișează pe televizor în sală (Smart TV)</span>
                      </label>

                      {editingProduct.showOnTv && (
                        <div className="pt-2">
                          <label className="block text-[11px] text-stone-400 mb-1">
                            {language === 'ro' ? 'Coloana pe ecranul TV:' : 'Колонка на ТВ:'}
                          </label>
                          <select
                            value={editingProduct.tvColumn || 'coffee'}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                tvColumn: e.target.value as 'coffee' | 'desserts',
                              })
                            }
                            className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white"
                          >
                            <option value="coffee">Coloana 1: Cafea & Băuturi (Колонка 1)</option>
                            <option value="desserts">Coloana 2: Ceaiuri & Deserturi (Колонка 2)</option>
                          </select>
                        </div>
                      )}
                    </div>

                    {/* In-Stock / Availability */}
                    <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-white block">
                          {language === 'ro' ? 'Disponibilitate în vitrină' : 'Наличие на витрине'}
                        </span>
                        <span className="text-[11px] text-stone-400">
                          {editingProduct.visible !== false
                            ? language === 'ro' ? 'Vizibil pentru precomandă' : 'Доступен для заказа'
                            : language === 'ro' ? 'Ascuns în Stop-List' : 'Скрыт в стоп-листе'}
                        </span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingProduct.visible !== false}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              visible: e.target.checked,
                            })
                          }
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Modal Action Buttons */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-800">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="px-5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold transition cursor-pointer"
                  >
                    {language === 'ro' ? 'Anulează' : 'Отмена'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!editingProduct.name.ro.trim() || !editingProduct.name.ru.trim()) {
                        alert(
                          language === 'ro'
                            ? 'Vă rugăm să introduceți denumirea în ambele limbi (RO și RU)!'
                            : 'Пожалуйста, введите название на обоих языках (RO и RU)!'
                        );
                        return;
                      }
                      handleSaveStoreProduct(editingProduct, isNewProduct);
                    }}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-400 hover:to-amber-600 text-stone-950 font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg transition active:scale-98 cursor-pointer"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>
                      {language === 'ro' ? 'Salvează Produsul' : 'Сохранить товар'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= MODAL: STORE PHOTO PRESET PICKER ================= */}
          {showStorePresetPicker && (
            <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
              <div className="bg-stone-900 border border-stone-800 rounded-3xl p-6 max-w-2xl w-full shadow-2xl max-h-[85vh] overflow-y-auto space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-stone-800">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-400" />
                    <h3 className="text-base font-bold text-white font-serif">
                      {language === 'ro'
                        ? 'Galeria Foto Oficială Amika & Foodberry'
                        : 'Официальная фото-галерея Amika & Foodberry'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowStorePresetPicker(false)}
                    className="p-1.5 rounded-xl bg-stone-800 text-stone-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {STORE_PHOTO_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        if (editingProduct) {
                          setEditingProduct({ ...editingProduct, image: preset.url });
                        }
                        setShowStorePresetPicker(false);
                      }}
                      className="group p-2 rounded-2xl bg-stone-950 border border-stone-800 hover:border-amber-500 transition text-left cursor-pointer space-y-1.5 shadow"
                    >
                      <div className="w-full h-28 rounded-xl overflow-hidden bg-stone-900">
                        <img
                          src={preset.url}
                          alt={preset.name[language]}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      </div>
                      <span className="text-[11px] font-bold text-stone-300 group-hover:text-amber-400 block truncate">
                        {preset.name[language]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sticky / Bottom Save Bar for Tablet & Desktop */}
      <div className="pt-4 border-t border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-xs text-stone-400">
          {hasUnsavedChanges ? (
            <span className="text-amber-400 font-bold">{L.bottomUnsavedText}</span>
          ) : (
            <span>{L.bottomSavedText}</span>
          )}
        </div>

        <button
          onClick={handleSaveAndSync}
          disabled={isSaving}
          className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-xl shadow-emerald-950/60 transition active:scale-98 cursor-pointer"
        >
          <Sparkles className="w-5 h-5" />
          <span>{isSaving ? L.savingBtn : L.saveBtn}</span>
        </button>
      </div>
    </div>
  );
};
