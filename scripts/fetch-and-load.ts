import Database from "better-sqlite3";
import * as path from "path";
import { cachedFetch, getCacheStats, logProgress } from "./api-client";

// =============================================================================
// Types for PokeAPI responses
// =============================================================================

interface PokemonListResponse {
  count: number;
  results: Array<{ name: string; url: string }>;
}

interface PokemonResponse {
  id: number;
  name: string;
  height: number;
  weight: number;
  types: Array<{
    slot: number;
    type: { name: string };
  }>;
  stats: Array<{
    base_stat: number;
    stat: { name: string };
  }>;
  sprites: {
    front_default: string | null;
  };
  abilities: Array<{
    ability: { name: string; url: string };
    is_hidden: boolean;
    slot: number;
  }>;
  moves: Array<{
    move: { name: string; url: string };
    version_group_details: Array<{
      level_learned_at: number;
      move_learn_method: { name: string };
      version_group: { name: string };
    }>;
  }>;
}

interface SpeciesResponse {
  id: number;
  name: string;
  generation: {
    name: string;
    url: string;
  };
  evolution_chain: {
    url: string;
  };
  egg_groups: Array<{ name: string }>;
  is_legendary: boolean;
  is_mythical: boolean;
}

interface TypeResponse {
  name: string;
  damage_relations: {
    double_damage_to: Array<{ name: string }>;
    half_damage_to: Array<{ name: string }>;
    no_damage_to: Array<{ name: string }>;
    double_damage_from: Array<{ name: string }>;
    half_damage_from: Array<{ name: string }>;
    no_damage_from: Array<{ name: string }>;
  };
}

interface MoveResponse {
  id: number;
  name: string;
  type: { name: string };
  power: number | null;
  accuracy: number | null;
  pp: number;
  damage_class: { name: string }; // physical, special, status
  priority: number;
}

interface EvolutionChainResponse {
  id: number;
  chain: EvolutionNode;
}

interface EvolutionNode {
  species: { name: string; url: string };
  evolves_to: EvolutionNode[];
  evolution_details: Array<{
    trigger: { name: string };
    min_level: number | null;
  }>;
}

interface LocationAreaListResponse {
  count: number;
  results: Array<{ name: string; url: string }>;
}

interface LocationAreaResponse {
  id: number;
  name: string;
  location: { name: string; url: string };
  pokemon_encounters: Array<{
    pokemon: { name: string; url: string };
    version_details: Array<{
      version: { name: string };
      max_chance: number;
    }>;
  }>;
}

// =============================================================================
// Helper functions
// =============================================================================

function parseGeneration(genName: string): number {
  const romanNumerals: Record<string, number> = {
    i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9,
  };
  const numeral = genName.replace("generation-", "");
  return romanNumerals[numeral] || 0;
}

function getStat(stats: PokemonResponse["stats"], name: string): number {
  const stat = stats.find((s) => s.stat.name === name);
  return stat?.base_stat || 0;
}

function extractIdFromUrl(url: string): number {
  return parseInt(url.split("/").filter(Boolean).pop() || "0");
}

// Flatten evolution chain into list of species with stage info
function flattenEvolutionChain(node: EvolutionNode, stage: number = 1): Array<{ name: string; stage: number }> {
  const result: Array<{ name: string; stage: number }> = [
    { name: node.species.name, stage }
  ];
  for (const child of node.evolves_to) {
    result.push(...flattenEvolutionChain(child, stage + 1));
  }
  return result;
}

// =============================================================================
// Main pipeline
// =============================================================================

