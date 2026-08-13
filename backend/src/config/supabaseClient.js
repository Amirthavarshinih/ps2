const { createClient } = require('@supabase/supabase-js');
const config = require('./index');

let supabase = null;

if (config.supabase.url && config.supabase.key) {
  try {
    supabase = createClient(config.supabase.url, config.supabase.key);
    console.log('[Supabase]: Supabase client successfully initialized in Express backend.');
  } catch (error) {
    console.error('[Supabase Error]: Failed to initialize Supabase client:', error.message);
  }
} else {
  console.warn('[Supabase Warning]: SUPABASE_URL or SUPABASE_ANON_KEY missing in environment.');
}

module.exports = supabase;
