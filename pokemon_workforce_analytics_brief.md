# Workforce Analytics Applied to Pokemon: What Pocket Monsters Can Teach Us About Talent Mapping

## Executive Summary

Every organization grapples with the same fundamental questions: *Do we have the right talent in the right roles? Where are our skill gaps? Which employees are versatile enough to adapt as needs shift?*

This analysis applies the rigorous frameworks of workforce analytics — skills taxonomies, supply/demand mapping, role clustering, and organizational network analysis — to an unexpected dataset: the complete roster of Pokemon across all games and generations.

The goal is twofold: surface genuinely novel insights about 25+ years of game design decisions, and demonstrate that talent analytics methodologies have explanatory power far beyond traditional HR contexts. If these frameworks can map the capabilities of 1,000+ fictional creatures, they can map anything.

---

## The Talent Problem (Framed for Pokemon)

Imagine you're the Chief People Officer of the Pokemon world. Your "workforce" spans over 1,000 species across nine generations. You need to answer:

- **Role clarity**: What jobs actually exist, and how many employees fill each one?
- **Skill gaps**: Are there critical roles with no qualified candidates?
- **Talent distribution**: Are your best performers concentrated in certain regions, or evenly distributed?
- **Versatility**: Which employees can pivot between roles as needs change?
- **Workforce planning**: Has your hiring strategy (new Pokemon releases) been balanced, or have you over-indexed on certain profiles?

These are the exact questions people analytics teams answer daily. We're just applying them to Pikachu instead of people.

---

## Research Questions

### Primary

1. **Role Architecture**: How many distinct "role archetypes" actually exist in the Pokemon population, and do they align with community-defined roles (sweeper, wall, support, pivot)?

2. **Skill Gap Analysis**: What type × role combinations are underserved or entirely absent? Where has Game Freak left positions unfilled?

3. **Geographic Talent Distribution**: Do Pokemon "skill profiles" cluster by location, or are habitats talent-diverse ecosystems?

### Secondary

4. **Workforce Planning Over Time**: Has role distribution shifted across generations? Is there evidence of intentional rebalancing or unintentional creep?

5. **Versatility Index**: Which Pokemon demonstrate the highest capacity to fill multiple roles — the T-shaped talent of the Pokemon world?

6. **Skill-Behavior Alignment**: Are there Pokemon whose stat profiles (hard skills) are misaligned with their abilities (behavioral competencies)?

---

## Conceptual Framework: Translating Workforce Analytics to Pokemon

### Hard Skills → Stats & Move Pools

In workforce analytics, hard skills are quantifiable capabilities — programming languages, certifications, years of experience. For Pokemon:

| Workforce Concept | Pokemon Equivalent |
|-------------------|-------------------|
| Technical skill level | Base stat values |
| Skill shape/profile | Stat distribution (physical vs. special, offensive vs. defensive) |
| Skill breadth | Move pool type coverage |
| Skill depth | Move pool options within specialty |
| Certifications | Signature moves, exclusive access |

### Soft Skills → Abilities & Typing Synergy

Soft skills are contextual and behavioral — leadership presence, adaptability, collaboration. For Pokemon:

| Workforce Concept | Pokemon Equivalent |
|-------------------|-------------------|
| Behavioral competencies | Abilities (Intimidate = leadership presence, Adaptability = thrives in role) |
| Culture fit | Typing synergy with team compositions |
| Communication style | Support move access (healing, status, hazards) |
| Stress response | Abilities that trigger under pressure (Swarm, Torrent, Blaze) |

### Talent Potential → Evolution & Hidden Abilities

| Workforce Concept | Pokemon Equivalent |
|-------------------|-------------------|
| High-potential early career | Pre-evolution Pokemon with strong base forms |
| Latent capabilities | Hidden abilities |
| Development pathways | Evolution chains |
| Role transformation | Mega Evolution, regional forms, Dynamax |

### Organizational Network → Location Co-occurrence

| Workforce Concept | Pokemon Equivalent |
|-------------------|-------------------|
| Collaboration network | Pokemon that appear in same locations |
| Cross-functional exposure | Pokemon appearing across multiple habitat types |
| Siloed teams | Pokemon isolated to single locations |
| Network centrality | Pokemon bridging multiple ecosystems |

---

## Data Requirements

