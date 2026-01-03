import * as fs from "fs";
import * as path from "path";

const BASE_URL = "https://www.smogon.com/stats";
const DELAY_MS = 500; // Be respectful to Smogon servers
const CACHE_DIR = path.join(__dirname, "cache", "smogon");

// Smogon JSON structure (chaos format)
interface SmogonChaosData {
  info: {
    metagame: string;
    cutoff: number;
    "cutoff deviation": number;
    "team type": string | null;
    "number of battles": number;
  };
  data: {
    [pokemonName: string]: {
      "Raw count": number;
      usage: number;
      "Viability Ceiling": number[];
      Abilities: { [ability: string]: number };
      Items: { [item: string]: number };
      Spreads: { [spread: string]: number };
      Moves: { [move: string]: number };
      Teammates: { [teammate: string]: number };
      "Checks and Counters": { [counter: string]: [number, number, number] };
    };
  };
}

// Parsed usage record for our database
export interface SmogonUsageRecord {
  pokemon_name: string; // Normalized to our DB format (may include form suffix)
  base_name: string; // Base form name for joining with our pokemon table
  smogon_name: string; // Original Smogon name
  format: string; // e.g., 'gen9ou'
  month: string; // e.g., '2025-12'
  usage_percent: number;
  raw_count: number;
  rank: number;
}

// Ensure cache directory exists
function ensureCacheDir(): void {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

// Sleep helper
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Get cache file path
function getCachePath(format: string, month: string): string {
  ensureCacheDir();
  return path.join(CACHE_DIR, `${format}-${month}.json`);
}

// Check if cached
function isCached(format: string, month: string): boolean {
  return fs.existsSync(getCachePath(format, month));
}

// Read from cache
function readCache(format: string, month: string): SmogonChaosData {
  const cachePath = getCachePath(format, month);
  const data = fs.readFileSync(cachePath, "utf-8");
  return JSON.parse(data) as SmogonChaosData;
}

// Write to cache
function writeCache(format: string, month: string, data: SmogonChaosData): void {
  const cachePath = getCachePath(format, month);
  fs.writeFileSync(cachePath, JSON.stringify(data, null, 2));
}

/**
 * Normalize Smogon pokemon name to match our database format
 * Smogon: "Pikachu", "Nidoran-F", "Mr. Mime", "Roaring Moon"
 * Our DB: "pikachu", "nidoran-f", "mr-mime", "roaring-moon"
 */
export function normalizeSmogonName(smogonName: string): string {
  let name = smogonName
    .toLowerCase()
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/\./g, "") // Remove periods (Mr. Mime -> mr-mime)
    .replace(/['']/g, "") // Remove apostrophes (Farfetch'd -> farfetchd)
    .replace(/:/g, "") // Remove colons (Type: Null -> type-null)
    .replace(/é/g, "e") // Normalize accents (Flabébé -> flabebe)
    .replace(/♀/g, "-f") // Female symbol
    .replace(/♂/g, "-m"); // Male symbol

  // Fix Nidoran naming (Smogon uses NidoranF/NidoranM without hyphen)
  if (name === "nidoranf") name = "nidoran-f";
  if (name === "nidoranm") name = "nidoran-m";

  return name;
}

/**
 * Extract base form name from variant names AND map to our DB naming convention
 *
 * Our DB (from PokeAPI) uses default form suffixes for some Pokemon:
 *   - darmanitan-standard, landorus-incarnate, aegislash-shield, etc.
 * Smogon uses just the base name: darmanitan, landorus, aegislash
 *
 * This function normalizes Smogon names to match our DB schema.
 */
