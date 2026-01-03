# Pokemon Talent Framework

**Applying workforce analytics frameworks to 25 years of Pokemon game design data.**

I analyzed 1,025 Pokemon as if they were employees—clustering them into workforce archetypes, measuring their versatility, mapping their performance, and analyzing their network centrality. The result? Five key findings that demonstrate both the power and pitfalls of people analytics, using data anyone can explore.

## Key Findings

1. **Natural Roles Emerge** — K-means clustering on 6 base stats reveals 5 distinct workforce archetypes without any domain knowledge
2. **Design to Stereotype** — Game Freak over-indexes on type archetypes (Rock = defensive, Electric = fast) rather than filling gaps
3. **Speed Enables Flexibility** — Swift, fast-paced Pokemon have the broadest skill sets and dominate T-shaped talent
4. **Performance = Depth + Breadth** — Star performers in competitive play combine specialist depth with cross-functional versatility
5. **Metrics Require Context** — Raw network centrality correlates 0.79 with simple location count; always control for confounds

## Project Structure

```
pokemon-talent-framework/
├── data/
│   └── pokemon.db              # SQLite database with all analysis tables
├── notebooks/
│   ├── 01-initial-exploration.ipynb
│   ├── 02-role-taxonomy.ipynb
│   ├── 03-supply-demand.ipynb
│   ├── 04-versatility.ipynb
│   ├── 05-network-analysis.ipynb
│   ├── 05b-performance-analytics.ipynb
│   └── 06-synthesis.ipynb
├── scripts/
│   ├── api-client.ts           # Rate-limited PokeAPI client
│   ├── smogon-client.ts        # Smogon usage data client
│   ├── fetch-and-load.ts       # Main data pipeline
│   └── load-smogon.ts          # Smogon data loader
├── outputs/                    # Visualization PNGs
├── docs/
│   └── blog-post.md            # Writeup of findings
└── reviews/                    # Methodology peer reviews
```

## Database Schema

The SQLite database (`data/pokemon.db`) contains:

| Table | Records | Description |
|-------|---------|-------------|
| `pokemon` | 1,025 | Base stats, types, generation, evolution info |
| `pokemon_abilities` | 2,411 | Ability assignments including hidden abilities |
| `pokemon_moves` | 78,458 | Move pool data with learn methods |
| `moves` | 797 | Move details (type, power, damage class) |
| `pokemon_roles` | 1,025 | Cluster assignments with confidence scores |
| `pokemon_versatility` | 1,025 | Versatility and T-shaped talent scores |
| `pokemon_performance` | 1,025 | 9-box grid placement (Performance × Flexibility) |
| `pokemon_network` | 687 | Network centrality metrics |
| `smogon_usage` | 34,813 | Competitive usage data by format/month |

## Quick Start

### Prerequisites

- Node.js 18+
- Python 3.10+
- SQLite

### Setup

```bash
# Clone the repo
git clone https://github.com/austinjamesrose/pokemon-talent-framework.git
cd pokemon-talent-framework

# Install Node dependencies
npm install

# Create Python virtual environment
python3 -m venv venv
source venv/bin/activate
pip install pandas numpy scikit-learn matplotlib seaborn networkx jupyter
```

### Using the Database

The database is included—you can start exploring immediately:

```bash
sqlite3 data/pokemon.db
```

```sql
-- View the 5 workforce archetypes
SELECT role_name, description, count FROM role_taxonomy;

-- Find star performers (high performance + high flexibility)
SELECT name, role, performance_score, flexibility_score
FROM pokemon_performance
WHERE talent_quadrant = 'Star Performer'
ORDER BY performance_score DESC LIMIT 10;

-- See type × role distribution
SELECT p.type1, r.role_name, COUNT(*)
FROM pokemon p
JOIN pokemon_roles r ON p.id = r.id
GROUP BY p.type1, r.role_name;
```

### Running the Notebooks

```bash
source venv/bin/activate
jupyter lab notebooks/
```

Start with `06-synthesis.ipynb` for the summary, or work through `01-06` sequentially for the full analysis.

### Regenerating Data (Optional)

To rebuild the database from scratch:

```bash
# Fetch from PokeAPI (creates scripts/cache/)
npm run fetch

# Load Smogon competitive data
npx tsx scripts/load-smogon.ts
```

Note: The full fetch takes ~30 minutes due to rate limiting.

## The Workforce Analytics Mapping

| Pokemon Concept | Workforce Equivalent |
|-----------------|---------------------|
| Base Stats (6) | Core Competencies |
| Type | Department/Function |
| Move Pool | Skill Breadth |
| Abilities | Behavioral Competencies |
| Evolution Stage | Career Level |
| Competitive Usage | Performance Rating |
| Generation | Tenure Cohort |

## Data Sources

- **PokeAPI** — Pokemon stats, types, abilities, moves, locations
- **Smogon** — Competitive usage statistics (Gen 1-9 OU, 2025)

## License

MIT

## Blog Post

Full writeup with HR insights: [What Pokemon Taught Me About Workforce Analytics](https://austinrose.io/posts/pokemon-workforce-analytics)
