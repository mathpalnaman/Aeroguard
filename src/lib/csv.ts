/** A leading quote stops spreadsheets from running a note such as "=HYPERLINK(...)" as a formula. */
const cell = (value: string | number) => {
  const text = typeof value === "string" && /^[\s]*[=+\-@]/.test(value) ? `'${value}` : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** The byte-order mark makes Excel read names in any script correctly. */
export const toCsv = (rows: (string | number)[][]) =>
  "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
