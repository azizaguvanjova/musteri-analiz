export type FrequencyBucket = 'Haftalık' | 'Aylık' | '3 Aylık' | '6 Aylık' | 'Yıllık';

export type TrendDirection = 'up' | 'down' | 'flat';

export type TrendLabel = 'Artış' | 'Azalış' | 'Dengeli';

export type LoyaltyStatus =
  | 'Tek Seferlik'
  | 'Dönen'
  | 'Sadık'
  | 'Çok Sadık'
  | 'Süper Sadık';

export type RiskStatus = 'Düşük Risk' | 'Orta Risk' | 'Yüksek Risk' | 'Kaybolmuş';

export interface Trend {
  direction: TrendDirection;
  label: TrendLabel;
  pctChange: number; // -100..+infinity
}

export interface CustomerMetrics {
  customerId: string;
  customerEmail: string;
  customerName?: string;
  totalOrders: number;
  totalSpent: number;
  avgSpent: number;
  favoritePackage: string;
  preferredPackages: Array<{ packageName: string; quantity: number; revenue: number }>;
  frequency: FrequencyBucket;
  trend: Trend;
  loyaltyStatus: LoyaltyStatus;
  riskStatus: RiskStatus;
  transactions: CustomerTransaction[];
}

export interface CustomerTransaction {
  dateISO: string;
  packageName: string;
  amount: number;
  discountCode?: string;
}

export interface PackageSalesRow {
  packageName: string;
  quantity: number;
  revenue: number;
}

export interface YearRevenueRow {
  year: number;
  revenue: number;
}

export interface MonthRevenueRow {
  yearMonth: string; // YYYY-MM
  monthLabel: string; // e.g. Oca 2025
  revenue: number;
}

export interface RiskDistributionRow {
  label: RiskStatus;
  value: number;
}

export interface SummaryMetrics {
  totalCustomers: number;
  activeSubscriptions: number;
  totalFreeTrials: number;
  activeFreeTrials: number;
  convertedFromTrials: number;
  lostFreeTrials: number;
  totalOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
  avgSpentPerCustomer: number;
}

export interface AnalysisResult {
  asOfISO: string;
  summary: SummaryMetrics;
  customers: CustomerMetrics[];
  packageSales: PackageSalesRow[];
  yearlyRevenue: YearRevenueRow[];
  monthlyRevenue: MonthRevenueRow[];
  riskDistribution: RiskDistributionRow[];
  monthlyRiskDistribution: RiskDistributionRow[];
  yearlyRiskDistribution: RiskDistributionRow[];
}

