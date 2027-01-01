import supabase from "@/lib/supabaseDb";

export const AnalyticsController = {
  async getDashboardSummary() {
    const { data: enquiriesData, error } = await supabase
      .from("Enquiry")
      .select("*, category:Category(*)");

    if (error) throw new Error(error.message);

    const enquiries = enquiriesData || [];

    const statusCounts = {
      ATTEMPT: 0,
      REATTEMPT: 0,
      PENDING: 0,
      CONFIRMED: 0,
      PURCHASED: 0,
    };

    let totalEstimatedValue = 0;
    let totalPurchasedValue = 0;
    let totalAdvanceCollected = 0;

    const categoryStats: Record<
      string,
      { count: number; name: string; color: string; value: number }
    > = {};

    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    let overdueDeliveries = 0;
    let todayDeliveries = 0;
    let urgentFollowUps = 0;

    for (const e of enquiries) {
      if (statusCounts[e.status as keyof typeof statusCounts] !== undefined) {
        statusCounts[e.status as keyof typeof statusCounts]++;
      }

      totalEstimatedValue += e.estimatedAmount;
      totalAdvanceCollected += e.advancePaid;

      if (e.status === "PURCHASED") {
        totalPurchasedValue += e.estimatedAmount;
      }

      if (e.status !== "PURCHASED") {
        const delivStr = new Date(e.deliveryDate).toISOString().split("T")[0];
        if (delivStr < todayStr) {
          overdueDeliveries++;
        } else if (delivStr === todayStr) {
          todayDeliveries++;
        }
      }

      if (e.status === "REATTEMPT" || e.priority === "URGENT") {
        urgentFollowUps++;
      }

      const catKey = e.categoryId || "uncategorized";
      const catName = e.category?.name || "Uncategorized";
      const catColor = e.category?.color || "#94A3B8";

      if (!categoryStats[catKey]) {
        categoryStats[catKey] = { count: 0, name: catName, color: catColor, value: 0 };
      }
      categoryStats[catKey].count++;
      categoryStats[catKey].value += e.estimatedAmount;
    }

    const totalEnquiries = enquiries.length;
    const conversionRate =
      totalEnquiries > 0 ? Math.round((statusCounts.PURCHASED / totalEnquiries) * 100) : 0;

    return {
      success: true,
      data: {
        totalEnquiries,
        statusCounts,
        conversionRate,
        totalEstimatedValue,
        totalPurchasedValue,
        totalAdvanceCollected,
        overdueDeliveries,
        todayDeliveries,
        urgentFollowUps,
        categories: Object.values(categoryStats),
      },
    };
  },
};
