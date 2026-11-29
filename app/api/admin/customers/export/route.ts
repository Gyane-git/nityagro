import ExcelJS from "exceljs";
import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/auth";

export const runtime = "nodejs";

function getErrorStatus(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHORIZED") return 401;
  if (message === "FORBIDDEN") return 403;
  return 500;
}

export async function GET(req: Request) {
  try {
    await requireAdminPermission("customers");
    const { searchParams } = new URL(req.url);
    const search = String(searchParams.get("search") || "").trim();
    const searchFields: Prisma.UsersWhereInput[] = [
      { name: { contains: search } },
      { email: { contains: search } },
      { phone: { contains: search } },
    ];
    if (/^\d+$/.test(search)) searchFields.push({ userId: BigInt(search) });
    const where = search ? { OR: searchFields } : {};

    const customers = await prisma.users.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { address: true, orders: true },
        },
      },
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Nityagro Admin";
    workbook.created = new Date();
    const sheet = workbook.addWorksheet("Customers", {
      views: [{ state: "frozen", ySplit: 1 }],
      pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });

    sheet.columns = [
      { header: "Customer ID", key: "userId", width: 16, style: { numFmt: "@" } },
      { header: "Full Name", key: "fullName", width: 28 },
      { header: "Email", key: "email", width: 34 },
      { header: "Phone", key: "phone", width: 20, style: { numFmt: "@" } },
      { header: "Status", key: "status", width: 14 },
      { header: "Orders", key: "orders", width: 12 },
      { header: "Addresses", key: "addresses", width: 14 },
      { header: "Registered At", key: "createdAt", width: 24, style: { numFmt: "dd mmm yyyy, hh:mm" } },
    ];

    for (const customer of customers) {
      sheet.addRow({
        userId: customer.userId.toString(),
        fullName: customer.name || "",
        email: customer.email || "",
        phone: customer.phone || "",
        status: customer.status ? "Active" : "Inactive",
        orders: customer._count.orders,
        addresses: customer._count.address,
        createdAt: customer.createdAt,
      });
    }

    const header = sheet.getRow(1);
    header.height = 24;
    header.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF176B50" } };
    header.alignment = { vertical: "middle", horizontal: "left" };
    sheet.autoFilter = { from: "A1", to: `H${Math.max(1, customers.length + 1)}` };

    for (let rowNumber = 2; rowNumber <= customers.length + 1; rowNumber += 1) {
      const row = sheet.getRow(rowNumber);
      row.height = 20;
      if (rowNumber % 2 === 1) {
        row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F7F5" } };
      }
      row.alignment = { vertical: "middle" };
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="customers_${date}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to export customers";
    return NextResponse.json({ success: false, message }, { status: getErrorStatus(error) });
  }
}