export function getBaseName(normalizedName: string): string {
  // First, check if this is a default form that our DB has with a suffix
  const defaultFormMappings: Record<string, string> = {
    // Forces of Nature - default is incarnate
    "landorus": "landorus-incarnate",
    "thundurus": "thundurus-incarnate",
    "tornadus": "tornadus-incarnate",
    "enamorus": "enamorus-incarnate",
    // Other default forms in our DB
    "darmanitan": "darmanitan-standard",
    "aegislash": "aegislash-shield",
    "keldeo": "keldeo-ordinary",
    "meloetta": "meloetta-aria",
    "dudunsparce": "dudunsparce-two-segment",
    // Pokemon with standard forms
    "basculin": "basculin-red-striped",
    "indeedee": "indeedee-male",
    "meowstic": "meowstic-male",
    "pyroar": "pyroar-male",
    "unfezant": "unfezant-male",
    "frillish": "frillish-male",
    "jellicent": "jellicent-male",
    "hippopotas": "hippopotas-male",
    "hippowdon": "hippowdon-male",
    "oinkologne": "oinkologne-male",
    // Size variants - default is average
    "gourgeist": "gourgeist-average",
    "pumpkaboo": "pumpkaboo-average",
    // Wormadam default
    "wormadam": "wormadam-plant",
    // Eiscue - default is ice
    "eiscue": "eiscue-ice",
    // Basculegion
    "basculegion": "basculegion-male",
    // Lycanroc - default is midday
    "lycanroc": "lycanroc-midday",
    // Oricorio - default is baile
    "oricorio": "oricorio-baile",
    // Toxtricity - default is amped
    "toxtricity": "toxtricity-amped",
    // Morpeko - full belly is default
    "morpeko": "morpeko-full-belly",
    // Mimikyu - disguised is default
    "mimikyu": "mimikyu-disguised",
    // Maushold - family of four is default
    "maushold": "maushold-family-of-four",
    // Minior - default is red-meteor
    "minior": "minior-red-meteor",
    // Squawkabilly
    "squawkabilly": "squawkabilly-green-plumage",
    // Palafin
    "palafin": "palafin-zero",
    // Tatsugiri
    "tatsugiri": "tatsugiri-curly",
  };

  // Regional suffixes to strip (form variants not in our base DB)
  const regionalSuffixes = ["-galar", "-alola", "-hisui", "-paldea"];

  // Form suffixes that indicate a non-default variant
  const formPatterns = [
    /-wellspring$/, /-hearthflame$/, /-cornerstone$/, /-teal-mask$/, // Ogerpon
    /-rapid-strike$/, /-single-strike$/, // Urshifu
    /-wash$/, /-heat$/, /-frost$/, /-fan$/, /-mow$/, // Rotom
    /-therian$/, // Forces of Nature therian forms
    /-mega$/, /-mega-x$/, /-mega-y$/, // Mega evolutions
    /-origin$/, /-altered$/, // Giratina, Dialga, Palkia
    /-black$/, /-white$/, // Kyurem
    /-resolute$/, // Keldeo resolute
    /-pirouette$/, // Meloetta pirouette
    /-zen$/, // Darmanitan zen
    /-crowned$/, // Zacian, Zamazenta
    /-blade$/, // Aegislash blade form
    /-dusk$/, /-dawn$/, /-midday$/, // Lycanroc
    /-low-key$/, /-amped$/, // Toxtricity
    /-noice$/, // Eiscue noice form
    /-hangry$/, /-full-belly$/, // Morpeko
    /-stellar$/, // Terapagos
    /-totem$/, // Totem forms
    /-large$/, /-small$/, /-super$/, // Size variants
    /-sandy$/, /-trash$/, // Wormadam
    /-f$/, // Female variants like Indeedee-F
    /-three-segment$/, // Dudunsparce
  ];

  let baseName = normalizedName;

  // Strip regional suffixes first
  for (const suffix of regionalSuffixes) {
    if (baseName.endsWith(suffix)) {
      baseName = baseName.slice(0, -suffix.length);
      break;
    }
  }

  // Strip form suffixes
  for (const pattern of formPatterns) {
    if (pattern.test(baseName)) {
      baseName = baseName.replace(pattern, "");
      break;
    }
  }

  // Check if the base name needs to be mapped to our DB's default form
  if (defaultFormMappings[baseName]) {
    return defaultFormMappings[baseName];
  }

  return baseName;
}

/**
 * Fetch Smogon usage data for a specific format and month
 * URL format: https://www.smogon.com/stats/2025-12/chaos/gen9ou-0.json
 */
