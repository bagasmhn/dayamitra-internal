import * as fs from 'fs';
import * as path from 'path';

let configCache: any = null;

export function getSheetConfig() {
  if (configCache) return configCache;
  try {
    const configPath = path.resolve(process.cwd(), 'src', 'config', 'import-sheets.json');
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf8');
      configCache = JSON.parse(raw);
      return configCache;
    }
  } catch (e) {
    console.error('Gagal membaca config sheet:', e);
  }
  // Default fallback
  return {
    allowedSheets: {
      siteData: ['site data', 'sitedata', 'sheet1'],
      dataWO: ['wo', 'data wo', 'all wo', 'sheet1'],
      purchaseOrder: ['purchase order', 'po', 'purchase_orders', 'sheet1'],
    },
    targetSheets: {
      siteData: '',
      dataWO: '',
      purchaseOrder: '',
    },
    strictMatching: false,
    fallbackToFirstSheet: true,
  };
}

export function selectValidSheet(workbookSheets: string[], allowedKeywords: string[]): string {
  if (!workbookSheets || workbookSheets.length === 0) {
    return '';
  }

  const config = getSheetConfig();
  const normalizedAllowed = allowedKeywords.map((k) => k.trim().toLowerCase());

  // 1. Cari exact or partial match dengan allowed keywords (diurutkan dari keyword terpanjang/spesifik dulu)
  const sortedKeywords = [...normalizedAllowed].sort((a, b) => b.length - a.length);

  for (const keyword of sortedKeywords) {
    for (const sheetName of workbookSheets) {
      const normSheet = sheetName.trim().toLowerCase();
      if (normSheet === keyword || normSheet.includes(keyword)) {
        return sheetName;
      }
    }
  }

  // 2. Jika tidak ada yang cocok dan fallback diizinkan, kembalikan sheet pertama
  if (config.fallbackToFirstSheet && workbookSheets.length > 0) {
    return workbookSheets[0];
  }

  return '';
}
