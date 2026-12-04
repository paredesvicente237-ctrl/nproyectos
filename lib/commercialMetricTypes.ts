export const commercialEvents = ["quote_click", "whatsapp_click", "assistant_whatsapp", "email_click", "form_accepted"] as const;
export type CommercialEvent = typeof commercialEvents[number];
export type CommercialReport = {
  month: string;
  environment: string;
  firstRecordedAt: string | null;
  totals: { event: CommercialEvent; actions: number; sessions: number }[];
  days: { day: string; event: CommercialEvent; actions: number }[];
  traffic: {
    visitors: number;
    sessions: number;
    pageViews: number;
    todayVisitors: number;
    online: number;
    checkedAt: string;
    days: { day: string; visitors: number; pageViews: number }[];
    pages: { path: string; visitors: number; pageViews: number }[];
  };
};

export function isCommercialEvent(value: unknown): value is CommercialEvent {
  return typeof value === "string" && commercialEvents.includes(value as CommercialEvent);
}

export function isPublicCommercialPath(value: unknown): value is string {
  return typeof value === "string" && value.length <= 160 &&
    /^(?:\/|\/maestranza-santiago|\/(?:productos|servicios|recursos-industriales)(?:\/[a-z0-9-]+)?)$/.test(value);
}
