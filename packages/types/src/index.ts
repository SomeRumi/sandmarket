// ─────────────────────────────────────────────────────────────────────────────
// SANDMARKET — Shared Type Contracts
// ─────────────────────────────────────────────────────────────────────────────

// ── Enums ────────────────────────────────────────────────────────────────────

export enum UserRole {
  USER = 'USER',
  MODERATOR = 'MODERATOR',
  ADMIN = 'ADMIN',
  FINANCE_ADMIN = 'FINANCE_ADMIN',
  SUPPORT_AGENT = 'SUPPORT_AGENT',
}

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  RESTRICTED = 'RESTRICTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  FROZEN = 'FROZEN',
  BANNED = 'BANNED',
}

export enum ListingStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  RESERVED = 'RESERVED',
  SOLD = 'SOLD',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
  DISPUTED = 'DISPUTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
}

export enum OrderStatus {
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  RESERVED = 'RESERVED',
  AWAITING_ITEM_TRANSFER = 'AWAITING_ITEM_TRANSFER',
  TRANSFER_IN_PROGRESS = 'TRANSFER_IN_PROGRESS',
  DELIVERED = 'DELIVERED',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
  DISPUTED = 'DISPUTED',
  MANUAL_REVIEW = 'MANUAL_REVIEW',
}

export enum DepositStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED',
  MANUAL_REVIEW = 'MANUAL_REVIEW',
}

export enum WithdrawalStatus {
  PENDING = 'PENDING',
  UNDER_REVIEW = 'UNDER_REVIEW',
  APPROVED = 'APPROVED',
  PROCESSING = 'PROCESSING',
  PAID = 'PAID',
  REJECTED = 'REJECTED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export enum TradeStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  MANUAL_REVIEW = 'MANUAL_REVIEW',
}

export enum LedgerEntryType {
  DEPOSIT = 'DEPOSIT',
  WITHDRAWAL = 'WITHDRAWAL',
  PURCHASE = 'PURCHASE',
  SALE_PROCEEDS = 'SALE_PROCEEDS',
  PLATFORM_FEE = 'PLATFORM_FEE',
  REFUND = 'REFUND',
  ADJUSTMENT = 'ADJUSTMENT',
  BONUS = 'BONUS',
  CHARGEBACK = 'CHARGEBACK',
  RESERVE_HOLD = 'RESERVE_HOLD',
  RESERVE_RELEASE = 'RESERVE_RELEASE',
}

export enum NotificationType {
  DEPOSIT_COMPLETED = 'DEPOSIT_COMPLETED',
  LISTING_SOLD = 'LISTING_SOLD',
  PURCHASE_COMPLETED = 'PURCHASE_COMPLETED',
  LISTING_CANCELLED = 'LISTING_CANCELLED',
  WITHDRAWAL_APPROVED = 'WITHDRAWAL_APPROVED',
  WITHDRAWAL_REJECTED = 'WITHDRAWAL_REJECTED',
  MANUAL_REVIEW_TRIGGERED = 'MANUAL_REVIEW_TRIGGERED',
  DISPUTE_UPDATED = 'DISPUTE_UPDATED',
  TRADE_COMPLETED = 'TRADE_COMPLETED',
  TRADE_FAILED = 'TRADE_FAILED',
  SYSTEM_ANNOUNCEMENT = 'SYSTEM_ANNOUNCEMENT',
}

export enum ItemRarity {
  COMMON = 'COMMON',
  UNCOMMON = 'UNCOMMON',
  RARE = 'RARE',
  EPIC = 'EPIC',
  LEGENDARY = 'LEGENDARY',
  MYTHIC = 'MYTHIC',
}

export enum DisputeStatus {
  OPEN = 'OPEN',
  UNDER_REVIEW = 'UNDER_REVIEW',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
}

// ── Pagination ────────────────────────────────────────────────────────────────

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

// ── API response envelope ─────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// ── Money ─────────────────────────────────────────────────────────────────────

/** All monetary values are stored as integers (cents USD) */
export type Cents = number;

export interface MoneyAmount {
  amount: Cents;
  currency: string;
}

export interface FeeBreakdown {
  subtotal: Cents;
  platformFee: Cents;
  platformFeeRate: number;
  sellerProceeds: Cents;
}

// ── User ──────────────────────────────────────────────────────────────────────

export interface UserPublic {
  id: string;
  username: string;
  avatarUrl: string | null;
  steamId: string | null;
  createdAt: string;
  status: UserStatus;
  role: UserRole;
  reputationScore: number;
  totalSales: number;
}

