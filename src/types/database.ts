// Hand-written from supabase/01_tables.sql and 02_security.sql.
export type UserRole = "super_admin" | "admin" | "hr" | "manager" | "employee";
export type AttendanceStatus = "in_progress" | "present" | "half_day" | "absent" | "on_leave";
export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";
export type LeaveType = "casual" | "sick" | "earned" | "unpaid";
export type EventType = "event" | "meeting" | "reminder";
export type EventScope = "company" | "team" | "personal";
export type GroupType = "department" | "project";
export type MemberRole = "admin" | "member";

type Stamps = { created_at: string; updated_at: string };
type OrgRow = Stamps & { id: string; organization_id: string };
type Review = { status: LeaveStatus; reviewed_by: string | null; reviewed_at: string | null; review_comment: string | null };

export type Organization = Stamps & {
  id: string; name: string; slug: string; timezone: string; shift_start: string; shift_end: string;
  grace_minutes: number; half_day_hours: number; full_day_hours: number; weekly_off: number[]; is_active: boolean;
};
export type Department = OrgRow & { name: string };
export type Designation = OrgRow & { title: string };
export type Team = OrgRow & { department_id: string | null; manager_id: string | null; name: string };
export type Profile = Stamps & {
  id: string; organization_id: string | null; role: UserRole; full_name: string; email: string;
  phone: string | null; avatar_path: string | null; employee_id: string | null; department_id: string | null;
  designation_id: string | null; team_id: string | null; joining_date: string; is_active: boolean;
};
export type AttendanceLog = OrgRow & {
  user_id: string; work_date: string; check_in_at: string | null; check_out_at: string | null;
  working_minutes: number; late_minutes: number; overtime_minutes: number; is_late: boolean; status: AttendanceStatus;
};
export type AttendanceCorrection = OrgRow & Review & {
  user_id: string; work_date: string; requested_check_in: string; requested_check_out: string; reason: string;
};
export type LeaveRequest = OrgRow & Review & {
  user_id: string; leave_type: LeaveType; start_date: string; end_date: string; is_half_day: boolean; reason: string;
};
export type LeaveBalance = OrgRow & { user_id: string; year: number; leave_type: LeaveType; allocated_days: number };
export type Holiday = OrgRow & { holiday_date: string; name: string };
export type Announcement = OrgRow & { title: string; body: string; is_pinned: boolean; created_by: string | null };
export type Group = OrgRow & {
  department_id: string | null; name: string; description: string | null; group_type: GroupType; created_by: string | null;
};
export type GroupMember = { group_id: string; user_id: string; role: MemberRole; created_at: string };
export type CalendarEvent = OrgRow & {
  team_id: string | null; title: string; description: string | null; location: string | null; event_type: EventType;
  scope: EventScope; starts_at: string; ends_at: string; remind_minutes_before: number | null; created_by: string;
};
export type EventAttendee = { event_id: string; user_id: string; response: "pending" | "accepted" | "declined"; created_at: string };
export type Conversation = Stamps & {
  id: string; organization_id: string; is_group: boolean; group_id: string | null; title: string | null;
  direct_key: string | null; last_message_at: string | null;
};
export type ConversationMember = { conversation_id: string; user_id: string; last_read_at: string | null; created_at: string };
export type Message = {
  id: string; conversation_id: string; sender_id: string | null; body: string | null; attachment_path: string | null;
  attachment_name: string | null; attachment_type: string | null; attachment_size: number | null; created_at: string;
};
export type Notification = {
  id: string; organization_id: string | null; user_id: string; title: string; body: string | null;
  link: string | null; read_at: string | null; created_at: string;
};
export type ActivityLog = {
  id: string; organization_id: string | null; actor_id: string | null; action: string; entity: string;
  entity_id: string | null; details: Record<string, unknown>; created_at: string;
};

type Table<Row> = { Row: Row; Insert: Partial<Row>; Update: Partial<Row>; Relationships: [] };
type Review_ = { Args: { request_id: string; approve: boolean; comment?: string }; Returns: undefined };

export type Database = {
  public: {
    Tables: {
      organizations: Table<Organization>; departments: Table<Department>; designations: Table<Designation>;
      teams: Table<Team>; profiles: Table<Profile>; attendance_logs: Table<AttendanceLog>;
      attendance_corrections: Table<AttendanceCorrection>; leave_requests: Table<LeaveRequest>;
      leave_balances: Table<LeaveBalance>; holidays: Table<Holiday>; announcements: Table<Announcement>;
      groups: Table<Group>; group_members: Table<GroupMember>; calendar_events: Table<CalendarEvent>;
      event_attendees: Table<EventAttendee>; conversations: Table<Conversation>;
      conversation_members: Table<ConversationMember>; messages: Table<Message>;
      notifications: Table<Notification>; activity_logs: Table<ActivityLog>;
    };
    Views: Record<never, never>;
    Functions: {
      check_in: { Args: Record<PropertyKey, never>; Returns: AttendanceLog };
      check_out: { Args: Record<PropertyKey, never>; Returns: AttendanceLog };
      review_leave: Review_;
      review_correction: Review_;
      cancel_leave: { Args: { request_id: string }; Returns: undefined };
      start_direct_chat: { Args: { other_user: string }; Returns: string };
      mark_conversation_read: { Args: { conversation: string }; Returns: undefined };
    };
    Enums: {
      user_role: UserRole; attendance_status: AttendanceStatus; leave_status: LeaveStatus; leave_type: LeaveType;
      event_type: EventType; event_scope: EventScope; group_type: GroupType; member_role: MemberRole;
    };
    CompositeTypes: Record<never, never>;
  };
};
