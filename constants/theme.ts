// Eve Ne Lazım? — Kapı Notları. İki renk takımı: açık ve koyu. Ekranlar useColors() ile seçili takımı alır.
// Mıknatıslar iki takımda da aynı renkte kalır (buzdolabındaki gerçek mıknatıs gibi).

const brand = {
  door: '#DFEBE4',
  navy: '#20365C',
  rust: '#C44B30',
  paper: '#FFFFFF',
  secondary: '#E2E7F0',
};

const light = {
  ...brand,
  doorDeep: '#CFE0D5',    // uygulama ikonu zemini
  paperSoft: '#F4F8F5',  // ikincil ürün kartları
  line: '#E7EAF0',        // liste ayracı
  noteLine: '#B9C7BF',    // uygulama ikonundaki not çizgileri
  fieldBorder: '#7C8B9E', // beyaz yazı alanının kenarı
  onNavy: brand.paper,    // navy zeminin (ana buton, seçili seçenek) üstündeki yazı
  ink: brand.navy,
  muted: '#526378',       // ikincil metin
  danger: '#A93D27',      // hata ve "sil/ayrıl" yazıları; pasın koyusu, kapıda 5:1, kartta 6:1 okunur
  scrim: 'rgba(32, 54, 92, 0.40)',
  statusBar: 'dark' as 'dark' | 'light', // saat ve pil simgeleri
};

// Koyu: kapı koyu yeşil, kartlar ondan biraz açık. "navy" artık açık renk: yazılar ve ana butonlar açık,
// ana butonun yazısı koyu. Karşıtlıklar: yazı kartta 11:1, soluk yazı 6:1, hata 5.4:1.
const dark: typeof light = {
  ...light,
  door: '#1C2723',
  doorDeep: '#2E3D37',
  paper: '#2A3832',
  paperSoft: '#25322D',
  secondary: '#3A4B44',
  line: '#36463F',
  noteLine: '#4E6159',
  fieldBorder: '#82968D',
  navy: '#EEF4F0',
  onNavy: '#1C2723',
  ink: '#EEF4F0',
  muted: '#A9BAB1',
  danger: '#F4927A',
  scrim: 'rgba(0, 0, 0, 0.55)',
  statusBar: 'light',
};

export const palettes = { light, dark } as const;
export type Palette = typeof light;
// Renk takımına bağlı olmayan yerler (mıknatıslar) için açık takım.
export const colors = light;

// Aile mıknatısları — katılma sırasına göre atanır (index 0 = aileyi kuran).
// 6'dan fazla üyede renkler başa dönerek tekrar eder; harf ve isim ayırt eder.
export const magnetPalette = [
  { key: 'coral',   bg: colors.rust, fg: colors.onNavy },
  { key: 'blue',    bg: colors.secondary, fg: colors.navy },
  { key: 'mustard', bg: '#E8A92B', fg: colors.ink },    // 7.2:1 — harf BEYAZ DEĞİL
  { key: 'emerald', bg: '#1F7A62', fg: colors.onNavy }, // 5.2:1
  { key: 'purple',  bg: '#7646BE', fg: colors.onNavy }, // 6.2:1
  { key: 'rose',    bg: '#B83A74', fg: colors.onNavy }, // 5.4:1
] as const;
export type MagnetColorKey = (typeof magnetPalette)[number]['key'];
// Rengi henüz belli olmayan kişi için (davetle katılırken önizleme):
export const magnetNeutral = { bg: colors.secondary, fg: colors.navy } as const;

// Özel fontlarda fontWeight KULLANMA: Android'de çalışmaz.
// Kalınlık her zaman fontFamily adıyla seçilir.
export const fonts = {
  display700: 'Baloo2_700Bold',
  display800: 'Baloo2_800ExtraBold',
  sans600: 'Nunito_600SemiBold',
  sans700: 'Nunito_700Bold',
  sans800: 'Nunito_800ExtraBold',
} as const;

