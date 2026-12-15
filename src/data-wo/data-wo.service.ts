import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  Bulan,
  CustomerTable,
  SOWKOM,
  Daerah,
  Province,
  ScopeTable,
  CatalogTable,
  DeploymentStatus,
  Prisma,
} from '@prisma/client';
import * as XLSX from 'xlsx';
import { PrismaService } from '../prisma/prisma.service';
import { getSheetConfig, selectValidSheet } from '../common/sheet-validator.util';
import { DeleteHistoryService } from '../common/delete-history.service';

@Injectable()
export class DataWoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly deleteHistoryService: DeleteHistoryService,
  ) {}

  async importExcel(buffer: Buffer, sheetNameParam?: string) {
    let workbook: XLSX.WorkBook;
    try {
      workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    } catch {
      throw new BadRequestException('File tidak dapat dibaca sebagai Excel');
    }

    let targetSheetName = '';
    const sheetConfig = getSheetConfig();

    const configuredTarget =
      sheetNameParam && sheetNameParam.trim() !== ''
        ? sheetNameParam
        : sheetConfig.targetSheets?.dataWO;

    if (configuredTarget && configuredTarget.trim() !== '') {
      const requested = configuredTarget.trim();
      const found = workbook.SheetNames.find(
        (s) =>
          s.trim().toLowerCase() === requested.toLowerCase() ||
          s.trim().toLowerCase().includes(requested.toLowerCase()),
      );
      if (!found) {
        throw new BadRequestException(
          `Sheet dengan nama target "${configuredTarget}" tidak ditemukan di file Excel. Daftar sheet yang tersedia: ${workbook.SheetNames.join(', ')}`,
        );
      }
      targetSheetName = found;
    } else {
      targetSheetName = selectValidSheet(
        workbook.SheetNames,
        sheetConfig.allowedSheets?.dataWO || ['wo', 'sheet1', 'data wo', 'all wo'],
      );
      if (!targetSheetName) {
        throw new BadRequestException(
          `Sheet yang valid tidak ditemukan. Sheet yang tersedia: ${workbook.SheetNames.join(', ')}`,
        );
      }
    }

    const sheet = workbook.Sheets[targetSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: null,
      raw: false,
      blankrows: false,
      range: 1, // Baris 1 header
    });

    if (rows.length === 0) {
      throw new BadRequestException('Sheet Excel tidak berisi baris data');
    }

    const accepted: any[] = [];
    const skipped: Array<{ row: number; reason: string }> = [];

    rows.forEach((row) => {
      const mapped = this.mapRow(row);

      const projectId = this.asText(mapped.projectId);
      const salesOrder = this.asText(mapped.salesOrder);

      if (!projectId && !salesOrder && !this.hasAnyValue(mapped)) {
        return; // Lewati baris kosong
      }

      accepted.push({
        bulan: this.asEnumBulan(mapped.bulan),
        customerTable: this.asEnumCustomer(mapped.customerTable),
        tgEtg: this.asText(mapped.tgEtg),
        batch: this.asText(mapped.batch),
        sowKom: this.asEnumSowKom(mapped.sowKom),
        name: this.asText(mapped.name),
        woReleaseDate: this.asDate(mapped.woReleaseDate),
        salesOrder,
        projectId,
        pidReference: this.asText(mapped.pidReference),
        oldSiteId: this.asText(mapped.oldSiteId),
        siteIdTenant: this.asText(mapped.siteIdTenant),
        siteNameTenant: this.asText(mapped.siteNameTenant),
        daerah: this.asEnumDaerah(mapped.daerah),
        area: this.asText(mapped.area),
        districtOrCity: this.asText(mapped.districtOrCity),
        province: this.asEnumProvince(mapped.province),
        productScope: this.asText(mapped.productScope),
        scopeTable: this.asEnumScope(mapped.scopeTable),
        catalogTable: this.asEnumCatalog(mapped.catalogTable),
        deploymentStatus: this.asEnumDeploymentStatus(mapped.deploymentStatus),
        detailDeployment: this.asText(mapped.detailDeployment),
        iomsStatus: this.asText(mapped.iomsStatus),
      });
    });

    if (accepted.length === 0) {
      return {
        sheet: targetSheetName,
        imported: 0,
        skipped: skipped.length,
        details: skipped,
        message: 'Tidak ada baris data yang valid untuk diimpor',
      };
    }

    // 1. Ambil daftar projectId (PID) atau salesOrder yang sudah ada di database WorkOrder
    const existingWorkOrders = await this.prisma.workOrder.findMany({
      select: { projectId: true, salesOrder: true },
    });
    const existingPidsSet = new Set(
      existingWorkOrders.map((w) => (w.projectId ? w.projectId.trim().toLowerCase() : '')).filter(Boolean)
    );
    const existingSalesOrdersSet = new Set(
      existingWorkOrders.map((w) => (w.salesOrder ? w.salesOrder.trim().toLowerCase() : '')).filter(Boolean)
    );

    // 2. Filter hanya baris yang projectId atau salesOrder-nya belum ada di database (mencegah duplikat saat upload file yang sama dengan tambahan data baru)
    const newAccepted = accepted.filter((item) => {
      const pId = String(item.projectId || '').trim().toLowerCase();
      const sOrder = String(item.salesOrder || '').trim().toLowerCase();

      const isPidExist = pId && pId !== '-' && pId !== 'ny' && existingPidsSet.has(pId);
      const isSalesOrderExist = sOrder && sOrder !== '-' && sOrder !== 'ny' && existingSalesOrdersSet.has(sOrder);

      // Jika keduanya ada dan sudah terdaftar di database, skip (tidak diimpor ulang)
      if (isPidExist || isSalesOrderExist) {
        return false;
      }
      return true;
    });

    if (newAccepted.length === 0) {
      return {
        sheet: targetSheetName,
        imported: 0,
        skipped: accepted.length + skipped.length,
        duplicatesAlreadyInDatabase: accepted.length,
        details: skipped,
        message: 'Semua data Work Order di file Excel sudah ada di database. Tidak ada data baru yang ditambahkan.',
      };
    }

    const result = await this.prisma.workOrder.createMany({
      data: newAccepted.map((item) => ({ ...item, statusData: 'data baru' })),
      skipDuplicates: true,
    });

    const duplicatesCount = accepted.length - newAccepted.length;

    return {
      sheet: targetSheetName,
      imported: result.count,
      skipped: skipped.length + duplicatesCount,
      duplicatesAlreadyInDatabase: duplicatesCount,
      details: skipped,
    };
  }

  private mapRow(row: Record<string, unknown>): Record<string, unknown> {
    const mapped: Record<string, unknown> = {};
    const HEADER_TO_FIELD: Record<string, string> = {
      bulan: 'bulan',
      customer: 'customerTable',
      'customer table': 'customerTable',
      customertable: 'customerTable',
      tg_etg: 'tgEtg',
      'tg / etg': 'tgEtg',
      'tg etg': 'tgEtg',
      batch: 'batch',
      sow_kom: 'sowKom',
      'sow kom': 'sowKom',
      sowkom: 'sowKom',
      name: 'name',
      wo_release_date: 'woReleaseDate',
      'wo release date': 'woReleaseDate',
      sales_order: 'salesOrder',
      'sales order': 'salesOrder',
      project_id: 'projectId',
      'project id': 'projectId',
      pid_reference: 'pidReference',
      'pid reference': 'pidReference',
      old_site_id: 'oldSiteId',
      'old site id': 'oldSiteId',
      site_id_tenant: 'siteIdTenant',
      'site id tenant': 'siteIdTenant',
      site_name_tenant: 'siteNameTenant',
      'site name tenant': 'siteNameTenant',
      daerah: 'daerah',
      area: 'area',
      district_or_city: 'districtOrCity',
      'district or city': 'districtOrCity',
      province: 'province',
      product_scope: 'productScope',
      'product scope': 'productScope',
      scope_table: 'scopeTable',
      'scope table': 'scopeTable',
      catalog_table: 'catalogTable',
      'catalog table': 'catalogTable',
      deployment_status: 'deploymentStatus',
      'deployment status': 'deploymentStatus',
      detail_deployment: 'detailDeployment',
      'detail deployment': 'detailDeployment',
      status_ioms: 'iomsStatus',
      'status ioms': 'iomsStatus',
      'ioms status': 'iomsStatus',
    };

    for (const [header, value] of Object.entries(row)) {
      const normalizedHeader = header.trim().toLowerCase().replace(/[\s-]+/g, ' ');
      const field = HEADER_TO_FIELD[normalizedHeader];
      if (field) {
        mapped[field] = value;
      }
    }
    return mapped;
  }

  private asText(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    const text = String(value).trim();
    return text.length > 0 ? text : null;
  }

  private asDate(value: unknown): Date | null {
    const text = this.asText(value);
    if (!text) return null;
    const date = new Date(text);
    return isNaN(date.getTime()) ? null : date;
  }

  private asEnumBulan(val: unknown): Bulan | null {
    const text = this.asText(val);
    if (!text) return null;
    const norm = text.toLowerCase();
    if (norm.includes('jan') || norm.includes('01')) return Bulan.JANUARI;
    if (norm.includes('feb') || norm.includes('02')) return Bulan.FEBRUARI;
    if (norm.includes('mar') || norm.includes('03')) return Bulan.MARET;
    if (norm.includes('apr') || norm.includes('04')) return Bulan.APRIL;
    if (norm.includes('mei') || norm.includes('may') || norm.includes('05')) return Bulan.MEI;
    if (norm.includes('jun') || norm.includes('06')) return Bulan.JUNI;
    if (norm.includes('jul') || norm.includes('07')) return Bulan.JULI;
    if (norm.includes('agu') || norm.includes('aug') || norm.includes('08')) return Bulan.AGUSTUS;
    if (norm.includes('sep') || norm.includes('09')) return Bulan.SEPTEMBER;
    if (norm.includes('okt') || norm.includes('oct') || norm.includes('10')) return Bulan.OKTOBER;
    if (norm.includes('nov') || norm.includes('11')) return Bulan.NOVEMBER;
    if (norm.includes('des') || norm.includes('dec') || norm.includes('12')) return Bulan.DESEMBER;
    return null;
  }

  private asEnumCustomer(val: unknown): CustomerTable | null {
    const text = this.asText(val);
    if (!text) return null;
    const upper = text.toUpperCase();
    if (upper.includes('XL')) return CustomerTable.XL;
    if (upper.includes('TSEL') || upper.includes('TELKOMSEL')) return CustomerTable.Tsel;
    if (upper.includes('TELKOM')) return CustomerTable.Telkom;
    if (upper.includes('SURGE')) return CustomerTable.Surge;
    if (upper.includes('MYREP')) return CustomerTable.MyRep;
    if (upper.includes('IOH') || upper.includes('INDOSAT')) return CustomerTable.IoH;
    return null;
  }

  private asEnumSowKom(val: unknown): SOWKOM | null {
    const text = this.asText(val);
    if (!text) return null;
    const upper = text.toUpperCase();
    if (upper.includes('COLLO TP') || upper.includes('COLLOTP')) return SOWKOM.COLLO_TP;
    if (upper.includes('EASY POLE')) return SOWKOM.EASY_POLE;
    if (upper.includes('ONE LEG')) return SOWKOM.ONE_LEG;
    if (upper.includes('B2S')) return SOWKOM.B2S;
    if (upper.includes('COLO')) return SOWKOM.COLO;
    return null;
  }

  private asEnumDaerah(val: unknown): Daerah | null {
    const text = this.asText(val);
    if (!text) return null;
    const upper = text.toUpperCase();
    if (upper.includes('TENGAH')) return Daerah.JAWA_TENGAH;
    if (upper.includes('TIMUR')) return Daerah.JAWA_TIMUR;
    if (upper.includes('BALI')) return Daerah.BALINUSRA;
    return null;
  }

  private asEnumProvince(val: unknown): Province | null {
    const text = this.asText(val);
    if (!text) return null;
    const upper = text.toUpperCase();
    if (upper.includes('TENGAH')) return Province.PROVINSI_JAWA_TENGAH;
    if (upper.includes('TIMUR')) return Province.PROVINSI_JAWA_TIMUR;
    if (upper.includes('BALI')) return Province.PROVINSI_BALI;
    if (upper.includes('YOGYA')) return Province.DI_YOGYAKARTA;
    if (upper.includes('NTB')) return Province.PROVINSI_NTB;
    if (upper.includes('NTT')) return Province.PROVINSI_NTT;
    return null;
  }

  private asEnumScope(val: unknown): ScopeTable | null {
    const text = this.asText(val);
    if (!text) return null;
    const upper = text.toUpperCase();
    // Direct match against Prisma enum keys if passed directly (e.g. "NEWBS2S")
    if (upper === 'NEWBS2S' || ScopeTable[upper as keyof typeof ScopeTable]) {
      return ScopeTable[upper as keyof typeof ScopeTable];
    }
    const lower = text.toLowerCase();
    if (lower.includes('new ring')) return ScopeTable.NEW_RING;
    if (lower.includes('new span')) return ScopeTable.NEW_SPAN;
    if (lower.includes('not paid service')) return ScopeTable.NOT_PAID_SERVICE;
    if (lower === 'otc') return ScopeTable.OTC;
    if (lower.includes('paid service')) return ScopeTable.PAID_SERVICE;
    if (lower.includes('power to tower')) return ScopeTable.POWER_TO_TOWER;
    if (lower.includes('relocation')) return ScopeTable.RELOCATION;
    if (lower.includes('sewa lahan')) return ScopeTable.SEWA_LAHAN;
    if (lower === 'sps') return ScopeTable.SPS;
    if (lower.includes('solution') || lower.includes('solusion')) return ScopeTable.SOLUSION;
    if (lower.includes('access fo')) return ScopeTable.ACCESS_FO_TO_SITE;
    if (lower === 'ftth') return ScopeTable.FTTH;
    if (lower === 'fttt') return ScopeTable.FTTT;
    if (lower.includes('insert ring')) return ScopeTable.INSERT_RING;
    if (lower.includes('insert site')) return ScopeTable.INSERT_SITE;
    if (lower.includes('insert span')) return ScopeTable.INSERT_SPAN;
    if (lower.includes('new b2s') || lower.includes('b2s')) return ScopeTable.NEWBS2S;
    if (lower.includes('new colo') || lower.includes('colo')) return ScopeTable.NEWCOLO;
    if (lower.includes('new reseller') || lower.includes('reseller')) return ScopeTable.NEWRESELLER;
    return null;
  }

  private asEnumCatalog(val: unknown): CatalogTable | null {
    const text = this.asText(val);
    if (!text) return null;
    const upper = text.toUpperCase();
    if (upper.includes('RESELLER')) return CatalogTable.RESELLER;
    if (upper.includes('COLO')) return CatalogTable.COLO;
    if (upper.includes('B2S')) return CatalogTable.B2S;
    return null;
  }

  private asEnumDeploymentStatus(val: unknown): DeploymentStatus | null {
    const text = this.asText(val);
    if (!text) return null;
    const upper = text.toUpperCase();
    if (upper === 'NY_START' || upper.includes('NY START') || upper.includes('1. NY START')) return DeploymentStatus.NY_START;
    if (upper === 'SIS_SES' || upper.includes('SIS/SES') || upper.includes('2. SIS/SES')) return DeploymentStatus.SIS_SES;
    if (upper === 'SITAC' || upper.includes('SITAC') || upper.includes('3. SITAC')) return DeploymentStatus.SITAC;
    if (upper === 'RFC' || upper.includes('RFC') || upper.includes('4. RFC')) return DeploymentStatus.RFC;
    if (upper === 'CME' || upper.includes('CME') || upper.includes('5. CME')) return DeploymentStatus.CME;
    if (upper === 'RFI' || upper.includes('RFI') || upper.includes('6. RFI')) return DeploymentStatus.RFI;
    if (upper === 'HOLD' || upper.includes('HOLD') || upper.includes('7. HOLD')) return DeploymentStatus.HOLD;
    if (upper === 'DROP' || upper.includes('DROP') || upper.includes('8. DROP')) return DeploymentStatus.DROP;
    return null;
  }

  private hasAnyValue(mapped: Record<string, unknown>): boolean {
    return Object.values(mapped).some(
      (v) => v !== null && v !== undefined && String(v).trim() !== '',
    );
  }

  async findByFilters(
    scopeTables?: string | string[],
    customerTables?: string | string[],
    provinces?: string | string[],
    daerahs?: string | string[],
    sowKoms?: string | string[],
    bulans?: string | string[],
    catalogTables?: string | string[],
  ) {
    const andConditions: Prisma.WorkOrderWhereInput[] = [];

    const addEnumFilter = (
      field: keyof Prisma.WorkOrderWhereInput,
      values?: string | string[],
      converter?: (v: unknown) => any,
    ) => {
      const arr = Array.isArray(values) ? values : values ? [values] : [];
      const cleanArr = arr.map((v) => v.trim()).filter((v) => v.length > 0);
      if (cleanArr.length > 0) {
        const converted = converter
          ? cleanArr.map((v) => converter(v)).filter((v) => v !== null && v !== undefined)
          : cleanArr;
        if (converted.length > 0) {
          andConditions.push({
            [field]: {
              in: converted,
            },
          });
        }
      }
    };

    addEnumFilter('scopeTable', scopeTables, (v) => this.asEnumScope(v));
    addEnumFilter('customerTable', customerTables, (v) => this.asEnumCustomer(v));
    addEnumFilter('province', provinces, (v) => this.asEnumProvince(v));
    addEnumFilter('daerah', daerahs, (v) => this.asEnumDaerah(v));
    addEnumFilter('sowKom', sowKoms, (v) => this.asEnumSowKom(v));
    addEnumFilter('bulan', bulans, (v) => this.asEnumBulan(v));
    addEnumFilter('catalogTable', catalogTables, (v) => this.asEnumCatalog(v));

    const where: Prisma.WorkOrderWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const [data, total] = await Promise.all([
      this.prisma.workOrder.findMany({ where }),
      this.prisma.workOrder.count({ where }),
    ]);

    return {
      total,
      data,
    };
  }

  async findAll(search?: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const where: Prisma.WorkOrderWhereInput = search
      ? {
          OR: [
            { projectId: { contains: search, mode: 'insensitive' } },
            { salesOrder: { contains: search, mode: 'insensitive' } },
            { siteIdTenant: { contains: search, mode: 'insensitive' } },
            { siteNameTenant: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [data, total] = await Promise.all([
      this.prisma.workOrder.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'asc' },
      }),
      this.prisma.workOrder.count({ where }),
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
    const item = await this.prisma.workOrder.findUnique({
      where: { id },
    });
    if (!item) {
      throw new NotFoundException(`WorkOrder dengan ID ${id} tidak ditemukan`);
    }
    return item;
  }

  async create(dto: Record<string, any>) {
    const created = await this.prisma.workOrder.create({
      data: {
        ...dto,
        statusData: 'edit manual',
      } as any,
    });

    // Sync back to SiteData if deploymentStatus is updated and scopeTable is in allowed list
    const scopeTable = created.scopeTable;
    const allowedScopes = ['NEWBS2S', 'NEWCOLO', 'NEWRESELLER', 'RELOCATION', 'SOLUSION'];
    if (scopeTable && allowedScopes.includes(String(scopeTable)) && created.deploymentStatus) {
      const identifiers = [
        created.siteIdTenant,
        created.projectId,
        created.pidReference,
        created.oldSiteId,
      ].filter(Boolean) as string[];

      if (identifiers.length > 0) {
        for (const siteId of identifiers) {
          await this.prisma.siteData.updateMany({
            where: {
              siteId: { equals: siteId.trim(), mode: 'insensitive' },
            },
            data: {
              progressProject: created.deploymentStatus,
            },
          });
        }
      }
    }

    return created;
  }

  async update(id: number, dto: Record<string, any>) {
    const existing = await this.findOne(id);
    const updated = await this.prisma.workOrder.update({
      where: { id },
      data: {
        ...dto,
        statusData: 'edit manual',
      } as any,
    });

    // Sync back to SiteData if deploymentStatus is updated and scopeTable is in allowed list
    const scopeTable = updated.scopeTable || existing.scopeTable;
    const allowedScopes = ['NEWBS2S', 'NEWCOLO', 'NEWRESELLER', 'RELOCATION', 'SOLUSION'];
    if (scopeTable && allowedScopes.includes(String(scopeTable)) && updated.deploymentStatus) {
      const identifiers = [
        updated.siteIdTenant,
        updated.projectId,
        updated.pidReference,
        updated.oldSiteId,
        existing.siteIdTenant,
        existing.projectId,
      ].filter(Boolean) as string[];

      if (identifiers.length > 0) {
        for (const siteId of identifiers) {
          await this.prisma.siteData.updateMany({
            where: {
              siteId: { equals: siteId.trim(), mode: 'insensitive' },
            },
            data: {
              progressProject: updated.deploymentStatus,
            },
          });
        }
      }
    }

    return updated;
  }

  async remove(id: number, user?: any) {
    const existing = await this.findOne(id);
    const deleted = await this.prisma.workOrder.delete({
      where: { id },
    });
    await this.deleteHistoryService.logDelete('WorkOrder', id, existing, user);
    return deleted;
  }

  async removeMany(ids: number[], user?: any) {
    const items = await this.prisma.workOrder.findMany({
      where: { id: { in: ids } },
    });
    const deleted = await this.prisma.workOrder.deleteMany({
      where: { id: { in: ids } },
    });
    for (const item of items) {
      await this.deleteHistoryService.logDelete('WorkOrder', item.id, item, user);
    }
    return deleted;
  }

  async removeAll(user?: any) {
    const items = await this.prisma.workOrder.findMany();
    const deleted = await this.prisma.workOrder.deleteMany({});
    for (const item of items) {
      await this.deleteHistoryService.logDelete('WorkOrder', item.id, item, user);
    }
    return deleted;
  }
}
