# Nearby: product requirements

**Status:** approved
**Last updated:** 1 January 2027
**Target:** finished by midday on 2 January 2027
**Design:** Stitch project "Nearby Local Service Finder" (locked)

This is the plan we build from. We finish one section, test it, review it, and only then start the next.

## 1. What we are building

A web app that finds real places near you when you describe what you need, even if you don't know what kind of place to look for.

> "My phone screen cracked" → phone repair shops near you, on a live map, with the reason they were chosen.

**The problem:** map apps work well when you know what to type. They are harder when you only know your problem.

**Who it is for:** anyone who needs a local service soon, especially in an area they don't know well.

**It works when** someone can open the app, set a location, describe a need, and reach a real place's details or directions without help.

## 2. Scope

**Included**
- Current location or a typed area
- Search by keyword, category or plain-language need
- Real places on a map and in a list, nearest first
- Place details, directions and call
- Clear messages when something goes wrong
- Laptop and phone layouts

**Not included**
- Sign-in, favourites, bookings, payments, chat, business accounts
- Reviews, prices and photos. Google Maps shows them, one click away from the details
- Results or suggestions on every letter typed, because the free services do not allow that much traffic

## 3. Screens

| Screen | Laptop | Phone |
|---|---|---|
| Home | Full-screen map. Search panel floats top left, location top right | Map on top, search panel in a sheet below |
| Change location | Panel under the location button | Sheet from the bottom (not drawn in Stitch) |
| Results | List floats on the left, red pointers on the map | Map on top, list in the sheet |
| Place details | Replaces the list; map moves closer | Replaces the sheet content |
| Problems | Card on the left, over the map | Same card in the sheet (not drawn in Stitch) |

### Style
| Use | Value |
|---|---|
| Main buttons, pointers, selected items | `#D92D20` |
| Selected pointer, button hover | `#A61B12` |
| Selected card background | `#FEE4E2` |
| Text and dark buttons | `#14213D` |
| Your location | `#2563EB` |
| Background / cards | `#F7F8FA` / `#FFFFFF` |
| Borders / strong borders | `#DDE1E9` / `#BBC6E4` |
| Loading shapes, subtle areas | `#EDF0FF` |
| Font | Figtree |

### Map movement
1. **Opening:** starts from far away with the search box in the center, then flies to the user's area while the search panel settles into place.
2. **Typing:** the heading and categories fade, and the map moves slightly closer.
3. **Search:** the map fits the results, and red pointers drop in, nearest first.
4. **Place selected:** the map glides closer, and the pointer grows and darkens.
5. **Location changed:** the map zooms out, flies across and zooms in.

Movement never blocks the user: any click or key press skips it. People who ask their device for less motion get instant changes instead.

## 4. How search works

1. **Understand the need.** Simple words, such as "pharmacy near me", use our own rules, which are instant and free. Every full sentence goes to Gemini, in any language. Gemini answers with a kind of place, the person's problem in a few words, and up to two alternatives. If the need is unclear, we ask one question with buttons.
2. **Find places.** Ask Google Places for those types near the location.
3. **Clean up.** Leave out closed businesses and sort by distance.
4. **Show them,** with one line saying why, and other types to try under "Not right?".

**Search area:** up to 20 places within 2 km, which is the most Google returns at once. With fewer than 5 places, search once more within 10 km. Always show the distance actually used.

**Which 20:** we ask Google for the best known places, then list them nearest first. Asking for the nearest 20 returned mostly unrated entries stacked on one spot: 18 "doctors" within 31 metres.

**Places without a name** are shown by type, for example "ATM", never with an invented name.

| Category | Google types |
|---|---|
| Pharmacy | pharmacy, drugstore |
| Doctor | doctor, medical clinic |
| Groceries | supermarket, grocery store, convenience store |
| Restaurant | restaurant, including every cuisine |
| Repair | text search for "repair shop", because Google has no general repair type |
| Salon | hair salon, beauty salon, barber shop, hair care |
| ATM | atm |
| Petrol | gas station |

### Why Google instead of OpenStreetMap
OpenStreetMap was the first choice because it is free and needs no key. On 1 January 2027 it listed only 4 phone repair shops within 2 km of Indiranagar, has no ratings, and often lacks phone numbers and opening hours. Google has these, but needs a billing account, and its results may only be shown on a Google map.

### What Gemini does and does not do
- It only names a kind of place. The places always come from Google Places, so none are invented.
- It gets the typed sentence, never the person's location.
- Its answer is checked before use. If it is missing, late (4 seconds) or unusable, our own rules take over.
- At most 150 requests a day and 600 a month. The same sentence is asked once while the server runs.
- It never gives medical advice. Clear emergencies, such as chest pain, are recognized without it, and show the emergency number above nearby hospitals. When someone may be thinking about suicide, India's free Tele-MANAS line (14416) comes first. The clearest wording is recognized in the browser, so these numbers show at once, even offline.

### Keeping the cost at zero
Google gives 1,000 free searches a month at the level of detail we use.

- **Caps:** 100 searches a day and 900 a month, counted before each search is sent. If counting fails, the search is not sent.
- **Per visitor:** 10 searches a minute.
- **Few requests:** most searches need one request, and quiet areas need two. Ratings, phone numbers and hours arrive with the results, so opening a place costs nothing.
- **No repeats:** identical searches made at the same moment are sent once. The app searches only when asked, never while someone types or moves the map.
- **Nothing saved:** Google does not allow saving names, ratings or other details, so results are not cached. Only the number of searches is saved: in Vercel's Blob storage online, and in `.data` on a development computer.
- **If counting fails:** the search is not sent. A daily limit in Google Cloud should be added as a last line of defense.

