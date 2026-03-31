export interface ColumnMapping {
  customerId: number;
  customerEmail?: number | null;
  transactionDate: number;
  packageName: number;
  amount: number;
  customerName?: number | null;
  discountCode?: number | null;
}

export interface StoredTransaction {
  customerId: string;
  customerEmail: string;
  customerName?: string;
  packageName: string;
  dateISO: string;
  amount: number;
  discountCode?: string;
}

export type WorkerRequest =
  | {
      kind: 'detect';
      arrayBuffer: ArrayBuffer;
      asOfISO: string;
      persistedTransactions?: StoredTransaction[];
      sheetIndex?: number;
    }
  | {
      kind: 'compute';
      asOfISO: string;
      mapping: ColumnMapping;
      persistedTransactions?: StoredTransaction[];
      sheetIndex?: number;
    };

export type WorkerResponse =
  | {
      kind: 'needsMapping';
      headers: string[];
      detected?: Partial<ColumnMapping>;
      missingEssential: Array<keyof ColumnMapping>;
      message?: string;
    }
  | {
      kind: 'result';
      analysis: import('./analysis').AnalysisResult;
      warnings?: string[];
      persistedTransactions?: StoredTransaction[];
    }
  | {
      kind: 'error';
      message: string;
      details?: string;
    };

