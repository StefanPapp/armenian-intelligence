export interface EntityRow {
  id: number;
  name: string;
  category: string;
  role: string | null;
  relevance: string | null;
  tags: string | null;
  tracking: string | null;
  website: string | null;
  notes: string | null;
  last_verified: string | null;
}

export interface PersonRow {
  id: number;
  entity_id: number;
  name: string;
  title: string | null;
  bio: string | null;
  linkedin_url: string | null;
  lookup_updated_at: string | null;
}

export interface EntityDetail {
  id: number;
  name: string;
  category: string;
  role: string | null;
  relevance: string | null;
  tags: string[];
  tracking: string | null;
  website: string | null;
  notes: string | null;
  lastVerified: string | null;
  affiliatedPeople: {
    id: number;
    name: string;
    title: string | null;
    bio: string | null;
    linkedinUrl: string | null;
    lookupUpdatedAt: string | null;
  }[];
}

export interface TreeNode {
  name: string;
  category?: string;
  entityId?: number;
  personId?: number;
  nodeType: "root" | "category" | "entity" | "person";
  children?: TreeNode[];
}

export interface NewEntityInput {
  name: string;
  category: string;
  role?: string;
  relevance?: "High" | "Medium" | "Low";
  tags?: string[];
  website?: string;
  notes?: string;
  affiliatedPeople?: string[];
}
