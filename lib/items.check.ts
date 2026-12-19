/// <reference types="node" /> // TypeScript 6 Node tiplerini kendiliğinden eklemiyor
// Ürün kurallarının kontrolü: buton geçişleri, kişi etiketleri ve 24 saat filtresi.
// Çalıştırma: npm test (Node 24 TypeScript'i doğrudan çalıştırır)
import assert from 'node:assert/strict';

import { byLabel, initialOf, isDuplicate, isVisible, transitionFor } from './items.ts';
import type { Item, Member } from './items.ts';

const me = 'user-ayse';
const members: Member[] = [
  { user_id: me, family_id: 'f1', name: 'Ayşe' },
  { user_id: 'user-mehmet', family_id: 'f1', name: 'Mehmet' },
];
const now = new Date('2026-12-08T10:00:00Z');
const base: Item = {
  id: 'i1',
  family_id: 'f1',
  name: 'Süt',
  status: 'todo',
  by_user: null,
  done_at: null,
  created_at: now.toISOString(),
};

// Her buton sadece doğru durumdaki üründe çalışır (sunucuda `.eq('status', from)` ile).
// "Aldım" sadece Alıyorum'dan geçer: Alınacak'tan doğrudan Alındı'ya atlanmaz.
assert.equal(transitionFor('claim', me, now).from, 'todo');
assert.equal(transitionFor('cancel', me, now).from, 'doing');
assert.equal(transitionFor('bought', me, now).from, 'doing', 'todo → done atlanmamalı');
assert.equal(transitionFor('undo', me, now).from, 'done');

assert.deepEqual(transitionFor('claim', me, now).patch, { status: 'doing', by_user: me }, 'Ben alırım: alan kişi ben');
assert.deepEqual(transitionFor('cancel', me, now).patch, { status: 'todo', by_user: null }, 'Vazgeç: kişi silinir');
assert.deepEqual(transitionFor('bought', me, now).patch, { status: 'done', done_at: now.toISOString() });
assert.deepEqual(transitionFor('undo', me, now).patch, { status: 'doing', done_at: null }, 'Geri al: süre sıfırlanır');

// Kişi etiketleri: kendim için "Sen alıyorsun", başkası için adıyla; ayrılan üye için ad yok ("Biri").
assert.equal(byLabel({ ...base, status: 'doing', by_user: me }, me, members)?.key, 'youBuying');
assert.deepEqual(byLabel({ ...base, status: 'doing', by_user: 'user-mehmet' }, me, members), { key: 'buying', name: 'Mehmet' });
assert.deepEqual(byLabel({ ...base, status: 'done', by_user: 'user-mehmet' }, me, members), { key: 'boughtBy', name: 'Mehmet' });
assert.deepEqual(byLabel({ ...base, status: 'done', by_user: null }, me, members), { key: 'boughtBy', name: null }, 'üye ayrıldıysa');
assert.equal(byLabel(base, me, members), null, 'Alınacak üründe kişi yazmaz');

// 24 saat kuralı: Alındı ürün 24 saat görünür, sonra listeden kalkar.
const done = { ...base, status: 'done' as const, by_user: me, done_at: now.toISOString() };
const hour = 60 * 60 * 1000;
assert.ok(isVisible(done, now.getTime() + 23 * hour), '24 saat dolmadan görünmeli');
assert.ok(!isVisible(done, now.getTime() + 24 * hour), '24 saat sonra listeden kalkmalı');
assert.ok(isVisible(base, now.getTime() + 48 * hour), 'Alınacak ürün süreden etkilenmemeli');

// Tekrar kontrolü: sadece Alınacak ve Alıyorum'a bakar, Türkçe büyük/küçük harfi tanır.
const list: Item[] = [
  { ...base, name: 'Süt' },
  { ...base, id: 'i2', name: 'ışık', status: 'doing', by_user: me },
  { ...base, id: 'i3', name: 'Peynir', status: 'done', by_user: me, done_at: now.toISOString() },
];
assert.ok(isDuplicate(' SÜT ', list), 'büyük harf ve boşluk farkı aynı ürün');
assert.ok(isDuplicate('IŞIK', list), 'Türkçe: I küçülünce ı olur');
assert.ok(!isDuplicate('Peynir', list), 'Alındı ürün yeniden eklenebilmeli');
assert.ok(!isDuplicate('Ekmek', list));

// Mıknatıs harfi Türkçe büyür.
assert.equal(initialOf(' ilkay'), 'İ');
assert.equal(initialOf('ışıl'), 'I');

console.log('ürün kuralları: tüm kontroller geçti');