export async function fetchSmogonUsage(
  format: string,
  month: string
): Promise<SmogonUsageRecord[]> {
  // Check cache first
  if (isCached(format, month)) {
    const cached = readCache(format, month);
    return parseSmogonData(cached, format, month);
  }

  // Rate limit
  await sleep(DELAY_MS);

  // Fetch from Smogon
  const url = `${BASE_URL}/${month}/chaos/${format}-0.json`;
  console.log(`Fetching: ${url}`);

  try {
    const response = await fetch(url);

    if (!response.ok) {
      if (response.status === 404) {
        console.warn(`No data for ${format} in ${month} (404)`);
        return [];
      }
      throw new Error(`Smogon API error: ${response.status} for ${url}`);
    }

    const data = (await response.json()) as SmogonChaosData;

    // Cache the result
    writeCache(format, month, data);

    return parseSmogonData(data, format, month);
  } catch (error) {
    console.warn(`Failed to fetch ${format} for ${month}: ${error}`);
    return [];
  }
}

/**
 * Parse Smogon chaos JSON into usage records
 */
function parseSmogonData(
  data: SmogonChaosData,
  format: string,
  month: string
): SmogonUsageRecord[] {
  const records: SmogonUsageRecord[] = [];

  // Sort by usage to get ranks
  const sortedPokemon = Object.entries(data.data)
    .map(([name, stats]) => ({
      name,
      usage: stats.usage,
      rawCount: stats["Raw count"],
    }))
    .sort((a, b) => b.usage - a.usage);

  sortedPokemon.forEach((pokemon, index) => {
    const normalizedName = normalizeSmogonName(pokemon.name);
    records.push({
      pokemon_name: normalizedName,
      base_name: getBaseName(normalizedName),
      smogon_name: pokemon.name,
      format,
      month,
      usage_percent: pokemon.usage * 100, // Convert to percentage
      raw_count: pokemon.rawCount,
      rank: index + 1,
    });
  });

  return records;
}

/**
 * Fetch all OU formats for a given month
 */
export async function fetchAllOUFormats(month: string): Promise<SmogonUsageRecord[]> {
  const formats = [
    "gen1ou",
    "gen2ou",
    "gen3ou",
    "gen4ou",
    "gen5ou",
    "gen6ou",
    "gen7ou",
    "gen8ou",
    "gen9ou",
  ];

  const allRecords: SmogonUsageRecord[] = [];

  for (const format of formats) {
    const records = await fetchSmogonUsage(format, month);
    allRecords.push(...records);
    console.log(`  ${format}: ${records.length} Pokemon`);
  }

  return allRecords;
}

/**
 * Fetch 12 months of OU data (Jan-Dec 2025)
 */
export async function fetchYear2025OUData(): Promise<SmogonUsageRecord[]> {
  const months = [
    "2025-01",
    "2025-02",
    "2025-03",
    "2025-04",
    "2025-05",
    "2025-06",
    "2025-07",
    "2025-08",
    "2025-09",
    "2025-10",
    "2025-11",
    "2025-12",
  ];

  const allRecords: SmogonUsageRecord[] = [];

  for (const month of months) {
    console.log(`\nFetching ${month}...`);
    const records = await fetchAllOUFormats(month);
    allRecords.push(...records);
  }

  return allRecords;
}

// Progress logger
export function logProgress(current: number, total: number, label: string): void {
  const percent = Math.round((current / total) * 100);
  const bar = "=".repeat(Math.floor(percent / 2)) + " ".repeat(50 - Math.floor(percent / 2));
  process.stdout.write(`\r[${bar}] ${percent}% (${current}/${total}) ${label}`);
  if (current === total) {
    console.log(); // New line when done
  }
}

// Get cache stats
export function getSmogonCacheStats(): { files: number; formats: Set<string>; months: Set<string> } {
  ensureCacheDir();
  const files = fs.readdirSync(CACHE_DIR).filter((f) => f.endsWith(".json"));

  const formats = new Set<string>();
  const months = new Set<string>();

  files.forEach((f) => {
    // filename: gen9ou-2025-12.json
    const match = f.match(/^(gen\d+ou)-(\d{4}-\d{2})\.json$/);
    if (match) {
      formats.add(match[1]);
      months.add(match[2]);
    }
  });

  return { files: files.length, formats, months };
}
