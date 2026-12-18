# Evde Ne Lazım? — Arayüz uygulama dosyası

> **Güncel görünüm (2026-12-12, Sena onayı):** Ekranların görünümü "Kapı Notları" olarak değişti. Renk, yazı ve ölçülerin
> geçerli kaynağı artık `constants/theme.ts`. Bu dosyadaki görsel değerler (§2–§6, §9, §12'deki ölçüler) eski tasarıma ait.
> İş kuralları (§7), erişilebilirlik ilkeleri (§8) ve metinler, kodda değiştirilmedikçe geçerli.

> **Claude Code için:** Bu dosya, "Evde Ne Lazım?" mobil uygulamasının onaylanmış arayüz tasarımını React Native (Expo) ile birebir uygulamak için gereken her şeyi içerir. Baştan sona oku, sonra **§11 Uygulama sırası**'ndaki adımları sırayla uygula. Her adımın sonunda `npx tsc --noEmit` çalıştır.
>
> - **Görsel referans:** `evde-ne-lazim-ekranlar.html` (bu dosyanın yanında). Ölçüler bu dosyayla çelişirse **bu dosya geçerlidir**.
> - **Kapsam:** Arayüz, ekran içi davranışlar ve yerel (mock) veri katmanı. Firebase bağlantısı bu işin kapsamı dışında, ama veri modeli ve repository interface'i hazır tanımlı (§10). Firebase sonradan bu interface'in arkasına takılacak.
> - **Mevcut proje varsa** yapısına ve konvansiyonlarına uy. Bu dosyada listelenmeyen bir bağımlılık ekleme.
> - Bütün arayüz metinleri **Türkçe** ve aşağıda birebir verilmiştir. Kendi metnini uydurma.

---

## 1. Teknik kararlar

| Konu | Karar |
| --- | --- |
| Platform | Expo + TypeScript. Öncelik iPhone, Android de çalışmalı. Sadece dikey ekran. |
| Navigasyon | Expo Router, tek `Stack`. **Alt sekme çubuğu (tab bar) yok.** |
| Mimari | New Architecture açık (Expo varsayılanı). Gölgelerde `boxShadow` stil prop'u kullanılır. |
| State | React Context + `useReducer`. Ek bir state kütüphanesi yok. |
| İkonlar | `@expo/vector-icons` içinden **Feather** seti. Expo ile gelir, ek paket gerekmez. |
| Yazı tipleri | `@expo-google-fonts/baloo-2` (başlıklar) ve `@expo-google-fonts/nunito` (geri kalan her şey). |
| Diğer | `expo-clipboard` (Kopyala), React Native `Share` API'si (Paylaş), `react-native-safe-area-context`, `expo-status-bar`. |

Kurulum: yeni projeyse `npx create-expo-app@latest`. Bağımlılıklar her zaman `npx expo install …` ile eklenir, böylece SDK ile uyumlu sürümler gelir:

```bash
npx expo install @expo-google-fonts/baloo-2 @expo-google-fonts/nunito expo-font expo-splash-screen expo-clipboard react-native-safe-area-context expo-status-bar
```

`app.json` içinde şunlar olmalı:

```json
{ "expo": { "name": "Evde Ne Lazım?", "orientation": "portrait", "userInterfaceStyle": "light" } }
```

Uygulama sadece açık temada tasarlandı. `userInterfaceStyle: "light"` olmazsa, sistem koyu moddayken klavye ve sistem öğeleri koyu çıkar ve tasarımla çakışır.

---

## 2. Marka fikri (kısa)

Arayüz bir **buzdolabı kapısı** gibi kurulur:

- Ekranın zemini kapıdır (`door`).
- Her eksik ürün kapıya yapışmış bir **not**tur (beyaz kart, hafif eğik).
- Bir ürünü üstlenen kişinin **mıknatısı** o notun sol üst köşesine yapışır. **Mıknatıs her zaman bir kişidir.**
- Her aile üyesinin kendine ait bir mıknatıs rengi vardır (§3, `magnet`).
- Bütün eylemler (butonlar, +, linkler) tek renktir: `navy`.

Kullanıcılar her yaştan aile üyeleri. Bu yüzden büyük yazı, büyük dokunma alanı ve sakin bir yüzey her kararın önünde gelir.

---

## 3. Tasarım değerleri (tokens) — `src/theme/tokens.ts`

Bu dosyayı **birebir** oluştur. Bileşenlerde renk, ölçü ya da yazı stili için sabit değer (hex, px) yazma, her zaman bu dosyadan al.

```ts
// src/theme/tokens.ts
// Evde Ne Lazım? — Buzdolabı kimliği. Tek tema: açık.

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
```

---

## 4. Klasör yapısı (feature bazlı)

```
app/
  _layout.tsx        # fontlar, SplashScreen, SafeAreaProvider, FamilyProvider, Stack, StatusBar
  index.tsx          # yönlendirme: aile var → /list, yoksa → /welcome
  welcome.tsx
  list.tsx
  family.tsx
src/
  theme/tokens.ts
  components/        # tasarım sisteminin parçaları (§5)
    Magnet.tsx  MagnetStack.tsx  Note.tsx  Button.tsx  Fab.tsx
    TextField.tsx  GroupHeader.tsx  AppMark.tsx
  features/
    onboarding/      # WelcomeForm
    list/            # ItemNote, EmptyState, AddItemSheet, useGroupedItems
    family/          # InviteCard, MemberRow
  data/
    types.ts         # Member, Item, Family
    repository.ts    # ShoppingRepository interface (§10)
    memoryRepository.ts  # mock + demo verisi
    FamilyProvider.tsx   # Context + useReducer, repository'yi sarar
  utils/
    text.ts          # Türkçe büyük/küçük harf, tekrar kontrolü
    tilt.ts          # id → sabit eğim
```

Expo Router `app/` dizinini kullanır. Mevcut proje `src/app` kullanıyorsa ona uy.

---

## 5. Bileşenler

Ortak kurallar:

- Basılabilir her şey `Pressable`. `accessibilityRole="button"` (link görünümlüler dahil) ve basılıyken `opacity: pressedOpacity`.
- Pasif (disabled) durumda `opacity: disabledOpacity` ve `accessibilityState={{ disabled: true }}`.
- Sadece ikondan oluşan her butona `accessibilityLabel` ver.
- Hiçbir dokunma alanı 44pt'nin altına inmez.

### 5.1 `Magnet`
Bir kişiyi gösteren yuvarlak mıknatıs.

| Prop | Tip | Not |
| --- | --- | --- |
| `color` | `{ bg, fg }` | `magnetPalette[i]` ya da `magnetNeutral` |
| `initial` | `string?` | Yoksa harf gösterilmez (başlıktaki aile butonu) |
| `size` | `26 \| 30 \| 32 \| 36 \| 40` | Kullanım yerine göre |

- Görünüm: `width = height = size`, `borderRadius: radius.round`, `backgroundColor: color.bg`.
- Beyaz halka: `size ≤ 30` ise `borderWidth: 2`, `32` ve üstünde `borderWidth: 3` (rengi `colors.paper`).
- Gölge: `size ≤ 30` ise `boxShadow: shadow.magnet`, `32` ve üstünde `shadow.magnetLg`.
- Harf: ortada, `color.fg`. 30–32px'te `type.magnetInitial`, 40px'te `type.magnetInitialLg`.
- **Erişilebilirlik:** ekran okuyucudan gizli olmalı: `accessibilityElementsHidden` + `importantForAccessibility="no-hide-descendants"`. Anlamı her zaman yanındaki isim metni taşır.
- Harf hesabı: `name.trim().charAt(0).toLocaleUpperCase('tr-TR')`. "ilkay" → "İ" olmalı, "I" değil.

### 5.2 `MagnetStack` — liste başlığındaki aile butonu
- İlk 3 üyenin (katılma sırasına göre) **harfsiz** 26px mıknatısları, yan yana ve üst üste binmiş: ilki hariç her birine `marginLeft: -9`.
- Hepsi tek bir `Pressable` içinde: `minWidth: 48`, `height: 48`, `paddingHorizontal: 4`, ortalanmış.
- `accessibilityLabel={\`Aile, ${count} kişi\`}`, basınca `/family` ekranına gider.
- Ailede tek kişi varsa tek mıknatıs görünür (boş liste tasarımı böyle).

### 5.3 `Note`
Kapıdaki not, kart sarmalayıcısı.

| Prop | Not |
| --- | --- |
| `variant: 'active' \| 'done'` | |
| `tilt?: number` | derece; sadece `active` |
| `style`, `children` | |

- `active`: `backgroundColor: paper`, `borderRadius: radius.note`, `boxShadow: shadow.note`, `transform: [{ rotate: \`${tilt}deg\` }]`.
- `done`: `backgroundColor: paperDone`, `borderWidth: 1`, `borderColor: lineDone`, `borderRadius: radius.note`. **Gölge yok, eğim yok.**
- İçeriğin taşabilmesi için `overflow` varsayılan bırakılır (mıknatıs nottan dışarı taşar).

### 5.4 `Button`

| variant | Görünüm |
| --- | --- |
| `primary` | `bg navy`, yazı `onNavy` |
| `secondary` | `bg paper`, `borderWidth 1.5`, `borderColor navy`, yazı `navy` |
| `text` | şeffaf, yazı `navy` (`type.smallStrong`) |
| `textMuted` | şeffaf, yazı `muted`, `textDecorationLine: 'underline'` (`type.small`) |

| size | Ölçü |
| --- | --- |
| `lg` | `height 56`, `borderRadius radius.field`, tam genişlik, `type.buttonLg` |
| `md` | `height 48`, `borderRadius radius.button`, `paddingHorizontal 18` ("Aldım": 16), `type.button` |
| `invite` | `height 52`, `borderRadius radius.field`, ikon 20 + 8 boşluk + yazı, `type.button` |
| `text` | `minHeight 44`, `paddingHorizontal 8–12` |

İsteğe bağlı `icon` prop'u: Feather ikon adı, 20px, yazı rengiyle aynı.

### 5.5 `Fab` — "+" butonu
- 64×64, `borderRadius round`, `bg navy`, `boxShadow shadow.fab`.
- Feather `plus`, 28px, `onNavy`.
- Konum: `position absolute`, `right: 20`, `bottom: insets.bottom + 16`.
- `accessibilityLabel="Ürün ekle"`.

### 5.6 `TextField`
- Etiket: `type.label`, `ink`, alanla arası 8.
- Alan: `height 56`, `borderRadius radius.field`, `bg paper`, `paddingHorizontal 16`, `type.body` ve `ink`, `placeholderTextColor: colors.muted`.
  - Normal: `borderWidth 1.5`, `borderColor fieldBorder`.
  - Odakta: `borderWidth 2`, `borderColor navy`.
- Altındaki açıklama: `type.helper`, `muted`, araya 8.
- İsteğe bağlı `trailing` slot'u: alanın içinde, sağdan 12, dikeyde ortalı (mıknatıs önizlemesi için). Bu durumda `paddingRight: 60`.

### 5.7 `GroupHeader`
- Satır, `alignItems: 'baseline'`, `gap: 8`, `paddingHorizontal: 2`.
- Başlık `type.groupTitle` + `navy`, sayaç `type.count` + `muted`.
- İsteğe bağlı sağ not (`type.note`, `muted`). Bu durumda satır `justifyContent: 'space-between'`.

### 5.8 `AppMark` — hoş geldin ekranındaki marka işareti (96×96)
Sadece View'larla yapılır, görsel dosya gerekmez:

- Kutu: 96×96, `borderRadius radius.icon`, `bg doorDeep`, `boxShadow shadow.appIcon`, `overflow hidden`.
- Not: `position absolute`, `left 20`, `top 24`, 56×60, `bg paper`, `borderRadius 6`, `rotate -6deg`, `boxShadow shadow.note`, `paddingTop 22`, `paddingHorizontal 10`, `gap 7`. İçinde üç çizgi, her biri 5 yüksekliğinde ve `borderRadius 3`:
  - tam genişlik, `navy`
  - %70 genişlik, `noteLine`
  - %85 genişlik, `noteLine`
- Mıknatıs: `position absolute`, `left 32`, `top 10`, `Magnet` size 32, `magnetPalette[0]` (coral). İçinde Feather `check` 14px beyaz.
- Tamamı dekoratif: ekran okuyucudan gizli.

---

## 6. Ekranlar

Bütün ekranların zemini `door`. StatusBar `style="dark"`. Sahte durum çubuğu ya da sahte klavye **çizilmez**; güvenli alanlar `useSafeAreaInsets()` ile bırakılır.

### 6.1 Hoş geldin — `app/welcome.tsx`

Sadece kullanıcının henüz bir ailesi yokken gösterilir. Ekranın iki modu var: `mode: 'create' | 'join'`, başlangıç değeri `'create'`.

Yerleşim, yukarıdan aşağıya. Yatay boşluk 20. Klavye açılınca butonlar görünür kalsın: `KeyboardAvoidingView` (iOS'ta `behavior="padding"`) + `ScrollView` (`contentContainerStyle={{ flexGrow: 1 }}`, `keyboardShouldPersistTaps="handled"`).

1. Üst boşluk: `insets.top + 48`.
2. `AppMark`.
3. 24 boşluk.
4. Başlık **"Evde Ne Lazım?"**: `type.welcomeTitle`, `navy`.
5. 10 boşluk.
6. **"Evin eksiklerini tek listede gör, aynı şeyi iki kişi almasın."**: `type.body`, `muted`.
7. 32 boşluk.
8. `TextField`, etiket **"Adın"**, placeholder **"Örn. Ayşe"**, `maxLength 20`, `autoCapitalize="words"`, `textContentType="givenName"`.
   - `trailing` slot'unda 32px mıknatıs önizlemesi:
     - Ad boşken: boş daire, 32×32, `borderWidth 2`, `borderStyle 'dashed'`, `borderColor fieldBorder`.
     - Ad yazılınca:
       - `create` modunda: `magnetPalette[0]` (coral, ilk üye) ve adın baş harfi.
       - `join` modunda: `magnetNeutral` ve adın baş harfi. Rengi sunucu atayacağı için henüz belli değil.
   - Altında açıklama: **"Ailen seni bu adla ve kendi mıknatıs renginle görecek."**
9. Sadece `join` modunda: 20 boşluk, ardından `TextField`, etiket **"Davet kodu"**, placeholder **"6 karakter"**.
   - Alan: `height 64`, `type.codeInput`, `navy`, `textAlign center`, `maxLength 6`, `autoCapitalize="characters"`, `autoCorrect={false}`.
   - Açıklama: **"Kodu aileyi kuran kişiden iste."**
   - Girdi temizleme (§7.5): büyük harfe çevir, kod alfabesinde olmayan karakterleri at.
10. Esnek boşluk (`flex: 1`).
11. Alt butonlar, aralarında 12, en altta `insets.bottom + 16` boşluk:
    - `create` modunda:
      - `Button primary lg` **"Aile kur"**: ad boşsa pasif. Basınca aile kurulur ve `router.replace('/list')`.
      - `Button secondary lg` **"Davet koduyla katıl"**: `mode = 'join'` yapar ve kod alanına odaklanır.
    - `join` modunda:
      - `Button primary lg` **"Aileye katıl"**: ad boşsa ya da kod 6 karakter değilse pasif. Basınca `joinFamily`, başarılıysa `router.replace('/list')`.
      - `Button text` **"Onun yerine aile kur"** (`navy`, `type.label`): "Aile kur" ile aynı işi yapar ve ad boşsa pasiftir.
    - Kod geçersizse kod alanının altında, açıklamanın yerine: **"Bu kodla bir aile bulunamadı."** (`type.helper`, `ink`).

### 6.2 Liste — `app/list.tsx`

**Başlık.** Satır, `paddingTop: insets.top + 8`, yatay 20, `paddingBottom: 12`, `justifyContent: 'space-between'`:

- Solda **"Evde Ne Lazım?"**: `type.screenTitle`, `navy`, `accessibilityRole="header"`.
- Sağda `MagnetStack`.

**Gövde.** `SectionList`:

- Üç bölüm, bu sırayla: Alınacak (`todo`), Alıyorum (`doing`), Alındı (`done`).
- **Boş bölüm hiç gösterilmez.**
- `contentContainerStyle`: `paddingHorizontal 20`, `paddingTop 6`, `paddingBottom: 120 + insets.bottom`.
- `stickySectionHeadersEnabled={false}`.
- Bölümler arası 24, bölüm başlığı ile ilk not arası 10, notlar arası 10 (Alıyorum'da 12, çünkü mıknatıs yukarı taşar).

Bölüm başlıkları (`GroupHeader`):

- **"Alınacak"** + sayı
- **"Alıyorum"** + sayı
- **"Alındı"** + sayı, sağında **"24 saatte kalkar"**

Üç bölüm de boşsa `SectionList` yerine `EmptyState` gösterilir (§6.3).

`Fab` her zaman görünür. Basınca `AddItemSheet` açılır (§6.4).

**`ItemNote`.** Ürünün durumuna göre üç görünüm. Ürün adı her zaman `item.name`. Uzun adlar alt satıra iner; sabit yükseklik yok, `minHeight` var.

**a) Alınacak** — `Note active`, `tilt = tiltFor(item.id)`:

- Satır: `alignItems center`, `gap 12`, `minHeight 64`, `padding: 8 8 8 16`.
- Ad: `type.item`, `ink`, `flex 1`.
- `Button primary md` **"Ben alırım"** → `claim(item.id)`.
- `accessibilityLabel`: "Süt için ben alırım".

**b) Alıyorum** — `Note active`, `tilt = tiltFor(item.id)`, `position relative`:

- Satır: `alignItems center`, `gap 6`, `minHeight 76`, `padding: 10 8 10 18`.
- Mıknatıs: `position absolute`, `left -6`, `top -10`, size 30, üstlenen üyenin rengi ve harfi.
- Sütun (`flex 1`, `gap 2`):
  - ad: `type.item`, `ink`
  - kişi etiketi: `type.person`, `muted`, metni **"Mehmet alıyor"** ya da kendisiyse **"Sen alıyorsun"**
- `Button textMuted` **"Vazgeç"** → `release(item.id)`.
- `Button primary md` **"Aldım"** (`paddingHorizontal 16`) → `markBought(item.id)`.
- Bu iki butonun kimde görüneceği: §12, karar 1.

**c) Alındı** — `Note done`:

