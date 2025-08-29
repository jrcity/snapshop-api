export interface DatabaseDocument {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SoftDeleteDocument extends DatabaseDocument {
  deletedAt?: Date;
  isDeleted: boolean;
}

export interface TimestampedDocument extends DatabaseDocument {
  version: number;
}

export interface SearchableDocument extends DatabaseDocument {
  searchText: string;
  searchEmbedding?: number[];
}
