// Ürün kuralları. Saf fonksiyonlar: ekran ya da sunucu bilmez, bu yüzden `npm test` ile denenebilir.

export type ItemStatus = 'todo' | 'doing' | 'done';

export type Item = {
  id: string;
  family_id: string;
  name: string;
  status: ItemStatus;
  by_user: string | null; // alan ya da almakta olan kişi
  done_at: string | null; // "Aldım" anı
  created_at: string;
};

export type Member = {
  user_id: string;
  family_id: string;
  name: string;
  color_index?: number; // mıknatıs rengi, sunucu katılırken verir (oturumdaki üyede ve eski önbellekte yok)
};

export type ItemAction = 'claim' | 'cancel' | 'bought' | 'undo';

// Her buton bir durum geçişi. Sunucuda da "ürün hâlâ `from` durumundaysa" koşuluyla güncellenir;
// böylece iki kişi aynı anda "Ben alırım" derse sadece ilki geçer.
export function transitionFor(
  action: ItemAction,
  me: string,
  now: Date
): { from: ItemStatus; patch: Partial<Item> } {
  switch (action) {
    case 'claim': // Ben alırım
      return { from: 'todo', patch: { status: 'doing', by_user: me } };
    case 'cancel': // Vazgeç
      return { from: 'doing', patch: { status: 'todo', by_user: null } };
    case 'bought': // Aldım
      return { from: 'doing', patch: { status: 'done', done_at: now.toISOString() } };
    case 'undo': // Geri al
      return { from: 'done', patch: { status: 'doing', done_at: null } };
  }
}

export const DONE_VISIBILITY_MS = 24 * 60 * 60 * 1000;

// Önbellekteki "Alındı" ürünlerin süresi dolmuşsa ekranda gösterme.
export function isVisible(item: Item, now: number): boolean {
  return item.status !== 'done' || (item.done_at !== null && now - Date.parse(item.done_at) < DONE_VISIBILITY_MS);
}

// Metnin kendisi dil dosyasında (locales/): burada sadece hangi metin ve hangi ad seçilir.
// name null: alan kişi aileden ayrılmış, ekranda "Biri" yazar.
export type ByLabel = { key: 'youBuying' | 'buying' | 'youBought' | 'boughtBy'; name: string | null };
export function byLabel(item: Item, me: string, members: Member[]): ByLabel | null {
  const isMe = item.by_user === me;
  const name = members.find((m) => m.user_id === item.by_user)?.name ?? null;
  if (item.status === 'doing') return { key: isMe ? 'youBuying' : 'buying', name };
  if (item.status === 'done') return { key: isMe ? 'youBought' : 'boughtBy', name };
  return null;
}

// Aynı ürün Alınacak ya da Alıyorum'da varsa tekrar eklenmez; Alındı'daki yeniden eklenebilir.
// Türkçe küçük harf: "IŞIK" ile "ışık" aynı ürün sayılır.
export function isDuplicate(name: string, items: Item[]): boolean {
  const key = name.trim().toLocaleLowerCase('tr-TR');
  return items.some((item) => item.status !== 'done' && item.name.trim().toLocaleLowerCase('tr-TR') === key);
}

// Mıknatıstaki harf. Türkçe büyük harf: "ilkay" → "İ" (İngilizce kuralıyla "I" olurdu).
export function initialOf(name: string): string {
  return name.trim().charAt(0).toLocaleUpperCase('tr-TR');
}
