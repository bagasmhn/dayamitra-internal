import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as XLSX from 'xlsx';
import { PrismaService } from '../prisma/prisma.service';
import { getSheetConfig, selectValidSheet } from '../common/sheet-validator.util';
import { DeleteHistoryService } from '../common/delete-history.service';

@Injectable()
export class PurchaseOrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly deleteHistoryService: DeleteHistoryService,
  ) {}

  async importExcel(buffer: Buffer, sheetNameParam?: string) {
    let workbook: XLSX.WorkBook;
    try {
      workbook = XLSX.read(buffer, { type: 'buffer', cellDates: false, cellStyles: true });
    } catch {
      throw new BadRequestException('File tidak dapat dibaca sebagai Excel');
    }

    let targetSheetName = '';
    const sheetConfig = getSheetConfig();

    const configuredTarget = sheetConfig.targetSheets?.purchaseOrder;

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
      let bestSheet = workbook.SheetNames[0];
      let maxRows = 0;
      for (const name of workbook.SheetNames) {
        const ws = workbook.Sheets[name];
        const json = XLSX.utils.sheet_to_json(ws, { header: 1 });
        let filled = 0;
        for (let i = 0; i < json.length; i++) {
          const r = json[i] as any[];
          if (r && r.some((c) => c !== null && c !== undefined && String(c).trim() !== '')) {
            filled++;
          }
        }
        if (filled > maxRows) {
          maxRows = filled;
          bestSheet = name;
        }
      }
      targetSheetName = bestSheet;
    }

    const sheet = workbook.Sheets[targetSheetName];

    let headerRowIndex = 0;
    for (let r = 0; r < 5; r++) {
      const cellA = sheet[XLSX.utils.encode_cell({ r, c: 0 })];
      const cellB = sheet[XLSX.utils.encode_cell({ r, c: 1 })];
      const cellC = sheet[XLSX.utils.encode_cell({ r, c: 2 })];
      const rowVals = [cellA?.v, cellB?.v, cellC?.v].map((v) => String(v || '').trim().toLowerCase());
      if (rowVals.includes('purchase order') || rowVals.includes('site id') || rowVals.includes('po')) {
        headerRowIndex = r;
        break;
      }
    }

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: null,
      raw: true,
      blankrows: false,
      range: headerRowIndex,
    });

    if (rows.length === 0) {
      throw new BadRequestException(`Sheet "${targetSheetName}" tidak berisi baris data`);
    }

    const accepted: any[] = [];
    const skipped: Array<{ row: number; reason: string }> = [];

    rows.forEach((row, index) => {
      const sourceRowNumber = index + headerRowIndex + 2;
      const mapped = this.mapRow(row);

      const purchaseOrder = this.asText(mapped.purchaseOrder);
      const siteId = this.asText(mapped.siteId);

      if (!purchaseOrder && !siteId && !this.hasAnyValue(mapped)) {
        return;
      }

      const uicRaw = this.asText(mapped.uic);
      if (uicRaw) {
        const uicUpper = uicRaw.toUpperCase();
        if (uicUpper === 'CLOSED' || uicUpper.includes('CLOSED')) {
          skipped.push({
            row: sourceRowNumber,
            reason: `Skipped because UIC contains closed status: "${uicRaw}"`,
          });
          return;
        }
      }

      const sowRaw = this.asText(mapped.sow);
      if (sowRaw) {
        const sowLower = sowRaw.toLowerCase().replace(/[\s-_]+/g, '');
        if (sowLower === 'poinflasi' || sowLower === 'recurring') {
          skipped.push({
            row: sourceRowNumber,
            reason: `Skipped because SOW is restricted (poinflasi or recurring): "${sowRaw}"`,
          });
          return;
        }
      }

      accepted.push({
        purchaseOrder,
        poLineItem: this.asText(mapped.poLineItem),
        siteId,
        sow: this.asText(mapped.sow),
        grupTargetClosing: this.asDateOrText(mapped.grupTargetClosing),
        milestoneBilling: this.asText(mapped.milestoneBilling),
        remarksProgress: this.asText(mapped.remarksProgress),
        uic: uicRaw,
        regional: this.asText(mapped.regional),
        poReleasedDate: this.asDate(mapped.poReleasedDate),
        year: this.asInt(mapped.year),
        poQty: this.asDecimal(mapped.poQty),
        unitQty: this.asDecimal(mapped.unitQty),
        netprice: this.asDecimal(mapped.netprice),
        discount: this.asDecimal(mapped.discount),
        paidOffValue: this.asDecimal(mapped.paidOffValue),
        remainingValue: this.asDecimal(mapped.remainingValue),
        poDueDate: this.asDate(mapped.poDueDate),
      });
    });

    if (accepted.length === 0) {
      return {
        sheet: targetSheetName,
        imported: 0,
        skipped: skipped.length,
        details: skipped,
        message: `Tidak ada baris data purchase order yang valid di sheet "${targetSheetName}"`,
      };
    }

    const result = await this.prisma.purchaseOrder.createMany({
      data: accepted,
      skipDuplicates: true,
    });

    return {
      sheet: targetSheetName,
      imported: result.count,
      skipped: skipped.length,
      details: skipped,
    };
  }

  private mapRow(row: Record<string, unknown>): Record<string, unknown> {
    const mapped: Record<string, unknown> = {};
    const HEADER_TO_FIELD: Record<string, string> = {
      purchase_order: 'purchaseOrder',
      'purchase order': 'purchaseOrder',
      po: 'purchaseOrder',
      po_line_item: 'poLineItem',
      'po line item': 'poLineItem',
      site_id: 'siteId',
      'site id': 'siteId',
      sow: 'sow',
      grup_target_closing: 'grupTargetClosing',
      'grup target closing': 'grupTargetClosing',
      target_closing: 'grupTargetClosing',
      'target closing': 'grupTargetClosing',
      milestone_billing: 'milestoneBilling',
      'milestone billing': 'milestoneBilling',
      milestone: 'milestoneBilling',
      remarks_progress: 'remarksProgress',
      'remarks progress': 'remarksProgress',
      remarks: 'remarksProgress',
      uic: 'uic',
      regional: 'regional',
      po_released_date: 'poReleasedDate',
      'po released date': 'poReleasedDate',
      released_date: 'poReleasedDate',
      year: 'year',
      po_qty: 'poQty',
      'po qty': 'poQty',
      unit_qty: 'unitQty',
      'unit qty': 'unitQty',
      netprice: 'netprice',
      net_price: 'netprice',
      'net price': 'netprice',
      discount: 'discount',
      paid_off_value: 'paidOffValue',
      'paid off value': 'paidOffValue',
      remaining_value: 'remainingValue',
      'remaining value': 'remainingValue',
      po_due_date: 'poDueDate',
      'po due date': 'poDueDate',
      due_date: 'poDueDate',
      po_due_date3: 'poDueDate',
      'po due date3': 'poDueDate',
      'po due date 3': 'poDueDate',
    };

    for (const [header, value] of Object.entries(row)) {
      if (!header) continue;
      const normalizedHeader = String(header).trim().toLowerCase().replace(/[\s-]+/g, ' ');
      const field = HEADER_TO_FIELD[normalizedHeader];
      if (field) {
        mapped[field] = value;
      }
    }
    return mapped;
  }

  private hasAnyValue(mapped: Record<string, unknown>): boolean {
    return Object.values(mapped).some((v) => v !== null && v !== undefined && String(v).trim() !== '');
  }

  private asText(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    const text = String(value).trim();
    return text.length > 0 ? text : null;
  }

  private excelSerialToDate(serial: number): Date {
    const o = XLSX.SSF.parse_date_code(serial);
    if (!o || !o.y) {
      // fallback
      const utcDays = Math.floor(serial - 25569);
      const utcValue = utcDays * 86400 * 1000;
      return new Date(utcValue);
    }
    return new Date(Date.UTC(o.y, o.m - 1, o.d));
  }

  private asDate(value: unknown): Date | null {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number') {
      return this.excelSerialToDate(value);
    }
    if (value instanceof Date) {
      return isNaN(value.getTime()) ? null : value;
    }
    const text = String(value).trim();
    if (!text) return null;
    const num = Number(text);
    if (!isNaN(num) && num > 30000 && num < 60000) {
      return this.excelSerialToDate(num);
    }
    const date = new Date(text);
    return isNaN(date.getTime()) ? null : date;
  }

  private asDateOrText(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    if (typeof value === 'number' && value > 30000 && value < 60000) {
      const d = this.excelSerialToDate(value);
      if (!isNaN(d.getTime())) {
        return d.toISOString().split('T')[0];
      }
    }
    return this.asText(value);
  }

  private asInt(value: unknown): number | null {
    const text = this.asText(value);
    if (!text) return null;
    const num = parseInt(text, 10);
    return isNaN(num) ? null : num;
  }

  private asDecimal(value: unknown): Prisma.Decimal | null {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number') {
      return new Prisma.Decimal(value);
    }
    const text = String(value).trim();
    if (!text) return null;
    const cleaned = text.replace(/,/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : new Prisma.Decimal(num);
  }

  async findAll(
    search?: string | string[],
    sow?: string | string[],
    uic?: string | string[],
    regional?: string | string[],
    year?: string | number | (string | number)[],
    month?: string | number | (string | number)[],
    page = 1,
    limit = 50,
  ) {
    const skip = (page - 1) * limit;
    const andConditions: Prisma.PurchaseOrderWhereInput[] = [];

    if (search) {
      const searchValues = Array.isArray(search) ? search : search.split(',').map((s) => s.trim()).filter(Boolean);
      if (searchValues.length > 0) {
        const searchOrConditions: Prisma.PurchaseOrderWhereInput[] = [];
        for (const val of searchValues) {
          searchOrConditions.push(
            { purchaseOrder: { contains: val, mode: 'insensitive' } },
            { siteId: { contains: val, mode: 'insensitive' } },
          );
        }
        andConditions.push({ OR: searchOrConditions });
      }
    }

    if (sow) {
      const sowArr = Array.isArray(sow) ? sow : sow.split(',').map((s) => s.trim()).filter(Boolean);
      if (sowArr.length > 0) {
        andConditions.push({
          OR: sowArr.map((s) => ({ sow: { contains: s, mode: 'insensitive' } })),
        });
      }
    }

    if (uic) {
      const uicArr = Array.isArray(uic) ? uic : uic.split(',').map((s) => s.trim()).filter(Boolean);
      if (uicArr.length > 0) {
        andConditions.push({
          OR: uicArr.map((u) => ({ uic: { equals: u, mode: 'insensitive' } })),
        });
      }
    }

    if (regional) {
      const regArr = Array.isArray(regional) ? regional : regional.split(',').map((s) => s.trim()).filter(Boolean);
      if (regArr.length > 0) {
        andConditions.push({
          OR: regArr.map((r) => ({ regional: { contains: r, mode: 'insensitive' } })),
        });
      }
    }

    if (year !== undefined && year !== null && String(year).trim() !== '') {
      const yearArr = Array.isArray(year)
        ? year.map((y) => Number(y)).filter((y) => !isNaN(y))
        : String(year).split(',').map((y) => Number(y.trim())).filter((y) => !isNaN(y));
      if (yearArr.length > 0) {
        andConditions.push({
          year: { in: yearArr },
        });
      }
    }

    let monthArr: number[] = [];
    if (month !== undefined && month !== null && String(month).trim() !== '') {
      monthArr = Array.isArray(month)
        ? month.map((m) => Number(m)).filter((m) => !isNaN(m) && m >= 1 && m <= 12)
        : String(month).split(',').map((m) => Number(m.trim())).filter((m) => !isNaN(m) && m >= 1 && m <= 12);
    }

    const where: Prisma.PurchaseOrderWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    let [data, total] = await Promise.all([
      this.prisma.purchaseOrder.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'desc' },
      }),
      this.prisma.purchaseOrder.count({ where }),
    ]);

    // If month filter is applied, filter strictly by poReleasedDate month
    if (monthArr.length > 0) {
      const allMatching = await this.prisma.purchaseOrder.findMany({
        where,
        orderBy: { id: 'desc' },
      });
      const filtered = allMatching.filter((item) => {
        if (!item.poReleasedDate) return false;
        const relMonth = new Date(item.poReleasedDate).getMonth() + 1;
        return monthArr.includes(relMonth);
      });
      total = filtered.length;
      data = filtered.slice(skip, skip + limit);
    }

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: number) {
    const item = await this.prisma.purchaseOrder.findUnique({
      where: { id },
    });
    if (!item) {
      throw new NotFoundException(`PurchaseOrder dengan ID ${id} tidak ditemukan`);
    }
    return item;
  }

  async create(dto: Record<string, any>) {
    return this.prisma.purchaseOrder.create({
      data: dto,
    });
  }

  async update(id: number, dto: Record<string, any>) {
    await this.findOne(id);

    const sanitized: Record<string, any> = { ...dto };
    if ('poReleasedDate' in sanitized) {
      sanitized.poReleasedDate = this.asDate(sanitized.poReleasedDate);
    }
    if ('poDueDate' in sanitized) {
      sanitized.poDueDate = this.asDate(sanitized.poDueDate);
    }
    if ('year' in sanitized) {
      sanitized.year = this.asInt(sanitized.year);
    }
    if ('poQty' in sanitized) {
      sanitized.poQty = this.asDecimal(sanitized.poQty);
    }
    if ('unitQty' in sanitized) {
      sanitized.unitQty = this.asDecimal(sanitized.unitQty);
    }
    if ('netprice' in sanitized) {
      sanitized.netprice = this.asDecimal(sanitized.netprice);
    }
    if ('discount' in sanitized) {
      sanitized.discount = this.asDecimal(sanitized.discount);
    }
    if ('paidOffValue' in sanitized) {
      sanitized.paidOffValue = this.asDecimal(sanitized.paidOffValue);
    }
    if ('remainingValue' in sanitized) {
      sanitized.remainingValue = this.asDecimal(sanitized.remainingValue);
    }

    // Automation rule: When milestoneBilling is changed to '12-INVOICE' (or contains 'invoice'), automatically set uic to 'CLOSED'
    if ('milestoneBilling' in sanitized && sanitized.milestoneBilling) {
      const mb = String(sanitized.milestoneBilling).trim().toLowerCase();
      if (mb.includes('invoice') || mb === '12-invoice' || mb === '12 - invoice') {
        sanitized.uic = 'CLOSED';
      }
    }

    return this.prisma.purchaseOrder.update({
      where: { id },
      data: sanitized,
    });
  }

  async remove(id: number, user: any) {
    const item = await this.findOne(id);
    await this.deleteHistoryService.logDelete(
      'PurchaseOrder',
      id,
      item,
      user,
    );
    return this.prisma.purchaseOrder.delete({
      where: { id },
    });
  }

  async removeMany(ids: number[], user: any) {
    const items = await this.prisma.purchaseOrder.findMany({
      where: { id: { in: ids } },
    });
    for (const item of items) {
      await this.deleteHistoryService.logDelete(
        'PurchaseOrder',
        item.id,
        item,
        user,
      );
    }
    const result = await this.prisma.purchaseOrder.deleteMany({
      where: { id: { in: ids } },
    });
    return { count: result.count };
  }

  async removeAll(user: any) {
    const items = await this.prisma.purchaseOrder.findMany();
    for (const item of items) {
      await this.deleteHistoryService.logDelete(
        'PurchaseOrder',
        item.id,
        item,
        user,
      );
    }
    const result = await this.prisma.purchaseOrder.deleteMany({});
    return { count: result.count };
  }
}
