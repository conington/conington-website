"use client";

import styles from "./character-sheet.module.css";
import { IconButton } from "./fields";
import { makeId, weaponTotalBtH, type Weapon } from "./types";

const NUMERIC_FIELDS = ["bth", "mod", "misc", "magic"] as const;

export function WeaponsTable({
  weapons,
  onChange,
}: {
  weapons: Weapon[];
  onChange: (updater: (prev: Weapon[]) => Weapon[]) => void;
}) {
  function update<K extends keyof Weapon>(id: string, key: K, value: Weapon[K]) {
    onChange((prev) => prev.map((w) => (w.id === id ? { ...w, [key]: value } : w)));
  }

  function remove(id: string) {
    onChange((prev) => prev.filter((w) => w.id !== id));
  }

  function add() {
    onChange((prev) => [
      ...prev,
      { id: makeId(), name: "", bth: 0, mod: 0, misc: 0, magic: 0, damage: "", type: "" },
    ]);
  }

  return (
    <div className="space-y-3">
      <div className={`overflow-x-auto ${weapons.length === 0 ? "print:hidden" : ""}`}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Weapon</th>
              <th>BtH</th>
              <th>Mod</th>
              <th>Misc</th>
              <th>Magic</th>
              <th>Total BtH</th>
              <th>Damage</th>
              <th>Type</th>
              <th className="print:hidden" />
            </tr>
          </thead>
          <tbody>
            {weapons.map((w) => (
              <tr key={w.id}>
                <td>
                  <input
                    type="text"
                    value={w.name}
                    placeholder="Longsword"
                    onChange={(e) => update(w.id, "name", e.target.value)}
                  />
                </td>
                {NUMERIC_FIELDS.map((f) => (
                  <td key={f}>
                    <input
                      type="number"
                      value={w[f]}
                      onChange={(e) => update(w.id, f, Number(e.target.value) || 0)}
                    />
                  </td>
                ))}
                <td className="text-center font-semibold text-[var(--cs-accent-dark)]">
                  {weaponTotalBtH(w) >= 0 ? "+" : ""}
                  {weaponTotalBtH(w)}
                </td>
                <td>
                  <input
                    type="text"
                    value={w.damage}
                    placeholder="1d8+1"
                    onChange={(e) => update(w.id, "damage", e.target.value)}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={w.type}
                    placeholder="Slashing"
                    onChange={(e) => update(w.id, "type", e.target.value)}
                  />
                </td>
                <td className="print:hidden">
                  <IconButton label="Remove" variant="danger" onClick={() => remove(w.id)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {weapons.length === 0 && (
        <p className="text-sm text-[var(--cs-muted)] italic print:hidden">No weapons added yet.</p>
      )}
      <IconButton label="+ Add weapon" variant="ghost" onClick={add} />
    </div>
  );
}
