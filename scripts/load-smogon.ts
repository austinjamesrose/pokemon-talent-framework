import Database from "better-sqlite3";
import * as path from "path";
import { fetchYear2025OUData, getSmogonCacheStats, SmogonUsageRecord } from "./smogon-client";

// =============================================================================
// Load Smogon competitive usage data into SQLite
// =============================================================================

async function main() {
  console.log("Pokemon Workforce Analytics - Smogon Data Loader");
  console.log("=================================================\n");

  // Check cache status
  const cacheStats = getSmogonCacheStats();
  console.log("Smogon cache status:", {
    files: cacheStats.files,
    formats: Array.from(cacheStats.formats),
    months: Array.from(cacheStats.months).length,
  });

  // Initialize SQLite database
  const dbPath = path.join(__dirname, "..", "data", "pokemon.db");
  const db = new Database(dbPath);

  // Create Smogon tables
  db.exec(`
    -- Drop existing Smogon tables if they exist
    DROP TABLE IF EXISTS smogon_usage;

    -- Smogon competitive usage data
    CREATE TABLE smogon_usage (
      pokemon_name TEXT NOT NULL,       -- Normalized name (may include form suffix)
      base_name TEXT NOT NULL,          -- Base form name for joining with pokemon table
      smogon_name TEXT NOT NULL,        -- Original Smogon display name
      format TEXT NOT NULL,             -- 'gen9ou', 'gen8ou', etc.
      month TEXT NOT NULL,              -- '2025-12', '2025-11', etc.
      usage_percent REAL NOT NULL,      -- 0.0 to 100.0
      raw_count INTEGER NOT NULL,       -- Absolute battle count
      rank INTEGER NOT NULL,            -- 1 = most used in that format/month
      PRIMARY KEY (pokemon_name, format, month)
    );

    -- Indexes for common queries
    CREATE INDEX idx_smogon_base_name ON smogon_usage(base_name);
    CREATE INDEX idx_smogon_format ON smogon_usage(format);
    CREATE INDEX idx_smogon_month ON smogon_usage(month);
    CREATE INDEX idx_smogon_usage ON smogon_usage(usage_percent DESC);
    CREATE INDEX idx_smogon_rank ON smogon_usage(rank);
  `);

  console.log("\nSmogon tables created\n");

  // Fetch all data (uses cache)
  console.log("Loading Smogon usage data from cache...");
  const records = await fetchYear2025OUData();
  console.log(`\nTotal records to insert: ${records.length}`);

  // Prepare insert statement
  const insertUsage = db.prepare(`
    INSERT OR REPLACE INTO smogon_usage (
      pokemon_name, base_name, smogon_name, format, month,
      usage_percent, raw_count, rank
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Insert all in transaction
  console.log("\nInserting into database...");
  const insertAll = db.transaction((records: SmogonUsageRecord[]) => {
    for (const r of records) {
      insertUsage.run(
        r.pokemon_name,
        r.base_name,
        r.smogon_name,
        r.format,
        r.month,
        r.usage_percent,
        r.raw_count,
        r.rank
      );
    }
  });

  insertAll(records);

  // Summary stats
  console.log("\n=================================================");
  console.log("Smogon data loaded successfully!");

  const totalRecords = (db.prepare("SELECT COUNT(*) as n FROM smogon_usage").get() as { n: number }).n;
  const uniquePokemon = (db.prepare("SELECT COUNT(DISTINCT pokemon_name) as n FROM smogon_usage").get() as { n: number }).n;
  const matchedPokemon = (db.prepare(`
    SELECT COUNT(DISTINCT s.base_name) as n
    FROM smogon_usage s
    JOIN pokemon p ON s.base_name = p.name
  `).get() as { n: number }).n;

  console.log(`\nTable counts:`);
  console.log(`  smogon_usage:        ${totalRecords} records`);
  console.log(`  Unique Pokemon:      ${uniquePokemon}`);
  console.log(`  Matched to DB:       ${matchedPokemon} (base forms)`);

  // Top 10 by average usage across all formats/months
  console.log(`\nTop 10 Pokemon by average usage (across all formats/months):`);
  const top10 = db.prepare(`
    SELECT base_name,
           ROUND(AVG(usage_percent), 2) as avg_usage,
           COUNT(DISTINCT format) as formats,
           COUNT(*) as appearances
    FROM smogon_usage
    GROUP BY base_name
    ORDER BY avg_usage DESC
    LIMIT 10
  `).all() as Array<{ base_name: string; avg_usage: number; formats: number; appearances: number }>;

  top10.forEach((row, i) => {
    console.log(`  ${i + 1}. ${row.base_name}: ${row.avg_usage}% avg (${row.formats} formats, ${row.appearances} records)`);
  });

  // Check match rate
  const unmatchedSample = db.prepare(`
    SELECT DISTINCT s.base_name
    FROM smogon_usage s
    LEFT JOIN pokemon p ON s.base_name = p.name
    WHERE p.name IS NULL
    LIMIT 20
  `).all() as Array<{ base_name: string }>;

  if (unmatchedSample.length > 0) {
    console.log(`\nSample unmatched Pokemon (form variants not in our DB):`);
    unmatchedSample.forEach(row => console.log(`  - ${row.base_name}`));
  }

  db.close();
}

main().catch(console.error);