### Core Pokemon Data
| Data Element | API Endpoint | Purpose |
|--------------|--------------|---------|
| Base stats (HP, Atk, Def, SpA, SpD, Spe) | `/pokemon/{id}` | Role clustering foundation |
| Move pools | `/pokemon/{id}` → moves | Breadth/depth metrics |
| Abilities (including hidden) | `/pokemon/{id}` → abilities | Behavioral competency mapping |
| Types | `/pokemon/{id}` → types | Primary skill domain |
| Height / Weight | `/pokemon/{id}` | Supplementary profiling |

### Contextual Data
| Data Element | API Endpoint | Purpose |
|--------------|--------------|---------|
| Generation introduced | `/pokemon-species/{id}` | Temporal workforce analysis |
| Evolution chains | `/evolution-chain/{id}` | Potential/development mapping |
| Egg groups | `/pokemon-species/{id}` | Alternative clustering lens |

### Location Network Data
| Data Element | API Endpoint | Purpose |
|--------------|--------------|---------|
| Location areas | `/location-area/{id}` | Encounter geography |
| Pokemon encounters by location | `/location-area/{id}` → pokemon_encounters | Co-occurrence matrix |
| Regions | `/region/{id}` | High-level geographic grouping |

### Scope
- **Pokemon**: All species across all generations (National Dex complete)
- **Games**: All mainline games aggregated (encounter data stacked)
- **Forms**: Regional forms, Mega Evolutions treated as distinct entries where stat profiles differ

---

## Methodology

### Phase 1: Skills Taxonomy Development

**Objective**: Define and validate a data-driven role architecture for Pokemon.

**Approach**:
1. Normalize base stats to account for Base Stat Total (BST) differences
2. Engineer features capturing stat "shape":
   - Physical vs. Special bias: `(Atk - SpA) / (Atk + SpA)`
   - Offensive vs. Defensive bias: `(Atk + SpA) / (Def + SpD)`
   - Speed tier: Speed percentile relative to population
   - Bulk index: `HP × (Def + SpD)`
3. Apply clustering algorithms (k-means, hierarchical) to identify natural groupings
4. Validate against community-defined roles; document alignment and divergence
5. Name clusters using workforce terminology (e.g., "Glass Cannon Specialist" vs. "Resilient Generalist")

**Key Output**: Skills taxonomy with cluster definitions, visualized as radar charts showing archetypal stat shapes.

---

### Phase 2: Supply/Demand Mapping

**Objective**: Identify where the Pokemon workforce is over-indexed or has critical gaps.

**Approach**:
1. Cross-tabulate primary type × role archetype (from Phase 1)
2. Calculate expected vs. actual counts per cell
3. Flag statistically underserved combinations
4. Identify complete gaps (zero Pokemon filling a type/role niche)
5. Repeat analysis by generation to track hiring (release) strategy over time

**Key Output**: Heatmap of type × role density with gap annotations.

---

### Phase 3: Versatility Scoring

**Objective**: Identify the T-shaped talent — Pokemon who can credibly fill multiple roles.

**Approach**:
1. Score move pool diversity:
   - Type coverage breadth (number of distinct move types)
   - Role coverage (access to physical, special, status, support moves)
2. Score stat flexibility:
   - Can viable competitive sets span multiple archetypes?
   - Mixed attacking stats enabling multiple offensive profiles
3. Score ability optionality:
   - Multiple competitively viable abilities enabling different playstyles
4. Composite versatility index weighted across dimensions

**Key Output**: Versatility leaderboard with top performers profiled.

---

### Phase 4: Location Network Analysis

**Objective**: Map the organizational network of Pokemon through geographic co-occurrence.

**Approach**:
1. Build co-occurrence matrix:
   - Rows/columns = Pokemon species
   - Cell values = count of locations where both species appear
2. Construct weighted undirected graph
3. Calculate network metrics:
   - **Degree centrality**: Most "connected" Pokemon (appear with many others)
   - **Betweenness centrality**: Pokemon bridging otherwise separate communities
   - **Clustering coefficient**: Tight-knit local groups
4. Community detection (Louvain algorithm) to identify emergent "biomes"
5. Profile each community by dominant types, roles, and stat profiles

**Key Output**: Interactive network visualization with community highlighting and centrality rankings.

---

### Phase 5: Geographic Talent Distribution

**Objective**: Determine whether skill archetypes cluster geographically or distribute evenly.

