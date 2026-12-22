export type Row = Record<string, string | number>;
export type Value = string | number;
export interface Database {
  schema: "main" | "clicker";
  query: (sql: string, ...args: Value[]) => Promise<Row[]>;
  close: () => void | Promise<void>;
}
