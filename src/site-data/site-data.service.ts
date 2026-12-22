import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MktStatus,
  PidYear,
  Portofolio,
  DeploymentStatus,
  Region,
  SowStatus,
  StatusIoms,
  StatusPid,
  StatusPo,
  Prisma,
} from '@prisma/client';
import * as XLSX from 'xlsx';
import { PrismaService } from '../prisma/prisma.service';
import {
  getSheetConfig,
  selectValidSheet,
} from '../common/sheet-validator.util';
import { DeleteHistoryService } from '../common/delete-history.service';

type ImportRow = Record<string, unknown>;
type SiteDataCreate = Prisma.SiteDataCreateManyInput;

const MODEL_FIELDS = new Set([
  'mkt',
  'sow',
  'mktStatus',
  'statusPid',
  'pid',
  'pidYear',
  'portofolio',
  'region',
  'siteId',
  'siteName',
  'progressProject',
  'statusIoms',
  'remarks',
  'statusPo',
  'nomorPo',
  'long',
  'lat',
  'capexBatch',
  'sowEquipment',
  'updateInfraType',
  'towerProvider',
]);

const HEADER_TO_FIELD: Record<string, keyof SiteDataCreate> = {
  mkt: 'mkt',
  sow: 'sow',
  'mkt status': 'mktStatus',
  mkt_status: 'mktStatus',
  status_pid: 'statusPid',
  'status pid': 'statusPid',
  pid: 'pid',
  'pid year': 'pidYear',
  pid_year: 'pidYear',
  portofolio: 'portofolio',
  portofolio_: 'portofolio',
  region: 'region',
  site_id: 'siteId',
  'site id': 'siteId',
  site_name: 'siteName',
  'site name': 'siteName',
  'progress project': 'progressProject',
  progress_project: 'progressProject',
  'status ioms': 'statusIoms',
  status_ioms: 'statusIoms',
  remarks: 'remarks',
  'status po': 'statusPo',
  status_po: 'statusPo',
  'nomor po': 'nomorPo',
  nomor_po: 'nomorPo',
  'no po': 'nomorPo',
  no_po: 'nomorPo',
  'po number': 'nomorPo',
  po_number: 'nomorPo',
  po: 'nomorPo',
  long: 'long',
  lat: 'lat',
  'capex batch': 'capexBatch',
  capex_batch: 'capexBatch',
  'sow equipment': 'sowEquipment',
  sow_equipment: 'sowEquipment',
  'update infra type': 'updateInfraType',
  update_infra_type: 'updateInfraType',
  'tower provider': 'towerProvider',
  tower_provider: 'towerProvider',
};

const MKT_STATUS_MAP: Record<string, MktStatus> = {
  'continue mkt': MktStatus.CONTINUE_MKT,
  'drop mkt': MktStatus.DROP_MKT,
  'continue non mkt': MktStatus.CONTINUE_NON_MKT,
  'continue - non mkt': MktStatus.CONTINUE_NON_MKT,
  'continue-non mkt': MktStatus.CONTINUE_NON_MKT,
  'continue-non-mkt': MktStatus.CONTINUE_NON_MKT,
};

const SOW_STATUS_MAP: Record<string, SowStatus> = {
  'batch#1 2026': SowStatus.BATCH_1_2026,
  'batch 1 2026': SowStatus.BATCH_1_2026,
  'batch#2 2026': SowStatus.BATCH_2_2026,
  'batch 2 2026': SowStatus.BATCH_2_2026,
  'batch#3 2026': SowStatus.BATCH_3_2026,
  'batch 3 2026': SowStatus.BATCH_3_2026,
  recovery: SowStatus.RECOVERY,
  refinement: SowStatus.REFINEMENT,
  rescoping: SowStatus.RESCOPING,
};

const STATUS_PID_MAP: Record<string, StatusPid> = {
  'no need': StatusPid.NO_NEED,
  'pid released': StatusPid.PID_RELEASED,
  'ny wo': StatusPid.NY_WO,
};

const PID_YEAR_MAP: Record<string, PidYear> = {
  '23': PidYear.YEAR_2023,
  '2023': PidYear.YEAR_2023,
  '25': PidYear.YEAR_2025,
  '2025': PidYear.YEAR_2025,
  '26': PidYear.YEAR_2026,
  '2026': PidYear.YEAR_2026,
  no: PidYear.NO,
  ny: PidYear.NY,
};

const PORTOFOLIO_MAP: Record<string, Portofolio> = {
  b2s: Portofolio.B2S,
  colo: Portofolio.COLO,
};

const REGION_MAP: Record<string, Region> = {
  'r05jawa tengah': Region.R05_JAWA_TENGAH,
  'r05 jawa tengah': Region.R05_JAWA_TENGAH,
  'r06jawa timur': Region.R06_JAWA_TIMUR,
  'r06 jawa timur': Region.R06_JAWA_TIMUR,
  r07balinusra: Region.R07_BALINUSRA,
  'r07 bali nusra': Region.R07_BALINUSRA,
};

