import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth";

const serialize = (data: unknown) =>
  JSON.parse(
    JSON.stringify(data, (_, value) =>
      typeof value === "bigint" ? value.toString() : value,
    ),
  );

export async function GET(req: Request) {
  try {
    await requireAdminPermission("customers");
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20)));
    const search = String(searchParams.get("search") || "").trim();
    const skip = (page - 1) * limit;

    const searchFields: Prisma.UsersWhereInput[] = [
      { name: { contains: search } },
      { email: { contains: search } },
      { phone: { contains: search } },
    ];
    if (/^\d+$/.test(search)) searchFields.push({ userId: BigInt(search) });
    const where: Prisma.UsersWhereInput = search ? { OR: searchFields } : {};

    const [total, users] = await prisma.$transaction([
      prisma.users.count({ where }),
      prisma.users.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          _count: {
            select: {
              address: true,
              orders: true,
            },
          },
        },
      }),
    ]);

    const data = users.map((user) => ({
      id: user.userId.toString(),
      userId: user.userId.toString(),
      fullName: user.name,
      email: user.email,
      phone: user.phone,
      status: user.status,
      createdAt: user.createdAt,
      orderCount: user._count.orders,
      _count: {
        addresses: user._count.address,
      },
    }));

    return NextResponse.json({
      success: true,
      data: serialize(data),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : "Failed to fetch customers",
      },
      {
        status:
          error instanceof Error && error.message === "UNAUTHORIZED" ? 401
            : error instanceof Error && error.message === "FORBIDDEN" ? 403
              : 500,
      },
    );
  }
}
