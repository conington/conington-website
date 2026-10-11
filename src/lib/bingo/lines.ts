/** Safe for the browser. Clues do not live here. */

export const FREE_INDEX = 12;

export const CARD_CELLS = 25;

export type LineId =
  | "row-1"
  | "row-2"
  | "row-3"
  | "row-4"
  | "row-5"
  | "col-b"
  | "col-i"
  | "col-n"
  | "col-g"
  | "col-o"
  | "diag-down"
  | "diag-up";

export type BingoLine = {
  id: LineId;
  label: string;
  cells: readonly [number, number, number, number, number];
};

export const LINES: readonly BingoLine[] = [
  { id: "row-1", label: "Row 1", cells: [0, 1, 2, 3, 4] },
  { id: "row-2", label: "Row 2", cells: [5, 6, 7, 8, 9] },
  { id: "row-3", label: "Row 3", cells: [10, 11, 12, 13, 14] },
  { id: "row-4", label: "Row 4", cells: [15, 16, 17, 18, 19] },
  { id: "row-5", label: "Row 5", cells: [20, 21, 22, 23, 24] },
  { id: "col-b", label: "Column B", cells: [0, 5, 10, 15, 20] },
  { id: "col-i", label: "Column I", cells: [1, 6, 11, 16, 21] },
  { id: "col-n", label: "Column N", cells: [2, 7, 12, 17, 22] },
  { id: "col-g", label: "Column G", cells: [3, 8, 13, 18, 23] },
  { id: "col-o", label: "Column O", cells: [4, 9, 14, 19, 24] },
  { id: "diag-down", label: "Diagonal down", cells: [0, 6, 12, 18, 24] },
  { id: "diag-up", label: "Diagonal up", cells: [4, 8, 12, 16, 20] },
];

export function lineById(id: LineId): BingoLine | undefined {
  return LINES.find((line) => line.id === id);
}

export type MarkableCell = {
  free: boolean;
  marked: boolean;
};

export function readyLines<T extends MarkableCell>(cells: readonly T[]): BingoLine[] {
  return LINES.filter((line) => line.cells.every((index) => cellCounts(cells[index])));
}

export function hasReadyLine(cells: readonly MarkableCell[]): boolean {
  return readyLines(cells).length > 0;
}

function cellCounts(cell: MarkableCell | undefined): boolean {
  return cell != null && (cell.free || cell.marked);
}
