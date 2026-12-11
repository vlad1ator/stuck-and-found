# Stuck & Found ("Who Was That? Room")

Attendees at a live event scan a QR code and say what they build and what they're stuck on. The app tells each person the 3 people in the room they should meet, and `/wall` puts a live "Room Radar" on the projector.

Live: https://stuck-and-found.vercel.app · join at `/` · projector at [`/wall`](https://stuck-and-found.vercel.app/wall)

Built on Supabase: **Auth** (anonymous sign-ins), **Database** (Postgres + Row Level Security, **pgvector** matching via `match_people`), **Edge Functions** (`embed`, built-in `gte-small` model) and **Realtime** (live join feed on the wall).
