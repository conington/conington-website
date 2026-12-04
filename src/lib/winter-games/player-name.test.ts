import assert from "node:assert/strict";

import { WINTER_NAME_KEY, WINTER_TREE_KEY, readWinterName, readWinterTree, resetWinterStorageMigrationForTests, writeWinterName, writeWinterTree } from "./player-name";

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
resetWinterStorageMigrationForTests();
writeWinterName("Alpha");
writeWinterTree("pine");
assert.equal(readWinterName(), "Alpha");
assert.equal(readWinterTree(), "pine");
assert.equal(local.getItem(WINTER_NAME_KEY), null, "the name must not live in shared localStorage");
assert.equal(local.getItem(WINTER_TREE_KEY), null, "the sleigh must not live in shared localStorage");

install(tabB, local);
resetWinterStorageMigrationForTests();
assert.equal(readWinterName(), "", "a second tab starts with no waiting-room name");
assert.equal(readWinterTree(), null, "a second tab starts with no sleigh");
writeWinterName("Bravo");
writeWinterTree("ice");
assert.equal(readWinterName(), "Bravo");
assert.equal(readWinterTree(), "ice");

install(tabA, local);
resetWinterStorageMigrationForTests();
assert.equal(readWinterName(), "Alpha", "the first tab keeps Alpha after Bravo is saved in another tab");
assert.equal(readWinterTree(), "pine", "the first tab keeps its own sleigh");

// Reload of tab A: same sessionStorage, still Alpha.
install(tabA, local);
resetWinterStorageMigrationForTests();
assert.equal(readWinterName(), "Alpha");
assert.equal(readWinterTree(), "pine");

// Migration: leftover localStorage name and sleigh move once; a new tab does not inherit them.
const leftover = new MemStorage();
leftover.setItem(WINTER_NAME_KEY, "Old Name");
leftover.setItem(WINTER_TREE_KEY, "holly");
const first = new MemStorage();
const second = new MemStorage();
install(first, leftover);
resetWinterStorageMigrationForTests();
assert.equal(readWinterName(), "Old Name");
assert.equal(readWinterTree(), "holly");
assert.equal(leftover.getItem(WINTER_NAME_KEY), null, "the shared name key is cleared");
assert.equal(leftover.getItem(WINTER_TREE_KEY), null, "the shared sleigh key is cleared");
install(second, leftover);
resetWinterStorageMigrationForTests();
assert.equal(readWinterName(), "", "a new tab does not inherit the migrated name");
assert.equal(readWinterTree(), null, "a new tab does not inherit the migrated sleigh");

console.log("ok - waiting-room name and sleigh are per tab, leftover localStorage is moved once");
