import type { SqlClient } from "./db";

interface SeedEntity {
  name: string;
  category: string;
  role: string;
  relevance: string;
  tags: string[];
  tracking: string;
  website: string;
  notes: string;
  lastVerified: string;
  people: string[];
}

const SEED_DATA: SeedEntity[] = [
  {
    name: "PicsArt",
    category: "Startups",
    role: "AI-powered creative platform",
    relevance: "High",
    tags: ["AI/ML", "Consumer", "Mobile"],
    tracking: "Active",
    website: "https://picsart.com",
    notes:
      "Leading Armenian tech company. Series C funded. HQ in San Francisco with large Yerevan R&D office (~500 engineers).",
    lastVerified: "2026-03-15",
    people: ["Hovhannes Tamrazian", "Artavazd Simonyan"],
  },
  {
    name: "Krisp",
    category: "Startups",
    role: "AI-powered noise cancellation",
    relevance: "High",
    tags: ["AI/ML", "B2B", "Audio"],
    tracking: "Active",
    website: "https://krisp.ai",
    notes:
      "Noise cancellation technology used by millions. Founded in Yerevan, globally distributed team.",
    lastVerified: "2026-02-20",
    people: ["Davit Baghdasaryan", "Arto Minasyan"],
  },
  {
    name: "Sololearn",
    category: "Startups",
    role: "Coding education platform",
    relevance: "Medium",
    tags: ["EdTech", "Mobile", "Consumer"],
    tracking: "Active",
    website: "https://sololearn.com",
    notes:
      "Mobile-first coding education with 30M+ users worldwide. Founded in Armenia.",
    lastVerified: "2026-01-10",
    people: ["Yeva Hyusyan", "Davit Kocharyan"],
  },
  {
    name: "Granatus Ventures",
    category: "VCs / Investment",
    role: "Early-stage venture fund",
    relevance: "High",
    tags: ["VC", "Seed", "Series A"],
    tracking: "Active",
    website: "https://granatus.vc",
    notes:
      "Armenia-focused VC fund. Investments in deep tech and enterprise software startups across the region.",
    lastVerified: "2026-03-01",
    people: ["Vazgen Abrahamyan", "Tatev Sargsyan"],
  },
  {
    name: "SmartGate VC",
    category: "VCs / Investment",
    role: "Venture capital firm",
    relevance: "Medium",
    tags: ["VC", "Growth", "Tech"],
    tracking: "Watching",
    website: "https://smartgate.vc",
    notes:
      "Regional venture fund with portfolio companies across South Caucasus and Eastern Europe.",
    lastVerified: "2026-02-15",
    people: ["Armen Gasparyan"],
  },
  {
    name: "HIVE",
    category: "Accelerators",
    role: "Startup accelerator and co-working",
    relevance: "High",
    tags: ["Accelerator", "Coworking", "Mentorship"],
    tracking: "Active",
    website: "https://hiveyerevan.com",
    notes:
      "Premier startup accelerator in Yerevan. Runs 2 cohorts per year with international mentors.",
    lastVerified: "2026-03-20",
    people: ["Astghik Hovhannisyan", "Suren Markosyan"],
  },
  {
    name: "FAST Foundation",
    category: "Accelerators",
    role: "Science and technology advancement",
    relevance: "High",
    tags: ["Foundation", "Science", "Grants"],
    tracking: "Active",
    website: "https://fast.foundation",
    notes:
      "Foundation for Armenian Science and Technology. Funds research and connects diaspora experts.",
    lastVerified: "2026-04-01",
    people: ["Armen Orujyan", "Lilit Mkrtchyan"],
  },
  {
    name: "EIF Armenia",
    category: "Government",
    role: "Enterprise incubator foundation",
    relevance: "High",
    tags: ["Government", "Incubator", "Policy"],
    tracking: "Active",
    website: "https://eif.am",
    notes:
      "Government-backed foundation supporting IT sector development. Runs multiple incubation programs.",
    lastVerified: "2026-03-10",
    people: ["Bagrat Yengibaryan", "Anna Mkrtchyan"],
  },
  {
    name: "Ministry of HTI",
    category: "Government",
    role: "Ministry of High-Tech Industry",
    relevance: "High",
    tags: ["Government", "Policy", "Regulation"],
    tracking: "Active",
    website: "https://hti.am",
    notes:
      "Government ministry responsible for tech industry policy, digital transformation, and innovation strategy.",
    lastVerified: "2026-04-05",
    people: ["Robert Khachatryan", "Mkhitar Hayrapetyan"],
  },
  {
    name: "AUA",
    category: "Academia",
    role: "American University of Armenia",
    relevance: "High",
    tags: ["University", "Research", "CS"],
    tracking: "Active",
    website: "https://aua.am",
    notes:
      "Leading private university with strong CS and engineering programs. Close ties to Silicon Valley through AGBU.",
    lastVerified: "2026-02-28",
    people: ["Bruce Boghosian", "Aram Hajian"],
  },
  {
    name: "YSU CS Department",
    category: "Academia",
    role: "Yerevan State University Computer Science",
    relevance: "Medium",
    tags: ["University", "Research", "CS"],
    tracking: "Active",
    website: "https://ysu.am",
    notes:
      "Largest university in Armenia. CS department produces majority of Armenian software engineers.",
    lastVerified: "2026-01-15",
    people: ["Hrachya Astsatryan", "Vardan Mkrttchian"],
  },
  {
    name: "Polytechnic University",
    category: "Academia",
    role: "National Polytechnic University of Armenia",
    relevance: "Medium",
    tags: ["University", "Engineering", "Research"],
    tracking: "Watching",
    website: "https://polytech.am",
    notes:
      "Technical university with focus on engineering and applied sciences. Key supplier of hardware/embedded talent.",
    lastVerified: "2025-12-20",
    people: ["Gor Hovhannisyan"],
  },
  {
    name: "TUMO",
    category: "NGOs",
    role: "Center for creative technologies",
    relevance: "High",
    tags: ["Education", "Youth", "Creative Tech"],
    tracking: "Active",
    website: "https://tumo.org",
    notes:
      "Free after-school education for teens in tech and design. Model replicated in Paris, Berlin, Beirut, and more.",
    lastVerified: "2026-04-10",
    people: ["Sam Simonian", "Marie Lou Papazian"],
  },
  {
    name: "Birthright Armenia",
    category: "NGOs",
    role: "Diaspora engagement program",
    relevance: "Medium",
    tags: ["Diaspora", "Volunteering", "Cultural"],
    tracking: "Active",
    website: "https://birthrightarmenia.org",
    notes:
      "Connects diaspora Armenians with volunteer and internship opportunities. Pipeline for tech talent returning to Armenia.",
    lastVerified: "2026-03-05",
    people: ["Sevan Kabakian", "Anahit Gevorgyan"],
  },
  {
    name: "AGBU",
    category: "NGOs",
    role: "Armenian General Benevolent Union",
    relevance: "Medium",
    tags: ["Diaspora", "Education", "Philanthropy"],
    tracking: "Active",
    website: "https://agbu.org",
    notes:
      "Largest Armenian diaspora organization. Funds educational programs including AUA. Global network of chapters.",
    lastVerified: "2026-02-10",
    people: ["Berge Setrakian", "Vasken Yacoubian"],
  },
];

export async function seedDatabase(db: SqlClient): Promise<void> {
  const counts = await db.query<{ count: string | number }>(
    "SELECT COUNT(*) as count FROM entities"
  );
  if (Number(counts[0].count) > 0) return;

  await db.transaction(async (tx) => {
    for (const entity of SEED_DATA) {
      const inserted = await tx.query<{ id: number }>(
        `INSERT INTO entities (name, category, role, relevance, tags, tracking, website, notes, last_verified)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [
          entity.name,
          entity.category,
          entity.role,
          entity.relevance,
          JSON.stringify(entity.tags),
          entity.tracking,
          entity.website,
          entity.notes,
          entity.lastVerified,
        ]
      );
      const entityId = inserted[0].id;
      for (const person of entity.people) {
        await tx.query(
          "INSERT INTO affiliated_people (entity_id, name) VALUES ($1, $2)",
          [entityId, person]
        );
      }
    }
  });
}
