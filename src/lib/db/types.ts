export type UserRole = "admin" | "client";
export type BusinessMode = "rate_first" | "direct";
export type BusinessStatus = "active" | "inactive";
export type TagStatus = "active" | "paused" | "archived";
export type FeedbackStatus = "new" | "read" | "resolved";
export type RoutedTo = "internal" | "google";
export type StatsRange = "7d" | "30d" | "90d";

export interface Profile {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  createdAt: string;
}

export interface Business {
  id: string;
  name: string;
  placeId: string | null;
  reviewUrl: string | null;
  useExternalReviewUrl: boolean;
  logoUrl: string | null;
  brandColor: string;
  lowRatingThreshold: number;
  mode: BusinessMode;
  feedbackEmail: string | null;
  status: BusinessStatus;
  createdAt: string;
}

export interface Tag {
  id: string;
  businessId: string;
  code: string;
  label: string;
  status: TagStatus;
  destinationOverride: string | null;
  createdAt: string;
}

export interface TagWithBusiness {
  tag: Tag;
  business: Business;
}

export interface ScanEvent {
  id: number;
  tagId: string;
  businessId: string;
  ts: string;
  device: string | null;
  os: string | null;
  sessionId: string | null;
}

export interface RatingRecord {
  id: number;
  scanId: number | null;
  tagId: string;
  businessId: string;
  stars: number;
  routedTo: RoutedTo;
  ts: string;
}

export interface PrivateFeedback {
  id: number;
  businessId: string;
  tagId: string | null;
  scanId: number | null;
  rating: number;
  message: string;
  contactName: string | null;
  contactInfo: string | null;
  status: FeedbackStatus;
  ts: string;
}

export interface AdminBusinessOverview {
  business: Business;
  primaryTag: Tag | null;
  ownerEmail: string | null;
  totalScans: number;
  totalRatings: number;
  googleRoutes: number;
  internalFeedbackCount: number;
  unreadFeedbackCount: number;
  averageRating: number | null;
}

export interface DashboardSummary {
  totalScans: number;
  totalRatings: number;
  googleRoutes: number;
  internalFeedbackCount: number;
  unreadFeedbackCount: number;
  averageRating: number | null;
  googleRouteRate: number;
}

export interface TimeSeriesPoint {
  date: string;
  scans: number;
  ratings: number;
  googleRoutes: number;
  internalRoutes: number;
}

export interface RatingDistributionPoint {
  stars: number;
  count: number;
  routedTo: RoutedTo;
}

export interface RatingFeedItem {
  id: number;
  ts: string;
  stars: number;
  routedTo: RoutedTo;
  feedbackId: number | null;
  feedbackMessage: string | null;
  contactName: string | null;
  contactInfo: string | null;
  feedbackStatus: FeedbackStatus | null;
}

export interface PublicBusinessLink {
  businessId: string;
  businessName: string;
  brandColor: string;
  code: string;
}

export interface DashboardStats {
  business: Business;
  range: StatsRange;
  summary: DashboardSummary;
  timeSeries: TimeSeriesPoint[];
  ratingDistribution: RatingDistributionPoint[];
  ratingsFeed: RatingFeedItem[];
}
