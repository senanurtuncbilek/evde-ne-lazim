// Evde Ne Lazım? — Buzdolabı kimliği. Tek tema: açık.
// Kaynak: evde-ne-lazim-tasarim.md §3 (birebir). Renk, yazı ya da ölçü sadece buradan değişir.

export const colors = {
  door: '#E2EDE6',        // ekran zemini (buzdolabı kapısı)
  doorDeep: '#CFE0D5',    // uygulama ikonu zemini
  paper: '#FFFFFF',       // not, alt pencere, yazı alanı; mıknatıs halkası
  paperDone: '#F3F6F4',   // alındı notu zemini
  lineDone: '#D3DED7',    // alındı notu kenarı (1px)
  line: '#E3EAE5',        // liste ayracı, boş notun çizgileri
  noteLine: '#B9C7BF',    // uygulama ikonundaki not çizgileri
  grabber: '#C9D5CD',     // alt pencere tutamacı
  fieldBorder: '#84948B', // yazı alanı kenarı (paper üstünde 3.2:1)
  navy: '#22365E',        // TÜM eylemler, başlıklar, linkler, odak kenarı
  onNavy: '#FFFFFF',      // navy üstündeki yazı ve ikon (12:1)
  navySoft: '#E3E9F3',    // "Sen" etiketi zemini
  ink: '#1E2A26',         // ana metin (door 12.4:1, paper 14:1)
  muted: '#56615B',       // ikincil metin (door 5.4:1, paper 6.5:1)
  inkDone: '#646D68',     // alındı ürün metni (paperDone üstünde 4.9:1)
  scrim: 'rgba(30, 42, 38, 0.45)', // alt pencere arkası karartma
} as const;

// Aile mıknatısları — katılma sırasına göre atanır (index 0 = aileyi kuran).
// 6'dan fazla üyede renkler başa dönerek tekrar eder; harf ve isim ayırt eder.
export const magnetPalette = [
  { key: 'coral',   bg: '#C4462A', fg: colors.onNavy }, // 4.9:1
  { key: 'blue',    bg: '#2F6FD0', fg: colors.onNavy }, // 4.9:1
  { key: 'mustard', bg: '#E8A92B', fg: colors.ink },    // 7.2:1 — harf BEYAZ DEĞİL
  { key: 'emerald', bg: '#1F7A62', fg: colors.onNavy }, // 5.2:1
  { key: 'purple',  bg: '#7646BE', fg: colors.onNavy }, // 6.2:1
  { key: 'rose',    bg: '#B83A74', fg: colors.onNavy }, // 5.4:1
] as const;
export type MagnetColorKey = (typeof magnetPalette)[number]['key'];
// Rengi henüz belli olmayan kişi için (davetle katılırken önizleme):
export const magnetNeutral = { bg: colors.fieldBorder, fg: colors.ink } as const;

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
  // Başlıklar — Baloo 2
  welcomeTitle:  { fontFamily: fonts.display800, fontSize: 40, lineHeight: 44 },
  screenTitle:   { fontFamily: fonts.display800, fontSize: 30, lineHeight: 36 },
  emptyTitle:    { fontFamily: fonts.display800, fontSize: 24, lineHeight: 30 },
  sheetTitle:    { fontFamily: fonts.display800, fontSize: 22, lineHeight: 28 },
  groupTitle:    { fontFamily: fonts.display700, fontSize: 19, lineHeight: 24 },
  inviteCode:    { fontFamily: fonts.display800, fontSize: 46, lineHeight: 52, letterSpacing: 6 },
  codeInput:     { fontFamily: fonts.display800, fontSize: 28, letterSpacing: 8 },
  magnetInitial: { fontFamily: fonts.display800, fontSize: 15, lineHeight: 18 }, // 30–32px mıknatıs
  magnetInitialLg: { fontFamily: fonts.display800, fontSize: 18, lineHeight: 22 }, // 40px mıknatıs
  // Metin — Nunito
  item:        { fontFamily: fonts.sans700, fontSize: 20, lineHeight: 26 }, // ürün adı
  itemDone:    { fontFamily: fonts.sans700, fontSize: 19, lineHeight: 24 }, // alındı ürün adı
  member:      { fontFamily: fonts.sans700, fontSize: 18, lineHeight: 24 }, // üye adı
  body:        { fontFamily: fonts.sans600, fontSize: 18, lineHeight: 26 }, // açıklama, alan içi
  buttonLg:    { fontFamily: fonts.sans800, fontSize: 18, lineHeight: 24 },
  button:      { fontFamily: fonts.sans800, fontSize: 17, lineHeight: 22 },
  label:       { fontFamily: fonts.sans800, fontSize: 17, lineHeight: 22 }, // form etiketi, "Liste" geri linki
  count:       { fontFamily: fonts.sans700, fontSize: 17, lineHeight: 22 }, // grup sayacı
  person:      { fontFamily: fonts.sans700, fontSize: 16, lineHeight: 22 }, // "Mehmet alıyor"
  caption:     { fontFamily: fonts.sans600, fontSize: 16, lineHeight: 22 }, // davet kartı açıklaması
  small:       { fontFamily: fonts.sans700, fontSize: 15, lineHeight: 20 }, // "Vazgeç"
  smallStrong: { fontFamily: fonts.sans800, fontSize: 15, lineHeight: 20 }, // "Geri al"
  helper:      { fontFamily: fonts.sans600, fontSize: 15, lineHeight: 20 }, // alan altı açıklama, "Zeynep aldı"
  note:        { fontFamily: fonts.sans600, fontSize: 14, lineHeight: 20 }, // "24 saatte kalkar"
  tag:         { fontFamily: fonts.sans800, fontSize: 14, lineHeight: 18 }, // "Sen" etiketi
} as const;

