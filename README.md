# Tripie v2 ✈️

Swipeable, full-screen take on Tripie for the family Korea trip (13–27 Dec 2026). Live: https://ncheewee.github.io/tripie-v2/ · Classic list view: https://ncheewee.github.io/trips/

- **Top 10%**: day tabs, anchored so today (Korea time) is the leftmost tab. Use `?today=YYYY-MM-DD` to test.
- **Middle 80%**: swipe full-photo cards for the selected day. Tap **Details ↑** for the full info. A glowing **＋** sits between cards to add an activity in that exact spot.
- **Bottom 10%**: 👍 and 💬 comments, questions and suggestions for the card on screen, plus a quick ＋.
- Anyone can add or remove a card. Every remove shows **Undo** for 8 s, and removed cards stay in ☰ → *Removed cards*.

Data: itinerary in `data/trips.json` (no confirmation numbers, PINs or phone numbers). Family changes live in Supabase (`tripie_v2_items`, `tripie_v2_engagement`, RLS on, publishable key only), synced every 15 s and on focus.

Photo credits: Airbnb listing photos of the booked stays; all other photos from Wikimedia Commons (CC BY / CC BY-SA / CC0), credited under **Details** on each card.