- Satır: `alignItems center`, `gap 8`, `minHeight 60`, `padding: 6 6 6 16`.
- Sarmalanabilir satır (`flex 1`, `flexWrap wrap`, `columnGap 8`, `alignItems baseline`):
  - ad: `type.itemDone`, `inkDone`, `textDecorationLine: 'line-through'`
  - kişi etiketi: `type.helper`, `inkDone`, metni **"Zeynep aldı"** ya da kendisiyse **"Sen aldın"**
- `Button text` **"Geri al"** → `undoBought(item.id)`.

### 6.3 Boş liste — `EmptyState`

Başlık ve `Fab` aynı kalır. Gövde dikeyde ortalanır: `paddingHorizontal 40`, `paddingBottom 140` (+ butonunun üstünde ortalı dursun diye). İçerik `alignItems center`, `gap 28`, metin ortalı.

1. Boş not, dekoratif:
   - 120×132, `bg paper`, `radius 6`, `boxShadow shadow.noteLg`, `rotate -4deg`, `paddingTop 46`, `paddingHorizontal 18`, `gap 12`.
   - İçinde 3 çizgi, her biri 2 yüksekliğinde, renk `line`.
   - Tepesinde `Magnet` size 36: `top -14`, yatayda ortalı (`left 42`), mevcut kullanıcının rengi, harfsiz.
