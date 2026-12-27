
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "contacts": {
                  Row: {
                    "address": string | null,"created_at": string,"email": string | null,"household_id": string,"id": string,"name": string,"owner_id": string,"phone": string | null,"relationship": string | null,"represents_user_id": string | null,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"email"?: string | null,"household_id"?: string,"id"?: string,"name": string,"owner_id"?: string,"phone"?: string | null,"relationship"?: string | null,"represents_user_id"?: string | null,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"email"?: string | null,"household_id"?: string,"id"?: string,"name"?: string,"owner_id"?: string,"phone"?: string | null,"relationship"?: string | null,"represents_user_id"?: string | null,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "contacts_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"gift_ideas": {
                  Row: {
                    "contact_id": string,"created_at": string,"id": string,"idea": string,"link": string | null,"owner_id": string,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_id": string,"created_at"?: string,"id"?: string,"idea": string,"link"?: string | null,"owner_id"?: string,"updated_at"?: string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "contact_id"?: string,"created_at"?: string,"id"?: string,"idea"?: string,"link"?: string | null,"owner_id"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "gift_ideas_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    }
                  ]
                },"holiday_years": {
                  Row: {
                    "confirmed_at": string,"household_id": string,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_at"?: string,"household_id": string,"year": number
                  }
                  Update: {
                    "confirmed_at"?: string,"household_id"?: string,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "holiday_years_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"household_members": {
                  Row: {
                    "created_at": string,"household_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "household_members_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"households": {
                  Row: {
                    "created_at": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"important_dates": {
                  Row: {
                    "contact_id": string,"created_at": string,"day": number,"id": string,"kind": Database["public"]['Enums']["date_kind"],"label": string | null,"leap_day_rule": Database["public"]['Enums']["leap_day_rule"],"month": number,"year": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_id": string,"created_at"?: string,"day": number,"id"?: string,"kind": Database["public"]['Enums']["date_kind"],"label"?: string | null,"leap_day_rule"?: Database["public"]['Enums']["leap_day_rule"],"month": number,"year"?: number | null
                  }
                  Update: {
                    "contact_id"?: string,"created_at"?: string,"day"?: number,"id"?: string,"kind"?: Database["public"]['Enums']["date_kind"],"label"?: string | null,"leap_day_rule"?: Database["public"]['Enums']["leap_day_rule"],"month"?: number,"year"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "important_dates_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    }
                  ]
                },"notes": {
                  Row: {
                    "body": string,"contact_id": string,"created_at": string,"id": string,"owner_id": string,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"contact_id": string,"created_at"?: string,"id"?: string,"owner_id"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "body"?: string,"contact_id"?: string,"created_at"?: string,"id"?: string,"owner_id"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "notes_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    }
                  ]
                },"occasion_steps": {
                  Row: {
                    "enabled": boolean,"occasion_id": string,"offset_days": number | null,"template_step_id": string,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "enabled"?: boolean,"occasion_id": string,"offset_days"?: number | null,"template_step_id": string,"title"?: string | null
                  }
                  Update: {
                    "enabled"?: boolean,"occasion_id"?: string,"offset_days"?: number | null,"template_step_id"?: string,"title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "occasion_steps_occasion_id_fkey"
      columns: ["occasion_id"]
isOneToOne: false
      referencedRelation: "occasions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "occasion_steps_template_step_id_fkey"
      columns: ["template_step_id"]
isOneToOne: false
      referencedRelation: "template_steps"
      referencedColumns: ["id"]
    }
                  ]
                },"occasions": {
                  Row: {
                    "created_at": string,"default_assignee_id": string | null,"deleted_at": string | null,"event_date": string | null,"holiday_rule": Database["public"]['Enums']["holiday_rule"] | null,"household_id": string,"id": string,"important_date_id": string | null,"in_usual_list": boolean,"kind": Database["public"]['Enums']["occasion_kind"],"owner_id": string,"rule_day": number | null,"rule_month": number | null,"rule_nth": number | null,"rule_weekday": number | null,"template_id": string | null,"title": string,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"default_assignee_id"?: string | null,"deleted_at"?: string | null,"event_date"?: string | null,"holiday_rule"?: Database["public"]['Enums']["holiday_rule"] | null,"household_id"?: string,"id"?: string,"important_date_id"?: string | null,"in_usual_list"?: boolean,"kind": Database["public"]['Enums']["occasion_kind"],"owner_id"?: string,"rule_day"?: number | null,"rule_month"?: number | null,"rule_nth"?: number | null,"rule_weekday"?: number | null,"template_id"?: string | null,"title": string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "created_at"?: string,"default_assignee_id"?: string | null,"deleted_at"?: string | null,"event_date"?: string | null,"holiday_rule"?: Database["public"]['Enums']["holiday_rule"] | null,"household_id"?: string,"id"?: string,"important_date_id"?: string | null,"in_usual_list"?: boolean,"kind"?: Database["public"]['Enums']["occasion_kind"],"owner_id"?: string,"rule_day"?: number | null,"rule_month"?: number | null,"rule_nth"?: number | null,"rule_weekday"?: number | null,"template_id"?: string | null,"title"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "occasions_household_id_default_assignee_id_fkey"
      columns: ["household_id","default_assignee_id"]
isOneToOne: false
      referencedRelation: "household_members"
      referencedColumns: ["household_id","user_id"]
    },{
      foreignKeyName: "occasions_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "occasions_important_date_id_fkey"
      columns: ["important_date_id"]
isOneToOne: false
      referencedRelation: "important_dates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "occasions_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "templates"
      referencedColumns: ["id"]
    }
                  ]
                },"occurrences": {
                  Row: {
                    "celebrate_on": string | null,"created_at": string,"cycle": number,"date": string,"id": string,"occasion_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "celebrate_on"?: string | null,"created_at"?: string,"cycle": number,"date": string,"id"?: string,"occasion_id": string
                  }
                  Update: {
                    "celebrate_on"?: string | null,"created_at"?: string,"cycle"?: number,"date"?: string,"id"?: string,"occasion_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "occurrences_occasion_id_fkey"
      columns: ["occasion_id"]
isOneToOne: false
      referencedRelation: "occasions"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"id": string,"timezone"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"timezone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tasks": {
                  Row: {
                    "assignee_id": string | null,"completed_at": string | null,"contact_id": string | null,"created_at": string,"do_now": boolean,"due_date": string,"edited": boolean,"household_id": string,"id": string,"notes": string | null,"occasion_id": string | null,"occurrence_id": string | null,"offset_days": number | null,"owner_id": string,"snoozed_until": string | null,"status": Database["public"]['Enums']["task_status"],"template_step_id": string | null,"title": string,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_id"?: string | null,"completed_at"?: string | null,"contact_id"?: string | null,"created_at"?: string,"do_now"?: boolean,"due_date": string,"edited"?: boolean,"household_id"?: string,"id"?: string,"notes"?: string | null,"occasion_id"?: string | null,"occurrence_id"?: string | null,"offset_days"?: number | null,"owner_id"?: string,"snoozed_until"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"template_step_id"?: string | null,"title": string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "assignee_id"?: string | null,"completed_at"?: string | null,"contact_id"?: string | null,"created_at"?: string,"do_now"?: boolean,"due_date"?: string,"edited"?: boolean,"household_id"?: string,"id"?: string,"notes"?: string | null,"occasion_id"?: string | null,"occurrence_id"?: string | null,"offset_days"?: number | null,"owner_id"?: string,"snoozed_until"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"template_step_id"?: string | null,"title"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_household_id_assignee_id_fkey"
      columns: ["household_id","assignee_id"]
isOneToOne: false
      referencedRelation: "household_members"
      referencedColumns: ["household_id","user_id"]
    },{
      foreignKeyName: "tasks_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_occasion_id_fkey"
      columns: ["occasion_id"]
isOneToOne: false
      referencedRelation: "occasions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_occurrence_id_fkey"
      columns: ["occurrence_id"]
isOneToOne: false
      referencedRelation: "occurrences"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_template_step_id_fkey"
      columns: ["template_step_id"]
isOneToOne: false
      referencedRelation: "template_steps"
      referencedColumns: ["id"]
    }
                  ]
                },"template_steps": {
                  Row: {
                    "created_at": string,"id": string,"offset_days": number,"position": number,"template_id": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"offset_days": number,"position"?: number,"template_id": string,"title": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"offset_days"?: number,"position"?: number,"template_id"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "template_steps_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "templates"
      referencedColumns: ["id"]
    }
                  ]
                },"templates": {
                  Row: {
                    "created_at": string,"household_id": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "templates_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_holiday_to_year":
{ Args: { "celebrate_on"?: string,"target_id": string,"target_year": number,"typed_date"?: string }; Returns: undefined
                           },
"apply_steps_now":
{ Args: { "target_id": string }; Returns: undefined
                           },
"apply_steps_now_as_of":
{ Args: { "as_of": string,"target_id": string }; Returns: undefined
                           },
"apply_template_now":
{ Args: { "target_template": string }; Returns: undefined
                           },
"delete_contact":
{ Args: { "target_id": string }; Returns: undefined
                           },
"delete_occasion":
{ Args: { "target_id": string }; Returns: undefined
                           },
"generate_tasks":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"generate_tasks_as_of":
{ Args: { "as_of": string,"target_household": string }; Returns: undefined
                           },
"holiday_dates":
{ Args: { "target_year": number }; Returns: {
              "celebrate_on": string,"holiday_rule": Database["public"]['Enums']["holiday_rule"],"in_usual_list": boolean,"occasion_id": string,"occurrence_id": string,"planned_date": string,"set_up": boolean,"suggested_date": string,"title": string
            }[]
                           },
"set_celebration_day":
{ Args: { "celebrate_on"?: string,"target_occurrence": string }; Returns: undefined
                           },
"set_celebration_day_as_of":
{ Args: { "as_of": string,"celebrate_on"?: string,"target_occurrence": string }; Returns: undefined
                           },
"set_up_holiday_year":
{ Args: { "picks": Json,"target_year": number }; Returns: undefined
                           }
          }
          Enums: {
            "date_kind": "birthday"|"anniversary"|"other","holiday_rule": "fixed"|"nth_weekday"|"easter"|"manual","leap_day_rule": "feb28"|"mar1","occasion_kind": "date"|"holiday"|"event","task_status": "todo"|"done"|"skipped","visibility": "private"|"shared"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "date_kind": ["birthday", "anniversary", "other"],"holiday_rule": ["fixed", "nth_weekday", "easter", "manual"],"leap_day_rule": ["feb28", "mar1"],"occasion_kind": ["date", "holiday", "event"],"task_status": ["todo", "done", "skipped"],"visibility": ["private", "shared"]
          }
        }
} as const
