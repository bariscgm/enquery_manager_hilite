import supabase from "@/lib/supabaseDb";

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
    const { data, error } = await supabase
      .from("Category")
      .select("*, enquiries:Enquiry(count)")
      .order("name", { ascending: true });

    if (error) throw new Error(error.message);

    return (data || []).map((c: any) => ({
      ...c,
      _count: {
        enquiries: c.enquiries?.[0]?.count ?? 0,
      },
      enquiries: undefined,
    }));
  },

  async getById(id: string) {
    const { data, error } = await supabase
      .from("Category")
      .select("*, enquiries:Enquiry(*)")
      .eq("id", id)
      .single();

    if (error && error.code !== "PGRST116") throw new Error(error.message);
    if (!data) return null;

    const sortedEnquiries = [...(data.enquiries || [])]
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 10);

    return {
      ...data,
      enquiries: sortedEnquiries,
      _count: {
        enquiries: (data.enquiries || []).length,
      },
    };
  },

  async create(data: CreateCategoryInput) {
    const featuresString = Array.isArray(data.features)
      ? JSON.stringify(data.features)
      : data.features || null;

    const { data: created, error } = await supabase
      .from("Category")
      .insert({
        name: data.name.trim(),
        color: data.color || "#3B82F6",
        description: data.description || null,
        slaDays: data.slaDays || 3,
        features: featuresString,
        icon: data.icon || "Folder",
      })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        const dupErr: any = new Error("A category with this name already exists");
        dupErr.code = "P2002";
        throw dupErr;
      }
      throw new Error(error.message);
    }

    return created;
  },

  async update(id: string, data: Partial<CreateCategoryInput>) {
    const updateData: Record<string, any> = {
      updatedAt: new Date().toISOString(),
    };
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

    const { data: updated, error } = await supabase
      .from("Category")
      .update(updateData)
      .eq("id", id)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return updated;
  },

  async delete(id: string) {
    const { error } = await supabase.from("Category").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return { id };
  },
};