## 5. Technology

| Part | Choice | Why |
|---|---|---|
| App and API | Next.js, TypeScript, Tailwind CSS | One project for pages and server |
| Map | Google Maps, replacing MapLibre with OpenFreeMap | Google Places results may only be shown on a Google map |
| Places | Google Places | Real data with ratings, phone numbers and opening hours |
| Typed areas | Nominatim | Free. Limit: 1 request a second, no autocomplete |
| Understanding needs | Gemini 3.5 Flash-Lite | Fast and cheap. Only for full sentences. Needs a project with billing, so that Google does not use what people type |

- Search services are called from our server. Typed areas are cached; Google results are not, because its rules forbid it.
- No database. Location is kept in the user's browser. It is sent only to run a search, and to name the area, rounded to about 100 metres.
- Keys live in `.env.local`, never in Git.
- Google's logo and credits stay visible on the map. "© OpenStreetMap contributors" is shown where areas are looked up.

## 6. Build sections

Each section follows: **develop → automated checks → manual testing → code review → push**.

### Section 0: Project setup
- [x] Next.js project runs, passes its checks and is on GitHub

### Section 1: Map home screen
- [x] Full-screen real map in the design's colors, with zoom and my-location buttons
- [x] Home panel: heading, search box, 8 categories, 3 example needs
- [x] Opening and typing movement
- [x] Laptop and phone layouts

**Done when:** the app opens with the flight, the map can be dragged and zoomed smoothly, and it matches the design on both sizes. Search buttons do nothing yet.

### Section 2: Location
- [x] Ask for the current location when the app opens
- [x] Type an area, then choose from the matches
- [x] Remember the last location
- [x] "We can't see your location" card
- [x] Map flies to the new area

**Done when:** both ways work, a refused permission leads to typing an area, and the location can be changed from every screen.

### Section 3: Search and results
- [x] Server search with caps
- [x] Google map with the same design, flights and blue dot
- [x] Categories and common words find the right places
- [x] List and numbered red pointers that match each other
- [x] Clicking a card highlights its pointer, and the other way round
- [x] Close pointers group into one circle with a count
- [x] Search area widens when there are few places
- [x] The distance covered is shown
- [x] Results refresh when the search or location changes
- [x] Loading state

**Done when:** every category returns real places in two different cities, and old results never appear after a newer search.

### Section 4: Place details
- [x] "View details" opens address, phone, hours and website
- [x] Hours for today, including holidays, with the other days one click away
- [x] Missing details are stated clearly
- [x] "Get directions" opens Google Maps in a new tab; "Call" appears only with a phone number
- [x] "Back to results" returns to the same list and position

**Done when:** it works for a place with full details and one with almost none.

### Section 5: Problem handling
- [x] No results: suggest a similar kind of place, or another location
- [x] Source unavailable: keep the earlier results on screen, clearly labeled, and offer "Try again"
- [x] Search cap reached: say so plainly, and offer the same search on Google Maps
- [x] Too many requests: count down and search again automatically

**Done when:** each problem has been forced on purpose and shows the right message.

### Section 6: Put it online
- [x] Public link that opens without signing in
- [x] Map key limited to Maps JavaScript API and our website, because everyone can see it
- [ ] Search key limited to Places API (New), with a daily limit in Google Cloud
- [ ] Check that the limit per visitor works behind the host, and limit area lookups in the same way
- [x] Search counter stored where it survives restarts, because a hosted server does not keep files
- [ ] Privacy and terms pages, which Google requires
- [ ] Location, map and search work there, not only on the development computer
- [ ] Tested on a real phone

### Section 7: Need-based search
- [x] Simple words skip Gemini
- [x] Gemini turns a sentence into a kind of place and a short reason
- [x] "Not right?" alternatives
- [x] One question with buttons when the need is unclear
- [x] Emergency number above the results when someone may be in danger
- [x] Without Gemini, search still works using the rules
- [x] Tried with 20 new needs on the real Gemini

**Done when:** at least 16 of 20 test needs we did not plan for lead to a sensible type of place.

### Section 8: Final check
- [ ] Full run on laptop and phone, including keyboard use
- [ ] Full code review
- [ ] README with setup steps, limits and trade-offs

**If time runs short,** we cut in this order: grouped pointers, "Not right?" alternatives. Sections 1 to 6 are never cut.

## 7. Decisions to confirm

The design leaves these open. We use the suggested answer unless it is changed.

| # | Question | Suggested answer |
|---|---|---|
| 1 | The phone Results screen has no way to change location | Add the area name with "Change" above the list |
| 2 | On the phone Results screen the pointer label is cut off, and pointers sit under the zoom buttons | Keep labels and pointers inside the visible map |
| 3 | The pointer label says "View details" on Results but "Directions" on Place details | Keep both, because on Place details the details are already open |
| 4 | "Repair" is already selected on the phone Home screen | Nothing is selected until the user taps |
| 5 | Phone versions of the problem cards and location panel are not drawn | Reuse the laptop cards inside the phone sheet |

## 8. Risks

| Risk | What we do |
|---|---|
| A public link uses up the free searches | Caps per visitor, day and month. Still to add: a daily limit in Google Cloud |
| The area lookup slows down or blocks a hosted server | Put it online in Section 6, before the extras. Cache its answers |
| Poor data in some areas | Widen the search, offer alternatives, be honest about gaps |
| Gemini picks the wrong kind of place | The reason is always shown, with alternatives one click away |
| The free services do not suit a large public product | Fine for a prototype. A bigger launch needs paid or self-hosted services |
