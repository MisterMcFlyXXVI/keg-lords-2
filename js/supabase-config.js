/* Supabase project for Keg Lords accounts and shared worlds.
   Leave the placeholders to play fully offline (local pirate, simulated crew).
   1. Create a project, run supabase/schema.sql in the SQL editor.
   2. Paste url -> Project URL, key -> the public "anon" key (never the service_role key).
   3. Authentication > URL Configuration: set Site URL and add your deployed URL to the
      Redirect URLs so magic links and invite links return to the game. */
window.KEG_LORDS_SUPABASE = {
  url: 'YOUR-PROJECT-URL',
  key: 'YOUR-ANON-KEY'
};
