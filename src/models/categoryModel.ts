import prisma from "@/lib/prisma";

export interface CreateCategoryInput {
  name: string;
  color?: string;
  description?: string;
  slaDays?: number;
  features?: string[] | string;
  icon?: string;
}

export const CategoryModel = {
  async getAll() {
    return await prisma.category.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { enquiries: true },
        },
      },
    });
  },

  async getById(id: string) {
    return await prisma.category.findUnique({
      where: { id },
      include: {
        enquiries: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
        _count: {
          select: { enquiries: true },
        },
      },
    });
  },

  async create(data: CreateCategoryInput) {
    const featuresString = Array.isArray(data.features)
      ? JSON.stringify(data.features)
      : data.features || null;

    return await prisma.category.create({
      data: {
        name: data.name.trim(),
        color: data.color || "#3B82F6",
        description: data.description || null,
        slaDays: data.slaDays || 3,
        features: featuresString,
        icon: data.icon || "Folder",
      },
    });
  },

  async update(id: string, data: Partial<CreateCategoryInput>) {
    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.color !== undefined) updateData.color = data.color;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.slaDays !== undefined) updateData.slaDays = Number(data.slaDays);
    if (data.icon !== undefined) updateData.icon = data.icon;
    if (data.features !== undefined) {
      updateData.features = Array.isArray(data.features)
        ? JSON.stringify(data.features)
        : data.features;
    }

    return await prisma.category.update({
      where: { id },
      data: updateData,
    });
  },

  async delete(id: string) {
    return await prisma.category.delete({
      where: { id },
    });
  },
};