async function main() {
  console.log("Pokemon Workforce Analytics - Data Pipeline");
  console.log("============================================\n");

  const cacheStats = getCacheStats();
  console.log("Cache status:", cacheStats);
  console.log();

  // Initialize SQLite database
  const dbPath = path.join(__dirname, "..", "data", "pokemon.db");
  const db = new Database(dbPath);

  // Create extended schema
  db.exec(`
    -- Drop existing tables (dependents first, then parents)
    DROP TABLE IF EXISTS pokemon_abilities;
    DROP TABLE IF EXISTS pokemon_moves;
    DROP TABLE IF EXISTS location_encounters;
    DROP TABLE IF EXISTS pokemon;
    DROP TABLE IF EXISTS types;
    DROP TABLE IF EXISTS moves;
    DROP TABLE IF EXISTS evolution_chains;

    -- Core Pokemon table (hard skills = stats)
    CREATE TABLE pokemon (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      type1 TEXT NOT NULL,
      type2 TEXT,
      hp INTEGER NOT NULL,
      attack INTEGER NOT NULL,
      defense INTEGER NOT NULL,
      sp_attack INTEGER NOT NULL,
      sp_defense INTEGER NOT NULL,
      speed INTEGER NOT NULL,
      base_total INTEGER NOT NULL,
      height INTEGER NOT NULL,
      weight INTEGER NOT NULL,
      generation INTEGER,
      is_legendary INTEGER DEFAULT 0,
      is_mythical INTEGER DEFAULT 0,
      evolution_chain_id INTEGER,
      evolution_stage INTEGER,
      egg_group1 TEXT,
      egg_group2 TEXT,
      sprite_url TEXT
    );

    -- Type effectiveness (for team synergy analysis)
    CREATE TABLE types (
      name TEXT PRIMARY KEY,
      double_damage_to TEXT,
      half_damage_to TEXT,
      no_damage_to TEXT,
      double_damage_from TEXT,
      half_damage_from TEXT,
      no_damage_from TEXT
    );

    -- Abilities (soft skills / behavioral competencies)
    CREATE TABLE pokemon_abilities (
      pokemon_id INTEGER,
      ability_name TEXT,
      is_hidden INTEGER,
      slot INTEGER,
      PRIMARY KEY (pokemon_id, ability_name),
      FOREIGN KEY (pokemon_id) REFERENCES pokemon(id)
    );

    -- Pokemon move access (skill breadth)
    CREATE TABLE pokemon_moves (
      pokemon_id INTEGER,
      move_name TEXT,
      learn_method TEXT,
      PRIMARY KEY (pokemon_id, move_name),
      FOREIGN KEY (pokemon_id) REFERENCES pokemon(id)
    );

    -- Move details (for type coverage analysis)
    CREATE TABLE moves (
      name TEXT PRIMARY KEY,
      type TEXT,
      power INTEGER,
      accuracy INTEGER,
      pp INTEGER,
      damage_class TEXT,
      priority INTEGER
    );

    -- Evolution chains (talent potential / development pathways)
    CREATE TABLE evolution_chains (
      chain_id INTEGER,
      pokemon_name TEXT,
      stage INTEGER,
      PRIMARY KEY (chain_id, pokemon_name)
    );

    -- Location encounters (for network / co-occurrence analysis)
    CREATE TABLE location_encounters (
      location_area TEXT,
      location TEXT,
      pokemon_name TEXT,
      PRIMARY KEY (location_area, pokemon_name)
    );

    -- Indexes
    CREATE INDEX idx_pokemon_type1 ON pokemon(type1);
    CREATE INDEX idx_pokemon_type2 ON pokemon(type2);
    CREATE INDEX idx_pokemon_generation ON pokemon(generation);
    CREATE INDEX idx_pokemon_base_total ON pokemon(base_total);
    CREATE INDEX idx_pokemon_evolution_chain ON pokemon(evolution_chain_id);
    CREATE INDEX idx_moves_type ON moves(type);
    CREATE INDEX idx_moves_damage_class ON moves(damage_class);
    CREATE INDEX idx_pokemon_moves_pokemon ON pokemon_moves(pokemon_id);
    CREATE INDEX idx_pokemon_moves_move ON pokemon_moves(move_name);
    CREATE INDEX idx_location_encounters_pokemon ON location_encounters(pokemon_name);
    CREATE INDEX idx_location_encounters_location ON location_encounters(location);
  `);

  console.log("Database schema initialized\n");

  // =========================================================================
  // Step 1: Fetch Pokemon list
  // =========================================================================
  console.log("Step 1: Fetching Pokemon list...");
  const list = await cachedFetch<PokemonListResponse>("/pokemon?limit=2000");

  const mainPokemon = list.results.filter((p) => {
    const id = extractIdFromUrl(p.url);
    return id <= 1025;
  });
  console.log(`Found ${mainPokemon.length} main Pokemon\n`);

  // =========================================================================
  // Step 2: Fetch Pokemon details + Species + Track unique moves
  // =========================================================================
  console.log("Step 2: Fetching Pokemon details, species, abilities, moves...");

  const pokemonData: Array<{
    pokemon: PokemonResponse;
    species: SpeciesResponse | null;
  }> = [];

  const uniqueMoves = new Set<string>();
  const evolutionChainIds = new Set<number>();

  for (let i = 0; i < mainPokemon.length; i++) {
    const entry = mainPokemon[i];
    const id = extractIdFromUrl(entry.url);
    logProgress(i + 1, mainPokemon.length, entry.name);

    try {
      const pokemon = await cachedFetch<PokemonResponse>(`/pokemon/${id}`);

      // Track unique moves
      for (const move of pokemon.moves) {
        uniqueMoves.add(move.move.name);
      }

      let species: SpeciesResponse | null = null;
      try {
        species = await cachedFetch<SpeciesResponse>(`/pokemon-species/${id}`);
        if (species?.evolution_chain?.url) {
          evolutionChainIds.add(extractIdFromUrl(species.evolution_chain.url));
        }
      } catch {
        // Some Pokemon don't have species data
      }

      pokemonData.push({ pokemon, species });
    } catch (error) {
      console.error(`\nError fetching Pokemon ${id}: ${error}`);
    }
  }
  console.log();
  console.log(`Unique moves found: ${uniqueMoves.size}`);
  console.log(`Evolution chains to fetch: ${evolutionChainIds.size}`);

  // =========================================================================
  // Step 3: Fetch move details
  // =========================================================================
  console.log("\nStep 3: Fetching move details...");
  const moveData: MoveResponse[] = [];
  const moveList = Array.from(uniqueMoves);

  for (let i = 0; i < moveList.length; i++) {
    const moveName = moveList[i];
    logProgress(i + 1, moveList.length, moveName);

    try {
      const move = await cachedFetch<MoveResponse>(`/move/${moveName}`);
      moveData.push(move);
    } catch {
      // Some moves might not exist
    }
  }
  console.log();

  // =========================================================================
  // Step 4: Fetch evolution chains
  // =========================================================================
  console.log("\nStep 4: Fetching evolution chains...");
  const evolutionChains: Map<number, Array<{ name: string; stage: number }>> = new Map();
  const chainIds = Array.from(evolutionChainIds);

  for (let i = 0; i < chainIds.length; i++) {
    const chainId = chainIds[i];
    logProgress(i + 1, chainIds.length, `chain-${chainId}`);

    try {
      const chain = await cachedFetch<EvolutionChainResponse>(`/evolution-chain/${chainId}`);
      evolutionChains.set(chainId, flattenEvolutionChain(chain.chain));
    } catch {
      // Some chains might not exist
    }
  }
  console.log();

  // =========================================================================
  // Step 5: Fetch type data
  // =========================================================================
  console.log("\nStep 5: Fetching type data...");
  const typeNames = [
    "normal", "fire", "water", "electric", "grass", "ice",
    "fighting", "poison", "ground", "flying", "psychic", "bug",
    "rock", "ghost", "dragon", "dark", "steel", "fairy",
  ];

  const typeData: TypeResponse[] = [];
  for (let i = 0; i < typeNames.length; i++) {
    logProgress(i + 1, typeNames.length, typeNames[i]);
    const type = await cachedFetch<TypeResponse>(`/type/${typeNames[i]}`);
    typeData.push(type);
  }
  console.log();

  // =========================================================================
  // Step 6: Fetch location encounters (for network analysis)
  // =========================================================================
  console.log("\nStep 6: Fetching location encounters...");

  // Get all location areas
  const locationList = await cachedFetch<LocationAreaListResponse>("/location-area?limit=2000");
  console.log(`Found ${locationList.count} location areas to fetch`);

  const locationEncounters: Array<{ locationArea: string; location: string; pokemonName: string }> = [];

  for (let i = 0; i < locationList.results.length; i++) {
    const entry = locationList.results[i];
    const id = extractIdFromUrl(entry.url);
    logProgress(i + 1, locationList.results.length, entry.name.slice(0, 20));

    try {
      const area = await cachedFetch<LocationAreaResponse>(`/location-area/${id}`);
      const locationName = area.location?.name || "unknown";

      for (const encounter of area.pokemon_encounters) {
        locationEncounters.push({
          locationArea: area.name,
          location: locationName,
          pokemonName: encounter.pokemon.name,
        });
      }
    } catch {
      // Some location areas might not exist
    }
  }
  console.log();
  console.log(`Collected ${locationEncounters.length} location encounters`);

  // =========================================================================
  // Step 7: Insert into SQLite
  // =========================================================================
  console.log("\nStep 7: Loading into SQLite...");

  // Build name -> evolution info map
  const pokemonEvolutionInfo = new Map<string, { chainId: number; stage: number }>();
  for (const [chainId, members] of evolutionChains) {
    for (const member of members) {
      pokemonEvolutionInfo.set(member.name, { chainId, stage: member.stage });
    }
  }

  // Prepare statements
  const insertPokemon = db.prepare(`
    INSERT INTO pokemon (
      id, name, type1, type2, hp, attack, defense, sp_attack, sp_defense, speed,
      base_total, height, weight, generation, is_legendary, is_mythical,
      evolution_chain_id, evolution_stage, egg_group1, egg_group2, sprite_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertAbility = db.prepare(`
    INSERT OR IGNORE INTO pokemon_abilities (pokemon_id, ability_name, is_hidden, slot)
    VALUES (?, ?, ?, ?)
  `);

  const insertPokemonMove = db.prepare(`
    INSERT OR IGNORE INTO pokemon_moves (pokemon_id, move_name, learn_method)
    VALUES (?, ?, ?)
  `);

  const insertMove = db.prepare(`
    INSERT OR IGNORE INTO moves (name, type, power, accuracy, pp, damage_class, priority)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertEvolution = db.prepare(`
    INSERT OR IGNORE INTO evolution_chains (chain_id, pokemon_name, stage)
    VALUES (?, ?, ?)
  `);

  const insertType = db.prepare(`
    INSERT INTO types (name, double_damage_to, half_damage_to, no_damage_to,
                       double_damage_from, half_damage_from, no_damage_from)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertLocationEncounter = db.prepare(`
    INSERT OR IGNORE INTO location_encounters (location_area, location, pokemon_name)
    VALUES (?, ?, ?)
  `);

  // Insert all data in transaction
  const insertAll = db.transaction(() => {
    // Insert Pokemon
    for (const { pokemon, species } of pokemonData) {
      const hp = getStat(pokemon.stats, "hp");
      const attack = getStat(pokemon.stats, "attack");
      const defense = getStat(pokemon.stats, "defense");
      const spAttack = getStat(pokemon.stats, "special-attack");
      const spDefense = getStat(pokemon.stats, "special-defense");
      const speed = getStat(pokemon.stats, "speed");
      const baseTotal = hp + attack + defense + spAttack + spDefense + speed;

      const type1 = pokemon.types.find((t) => t.slot === 1)?.type.name || "normal";
      const type2 = pokemon.types.find((t) => t.slot === 2)?.type.name || null;

      const generation = species ? parseGeneration(species.generation.name) : null;
      const isLegendary = species?.is_legendary ? 1 : 0;
      const isMythical = species?.is_mythical ? 1 : 0;

      const evoInfo = pokemonEvolutionInfo.get(pokemon.name);
      const evolutionChainId = evoInfo?.chainId || null;
      const evolutionStage = evoInfo?.stage || null;

      const eggGroup1 = species?.egg_groups?.[0]?.name || null;
      const eggGroup2 = species?.egg_groups?.[1]?.name || null;

      insertPokemon.run(
        pokemon.id, pokemon.name, type1, type2,
        hp, attack, defense, spAttack, spDefense, speed, baseTotal,
        pokemon.height, pokemon.weight, generation,
        isLegendary, isMythical,
        evolutionChainId, evolutionStage,
        eggGroup1, eggGroup2,
        pokemon.sprites.front_default
      );

      // Insert abilities
      for (const ability of pokemon.abilities) {
        insertAbility.run(
          pokemon.id,
          ability.ability.name,
          ability.is_hidden ? 1 : 0,
          ability.slot
        );
      }

      // Insert moves (deduplicated by learn method)
      const seenMoves = new Set<string>();
      for (const move of pokemon.moves) {
        if (!seenMoves.has(move.move.name)) {
          const learnMethod = move.version_group_details[0]?.move_learn_method?.name || "unknown";
          insertPokemonMove.run(pokemon.id, move.move.name, learnMethod);
          seenMoves.add(move.move.name);
        }
      }
    }

    // Insert moves
    for (const move of moveData) {
      insertMove.run(
        move.name,
        move.type?.name || null,
        move.power,
        move.accuracy,
        move.pp,
        move.damage_class?.name || null,
        move.priority
      );
    }

    // Insert evolution chains
    for (const [chainId, members] of evolutionChains) {
      for (const member of members) {
        insertEvolution.run(chainId, member.name, member.stage);
      }
    }

    // Insert types
    for (const type of typeData) {
      insertType.run(
        type.name,
        JSON.stringify(type.damage_relations.double_damage_to.map((t) => t.name)),
        JSON.stringify(type.damage_relations.half_damage_to.map((t) => t.name)),
        JSON.stringify(type.damage_relations.no_damage_to.map((t) => t.name)),
        JSON.stringify(type.damage_relations.double_damage_from.map((t) => t.name)),
        JSON.stringify(type.damage_relations.half_damage_from.map((t) => t.name)),
        JSON.stringify(type.damage_relations.no_damage_from.map((t) => t.name))
      );
    }

    // Insert location encounters
    for (const encounter of locationEncounters) {
      insertLocationEncounter.run(
        encounter.locationArea,
        encounter.location,
        encounter.pokemonName
      );
    }
  });

  insertAll();

  // Summary
  console.log("\n============================================");
  console.log("Pipeline complete!");
  console.log(`Database: ${dbPath}`);

  const counts = {
    pokemon: (db.prepare("SELECT COUNT(*) as n FROM pokemon").get() as { n: number }).n,
    abilities: (db.prepare("SELECT COUNT(*) as n FROM pokemon_abilities").get() as { n: number }).n,
    pokemonMoves: (db.prepare("SELECT COUNT(*) as n FROM pokemon_moves").get() as { n: number }).n,
    moves: (db.prepare("SELECT COUNT(*) as n FROM moves").get() as { n: number }).n,
    evolutions: (db.prepare("SELECT COUNT(*) as n FROM evolution_chains").get() as { n: number }).n,
    types: (db.prepare("SELECT COUNT(*) as n FROM types").get() as { n: number }).n,
    locations: (db.prepare("SELECT COUNT(*) as n FROM location_encounters").get() as { n: number }).n,
  };

  console.log("\nTable counts:");
  console.log(`  pokemon:             ${counts.pokemon}`);
  console.log(`  pokemon_abilities:   ${counts.abilities}`);
  console.log(`  pokemon_moves:       ${counts.pokemonMoves}`);
  console.log(`  moves:               ${counts.moves}`);
  console.log(`  evolution_chains:    ${counts.evolutions}`);
  console.log(`  types:               ${counts.types}`);
  console.log(`  location_encounters: ${counts.locations}`);

  db.close();
}

main().catch(console.error);
