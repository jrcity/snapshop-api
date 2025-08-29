export interface IPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface IApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: IPaginationMeta;
  timestamp: Date;
}

export interface ILocation {
  state: string;
  city: string;
  address?: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
}

export interface IImageMetadata {
  url: string;
  width?: number;
  height?: number;
  size?: number;
  format?: string;
  publicId?: string;
}

export interface ISearchAnalytics {
  views: number;
  clicks: number;
  searches: number;
  lastSearched?: Date;
  conversionRate?: number;
}
