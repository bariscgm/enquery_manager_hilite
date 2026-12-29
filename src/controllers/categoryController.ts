import { CategoryModel } from "@/models/categoryModel";

export const CategoryController = {
  async list() {
    const categories = await CategoryModel.getAll();
    return { success: true, data: categories };
  },

  async getOne(id: string) {
    const category = await CategoryModel.getById(id);
    if (!category) {
      return { success: false, error: "Category not found", status: 404 };
    }
    return { success: true, data: category };
  },

  async create(body: any) {
    if (!body.name?.trim()) {
      return { success: false, error: "Category name is required", status: 400 };
    }

    try {
      const category = await CategoryModel.create({
        name: body.name,
        color: body.color || "#3B82F6",
        description: body.description,
        slaDays: body.slaDays ? parseInt(body.slaDays) : 3,
        features: body.features || [],
        icon: body.icon || "Folder",
      });
      return { success: true, data: category, status: 201 };
    } catch (err: any) {
      if (err.code === "P2002") {
        return { success: false, error: "A category with this name already exists", status: 409 };
      }
      return { success: false, error: err.message, status: 500 };
    }
  },

  async update(id: string, body: any) {
    try {
      const category = await CategoryModel.update(id, body);
      return { success: true, data: category };
    } catch (err: any) {
      return { success: false, error: err.message, status: 500 };
    }
  },

  async delete(id: string) {
    try {
      await CategoryModel.delete(id);
      return { success: true, message: "Category deleted successfully" };
    } catch (err: any) {
      return { success: false, error: err.message, status: 500 };
    }
  },
};