**Approach**:
1. Overlay Phase 1 role clusters onto Phase 4 location communities
2. Calculate role composition per location/biome
3. Identify:
   - Locations with balanced role distribution (diverse talent pools)
   - Locations dominated by single archetype (specialized talent clusters)
   - Locations with critical role gaps
4. Test hypotheses:
   - Do cave biomes have lower average Speed? (Walls concentrated underground?)
   - Do water routes over-index on special attackers?
   - Are rare roles geographically concentrated or distributed?

**Key Output**: Biome talent composition charts; geographic gap analysis.

---

### Phase 6: Synthesis & Narrative

**Objective**: Weave findings into a cohesive story about talent strategy — both Game Freak's implicit design philosophy and broader lessons for workforce analytics.

**Approach**:
1. Identify 3-5 headline findings with clear visual support
2. Draw explicit parallels to real workforce analytics challenges
3. Surface counterintuitive insights that challenge community assumptions
4. Conclude with "lessons learned" applicable to actual talent strategy

---

## Deliverables

| Output | Format | Description |
|--------|--------|-------------|
| **Data Pipeline Notebook** | Jupyter (.ipynb) | API data extraction, cleaning, and feature engineering |
| **Clustering Analysis Notebook** | Jupyter (.ipynb) | Role taxonomy development with visualization |
| **Network Analysis Notebook** | Jupyter (.ipynb) | Co-occurrence graph construction and metrics |
| **Synthesis Notebook** | Jupyter (.ipynb) | Cross-phase integration and final visualizations |
| **Blog Post** | Markdown / HTML | Narrative write-up for portfolio site |
| **Visual Assets** | PNG / SVG | Standalone charts for social sharing |

---

## Hypotheses to Test

Going in, here are testable predictions framed as findings:

- *"Game Freak has produced 3x more physical sweepers than special walls since Generation 5 — a hiring imbalance that mirrors tech industry over-indexing on engineers vs. support roles."*

- *"The three most versatile Pokemon share a common trait: balanced mixed attacking stats enabling role flexibility, not raw power."*

- *"Cave biomes are statistically the slowest talent pools in Pokemon — Speed-indexed roles are 40% less common underground than surface habitats."*

- *"There is no viable Grass/Rock defensive pivot in the entire franchise — a skill gap that has persisted for 25 years."*

- *"Pikachu has the highest betweenness centrality in the location network — the Kevin Bacon of Pokemon, appearing across more distinct ecosystem communities than any other species."*

---

## Why This Matters (Beyond Pokemon)

This project demonstrates three things:

1. **Framework portability**: Workforce analytics methodologies aren't limited to HR data. If you can define skills, roles, and relationships, you can apply these tools.

2. **Data storytelling**: The Pokemon framing makes abstract concepts (clustering, network centrality, gap analysis) tangible and memorable. This is a teaching tool.

3. **Analytical creativity**: Novel analysis comes from applying familiar tools to unfamiliar domains. The intersection of people analytics and game design is unexplored territory.

For portfolio purposes, this project signals: *I can take serious analytical frameworks and apply them creatively, communicate complex methods through accessible narrative, and execute end-to-end from data extraction to insight delivery.*

---

## Technical Stack

| Layer | Tools |
|-------|-------|
| Data extraction | Python, `requests`, PokéAPI |
| Data manipulation | `pandas`, `numpy` |
| Clustering | `scikit-learn` |
| Network analysis | `networkx`, `community` (Louvain) |
| Visualization | `matplotlib`, `seaborn`, `plotly` |
| Network visualization | `pyvis` or `Gephi` |
| Notebooks | Jupyter |
| Blog | Markdown → static site (austinrose.io) |

---

## Timeline Estimate

| Phase | Effort |
|-------|--------|
| Data extraction & cleaning | 4-6 hours |
| Clustering analysis | 3-4 hours |
| Network analysis | 4-5 hours |
| Synthesis & visualization polish | 3-4 hours |
| Blog post writing | 3-4 hours |
| **Total** | **~20 hours** |

---

## Open Items

- [ ] Confirm PokéAPI rate limiting behavior under bulk extraction
- [ ] Decide on network visualization approach (static vs. interactive)
- [ ] Determine whether to include competitive usage data (Smogon/Showdown) as supplementary validation
- [ ] Select 3-5 "character" Pokemon to follow through the analysis as narrative anchors

---

*Brief prepared for: Austin Rose | austinrose.io*  
*Analysis in progress via Claude Code*
