import * as fs from "fs";
import * as path from "path";

const BASE_URL = "https://pokeapi.co/api/v2";
const DELAY_MS = 100; // 10 requests/sec, well under PokeAPI limits
const CACHE_DIR = path.join(__dirname, "cache");

// Ensure cache directories exist
function ensureCacheDir(subdir: string): void {
  const dir = path.join(CACHE_DIR, subdir);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Sleep helper
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Get cache file path for an endpoint
function getCachePath(endpoint: string): string {
  // Convert endpoint to safe filename
  // /pokemon/25 -> pokemon/25.json
  // /pokemon-species/25 -> pokemon-species/25.json
  const parts = endpoint.replace(/^\//, "").split("/");
  const subdir = parts[0];
  const filename = parts.slice(1).join("-") || "index";

  ensureCacheDir(subdir);
  return path.join(CACHE_DIR, subdir, `${filename}.json`);
}

// Check if cached
function isCached(endpoint: string): boolean {
  return fs.existsSync(getCachePath(endpoint));
}

// Read from cache
function readCache<T>(endpoint: string): T {
  const cachePath = getCachePath(endpoint);
  const data = fs.readFileSync(cachePath, "utf-8");
  return JSON.parse(data) as T;
}

// Write to cache
function writeCache<T>(endpoint: string, data: T): void {
  const cachePath = getCachePath(endpoint);
  fs.writeFileSync(cachePath, JSON.stringify(data, null, 2));
}

// Fetch with caching and rate limiting
export async function cachedFetch<T>(endpoint: string): Promise<T> {
  // Check cache first
  if (isCached(endpoint)) {
    return readCache<T>(endpoint);
  }

  // Rate limit
  await sleep(DELAY_MS);

  // Fetch from API
  const url = endpoint.startsWith("http") ? endpoint : `${BASE_URL}${endpoint}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`API error: ${response.status} for ${endpoint}`);
  }

  const data = (await response.json()) as T;

  // Cache the result
  writeCache(endpoint, data);

  return data;
}

// Get cache stats
export function getCacheStats(): Record<string, number> {
  const countFiles = (subdir: string): number => {
    const dir = path.join(CACHE_DIR, subdir);
    if (!fs.existsSync(dir)) return 0;
    return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).length;
  };

  return {
    pokemon: countFiles("pokemon"),
    species: countFiles("pokemon-species"),
    types: countFiles("type"),
    moves: countFiles("move"),
    evolutionChains: countFiles("evolution-chain"),
    locationAreas: countFiles("location-area"),
  };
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
