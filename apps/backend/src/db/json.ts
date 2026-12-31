import { getTableColumns, sql, type SQL } from 'drizzle-orm';
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core';

// D1 accepts at most 32 arguments per SQL function, and each column takes two
const COLUMNS_PER_OBJECT = 16;

const toJsonValue = (column: SQLiteColumn): SQL => {
    switch (column.dataType) {
        case 'boolean':
            return sql`json(case ${column} when 1 then 'true' when 0 then 'false' end)`;
        case 'date':
            // Epoch milliseconds to the same text as Date.toJSON()
            return sql`strftime('%Y-%m-%dT%H:%M:%S', ${column} / 1000, 'unixepoch') || printf('.%03dZ', ${column} % 1000)`;
        default:
            return sql`${column}`;
    }
};

/**
 * SQL expressions that return a table's row as JSON text, split over several
 * objects. Building JSON in SQL keeps large lists within the Workers free plan's
 * CPU limit, because time spent in D1 does not count towards it.
 */
export const jsonObjects = (table: SQLiteTable): SQL<string>[] => {
    const pairs = Object.entries(getTableColumns(table)).map(
        ([key, column]) => sql`${sql.raw(`'${key}'`)}, ${toJsonValue(column)}`
    );
    const objects: SQL<string>[] = [];
    for (let i = 0; i < pairs.length; i += COLUMNS_PER_OBJECT) {
        objects.push(sql<string>`json_object(${sql.join(pairs.slice(i, i + COLUMNS_PER_OBJECT), sql`, `)})`);
    }
    return objects;
};