export interface UserPrivate extends UserPublic {
  email: string | null;
  walletBalance: Cents;
  walletPendingBalance: Cents;
  walletHeldBalance: Cents;
  twoFactorEnabled: boolean;
  notificationPreferences: NotificationPreferences;
  acceptedTermsAt: string | null;
  acceptedPrivacyAt: string | null;
}

export interface NotificationPreferences {
  email: boolean;
  inApp: boolean;
  depositCompleted: boolean;
  listingSold: boolean;
  purchaseCompleted: boolean;
  withdrawalUpdate: boolean;
  disputeUpdate: boolean;
}

// ── Item ──────────────────────────────────────────────────────────────────────

export interface ItemBase {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  rarity: ItemRarity;
  category: string;
  collection: string | null;
  tags: string[];
  marketEnabled: boolean;
}

// ── Listing ───────────────────────────────────────────────────────────────────

export interface ListingPublic {
  id: string;
  item: ItemBase;
  seller: UserPublic;
  priceUsd: Cents;
  status: ListingStatus;
  createdAt: string;
  expiresAt: string | null;
  feePreview: FeeBreakdown;
}

// ── Order ─────────────────────────────────────────────────────────────────────

export interface OrderPublic {
  id: string;
  listing: ListingPublic;
  buyer: UserPublic;
  seller: UserPublic;
  status: OrderStatus;
  priceUsd: Cents;
  platformFee: Cents;
  sellerProceeds: Cents;
  createdAt: string;
  completedAt: string | null;
}

// ── Wallet ────────────────────────────────────────────────────────────────────

export interface WalletSummary {
  userId: string;
  availableBalance: Cents;
  pendingBalance: Cents;
  heldBalance: Cents;
  frozenBalance: Cents;
  totalDeposited: Cents;
  totalWithdrawn: Cents;
  currency: string;
}

export interface LedgerEntryPublic {
  id: string;
  type: LedgerEntryType;
  amount: Cents;
  balanceBefore: Cents;
  balanceAfter: Cents;
  description: string;
  referenceId: string | null;
  createdAt: string;
}

// ── Deposit ───────────────────────────────────────────────────────────────────

export interface DepositPublic {
  id: string;
  amount: Cents;
  currency: string;
  status: DepositStatus;
  provider: string;
  createdAt: string;
  completedAt: string | null;
}

// ── Withdrawal ────────────────────────────────────────────────────────────────

export interface WithdrawalPublic {
  id: string;
  amount: Cents;
  currency: string;
  status: WithdrawalStatus;
  createdAt: string;
  processedAt: string | null;
  rejectionReason: string | null;
}

// ── Notification ──────────────────────────────────────────────────────────────

export interface NotificationPublic {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  referenceId: string | null;
  referenceType: string | null;
}

// ── Trade ─────────────────────────────────────────────────────────────────────

export interface TradeSessionPublic {
  id: string;
  orderId: string;
  status: TradeStatus;
  providerRef: string | null;
  attempts: number;
  createdAt: string;
  updatedAt: string;
}

// ── Dispute ───────────────────────────────────────────────────────────────────

export interface DisputePublic {
  id: string;
  orderId: string;
  openedBy: UserPublic;
  reason: string;
  status: DisputeStatus;
  createdAt: string;
  resolvedAt: string | null;
}

// ── Search / Filter ───────────────────────────────────────────────────────────

export interface ListingSearchParams extends PaginationParams {
  q?: string;
  category?: string;
  rarity?: ItemRarity;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: 'newest' | 'price_asc' | 'price_desc' | 'popular';
  sellerId?: string;
  collectionId?: string;
  status?: ListingStatus;
}

// ── Admin ─────────────────────────────────────────────────────────────────────

export interface AdminStats {
  totalUsers: number;
  activeListings: number;
  pendingDeposits: number;
  pendingWithdrawals: number;
  manualReviewQueue: number;
  openDisputes: number;
  gmv24h: Cents;
  gmv7d: Cents;
  gmv30d: Cents;
  feeRevenue24h: Cents;
  feeRevenue7d: Cents;
  feeRevenue30d: Cents;
}

// ── Feature flags ─────────────────────────────────────────────────────────────

export interface FeatureFlags {
  depositsEnabled: boolean;
  withdrawalsEnabled: boolean;
  tradingEnabled: boolean;
  sellingEnabled: boolean;
  buyingEnabled: boolean;
  maintenanceMode: boolean;
}

// ── Site settings ─────────────────────────────────────────────────────────────

export interface SiteSettings {
  platformFeeRate: number; // default 0.02
  minDepositUsd: Cents;
  maxDepositUsd: Cents;
  minWithdrawalUsd: Cents;
  maxWithdrawalUsd: Cents;
  announcementBanner: string | null;
  announcementBannerEnabled: boolean;
}

export * from './errors';