const PROGRESS_PROJECT_MAP: Record<string, DeploymentStatus> = {
  '1. ny start': DeploymentStatus.NY_START,
  'ny start': DeploymentStatus.NY_START,
  '2. sis/ses': DeploymentStatus.SIS_SES,
  'sis/ses': DeploymentStatus.SIS_SES,
  '03. sis/ses': DeploymentStatus.SIS_SES,
  '3. sitac': DeploymentStatus.SITAC,
  sitac: DeploymentStatus.SITAC,
  '04. sitac': DeploymentStatus.SITAC,
  '4. rfc': DeploymentStatus.RFC,
  rfc: DeploymentStatus.RFC,
  '05. rfc': DeploymentStatus.RFC,
  '5. cme': DeploymentStatus.CME,
  cme: DeploymentStatus.CME,
  '06. cme': DeploymentStatus.CME,
  '6. rfi': DeploymentStatus.RFI,
  rfi: DeploymentStatus.RFI,
  '08. rfi': DeploymentStatus.RFI,
  '07. srfi': DeploymentStatus.RFI,
  '7. hold': DeploymentStatus.HOLD,
  hold: DeploymentStatus.HOLD,
  '8. drop': DeploymentStatus.DROP,
  drop: DeploymentStatus.DROP,
  '11 -drop': DeploymentStatus.DROP,
  '11-drop': DeploymentStatus.DROP,
  '1-bast/bauf': DeploymentStatus.RFI,
  '1-bast/baust': DeploymentStatus.RFI,
  '2-rfi': DeploymentStatus.RFI,
  '4-cme': DeploymentStatus.CME,
  '6-sitac': DeploymentStatus.SITAC,
  '#n/a': DeploymentStatus.NY_START,
};

const STATUS_IOMS_MAP: Record<string, StatusIoms> = {
  '1. drm manual': StatusIoms.IOMS_1_DRM,
  '1 drm manual': StatusIoms.IOMS_1_DRM,
  '10. drop': StatusIoms.IOMS_10_DROP,
  '10 drop': StatusIoms.IOMS_10_DROP,
  '11. no need': StatusIoms.IOMS_11_NONEED,
  '11 no need': StatusIoms.IOMS_11_NONEED,
  '2. e-drm': StatusIoms.IOMS_2_EDRM,
  '2 e-drm': StatusIoms.IOMS_2_EDRM,
  '3. e-rfc': StatusIoms.IOMS_3_ERFC,
  '3 e-rfc': StatusIoms.IOMS_3_ERFC,
  '4. e-rfi': StatusIoms.IOMS_4_ERFI,
  '4 e-rfi': StatusIoms.IOMS_4_ERFI,
  '5. e-boq & e-bapwpp': StatusIoms.IOMS_5_EBOQ,
  '5 e-boq & e-bapwpp': StatusIoms.IOMS_5_EBOQ,
  '5 e-boq e-bapwpp': StatusIoms.IOMS_5_EBOQ,
  '7. baut': StatusIoms.IOMS_7_BAUT,
  '7 baut': StatusIoms.IOMS_7_BAUT,
  '8. bast': StatusIoms.IOMS_8_BAST,
  '8 bast': StatusIoms.IOMS_8_BAST,
  '9. invoice': StatusIoms.IOMS_9_INVOICE,
  '9 invoice': StatusIoms.IOMS_9_INVOICE,
};

const STATUS_PO_MAP: Record<string, StatusPo> = {
  'ny po': StatusPo.NY_PO,
  'po released': StatusPo.PO_RELEASED,
  'no need': StatusPo.NO_NEED,
};

const UPDATE_INFRA_TYPE_MAP: Record<string, any> = {
  b2s: 'B2S',
  'one leg': 'ONE_LEG',
  'easy pole': 'EASY_POLE',
  'collo tp': 'COLLO_TP',
};

const CAPEX_BATCH_MAP: Record<string, any> = {
  'acceleration support rescoping hbts': 'ACCELERATION_SUPPORT_RESCOPING',
  'opex ran new infra batch1 2025': 'OPEX_NEW_INFRA_B1_2025',
  'opex ran new infra batch1 2026': 'OPEX_NEW_INFRA_B1_2026',
  'opex ran new infra batch2 2026': 'OPEX_NEW_INFRA_B2_2026',
  'opex ran new infra batch3 2026': 'OPEX_NEW_INFRA_B3_2026',
  'opex ran renewal 2026-2027': 'OPEX_RENEWAL_2026_2027',
  'opex ran site relocation 2026': 'OPEX_RELOCATION_2026',
};

const SOW_EQUIPMENT_MAP: Record<string, any> = {
  'eqp add sector lte 1800 2t2r': 'ADD_SECTOR_1800_2T2R',
  'eqp add sector lte 1800 4t4r': 'ADD_SECTOR_1800_4T4R',
  'eqp add sector lte 900 2t2r': 'ADD_SECTOR_900_2T2R',
  'eqp enode b relocation service': 'ENODEB_RELOCATION',
  'eqp new ne 4g lte 1800 20 mhz': 'NEW_NE_4G_1800_20MHZ',
  'eqp new ne 4g lte 700 10 mhz': 'NEW_NE_4G_700_10MHZ',
  'eqp new ne 4g lte 700 10 mhz 4t4r': 'NEW_NE_4G_700_10MHZ_4T4R',
  'eqp new ne 4g lte 900 10 mhz tambahan': 'NEW_NE_4G_900_10MHZ',
};

