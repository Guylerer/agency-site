import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          email: string
          full_name: string
          role: 'owner' | 'senior_manager' | 'field_manager' | 'worker'
          department: string
          phone: string
          manager_id: string | null
          language: 'he' | 'en'
          completion_rate: number
          performance_score: number
          flagged_for_bonus: boolean
          last_active: string
          company_id: string
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['users']['Row'], 'created_at'>
        Update: Partial<Database['public']['Tables']['users']['Insert']>
      }
      tasks: {
        Row: {
          id: string
          title: string
          status: 1 | 2 | 3
          assignee_id: string
          manager_id: string
          days_open: number
          checklist_type: 'daily' | 'weekly' | 'monthly' | 'quarterly'
          department: string
          company_id: string
          created_at: string
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['tasks']['Row'], 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['tasks']['Insert']>
      }
      checklist_items: {
        Row: {
          id: string
          title: string
          status: 1 | 2 | 3
          type: 'daily' | 'weekly' | 'monthly' | 'quarterly'
          assigned_to: string | null
          company_id: string
          industry: string
          order_index: number
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['checklist_items']['Row'], 'created_at'>
        Update: Partial<Database['public']['Tables']['checklist_items']['Insert']>
      }
      companies: {
        Row: {
          id: string
          name: string
          industry: string
          employee_count: number
          site_count: number
          language: 'he' | 'en'
          owner_id: string
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['companies']['Row'], 'created_at'>
        Update: Partial<Database['public']['Tables']['companies']['Insert']>
      }
    }
  }
}