export const space = { 1: 4, 2: 8, 3: 10, 4: 16, 5: 20, 6: 24, 7: 28, 8: 32 } as const;
export const layout = {
  screenX: 20,          // ekran yan boşluğu
  headerTopExtra: 8,    // başlık: insets.top + 8
  welcomeTopExtra: 48,  // hoş geldin: insets.top + 48
  bottomExtra: 16,      // alt butonlar ve +: insets.bottom + 16
  listEnd: 120,         // liste altı: + butonu son notu kapatmasın
  groupGap: 24,         // gruplar arası
  noteGap: 10,          // notlar arası
  noteGapMagnet: 12,    // mıknatıslı notlar arası
  headerToNotes: 10,    // grup başlığı → ilk not
} as const;

export const radius = { note: 6, button: 10, field: 12, icon: 22, sheet: 24, round: 9999 } as const;

export const touch = { lg: 56, md: 48, invite: 52, text: 44, fab: 64, headerButton: 48 } as const;

// RN 0.76+ / New Architecture: boxShadow web sözdizimini kabul eder.
export const shadow = {
  note: '0 1px 0 rgba(30, 42, 38, 0.06), 0 4px 10px rgba(30, 42, 38, 0.10)',
  noteLg: '0 1px 0 rgba(30, 42, 38, 0.06), 0 6px 16px rgba(30, 42, 38, 0.12)', // davet kartı, boş durum notu
  magnet: '0 2px 4px rgba(30, 42, 38, 0.30)',
  magnetLg: '0 3px 6px rgba(30, 42, 38, 0.30)',
  fab: '0 6px 16px rgba(34, 54, 94, 0.32)',
  appIcon: '0 6px 16px rgba(30, 42, 38, 0.14)',
} as const;

// Not eğimi (derece). Ürünün id'sine göre SABİT seçilir; liste değişince notlar zıplamaz.
export const tilts = [-0.6, 0.5, -0.3, 0.4, -0.5, 0.3] as const;
export const pressedOpacity = 0.85;
export const disabledOpacity = 0.4;