function hasValidPo(nomorPo?: string | null): boolean {
  if (!nomorPo) return false;
  const t = String(nomorPo).trim();
  if (
    t === '' ||
    t.toUpperCase() === 'NY' ||
    t === '-' ||
    t.toUpperCase() === 'N/A' ||
    t.toUpperCase() === '#N/A'
  ) {
    return false;
  }
  return true;
}

function getStatusIomsStage(statusIoms?: StatusIoms | string | null): number {
  if (!statusIoms) return 0;
  const s = String(statusIoms);
  switch (s) {
    case 'IOMS_0_NON_MKT':
      return 0;
    case 'IOMS_1_DRM':
      return 1;
    case 'IOMS_2_EDRM':
      return 2;
    case 'IOMS_3_ERFC':
      return 3;
    case 'IOMS_4_ERFI':
      return 4;
    case 'IOMS_5_EBOQ':
      return 5;
    case 'IOMS_6_BAPS':
      return 6;
    case 'IOMS_7_BAUT':
      return 7;
    case 'IOMS_8_BAST':
      return 8;
    case 'IOMS_9_INVOICE':
      return 9;
    case 'IOMS_10_DROP':
      return 10;
    case 'IOMS_11_NONEED':
      return 11;
    default:
      const lower = s.toLowerCase();
      if (lower.includes('6.') || lower.includes('baps')) return 6;
      if (lower.includes('7.') || lower.includes('baut')) return 7;
      if (lower.includes('8.') || lower.includes('bast')) return 8;
      if (lower.includes('9.') || lower.includes('invoice')) return 9;
      if (lower.includes('10.') || lower.includes('drop')) return 10;
      if (lower.includes('11.') || lower.includes('no need')) return 11;
      if (lower.includes('1.') || lower.includes('drm')) return 1;
      if (lower.includes('2.') || lower.includes('edrm')) return 2;
      if (lower.includes('3.') || lower.includes('erfc')) return 3;
      if (lower.includes('4.') || lower.includes('erfi')) return 4;
      if (lower.includes('5.') || lower.includes('boq')) return 5;
      return 0;
  }
}