2. Metin bloğu, `gap 8`:
   - **"Kapı boş, eksik yok."**: `type.emptyTitle`, `navy`.
   - **"Bir şey bitince sağ alttaki + ile not bırak."**: `type.body`, `muted`.

### 6.4 Ürün ekle — `AddItemSheet` (Liste ekranının içinde)

- `Modal`: `transparent`, `animationType="slide"`, `onRequestClose` ile kapanır.
- Arka plan: tam ekran `Pressable`, `bg scrim`, `accessibilityLabel="Kapat"`, basınca kapanır.
- `KeyboardAvoidingView` (iOS'ta `behavior="padding"`) ile pencere klavyenin hemen üstüne oturur.
- Pencere:
  - `bg paper`, `borderTopLeftRadius 24`, `borderTopRightRadius 24`, `paddingTop 10`, yatay 20, `paddingBottom 20`, `gap 12`.
  - Klavye kapalıysa alt boşluğa `insets.bottom` eklenir.
  1. Tutamaç: 40×5, `radius 3`, `bg grabber`, ortalı.
  2. **"Ne lazım?"**: `type.sheetTitle`, `navy`. Bu metin input'un etiketidir (`accessibilityLabel` olarak da verilir).
  3. Satır, `gap 10`:
     - `TextInput`, `flex 1`:
       - `height 56`, `radius 12`, odakta kenar (`borderWidth 2`, `navy`), `type.body`
       - placeholder **"Örn. süt, ekmek"**
       - `autoFocus`, `maxLength 40`, `returnKeyType="done"`, `onSubmitEditing` = ekle
     - `Button primary`, `height 56`, `radius 12`, `paddingHorizontal 22`, `type.buttonLg`, metin **"Ekle"**. Metin boşsa pasif.
  4. Aynı ürün zaten listedeyse (§7.4), satırın altında **"Bu zaten listede."** (`type.helper`, `muted`). Ürün eklenmez, pencere açık kalır.
- Başarılı eklemede: alan temizlenir ve pencere kapanır.

### 6.5 Aile — `app/family.tsx`

Başlık: sütun, `alignItems flex-start`, `paddingTop: insets.top + 8`, yatay 20, `paddingBottom 16`, `gap 4`.

- Geri linki: `Pressable`, `height 44`, `marginLeft -6`, içinde Feather `chevron-left` 26px + **"Liste"** (`type.label`), renk `navy`. Basınca `router.back()`. `accessibilityLabel="Listeye dön"`.
- **"Aile"**: `type.screenTitle`, `navy`, `accessibilityRole="header"`.

Gövde: `ScrollView`, yatay 20, `paddingTop 8`, `gap 28`.

**`InviteCard`:**

- Görünüm: `bg paper`, `radius 6`, `boxShadow shadow.noteLg`, `rotate -0.4deg`, `padding: 28 20 20`, `alignItems center`, `gap 12`, metinler ortalı.
- Tepede `Magnet` size 32: `position absolute`, `top -14`, yatayda ortalı, **mevcut kullanıcının** rengi, harfsiz.
- İçerik:
  1. **"Davet kodu"**: `type.person`, `muted`.
  2. Kod (örn. `K7M2QX`): `type.inviteCode`, `navy`, `paddingLeft 6` (harf aralığı sağa kaymasın). `selectable` ve `accessibilityLabel` harf harf okunsun: "K 7 M 2 Q X".
  3. **"Kodu aile üyelerine gönder. Uygulamada “Davet koduyla katıl” deyip girsinler."**: `type.caption`, `muted`.
  4. 4 ek boşluk, ardından iki eşit sütun (`gap 12`, tam genişlik):
     - `Button secondary invite`, ikon `copy`, **"Kopyala"**:
       - `Clipboard.setStringAsync(code)` çağrılır.
       - Yazı 2 saniyeliğine **"Kopyalandı"** olur.
       - `AccessibilityInfo.announceForAccessibility('Kod kopyalandı')`.
     - `Button primary invite`, ikon `share`, **"Paylaş"**: `Share.share({ message: \`Evde Ne Lazım? uygulamasında ailemize katıl. Davet kodu: ${code}\` })`.

**Üyeler:**

- `GroupHeader`: **"Aile üyeleri"** + sayı.
- 10 boşluk.
- Kart: `bg paper`, `radius 6`, `boxShadow shadow.note`, `overflow hidden`. **Eğim yok**: bu bir liste, not değil.
- `MemberRow` (katılma sırasıyla):
  - Satır: `minHeight 68`, `paddingVertical 12`, `paddingHorizontal 16`, `gap 14`, `alignItems center`.
  - Son satır hariç altında 1px `line` ayracı.
  - Öğeler:
    - `Magnet` size 40, üyenin rengi ve harfi
    - ad: `type.member`, `ink`, `flex 1`
    - mevcut kullanıcıysa **"Sen"** etiketi: `paddingVertical 4`, `paddingHorizontal 10`, `radius round`, `bg navySoft`, yazı `type.tag` + `navy`

---

## 7. İş kuralları

### 7.1 Ürün durumları

```
todo  --claim(me)------> doing { claimedBy: me, claimedAt: now }
doing --release--------> todo  { claimedBy: null, claimedAt: null }
doing --markBought-----> done  { boughtAt: now }          // claimedBy korunur
done  --undoBought-----> doing { boughtAt: null }         // aynı kişiye geri döner
```

- Alındı ürünler `boughtAt` üzerinden **24 saat** geçince listede gösterilmez: istemcide `now - boughtAt < 24h` filtresi. Kalıcı silme Firebase aşamasında sunucuda yapılacak.
- Grup içi sıralama:
  - Alınacak: `createdAt`, eskiden yeniye.
  - Alıyorum: `claimedAt`, eskiden yeniye.
  - Alındı: `boughtAt`, yeniden eskiye.

### 7.2 Eğim
`tiltFor(id)`: id'den sabit bir sayı türet (örneğin karakter kodlarının toplamı) ve `tilts[sum % tilts.length]` döndür. Aynı ürün her render'da aynı açıyla görünür. Alındı notları, davet kartı dışındaki kartlar, yazı alanları ve pencereler eğilmez.

### 7.3 Mıknatıs rengi
Üye aileye katıldığı anda **sunucu tarafında** atanır ve üyenin kaydında saklanır (`members.color_index`, 2026-12-18'den beri). İstemci renk seçmez, hesaplamaz. Yeni üye ailede kullanılmayan ilk rengi alır; altısı doluysa `üye sayısı % 6`. Biri ayrılınca kimsenin rengi değişmez.

### 7.4 Ürün adı ve tekrar
- Ad `trim()` edilir, boşsa eklenmez, en fazla 40 karakter.
- Tekrar kontrolü: `name.toLocaleLowerCase('tr-TR')` ile, **sadece Alınacak ve Alıyorum** içinde. Alındı'daki aynı ürün yeniden eklenebilir.
- Düzeltme ve silme (2026-12-18): sadece **Alınacak** ürünlerde; ada dokununca açılır. Biri "Ben alırım" dediyse ürün onun elinde, ne adı değişir ne silinir (sunucu da denetler).

### 7.5 Davet kodu
- Üye çıkarma (2026-12-18): ailedeki herkes başka bir üyeyi Aile ekranından çıkarabilir (kendini değil, satır içi onayla). Çıkarılanın "Alıyorum"daki ürünleri Alınacak'a döner, bildirimleri kesilir ve **davet kodu yenilenir** (eski kodla geri girilemesin).
- Aileden ayrılma (2026-12-18): Aile ekranının altındaki "Aileden ayrıl", onayla. Çıkarmayla aynı kurallar; ailede kimse kalmazsa aile ve listesi silinir.
- Alfabe (karışan karakterler yok): `ABCDEFGHJKMNPQRSTUVWXYZ23456789`. Uzunluk 6.
- Girişte `toUpperCase()` uygulanır (koda özel; Türkçe locale değil), alfabede olmayan karakterler atılır.

### 7.6 Türkçe metin
Büyük/küçük harf dönüşümlerinde her zaman `'tr-TR'` locale'i kullan (kod alanı hariç).

---

## 8. Erişilebilirlik ve büyük yazı

- Bütün metin renkleri §3'teki zeminlerde en az 4.5:1. Yeni renk ekleme.
- `allowFontScaling` açık kalır (varsayılan). Notlarda sabit `height` yok, `minHeight` var. iOS'ta "Daha Büyük Yazı" en büyük boyuttayken hiçbir yazı kesilmemeli.
- Mıknatıslar ekran okuyucudan gizli. Durumu metin taşır ("Mehmet alıyor").
- Liste notunun içindeki butonların erişilebilirlik etiketleri ürünün adını içerir: "Yumurta için aldım", "Yumurta için vazgeç", "Peynir için geri al".
- Ekran başlıklarında `accessibilityRole="header"`.

---

## 9. Uygulama ikonu

`assets/icon.png`, 1024×1024, köşeleri yuvarlatılmamış (iOS maskeyi kendisi uygular). Aşağıdaki SVG'yi 1024 px'e büyüterek PNG'ye çevir (örn. `npx svgexport icon.svg icon.png 1024:1024` ya da herhangi bir vektör aracıyla):

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="112" height="112" viewBox="0 0 112 112">
  <rect width="112" height="112" fill="#CFE0D5"/>
  <g transform="rotate(-6 56 63)">
    <rect x="24" y="28" width="64" height="70" rx="6" fill="#FFFFFF"/>
    <rect x="36" y="54" width="40" height="6" rx="3" fill="#22365E"/>
    <rect x="36" y="68" width="28" height="6" rx="3" fill="#B9C7BF"/>
    <rect x="36" y="82" width="34" height="6" rx="3" fill="#B9C7BF"/>
  </g>
  <circle cx="56" cy="30" r="16.5" fill="#C4462A" stroke="#FFFFFF" stroke-width="3"/>
  <path d="M49.5 30.5l4.5 4.5 8.5-9" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
```

Android adaptive icon için aynı çizimi, arka planı `#CFE0D5` olan `adaptiveIcon.foregroundImage` olarak kullan. Splash ekranının arka planı `#E2EDE6`.

---

## 10. Veri modeli ve repository (Firebase'e hazırlık)

```ts
// src/data/types.ts
export type ItemStatus = 'todo' | 'doing' | 'done';
export interface Member { id: string; name: string; colorIndex: number; joinedAt: number; }
export interface Item {
  id: string; name: string; status: ItemStatus;
  createdBy: string; createdAt: number;
  claimedBy: string | null; claimedAt: number | null;
  boughtAt: number | null;
}
export interface Family { id: string; inviteCode: string; members: Member[]; }
```

```ts
// src/data/repository.ts
export interface ShoppingRepository {
  subscribe(familyId: string, onChange: (state: { family: Family; items: Item[] }) => void): () => void;
  createFamily(name: string): Promise<{ family: Family; me: Member }>;
  joinFamily(code: string, name: string): Promise<{ family: Family; me: Member }>; // kod yoksa hata
  addItem(familyId: string, name: string, by: string): Promise<'added' | 'duplicate'>;
  claim(familyId: string, itemId: string, by: string): Promise<'ok' | 'already-claimed'>;
  release(familyId: string, itemId: string): Promise<void>;
  markBought(familyId: string, itemId: string): Promise<void>;
  undoBought(familyId: string, itemId: string): Promise<void>;
}
```

**`memoryRepository.ts`** (bu aşamada kullanılacak):

- Davet kodu `K7M2QX` olan demo aile. Üyeler:
  - Ayşe (`colorIndex 0`)
  - Mehmet (`1`)
  - Zeynep (`2`)
- Demo ürünler:
  - Alınacak: Süt, Ekmek, Domates
  - Alıyorum: Yumurta (Mehmet), Deterjan (Ayşe)
  - Alındı: Peynir (Zeynep, `boughtAt = şimdi − 2 saat`)
- `__DEV__` iken uygulama **Ayşe olarak, demo aileye girmiş** açılır, böylece dolu liste ve Aile ekranı hemen görülür. Hoş geldin ekranını denemek için `DEV_START_ONBOARDED = false` sabiti.
- `createFamily`: yeni boş aile kurar, kullanıcı ilk üyedir (coral). `joinFamily`: `K7M2QX` girilirse demo aileye yeni üye olarak eklenir.
- Kalıcılık bu aşamada yok. Uygulama yeniden açılınca durum sıfırlanır. Kalıcılık Firebase ile gelecek.

**Firebase aşaması için notlar** (şimdi uygulama, sadece bil):

- `claim` bir **Firestore transaction** olmalı: ürün hâlâ `todo` ise üstlen, değilse `'already-claimed'` döndür. Arayüz bu durumda kısa bir mesaj gösterir: "Mehmet zaten alıyor". Uygulamanın ana vaadi bu kontrole dayanıyor.
- Mıknatıs rengi, üye katılırken aile belgesindeki bir sayaçla transaction içinde atanır.
- Davet kodu benzersiz olmalı. Security Rules: sadece ailenin üyeleri o ailenin verisini okuyup yazabilir.
- 24 saati geçen alındı ürünler zamanlanmış bir fonksiyonla silinir.

---

## 11. Uygulama sırası

Her adımın sonunda `npx tsc --noEmit` hatasız geçmeli. Proje lint kullanıyorsa lint de temiz olmalı.

1. **Proje ve bağımlılıklar.** Paketleri kur (§1), `app.json` ayarlarını yap.
2. **Tokens ve kök layout.**
   - `src/theme/tokens.ts` dosyasını birebir oluştur.
   - `app/_layout.tsx` içinde:
     - `useFonts` ile `Baloo2_700Bold`, `Baloo2_800ExtraBold`, `Nunito_600SemiBold`, `Nunito_700Bold`, `Nunito_800ExtraBold` yüklenir. Fontlar yüklenene kadar `SplashScreen` açık kalır.
     - `SafeAreaProvider`, `FamilyProvider`, `Stack` (`headerShown: false`, `contentStyle: { backgroundColor: colors.door }`), `StatusBar style="dark"`.
3. **Temel bileşenler** (§5): `Magnet`, `MagnetStack`, `Note`, `Button`, `Fab`, `TextField`, `GroupHeader`, `AppMark`.
4. **Veri katmanı** (§10): types, repository interface, memoryRepository + demo verisi, `FamilyProvider`. Provider şunları sunar: `me`, `family`, gruplanmış ürünler, eylemler.
5. **Liste ekranı** (§6.2, §6.3): dolu ve boş hal, bütün durum geçişleri (§7.1).
6. **Ürün ekle penceresi** (§6.4), tekrar kontrolüyle birlikte.
7. **Aile ekranı** (§6.5): Kopyala ve Paylaş.
8. **Hoş geldin ve yönlendirme** (§6.1): `app/index.tsx` aile varsa `/list`, yoksa `/welcome`.
9. **Uygulama ikonu ve splash** (§9).
10. **Kontrol:** §12'deki listeyi iOS simülatöründe tek tek doğrula ve sonucu raporla.

---

## 12. Kabul kriterleri ve açık kararlar

### Kontrol listesi

- [ ] Ekranlar `evde-ne-lazim-ekranlar.html` ile görsel olarak eşleşiyor: renkler, boşluklar, yazı boyutları, not eğimleri, mıknatıs konumu.
- [ ] Bileşenlerde sabit hex ya da yazı tipi adı yok, hepsi `tokens.ts`'ten geliyor.
- [ ] Bütün dokunma alanları en az 44pt. Satır butonları 48, tam genişlik butonlar 56, + butonu 64.
- [ ] Alınacak → Alıyorum → Alındı → Geri al → Vazgeç akışı çalışıyor, sayaçlar güncelleniyor, boş bölüm gizleniyor.
- [ ] Bütün ürünler bitince boş liste görünüyor, ilk ürün eklenince dolu liste geri geliyor.
- [ ] Ürün ekle: klavye açıkken pencere klavyenin hemen üstünde. Boş ad eklenmiyor, tekrar eden ad "Bu zaten listede." gösteriyor.
- [ ] + butonu listenin son notunu kapatmıyor (liste altı boşluğu 120).
- [ ] Aile: "Kopyala" 2 saniye "Kopyalandı" gösteriyor, "Paylaş" sistem paylaşım penceresini açıyor.
- [ ] Hoş geldin: ad boşken butonlar pasif. Kod alanı sadece büyük harf ve alfabedeki karakterleri kabul ediyor. "ilkay" yazınca mıknatısta "İ" görünüyor.
- [ ] iOS "Daha Büyük Yazı" en büyükteyken metinler kesilmiyor.
- [ ] VoiceOver: mıknatıslar okunmuyor, butonlar ürün adıyla birlikte okunuyor.
- [ ] Android'de fontlar doğru kalınlıkta (fontWeight değil fontFamily kullanıldığı için).
- [ ] `npx tsc --noEmit` temiz.

### Açık kararlar

Varsayılanları uygula, değiştirmeyi kolay tut.

1. **"Aldım" ve "Vazgeç" kimde görünür?** Varsayılan: herkes görür (orijinal brif). `src/features/list/config.ts` içine `export const CAN_ACT_ON_OTHERS_CLAIMS = true;` koy. `false` olursa bu iki buton sadece ürünü üstlenen kişide görünür, diğerleri sadece "Mehmet alıyor" yazısını görür.
2. **Davetle katılırken mıknatıs rengi:** Önizlemede nötr gri. Gerçek renk katıldıktan sonra sunucudan gelir.
3. **"Onun yerine aile kur":** "Aile kur" ile aynı işi yapar.