export const type = {
  listTitle:     { fontSize: 44, lineHeight: 44, fontWeight: '800', letterSpacing: -2.6 },
  welcomeTitle:  { fontSize: 38, lineHeight: 42, fontWeight: '800', letterSpacing: -1.8 },
  screenTitle:   { fontSize: 34, lineHeight: 38, fontWeight: '800', letterSpacing: -1.3 },
  emptyTitle:    { fontFamily: fonts.sans800, fontSize: 21, lineHeight: 26 },
  sheetTitle:    { fontFamily: fonts.sans800, fontSize: 24, lineHeight: 30 },
  groupTitle:    { fontFamily: fonts.sans800, fontSize: 14, lineHeight: 20 },
  inviteCode:    { fontFamily: fonts.display800, fontSize: 46, lineHeight: 52, letterSpacing: 6 },
  codeInput:     { fontFamily: fonts.display800, fontSize: 28, letterSpacing: 8 },
  magnetInitial: { fontFamily: fonts.display800, fontSize: 15, lineHeight: 18 }, // 30–32px mıknatıs
  magnetInitialLg: { fontFamily: fonts.display800, fontSize: 18, lineHeight: 22 }, // 40px mıknatıs
  // Metin — Nunito
  brand:       { fontFamily: fonts.sans800, fontSize: 13, lineHeight: 18 },
  item:        { fontFamily: fonts.sans800, fontSize: 15, lineHeight: 20 },
  itemDone:    { fontFamily: fonts.sans700, fontSize: 15, lineHeight: 20 },
  member:      { fontFamily: fonts.sans700, fontSize: 18, lineHeight: 24 }, // üye adı
  body:        { fontFamily: fonts.sans600, fontSize: 18, lineHeight: 26 }, // açıklama, alan içi
  buttonLg:    { fontFamily: fonts.sans800, fontSize: 16, lineHeight: 22 },
  button:      { fontFamily: fonts.sans800, fontSize: 14, lineHeight: 20 },
  label:       { fontFamily: fonts.sans800, fontSize: 15, lineHeight: 20 },
  count:       { fontFamily: fonts.sans800, fontSize: 12, lineHeight: 16 },
  person:      { fontFamily: fonts.sans700, fontSize: 12, lineHeight: 17 },
  caption:     { fontFamily: fonts.sans600, fontSize: 16, lineHeight: 22 }, // davet kartı açıklaması
  small:       { fontFamily: fonts.sans700, fontSize: 13, lineHeight: 18 },
  smallStrong: { fontFamily: fonts.sans800, fontSize: 14, lineHeight: 20 },
  helper:      { fontFamily: fonts.sans600, fontSize: 15, lineHeight: 20 }, // alan altı açıklama, "Zeynep aldı"
  note:        { fontFamily: fonts.sans700, fontSize: 12, lineHeight: 17 },
  tag:         { fontFamily: fonts.sans800, fontSize: 14, lineHeight: 18 }, // "Sen" etiketi
} as const;

export const space = { 1: 4, 2: 8, 3: 10, 4: 16, 5: 20, 6: 24, 7: 28, 8: 32 } as const;
export const layout = {
  screenX: 20,          // ekran yan boşluğu
  headerTopExtra: 8,    // başlık: insets.top + 8
  welcomeTopExtra: 28,
  bottomExtra: 12,
  groupGap: 14,
  noteGap: 7,
  headerToNotes: 7,
} as const;

export const radius = { note: 17, button: 12, field: 15, icon: 20, sheet: 24, round: 9999 } as const;

export const touch = { lg: 50, md: 44, invite: 48, text: 44, headerButton: 44 } as const;

// RN 0.76+ / New Architecture: boxShadow web sözdizimini kabul eder.
export const shadow = {
  note: '0 1px 0 rgba(30, 42, 38, 0.06), 0 4px 10px rgba(30, 42, 38, 0.10)',
  noteLg: '0 1px 0 rgba(30, 42, 38, 0.06), 0 6px 16px rgba(30, 42, 38, 0.12)', // davet kartı, boş durum notu
  magnet: '0 2px 4px rgba(30, 42, 38, 0.30)',
  magnetLg: '0 3px 6px rgba(30, 42, 38, 0.30)',
  appIcon: '0 6px 16px rgba(30, 42, 38, 0.14)',
} as const;

export const pressedOpacity = 0.85;
export const disabledOpacity = 0.4;
