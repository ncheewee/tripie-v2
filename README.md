# Tripie v2 ✈️

Swipeable, full-screen take on Tripie for the family Korea trip (13–27 Dec 2026). Live: https://ncheewee.github.io/tripie-v2/ · Classic list view: https://ncheewee.github.io/trips/

- **Top 10%**: day tabs, anchored so today (Korea time) is the leftmost tab. Use `?today=YYYY-MM-DD` to test.
- **Middle 80%**: swipe full-photo cards for the selected day. Tap **Details ↑** for the full info. A glowing **＋** sits between cards to add an activity in that exact spot.
- **Bottom 10%**: 👍 and 💬 comments, questions and suggestions for the card on screen, plus a quick ＋.
- Anyone can add or remove a card. Every remove shows **Undo** for 8 s, and removed cards stay in ☰ → *Removed cards*.

Data: itinerary in `data/trips.json` (no confirmation numbers, PINs or phone numbers). Family changes live in Supabase (`tripie_v2_items`, `tripie_v2_engagement`, RLS on, publishable key only), synced every 15 s and on focus.

Photo credits: Airbnb listing photos of the booked stays; all other photos from Wikimedia Commons (CC BY / CC BY-SA / CC0), credited under **Details** on each card.

## Trip log 📖

The 📖 button (bottom right) opens the trip log: completed trips, newest first, each as a day-by-day record of what the family actually did. Items are marked ✓ confirmed, ≈ inferred from transactions, or ? maybe.

- Log content: `data/log.json` (public, no prices, confirmation numbers, PINs or phone numbers).
- Expenses: `data/expenses.enc.json`, encrypted with PBKDF2-SHA256 (310,000 iterations) + AES-GCM, the same scheme and family passcode as the classic Tripie private details. Nothing about expenses is readable without the passcode. If the device already unlocked classic Tripie private details, the log unlocks with the same saved passcode.
- Add a future trip: append a trip object to `trips` in `data/log.json`. For its expenses, write a private JSON file shaped like `{ "version": 1, "trips": { "<trip-id>": { ... } } }` that holds every trip, keep that file outside the repo, and run `node tools/encrypt-private.mjs <private.json> "$TRIPS_PASSCODE" > data/expenses.enc.json`. Commit only the `.enc.json`.
