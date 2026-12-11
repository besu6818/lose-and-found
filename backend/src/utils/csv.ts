export interface CsvColumn<T> {
    header: string;
    value: (row: T) => string | number | boolean | Date | null | undefined;
}

function cell(value: unknown): string {
    if (value === null || value === undefined) return '';
    const raw = value instanceof Date ? value.toISOString() : String(value);
    if (/[",\n\r]/.test(raw)) return `"${raw.replace(/"/g, '""')}"`;
    return raw;
}

/** Builds a CSV document, including a UTF-8 BOM so Excel renders non-ASCII names. */
export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
    const header = columns.map((column) => cell(column.header)).join(',');
    const lines = rows.map((row) =>
        columns.map((column) => cell(column.value(row))).join(',')
    );
    return `\uFEFF${[header, ...lines].join('\r\n')}`;
}
