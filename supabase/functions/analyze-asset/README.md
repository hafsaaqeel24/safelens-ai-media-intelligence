# analyze-asset Edge Function

Deploy from the project root with the Supabase CLI:

```bash
supabase functions deploy analyze-asset
supabase secrets set OPENAI_API_KEY=your_key_here
```

The function also needs the standard `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` values supplied by the Supabase runtime. Never expose the service-role key to the browser.

Without `OPENAI_API_KEY`, text files still run through the built-in PII detector. Audio, video, and image transcription/vision analysis require the provider key.