@Injectable()
export class SiteDataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly deleteHistoryService: DeleteHistoryService,
  ) {}

  private mapEnumValue<T extends string>(
    raw: string | null,
    map: Record<string, T>,
    label: string,
    row: number,
    warnings: string[],
  ): T | null {
    if (!raw) return null;
    const mapped = map[this.normalizeKey(raw)] || null;
    if (!mapped) {
      warnings.push(
        `Baris ${row}: ${label} "${raw}" tidak dikenal; disimpan kosong`,
      );
    }
    return mapped;
  }

  private inspectSiteDataSheet(sheet: XLSX.WorkSheet): {
    headers: string[];
    dataRows: number;
  } {
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: null,
      raw: false,
      blankrows: true,
    }) as unknown[][];

    const headers = (matrix[0] ?? []).map((header) =>
      this.normalizeHeader(String(header ?? '')),
    );
    const dataRows = matrix
      .slice(1)
      .filter((row) =>
        row.some(
          (value) =>
            value !== null &&
            value !== undefined &&
            String(value).trim() !== '',
        ),
      ).length;

    return { headers, dataRows };
  }

  private selectSiteDataSheet(
    sheetNames: string[],
    sheets: Record<string, XLSX.WorkSheet>,
    allowedKeywords: string[],
  ): string {
    const inspected = sheetNames
      .filter((name) => sheets[name])
      .map((name) => ({ name, ...this.inspectSiteDataSheet(sheets[name]) }));

    const withSiteId = inspected.filter(
      ({ headers }) =>
        headers.includes('site_id') || headers.includes('site id'),
    );

    if (withSiteId.length > 0) {
      withSiteId.sort((a, b) => {
        if (b.dataRows !== a.dataRows) return b.dataRows - a.dataRows;
        return sheetNames.indexOf(a.name) - sheetNames.indexOf(b.name);
      });
      return withSiteId[0].name;
    }

    return selectValidSheet(sheetNames, allowedKeywords) || sheetNames[0] || '';
  }

  async importExcel(buffer: Buffer, sheetNameParam?: string) {
    let workbook: XLSX.WorkBook;
    try {
      workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    } catch {
      throw new BadRequestException('File tidak dapat dibaca sebagai Excel');
    }

    let targetSheetName = '';
    const sheetConfig = getSheetConfig();
    const allowedSheets = sheetConfig.allowedSheets?.siteData || [
      'site data',
      'sheet1',
      'mkt',
      'master site data',
    ];

    // Jika ada sheet target yang dikonfigurasi, ikuti itu. Jika tidak, pilih sheet
    // dengan header site_id dan jumlah baris data terbanyak agar sheet ringkasan
    // kecil tidak mengambil alih proses import.
    const configuredTarget = sheetConfig.targetSheets?.siteData;
    if (configuredTarget && configuredTarget.trim() !== '') {
      const configured = workbook.SheetNames.find(
        (name) =>
          name.trim().toLowerCase() === configuredTarget.trim().toLowerCase() ||
          name
            .trim()
            .toLowerCase()
            .includes(configuredTarget.trim().toLowerCase()),
      );
      if (configured) targetSheetName = configured;
    } else {
      targetSheetName = this.selectSiteDataSheet(
        workbook.SheetNames,
        workbook.Sheets,
        allowedSheets,
      );
    }

    if (!targetSheetName) {
      targetSheetName = workbook.SheetNames[0];
    }

    const sheet = workbook.Sheets[targetSheetName];
    const rows = XLSX.utils.sheet_to_json<ImportRow>(sheet, {
      defval: null,
      raw: false,
      blankrows: true,
    });
    if (rows.length === 0) {
      throw new BadRequestException('Sheet Excel tidak berisi baris data');
    }

    const accepted: SiteDataCreate[] = [];
    const skipped: Array<{ row: number; reason: string }> = [];
    const warnings: string[] = [];
    const seenSiteIds = new Set<string>();
    // Ambil site_id yang sudah ada. Baris yang sudah ada di-update, bukan
    // dibaliw, supaya upload ulang tidak kehilangan data dan tidak
    // menghasilkan hasil separuh seperti 66 dari 167 baris.
    const existingSites = await this.prisma.siteData.findMany({
      select: { siteId: true },
    });
    const existingSiteIdsSet = new Set(
      existingSites.map((s) => s.siteId.trim()),
    );

    rows.forEach((row, index) => {
      const sourceRowNumber = index + 2;
      const mapped = this.mapRow(row);
      const siteId = this.asText(mapped.siteId);

      if (!siteId) {
        if (Object.values(row).some((value) => this.asText(value))) {
          skipped.push({ row: sourceRowNumber, reason: 'site_id kosong' });
        }
        return;
      }

      // Enum mapping: nilai yang tidak dikenal disimpan kosong,
      // bukan menggantungkan baris agar semua baris tetap ikut masuk.
      const mktStatus = this.mapEnumValue(
        this.asText(mapped.mktStatus),
        MKT_STATUS_MAP,
        'MKT Status',
        sourceRowNumber,
        warnings,
      );
      const sow = this.mapEnumValue(
        this.asText(mapped.sow),
        SOW_STATUS_MAP,
        'SOW',
        sourceRowNumber,
        warnings,
      );
      const statusPid = this.mapEnumValue(
        this.asText(mapped.statusPid),
        STATUS_PID_MAP,
        'Status PID',
        sourceRowNumber,
        warnings,
      );
      const pidYear = this.mapEnumValue(
        this.asText(mapped.pidYear),
        PID_YEAR_MAP,
        'PID Year',
        sourceRowNumber,
        warnings,
      );
      const portofolio = this.mapEnumValue(
        this.asText(mapped.portofolio),
        PORTOFOLIO_MAP,
        'Portofolio',
        sourceRowNumber,
        warnings,
      );
      const region = this.mapEnumValue(
        this.asText(mapped.region),
        REGION_MAP,
        'Region',
        sourceRowNumber,
        warnings,
      );
      const progressProject = this.mapEnumValue(
        this.asText(mapped.progressProject),
        PROGRESS_PROJECT_MAP,
        'Progress Project',
        sourceRowNumber,
        warnings,
      );
      const statusIoms = this.mapEnumValue(
        this.asText(mapped.statusIoms),
        STATUS_IOMS_MAP,
        'Status IOMS',
        sourceRowNumber,
        warnings,
      );

      const nomorPoVal = this.asText(mapped.nomorPo);
      if (
        statusIoms &&
        getStatusIomsStage(statusIoms) >= 6 &&
        !hasValidPo(nomorPoVal)
      ) {
        warnings.push(
          `Baris ${sourceRowNumber}: Status IOMS tahap 6+ tanpa nomor PO valid`,
        );
      }

      const statusPo = this.mapEnumValue(
        this.asText(mapped.statusPo),
        STATUS_PO_MAP,
        'Status PO',
        sourceRowNumber,
        warnings,
      );

      // UpdateInfraType validation & mapping
      const updateInfraTypeRaw = this.asText(mapped.updateInfraType);
      let updateInfraType: any = null;
      if (updateInfraTypeRaw) {
        const norm = this.normalizeKey(updateInfraTypeRaw);
        updateInfraType = UPDATE_INFRA_TYPE_MAP[norm] || null;
      }

      // CapexBatch validation & mapping
      const capexBatchRaw = this.asText(mapped.capexBatch);
      let capexBatch: any = null;
      if (capexBatchRaw) {
        const norm = this.normalizeKey(capexBatchRaw);
        capexBatch = CAPEX_BATCH_MAP[norm] || null;
      }

      // SowEquipment validation & mapping
      const sowEquipmentRaw = this.asText(mapped.sowEquipment);
      let sowEquipment: any = null;
      if (sowEquipmentRaw) {
        const norm = this.normalizeKey(sowEquipmentRaw);
        sowEquipment = SOW_EQUIPMENT_MAP[norm] || null;
      }

      if (seenSiteIds.has(siteId)) {
        warnings.push(
          `Baris ${sourceRowNumber}: site_id ${siteId} duplikat di file; baris ini menimpa data sebelumnya`,
        );
      }
      seenSiteIds.add(siteId);

      accepted.push({
        siteId,
        mkt: this.asText(mapped.mkt),
        sow,
        mktStatus,
        statusPid,
        pid: this.asText(mapped.pid),
        pidYear,
        portofolio,
        region,
        siteName: this.asText(mapped.siteName),
        progressProject,
        statusIoms,
        remarks: this.asText(mapped.remarks),
        statusPo,
        nomorPo: this.asText(mapped.nomorPo),
        long: this.asText(mapped.long),
        lat: this.asText(mapped.lat),
        capexBatch,
        sowEquipment,
        updateInfraType,
        towerProvider: this.asText(mapped.towerProvider),
      });
    });

    if (accepted.length === 0) {
      return {
        sheet: targetSheetName,
        imported: 0,
        updated: 0,
        skipped: skipped.length,
        duplicatesAlreadyInDatabase: 0,
        details: skipped,
        message:
          `Tidak ada baris valid untuk diimpor. Dibaca ${rows.length} baris dari sheet "${targetSheetName}"; ${skipped.length} baris dilewati.`,
      };
    }

    // Bila satu file punya site_id ganda, pakai baris terakhir (last-wins)
    // supaya tidak ada konflik unique constraint saat insert.
    const uniqueBySiteId = new Map<string, SiteDataCreate>();
    for (const item of accepted) {
      uniqueBySiteId.set(item.siteId, item);
    }
    const uniqueAccepted = Array.from(uniqueBySiteId.values());

    const toCreate = uniqueAccepted.filter(
      (item) => !existingSiteIdsSet.has(item.siteId),
    );
    const toUpdate = uniqueAccepted.filter((item) =>
      existingSiteIdsSet.has(item.siteId),
    );

    const result = await this.prisma.$transaction(
      async (tx) => {
        let createdCount = 0;
        let updatedCount = 0;

        if (toCreate.length > 0) {
          const created = await tx.siteData.createMany({
            data: toCreate.map((item) => ({ ...item, statusData: 'data baru' })),
          });
          createdCount = created.count;
        }

        for (const item of toUpdate) {
          await tx.siteData.update({
            where: { siteId: item.siteId },
            data: { ...item, statusData: 'data baru' },
          });
          updatedCount++;
        }

        return { createdCount, updatedCount };
      },
      { timeout: 30000 },
    );

    const total = result.createdCount + result.updatedCount;

    return {
      sheet: targetSheetName,
      imported: total,
      updated: result.updatedCount,
      skipped: skipped.length,
      duplicatesAlreadyInDatabase: 0,
      details: skipped,
      message:
        `Dibaca ${rows.length} baris dari sheet "${targetSheetName}": ` +
        `${total} baris diproses (${result.createdCount} baru, ${result.updatedCount} diperbarui), ` +
        `${skipped.length} baris dilewati.` +
        (warnings.length > 0
          ? ` Catatan: ${warnings.length} peringatan (nilai tidak dikenal disimpan kosong / duplikat ditimpa).`
          : ''),
    };
  }

  private mapRow(row: ImportRow): Record<string, unknown> {
    const mapped: Record<string, unknown> = {};
    for (const [header, value] of Object.entries(row)) {
      const normalizedHeader = this.normalizeHeader(header);
      const field = HEADER_TO_FIELD[normalizedHeader];
      if (field && MODEL_FIELDS.has(field)) {
        mapped[field] = value;
      }
    }
    return mapped;
  }

  private normalizeHeader(value: string): string {
    return value
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, ' ');
  }

  private normalizeKey(value: string): string {
    return value.trim().toLowerCase().replace(/\s+/g, ' ');
  }

  private asText(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    const text = String(value).trim();
    return text.length > 0 ? text : null;
  }

  async getMissingTselSiteIds() {
    // 1. Ambil semua WorkOrder dengan customer 'Tsel' dan scopeTable: NEWBS2S, NEWCOLO, NEWRESELLER
    const workOrdersTsel = await this.prisma.workOrder.findMany({
      where: {
        customerTable: 'Tsel' as any,
        scopeTable: {
          in: ['NEWBS2S', 'NEWCOLO', 'NEWRESELLER'] as any,
        },
      },
      select: {
        siteIdTenant: true,
        projectId: true,
        pidReference: true,
        oldSiteId: true,
      },
    });

    // Filter out completely empty work orders
    const validWorkOrders = workOrdersTsel.filter((wo) => {
      const identifiers = [
        wo.siteIdTenant,
        wo.projectId,
        wo.pidReference,
        wo.oldSiteId,
      ]
        .map((id) => (id ? String(id).trim() : ''))
        .filter(
          (id) =>
            id !== '' &&
            id !== '-' &&
            id.toUpperCase() !== 'NY' &&
            id.toUpperCase() !== '#N/A',
        );
      return identifiers.length > 0;
    });

    // Kumpulkan semua identifier unik dari WorkOrder Tsel yang valid
    const workOrderIdentifiers = new Set<string>();
    const uniqueWorkOrderSites = new Set<string>();

    validWorkOrders.forEach((wo) => {
      const identifiers = [
        wo.siteIdTenant,
        wo.projectId,
        wo.pidReference,
        wo.oldSiteId,
      ]
        .map((id) => (id ? String(id).trim().toLowerCase() : ''))
        .filter((id) => id !== '' && id !== '-' && id !== 'ny');

      if (identifiers.length > 0) {
        uniqueWorkOrderSites.add(identifiers[0]);
        identifiers.forEach((id) => workOrderIdentifiers.add(id));
      }
    });

    // 2. Ambil semua data dari SiteData, abaikan yang kosong / invalid
    const existingSiteDatas = await this.prisma.siteData.findMany({
      select: {
        id: true,
        siteId: true,
        siteName: true,
        mkt: true,
        region: true,
        progressProject: true,
        statusIoms: true,
        nomorPo: true,
        pid: true,
      },
    });

    const validSiteDatas = existingSiteDatas.filter((s) => {
      const siteId = s.siteId ? String(s.siteId).trim() : '';
      if (
        !siteId ||
        siteId === '-' ||
        siteId.toUpperCase() === 'NY' ||
        siteId.toUpperCase() === '#N/A'
      ) {
        return false;
      }
      return true;
    });

    // 3. Cari SiteData yang TIDAK ADA di WorkOrder Tsel
    const siteDatasNotInWo = validSiteDatas.filter((s) => {
      const siteIdLower = s.siteId ? s.siteId.trim().toLowerCase() : '';
      const pidLower = s.pid ? s.pid.trim().toLowerCase() : '';
      const matchSiteId = siteIdLower && workOrderIdentifiers.has(siteIdLower);
      const matchPid =
        pidLower &&
        pidLower !== '-' &&
        pidLower !== 'ny' &&
        workOrderIdentifiers.has(pidLower);
      return !matchSiteId && !matchPid;
    });

    const totalSiteData = validSiteDatas.length;
    const totalWorkOrders = uniqueWorkOrderSites.size;
    const totalMissing = Math.max(0, totalSiteData - totalWorkOrders);
    const details = siteDatasNotInWo.slice(0, totalMissing);

    return {
      totalTselWorkOrders: totalWorkOrders,
      totalExistingSiteData: totalSiteData,
      totalMissing: totalMissing,
      missingSiteIds: details.map((s) => s.siteId),
      details: details,
    };
  }

  async findAll(
    search?: string,
    page = 1,
    limit = 50,
    hasProjectId?: string,
    hasPo?: string,
    region?: string,
    mktStatus?: string,
    pidYear?: string,
    sow?: string,
    portofolio?: string,
  ) {
    const skip = (page - 1) * limit;
    const andConditions: Prisma.SiteDataWhereInput[] = [];

    if (search) {
      andConditions.push({
        OR: [
          { siteId: { contains: search, mode: 'insensitive' } },
          { siteName: { contains: search, mode: 'insensitive' } },
          { mkt: { contains: search, mode: 'insensitive' } },
          { pid: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    if (hasProjectId !== undefined && hasProjectId !== '') {
      if (hasProjectId === 'true') {
        andConditions.push({
          AND: [
            { pid: { not: null } },
            { pid: { not: '' } },
            { pid: { not: 'NY' } },
          ],
        });
      } else if (hasProjectId === 'false') {
        andConditions.push({
          OR: [
            { pid: null },
            { pid: { equals: '' } },
            { pid: { equals: 'NY' } },
          ],
        });
      }
    }

    if (hasPo !== undefined && hasPo !== '') {
      if (hasPo === 'true') {
        andConditions.push({
          AND: [
            { nomorPo: { not: null } },
            { nomorPo: { not: '' } },
            { nomorPo: { not: 'NY' } },
          ],
        });
      } else if (hasPo === 'false') {
        andConditions.push({
          OR: [
            { nomorPo: null },
            { nomorPo: { equals: '' } },
            { nomorPo: { equals: 'NY' } },
          ],
        });
      }
    }

    if (region && region.trim() !== '') {
      const regions = region.split(',').map((r) => r.trim()).filter(Boolean);
      if (regions.length > 0) {
        andConditions.push({
          region: { in: regions as Region[] },
        });
      }
    }

    if (mktStatus && mktStatus.trim() !== '') {
      const statuses = mktStatus.split(',').map((s) => s.trim()).filter(Boolean);
      if (statuses.length > 0) {
        andConditions.push({
          mktStatus: { in: statuses as MktStatus[] },
        });
      }
    }

    if (pidYear && pidYear.trim() !== '') {
      const years = pidYear.split(',').map((y) => y.trim()).filter(Boolean);
      if (years.length > 0) {
        andConditions.push({
          pidYear: { in: years as PidYear[] },
        });
      }
    }

    if (sow && sow.trim() !== '') {
      const sows = sow.split(',').map((s) => s.trim()).filter(Boolean);
      if (sows.length > 0) {
        andConditions.push({
          sow: { in: sows as SowStatus[] },
        });
      }
    }

    if (portofolio && portofolio.trim() !== '') {
      const portos = portofolio.split(',').map((p) => p.trim()).filter(Boolean);
      if (portos.length > 0) {
        andConditions.push({
          portofolio: { in: portos as Portofolio[] },
        });
      }
    }

    const where: Prisma.SiteDataWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const [data, total] = await Promise.all([
      this.prisma.siteData.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'asc' },
      }),
      this.prisma.siteData.count({ where }),
    ]);

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data,
    };
  }

  async findOne(id: number) {
    return this.prisma.siteData.findUnique({
      where: { id },
    });
  }

  async create(dto: Record<string, any>) {
    const nomorPo = dto.nomorPo;
    const statusIoms = dto.statusIoms;

    if (!hasValidPo(nomorPo) && getStatusIomsStage(statusIoms) >= 6) {
      throw new BadRequestException(
        'Site yang tidak memiliki nomor PO (Purchase Order) tidak dapat mengubah Status IOMS ke tahap 6 atau seterusnya. Hanya dapat memilih Status IOMS di bawah tahap 6.',
      );
    }

    const created = await this.prisma.siteData.create({
      data: {
        ...dto,
        statusData: 'edit manual',
      } as any,
    });

    // Sync back to WorkOrder if progressProject is updated
    if (created.siteId && created.progressProject) {
      await this.prisma.workOrder.updateMany({
        where: {
          AND: [
            {
              OR: [
                {
                  siteIdTenant: { equals: created.siteId, mode: 'insensitive' },
                },
                { projectId: { equals: created.siteId, mode: 'insensitive' } },
                {
                  pidReference: { equals: created.siteId, mode: 'insensitive' },
                },
                { oldSiteId: { equals: created.siteId, mode: 'insensitive' } },
              ],
            },
            {
              scopeTable: {
                in: [
                  'NEWBS2S',
                  'NEWCOLO',
                  'NEWRESELLER',
                  'RELOCATION',
                  'SOLUSION',
                ] as any,
              },
            },
          ],
        },
        data: {
          deploymentStatus: created.progressProject,
        },
      });
    }

    return created;
  }

  async update(id: number, dto: Record<string, any>) {
    const existing = await this.findOne(id);
    if (!existing) {
      throw new NotFoundException(`SiteData dengan ID ${id} tidak ditemukan`);
    }

    const nomorPo =
      dto.nomorPo !== undefined ? dto.nomorPo : existing.nomorPo;
    const statusIoms =
      dto.statusIoms !== undefined ? dto.statusIoms : existing.statusIoms;

    if (!hasValidPo(nomorPo) && getStatusIomsStage(statusIoms) >= 6) {
      throw new BadRequestException(
        'Site yang tidak memiliki nomor PO (Purchase Order) tidak dapat mengubah Status IOMS ke tahap 6 atau seterusnya. Hanya dapat memilih Status IOMS di bawah tahap 6.',
      );
    }

    const updated = await this.prisma.siteData.update({
      where: { id },
      data: {
        ...dto,
        statusData: 'edit manual',
      } as any,
    });

    // Sync back to WorkOrder if progressProject is updated
    const siteId = updated.siteId || existing.siteId;
    if (siteId && updated.progressProject) {
      await this.prisma.workOrder.updateMany({
        where: {
          AND: [
            {
              OR: [
                { siteIdTenant: { equals: siteId, mode: 'insensitive' } },
                { projectId: { equals: siteId, mode: 'insensitive' } },
                { pidReference: { equals: siteId, mode: 'insensitive' } },
                { oldSiteId: { equals: siteId, mode: 'insensitive' } },
              ],
            },
            {
              scopeTable: {
                in: [
                  'NEWBS2S',
                  'NEWCOLO',
                  'NEWRESELLER',
                  'RELOCATION',
                  'SOLUSION',
                ] as any,
              },
            },
          ],
        },
        data: {
          deploymentStatus: updated.progressProject,
        },
      });
    }

    return updated;
  }

  async remove(id: number, user?: any) {
    const existing = await this.findOne(id);
    if (!existing) {
      throw new NotFoundException(`SiteData dengan ID ${id} tidak ditemukan`);
    }
    const deleted = await this.prisma.siteData.delete({
      where: { id },
    });
    await this.deleteHistoryService.logDelete('SiteData', id, existing, user);
    return deleted;
  }

  async removeMany(ids: number[], user?: any) {
    const items = await this.prisma.siteData.findMany({
      where: { id: { in: ids } },
    });
    const deleted = await this.prisma.siteData.deleteMany({
      where: { id: { in: ids } },
    });
    for (const item of items) {
      await this.deleteHistoryService.logDelete(
        'SiteData',
        item.id,
        item,
        user,
      );
    }
    return deleted;
  }

  async scanAll() {
    return this.scanAndFillPid();
  }

  async removeAll(user?: any) {
    const items = await this.prisma.siteData.findMany();
    const deleted = await this.prisma.siteData.deleteMany({});
    for (const item of items) {
      await this.deleteHistoryService.logDelete(
        'SiteData',
        item.id,
        item,
        user,
      );
    }
    return deleted;
  }

  async scanAndFillPid() {
    const emptySites = await this.prisma.siteData.findMany({
      where: {
        OR: [
          { pid: null },
          { pid: '' },
          { pid: 'NY' },
          { pidYear: null },
          { pidYear: PidYear.NY },
          { statusPid: null },
          { nomorPo: null },
          { nomorPo: '' },
          { nomorPo: 'NY' },
          { statusPo: null },
          { mkt: null },
          { mkt: '' },
        ],
      },
    });

    if (emptySites.length === 0) {
      return {
        scanned: 0,
        updated: 0,
        message: 'Tidak ada data site yang perlu di-scan.',
      };
    }

    let updatedCount = 0;
    const details: Array<any> = [];

    for (const site of emptySites) {
      const siteId = site.siteId?.trim();
      if (!siteId) continue;

      // Cari di workOrder dengan filter scopeTable bernilai salah satu dari: NEWBS2S, NEWCOLO, NEWRESELLER, RELOCATION, SOLUSION
      const woMatch = await this.prisma.workOrder.findFirst({
        where: {
          AND: [
            {
              OR: [
                { siteIdTenant: { equals: siteId, mode: 'insensitive' } },
                { projectId: { equals: siteId, mode: 'insensitive' } },
                { pidReference: { equals: siteId, mode: 'insensitive' } },
                { oldSiteId: { equals: siteId, mode: 'insensitive' } },
              ],
            },
            {
              scopeTable: {
                in: [
                  'NEWBS2S',
                  'NEWCOLO',
                  'NEWRESELLER',
                  'RELOCATION',
                  'SOLUSION',
                ] as any,
              },
            },
          ],
        },
        orderBy: { id: 'desc' },
      });

      const poMatch = await this.prisma.purchaseOrder.findFirst({
        where: {
          siteId: { equals: siteId, mode: 'insensitive' },
        },
      });

      const updateData: Prisma.SiteDataUpdateInput = {};
      let needsUpdate = false;

      if (woMatch) {
        const newPid = woMatch.projectId || woMatch.pidReference || null;
        const newPidYearRaw =
          woMatch.projectId || woMatch.pidReference || woMatch.woReleaseDate
            ? String(
                woMatch.woReleaseDate
                  ? new Date(woMatch.woReleaseDate).getFullYear()
                  : '',
              )
            : null;

        let mappedPidYear: PidYear | undefined = undefined;
        if (newPidYearRaw) {
          if (newPidYearRaw.includes('2023') || newPidYearRaw.includes('23'))
            mappedPidYear = PidYear.YEAR_2023;
          else if (
            newPidYearRaw.includes('2025') ||
            newPidYearRaw.includes('25')
          )
            mappedPidYear = PidYear.YEAR_2025;
          else if (
            newPidYearRaw.includes('2026') ||
            newPidYearRaw.includes('26')
          )
            mappedPidYear = PidYear.YEAR_2026;
        }
        if (!mappedPidYear && woMatch.woReleaseDate) {
          const yr = new Date(woMatch.woReleaseDate).getFullYear();
          if (yr === 2023) mappedPidYear = PidYear.YEAR_2023;
          else if (yr === 2025) mappedPidYear = PidYear.YEAR_2025;
          else if (yr === 2026) mappedPidYear = PidYear.YEAR_2026;
        }

        if (!site.pid || site.pid === '' || site.pid === 'NY') {
          if (newPid) {
            updateData.pid = newPid;
            updateData.statusPid = StatusPid.PID_RELEASED;
          } else {
            updateData.pid = 'NY';
            updateData.statusPid = StatusPid.NY_WO;
          }
          needsUpdate = true;
        }

        if (!site.pidYear || site.pidYear === PidYear.NY) {
          updateData.pidYear = mappedPidYear || PidYear.NY;
          needsUpdate = true;
        }

        if (!site.statusPid) {
          updateData.statusPid =
            updateData.pid && updateData.pid !== 'NY'
              ? StatusPid.PID_RELEASED
              : StatusPid.NY_WO;
          needsUpdate = true;
        }
      } else {
        if (!site.pid || site.pid === '' || site.pid === 'NY') {
          updateData.pid = 'NY';
          updateData.statusPid = StatusPid.NY_WO;
          needsUpdate = true;
        }
        if (!site.pidYear || site.pidYear === PidYear.NY) {
          updateData.pidYear = PidYear.NY;
          needsUpdate = true;
        }
        if (!site.statusPid) {
          updateData.statusPid = StatusPid.NY_WO;
          needsUpdate = true;
        }
      }

      if (poMatch && poMatch.purchaseOrder) {
        const poNo = String(poMatch.purchaseOrder).trim();
        const poLower = poNo.toLowerCase();

        if (
          !site.nomorPo ||
          site.nomorPo === '' ||
          site.nomorPo.toUpperCase() === 'NY' ||
          !site.statusPo
        ) {
          updateData.nomorPo = poNo;
          if (poLower.includes('drop') || poLower.includes('cancel')) {
            updateData.statusPo = StatusPo.NO_NEED as any;
          } else {
            updateData.statusPo = StatusPo.PO_RELEASED;
          }
          needsUpdate = true;
        }

        if (!site.mkt || site.mkt === '') {
          updateData.mkt = poNo;
          needsUpdate = true;
        }
      } else {
        if (
          !site.nomorPo ||
          site.nomorPo === '' ||
          site.nomorPo.toUpperCase() === 'NY'
        ) {
          updateData.nomorPo = 'NY';
          updateData.statusPo = StatusPo.NY_PO;
          needsUpdate = true;
        }
        if (!site.statusPo) {
          updateData.statusPo = StatusPo.NY_PO;
          needsUpdate = true;
        }
      }

      if (needsUpdate) {
        await this.prisma.siteData.update({
          where: { id: site.id },
          data: {
            ...updateData,
            statusData: 'edit manual',
          },
        });
        updatedCount++;
        details.push({
          siteId,
          nomorPo: updateData.nomorPo,
          statusPo: updateData.statusPo,
          mkt: updateData.mkt,
        });
      }
    }

    return {
      scanned: emptySites.length,
      updated: updatedCount,
      details,
      message: `Scan otomatis selesai. Berhasil memperbarui ${updatedCount} dari ${emptySites.length} site data.`,
    };
  }
}
