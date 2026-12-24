export interface EventTimelineItem {
  id: number | null; event_id: number; date: string; title: string; kind: string;
  start_time: string | null; end_time: string | null; details: string | null; pic: string | null; location: string | null;
  status: string; source: string; milestone_code: string | null; item_qty: number | null; editable: boolean;
  created_at: string; updated_at: string;
}
export interface TimelineParams { kind?: string; include_milestones?: boolean }
export interface TimelinePayload { event_id: number; title: string; date: string; kind: string; start_time: string | null; end_time: string | null; details: string; pic: string; location: string; status?: string }
