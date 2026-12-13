import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from './supabase.config';
@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client: SupabaseClient | null =
    supabaseConfig.url && supabaseConfig.publishableKey
      ? createClient(supabaseConfig.url, supabaseConfig.publishableKey)
      : null;
}
