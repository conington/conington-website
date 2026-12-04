import assert from "node:assert/strict";

import { readPlayerId, resetPlayerIdMigrationForTests, writePlayerId } from "./client";

const PLAYER_KEY = "winter-board-player:v1";

class MemStorage {
  private readonly map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  getItem(key: string) {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value));
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  clear() {
    this.map.clear();
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null;
  }
}

function install(session: MemStorage, local: MemStorage) {
  const g = globalThis as unknown as { sessionStorage: MemStorage; localStorage: MemStorage; window: { addEventListener: () => void; dispatchEvent: () => boolean } };
  g.sessionStorage = session;
  g.localStorage = local;
  g.window = {
    addEventListener() {},
    dispatchEvent() {
      return true;
    },
  };
}

const local = new MemStorage();
const tabA = new MemStorage();
const tabB = new MemStorage();

install(tabA, local);
resetPlayerIdMigrationForTests();
writePlayerId("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
assert.equal(readPlayerId(), "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
assert.equal(local.getItem(PLAYER_KEY), null, "the id must not live in shared localStorage");

install(tabB, local);
resetPlayerIdMigrationForTests();
assert.equal(readPlayerId(), null, "a second tab in the same browser starts with no player");
writePlayerId("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
assert.equal(readPlayerId(), "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");

install(tabA, local);
resetPlayerIdMigrationForTests();
assert.equal(readPlayerId(), "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "the first tab keeps its own player after the second tab joins");

// Reload of tab A: same sessionStorage, still the same player.
install(tabA, local);
resetPlayerIdMigrationForTests();
assert.equal(readPlayerId(), "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");

// Migration: a leftover localStorage id moves into this tab once, then a new tab cannot inherit it.
const leftover = new MemStorage();
leftover.setItem(PLAYER_KEY, "old-shared-id");
const first = new MemStorage();
const second = new MemStorage();
install(first, leftover);
resetPlayerIdMigrationForTests();
assert.equal(readPlayerId(), "old-shared-id");
assert.equal(leftover.getItem(PLAYER_KEY), null, "the shared key is cleared so a new tab cannot steal this player");
install(second, leftover);
resetPlayerIdMigrationForTests();
assert.equal(readPlayerId(), null, "a new tab does not inherit the migrated id");

console.log("ok - player id is per tab, same-tab reload keeps it, leftover localStorage is moved once");
